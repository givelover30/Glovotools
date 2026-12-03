import { useEffect, useRef, useCallback } from 'react';

// In-memory cache & persistent localStorage cache
const MEMORY_CACHE = new Map<string, string>();
const LOCAL_STORAGE_KEY = 'glovotools_translation_cache_v2';

// Track translated nodes to prevent re-translation and infinite loops
const TRANSLATED_TEXT_NODES = new WeakSet<Text>();
const TRANSLATED_ATTRS = new WeakMap<Element, Set<string>>();

function getCachedTranslation(text: string, targetLang: string): string | null {
  const key = `${targetLang}:${text}`;
  if (MEMORY_CACHE.has(key)) return MEMORY_CACHE.get(key)!;

  try {
    const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed[key]) {
        MEMORY_CACHE.set(key, parsed[key]);
        return parsed[key];
      }
    }
  } catch (e) {}
  return null;
}

function setCachedTranslation(text: string, targetLang: string, translated: string) {
  const key = `${targetLang}:${text}`;
  MEMORY_CACHE.set(key, translated);
  try {
    const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
    const parsed = stored ? JSON.parse(stored) : {};
    parsed[key] = translated;
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(parsed));
  } catch (e) {}
}

const ATTRIBUTE_NAMES = ['placeholder', 'title', 'alt', 'aria-label', 'value'];

