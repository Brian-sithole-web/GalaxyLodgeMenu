"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { MessageKey } from "@/lib/i18n/englishMessages";
import { isLanguageCode, type LanguageCode } from "@/lib/i18n/languages";
import { dictionaries } from "@/lib/i18n/translations";

const languageStorageKey = "galaxylodge-language";

type Translate = (messageKey: MessageKey, values?: Record<string, string | number>) => string;

type LanguageContextValue = {
  languageCode: LanguageCode;
  setLanguageCode: (languageCode: LanguageCode) => void;
  t: Translate;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

/**
 * Provider in src/components/i18n.
 * Holds the chosen language for the whole admin and writes it on this browser.
 * Arabic also switches the page to right-to-left.
 */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [languageCode, setLanguageCodeState] = useState<LanguageCode>("en");
  const [languageReady, setLanguageReady] = useState(false);

  useEffect(() => {
    const storedLanguage = localStorage.getItem(languageStorageKey);
    if (storedLanguage && isLanguageCode(storedLanguage)) {
      setLanguageCodeState(storedLanguage);
    }
    setLanguageReady(true);
  }, []);

  useEffect(() => {
    if (!languageReady) {
      return;
    }

    localStorage.setItem(languageStorageKey, languageCode);
    document.documentElement.lang = languageCode;
    document.documentElement.dir = languageCode === "ar" ? "rtl" : "ltr";
    document.documentElement.classList.toggle("lang-ar", languageCode === "ar");
  }, [languageCode, languageReady]);

  const translate = useCallback<Translate>(
    (messageKey, values) => {
      const template = dictionaries[languageCode][messageKey] ?? dictionaries.en[messageKey];
      if (!values) {
        return template;
      }

      return Object.entries(values).reduce(
        (text, [token, value]) => text.replaceAll(`{${token}}`, String(value)),
        template,
      );
    },
    [languageCode],
  );

  /** Command. Saves the language the person picked from the menu. */
  function setLanguageCode(nextLanguageCode: LanguageCode) {
    setLanguageCodeState(nextLanguageCode);
  }

  return (
    <LanguageContext.Provider value={{ languageCode, setLanguageCode, t: translate }}>
      {children}
    </LanguageContext.Provider>
  );
}

/** Hook. Reads the current language and the translate function. */
export function useLanguage(): LanguageContextValue {
  const languageContext = useContext(LanguageContext);
  if (!languageContext) {
    throw new Error("useLanguage must be used inside LanguageProvider.");
  }
  return languageContext;
}
