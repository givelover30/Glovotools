import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '2mb' }));

// Google Cloud Translation API Endpoint Proxy
app.post('/api/translate', async (req, res) => {
  try {
    const { q, target, source } = req.body;

    if (!q || !target) {
      return res.status(400).json({ error: 'Missing required parameters: q and target' });
    }

    const apiKey = process.env.GOOGLE_TRANSLATE_API_KEY;
    if (!apiKey) {
      console.error('GOOGLE_TRANSLATE_API_KEY is not configured on the backend.');
      return res.status(500).json({ error: 'Translation service API key not configured on server.' });
    }

    // Normalize texts input (can be string or array of strings)
    const texts = Array.isArray(q) ? q : [q];
    if (texts.length === 0) {
      return res.json({ translations: [] });
    }

    // Google Cloud Translation V2 endpoint
    const url = `https://translation.googleapis.com/language/translate/v2?key=${apiKey}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        q: texts,
        target: target,
        source: source || 'en',
        format: 'text',
      }),
    });

    if (!response.ok) {
      const errData = await response.text();
      console.error('Google Translate API error:', errData);
      return res.status(response.status).json({ error: 'Google Translate API error', details: errData });
    }

    const data = await response.json();
    const translations = data.data?.translations?.map((t: any) => t.translatedText) || [];

    return res.json({ translations });
  } catch (err: any) {
    console.error('Internal translation proxy error:', err);
    return res.status(500).json({ error: 'Internal server error during translation', message: err.message });
  }
});

// In production, serve static files from dist/
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, 'dist')));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(__dirname, 'dist', 'index.html'));
  });
} else {
  // In development, integrate Vite middlewares
  import('vite').then(async ({ createServer }) => {
    const vite = await createServer({
      server: { middlewareMode: true },
    });
    app.use(vite.middlewares);
  });
}

app.listen(PORT, () => {
  console.log(`Glovotools translation proxy server running on port ${PORT}`);
});
