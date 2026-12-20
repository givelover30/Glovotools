import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { I18nProvider } from './i18n/I18nContext.tsx';
import { CurrencyProvider } from './i18n/CurrencyContext.tsx';
import { AuthProvider } from './auth/AuthContext.tsx';
import ErrorBoundary from './components/common/ErrorBoundary.tsx';

// Attach diagnostic helper to window for live site testing
if (typeof window !== 'undefined') {
  (window as any).glovotoolsDiagnoseTranslations = () => {
    const untranslatedText: string[] = [];
    const untranslatedAttrs: { element: string; attr: string; value: string }[] = [];
    const iframes: { src: string; origin: 'same' | 'cross' }[] = [];
    const shadowRoots: Element[] = [];
    const canvases: Element[] = [];

    const walk = (node: Node) => {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as Element;
        ['placeholder', 'title', 'alt', 'aria-label', 'value'].forEach(attr => {
          const val = el.getAttribute(attr);
          if (val && !el.hasAttribute(`data-translated-${attr}`)) {
            untranslatedAttrs.push({ element: el.tagName, attr, value: val });
          }
        });

        if (el.tagName === 'IFRAME') {
          const src = (el as HTMLIFrameElement).src || 'about:blank';
          try {
            const doc = (el as HTMLIFrameElement).contentDocument;
            if (doc) iframes.push({ src, origin: 'same' });
            else iframes.push({ src, origin: 'cross' });
          } catch (e) {
            iframes.push({ src, origin: 'cross' });
          }
        }

        if (el.tagName === 'CANVAS') {
          canvases.push(el);
        }

        if (el.shadowRoot) {
          shadowRoots.push(el);
          walk(el.shadowRoot);
        }
      }

      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.nodeValue?.trim();
        if (text && text.length >= 2 && !/^\d+$/.test(text)) {
          if (!node.parentElement?.hasAttribute('data-original-text')) {
            untranslatedText.push(text);
          }
        }
      }

      let child = node.firstChild;
      while (child) {
        walk(child);
        child = child.nextSibling;
      }
    };

    walk(document);

    console.group('Glovotools Translation Diagnostics');
    console.log('Untranslated Text Nodes:', untranslatedText);
    console.log('Untranslated Attributes:', untranslatedAttrs);
    console.log('Detected Iframes:', iframes);
    console.log('Open Shadow Roots Found:', shadowRoots);
    console.log('Canvas Elements (cannot be translated):', canvases);
    console.groupEnd();

    return { untranslatedText, untranslatedAttrs, iframes, shadowRoots, canvases };
  };
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary scope="app">
    <I18nProvider>
      <CurrencyProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </CurrencyProvider>
    </I18nProvider>
  </ErrorBoundary>
);