export function useAutoTranslate(targetLang: string = 'en', enabled: boolean = true) {
  const observerRef = useRef<MutationObserver | null>(null);
  const isTranslatingRef = useRef<boolean>(false);
  const timeoutRef = useRef<any>(null);
  const textQueueRef = useRef<Set<Text>>(new Set());
  const attrQueueRef = useRef<Map<Element, string[]>>(new Map());

  // Batch translation dispatcher to backend proxy
  const dispatchTranslationBatch = useCallback(async (textsToTranslate: string[], lang: string, callback: (translatedList: string[]) => void) => {
    if (textsToTranslate.length === 0 || lang === 'en') return;

    // Deduplicate
    const uniqueTexts = Array.from(new Set(textsToTranslate));
    const results: string[] = new Array(textsToTranslate.length);
    const missingTexts: string[] = [];
    const missingIndicesMap = new Map<string, number[]>();

    uniqueTexts.forEach(txt => {
      const cached = getCachedTranslation(txt, lang);
      if (cached) {
        // We will fill later
      } else {
        missingTexts.push(txt);
      }
    });

    // Chunk missing texts into batches of 50
    const chunkSize = 50;
    const translatedMap = new Map<string, string>();

    for (let i = 0; i < missingTexts.length; i += chunkSize) {
      const chunk = missingTexts.slice(i, i + chunkSize);
      try {
        const response = await fetch('/api/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ q: chunk, target: lang }),
        });

        if (response.ok) {
          const data = await response.json();
          const translations: string[] = data.translations || [];
          chunk.forEach((orig, idx) => {
            const trans = translations[idx];
            if (trans) {
              setCachedTranslation(orig, lang, trans);
              translatedMap.set(orig, trans);
            }
          });
        }
      } catch (err) {
        console.error('Translation proxy batch error:', err);
      }
    }

    // Map back results
    textsToTranslate.forEach((txt, idx) => {
      const cached = getCachedTranslation(txt, lang);
      results[idx] = cached || translatedMap.get(txt) || txt;
    });

    callback(results);
  }, []);

  // Process a root container recursively (including Shadow DOM, SVGs, iframes)
  const processRoot = useCallback((root: Node | Document | ShadowRoot) => {
    if (!enabled || targetLang === 'en' || isTranslatingRef.current) return;

    const textNodes: Text[] = [];
    const attrTasks: { el: Element; attr: string; val: string }[] = [];

    // Recursive walker function supporting Shadow DOM and SVG text nodes
    const walk = (node: Node) => {
      if (!node) return;

      // Skip notranslate
      if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as Element;
        if (el.classList?.contains('notranslate') || el.getAttribute('translate') === 'no') {
          return;
        }

        // Check attributes
        for (const attr of ATTRIBUTE_NAMES) {
          const val = el.getAttribute(attr);
          if (val && val.trim().length >= 2 && !/^\d+$/.test(val.trim())) {
            let attrSet = TRANSLATED_ATTRS.get(el);
            if (!attrSet) {
              attrSet = new Set();
              TRANSLATED_ATTRS.set(el, attrSet);
            }
            const attrKey = `${attr}:${val}`;
            if (!attrSet.has(attrKey)) {
              attrSet.add(attrKey);
              attrTasks.push({ el, attr, val: val.trim() });
            }
          }
        }

        // Check iframes
        if (el.tagName === 'IFRAME') {
          try {
            const iframe = el as HTMLIFrameElement;
            const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
            if (iframeDoc) {
              walk(iframeDoc);
            }
          } catch (e) {
            // Cross-origin iframe security restriction
            console.debug('Skipped cross-origin iframe:', (el as HTMLIFrameElement).src);
          }
        }

        // Check Canvas (cannot be translated directly)
        if (el.tagName === 'CANVAS') {
          // Canvas elements render raster graphics / text which cannot be intercepted as DOM text nodes.
        }

        // Check Shadow DOM
        if (el.shadowRoot) {
          walk(el.shadowRoot);
        }
      }

      // Check Text nodes (including SVG <text> elements)
      if (node.nodeType === Node.TEXT_NODE) {
        const textNode = node as Text;
        if (!TRANSLATED_TEXT_NODES.has(textNode)) {
          const val = textNode.nodeValue?.trim();
          if (val && val.length >= 2 && !/^\d+$/.test(val)) {
            textNode.parentElement?.setAttribute('data-original-text', val);
            textNodes.push(textNode);
          }
        }
      }

      // Walk child nodes
      let child = node.firstChild;
      while (child) {
        walk(child);
        child = child.nextSibling;
      }
    };

    walk(root);

    if (textNodes.length === 0 && attrTasks.length === 0) return;

    // Queue for batch translation
    textNodes.forEach(t => textQueueRef.current.add(t));
    const currentTexts = textNodes.map(t => t.nodeValue!.trim());

    const attrValues = attrTasks.map(t => t.val);

    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(async () => {
      isTranslatingRef.current = true;
      try {
        // Translate text nodes
        const pendingTexts = Array.from(textQueueRef.current);
        textQueueRef.current.clear();
        if (pendingTexts.length > 0) {
          const textsToAPI = pendingTexts.map(t => t.nodeValue!.trim());
          await dispatchTranslationBatch(textsToAPI, targetLang, (translated) => {
            pendingTexts.forEach((t, idx) => {
              if (t.isConnected && translated[idx]) {
                TRANSLATED_TEXT_NODES.add(t);
                t.nodeValue = translated[idx];
              }
            });
          });
        }

        // Translate attributes
        if (attrTasks.length > 0) {
          await dispatchTranslationBatch(attrValues, targetLang, (translatedAttrs) => {
            attrTasks.forEach((task, idx) => {
              if (task.el.isConnected && translatedAttrs[idx]) {
                task.el.setAttribute(task.attr, translatedAttrs[idx]);
              }
            });
          });
        }
      } finally {
        setTimeout(() => {
          isTranslatingRef.current = false;
        }, 100);
      }
    }, 300);
  }, [enabled, targetLang, dispatchTranslationBatch]);

  useEffect(() => {
    if (!enabled || targetLang === 'en') return;

    processRoot(document);

    // MutationObserver with infinite loop safeguards (suppression flag)
    observerRef.current = new MutationObserver((mutations) => {
      if (isTranslatingRef.current) return;

      for (const mut of mutations) {
        if (mut.type === 'childList') {
          mut.addedNodes.forEach(node => {
            if (node.nodeType === Node.ELEMENT_NODE || node.nodeType === Node.TEXT_NODE) {
              processRoot(node);
            }
          });
        } else if (mut.type === 'characterData' || mut.type === 'attributes') {
          if (mut.target) {
            processRoot(mut.target);
          }
        }
      }
    });

    observerRef.current.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRIBUTE_NAMES,
    });

    return () => {
      if (observerRef.current) observerRef.current.disconnect();
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [targetLang, enabled, processRoot]);
}
