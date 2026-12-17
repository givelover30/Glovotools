import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

function mjsMimeTypePlugin(): Plugin {
  const applyJsMimeMiddleware = (middlewares: any) => {
    middlewares.use((req: any, res: any, next: any) => {
      const cleanPath = (req.url || '').split('?')[0].toLowerCase();
      if (cleanPath.endsWith('.mjs') || cleanPath.endsWith('.js')) {
        const originalSetHeader = res.setHeader.bind(res);
        const originalWriteHead = res.writeHead.bind(res);

        res.setHeader = (name: string, value: any) => {
          if (name.toLowerCase() === 'content-type') {
            return originalSetHeader(name, 'application/javascript; charset=utf-8');
          }
          return originalSetHeader(name, value);
        };

        res.writeHead = (statusCode: number, ...args: any[]) => {
          const headersArg = typeof args[0] === 'string' ? args[1] : args[0];
          if (headersArg && typeof headersArg === 'object') {
            for (const key of Object.keys(headersArg)) {
              if (key.toLowerCase() === 'content-type') {
                headersArg[key] = 'application/javascript; charset=utf-8';
              }
            }
          }
          originalSetHeader('Content-Type', 'application/javascript; charset=utf-8');
          return originalWriteHead(statusCode, ...args);
        };

        originalSetHeader('Content-Type', 'application/javascript; charset=utf-8');
      }
      next();
    });
  };

  return {
    name: 'glovotools-mjs-mime-type',
    transform(_code, id) {
      const normalizedId = id.split('?')[0].replace(/\\/g, '/');
      if (normalizedId.endsWith('/src/services/pdf/pdfWorkerUrl.ts')) {
        return {
          code: "import url from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';\nexport default url;\n",
          map: null,
        };
      }
      return null;
    },
    configureServer(server) {
      applyJsMimeMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      applyJsMimeMiddleware(server.middlewares);
    },
  };
}

function apiMockPlugin(): Plugin {
  return {
    name: 'glovotools-api-mock',
    configureServer(server) {
      server.middlewares.use(async (req: any, res: any, next: any) => {
        const url = req.url || '';
        const cleanUrl = url.split('?')[0];

        if (cleanUrl === '/api/translation-status') {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ enabled: Boolean(process.env.GOOGLE_TRANSLATE_API_KEY) }));
          return;
        }

        if (cleanUrl === '/api/translate' && req.method === 'POST') {
          let body = '';
          req.on('data', (chunk: any) => { body += chunk; });
          req.on('end', async () => {
            try {
              const data = JSON.parse(body || '{}');
              const { q, target, source } = data;
              const texts = Array.isArray(q) ? q : [q];
              const apiKey = process.env.GOOGLE_TRANSLATE_API_KEY;

              if (!apiKey || !q || !target) {
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ translations: texts }));
                return;
              }

              const gUrl = `https://translation.googleapis.com/language/translate/v2?key=${apiKey}`;
              const response = await fetch(gUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ q: texts, target, source: source || 'en', format: 'text' }),
              });

              if (!response.ok) {
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ translations: texts }));
                return;
              }

              const json = await response.json();
              const translations = json.data?.translations?.map((t: any) => t.translatedText) || texts;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ translations }));
            } catch (err) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ translations: [] }));
            }
          });
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), mjsMimeTypePlugin(), apiMockPlugin()],
    build: {
      chunkSizeWarningLimit: 3500,
      rolldownOptions: {
        output: {
          assetFileNames: (assetInfo) => {
            const names = assetInfo.names ?? (assetInfo.name ? [assetInfo.name] : []);
            if (names.some((n) => n === 'pdf.worker.min.mjs' || n.endsWith('/pdf.worker.min.mjs'))) {
              return 'assets/pdf.worker.min-[hash].js';
            }
            return 'assets/[name]-[hash][extname]';
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
