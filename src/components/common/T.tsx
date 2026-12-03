import React, { useEffect, useState } from 'react';

// In-memory cache for React components
const COMPONENT_CACHE = new Map<string, string>();

interface TProps {
  children: string;
  targetLang?: string;
  className?: string;
  as?: keyof React.JSX.IntrinsicElements;
}

/**
 * <T> Component for static JSX text translation at render time.
 */
export const T: React.FC<TProps> = ({ children, targetLang = 'en', className, as: Component = 'span' }) => {
  const [translatedText, setTranslatedText] = useState<string>(children);

  useEffect(() => {
    if (!children || targetLang === 'en') {
      setTranslatedText(children);
      return;
    }

    const key = `${targetLang}:${children}`;
    if (COMPONENT_CACHE.has(key)) {
      setTranslatedText(COMPONENT_CACHE.get(key)!);
      return;
    }

    let isMounted = true;
    fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: [children], target: targetLang }),
    })
      .then(res => res.json())
      .then(data => {
        const trans = data.translations?.[0];
        if (trans && isMounted) {
          COMPONENT_CACHE.set(key, trans);
          setTranslatedText(trans);
        }
      })
      .catch(() => {
        if (isMounted) setTranslatedText(children);
      });

    return () => {
      isMounted = false;
    };
  }, [children, targetLang]);

  return React.createElement(Component as string, { className: `notranslate-opt ${className || ''}` }, translatedText);
};

/**
 * Hook for translating dynamic strings in API responses or state variables.
 */
export function useTranslatedText(text: string, targetLang: string = 'en'): string {
  const [translated, setTranslated] = useState<string>(text);

  useEffect(() => {
    if (!text || targetLang === 'en') {
      setTranslated(text);
      return;
    }

    const key = `${targetLang}:${text}`;
    if (COMPONENT_CACHE.has(key)) {
      setTranslated(COMPONENT_CACHE.get(key)!);
      return;
    }

    let isMounted = true;
    fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: [text], target: targetLang }),
    })
      .then(res => res.json())
      .then(data => {
        const trans = data.translations?.[0];
        if (trans && isMounted) {
          COMPONENT_CACHE.set(key, trans);
          setTranslated(trans);
        }
      })
      .catch(() => {
        if (isMounted) setTranslated(text);
      });

    return () => {
      isMounted = false;
    };
  }, [text, targetLang]);

  return translated;
}
