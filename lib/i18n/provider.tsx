"use client";

// Language state stored in localStorage (BRIEF section 8: no routing-based
// i18n). useSyncExternalStore renders English on the server and during
// hydration, then switches to the saved language without a hydration error.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  DEFAULT_LANGUAGE,
  isLanguage,
  translate,
  type Language,
  type MessageKey,
  type Vars,
} from "./index";

export const LANGUAGE_STORAGE_KEY = "levycheck.lang";
const CHANGE_EVENT = "levycheck:lang";

// Choice made in this tab. Used first, so the toggle still works this visit
// when storage is blocked (some private modes).
let sessionLanguage: Language | null = null;

function readLanguage(): Language {
  if (sessionLanguage) return sessionLanguage;
  try {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isLanguage(saved) ? saved : DEFAULT_LANGUAGE;
  } catch {
    // Storage can be blocked (private mode). Fall back to the default.
    return DEFAULT_LANGUAGE;
  }
}

function subscribe(onChange: () => void): () => void {
  // A change saved in another tab wins over this tab's choice.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== LANGUAGE_STORAGE_KEY) return;
    sessionLanguage = null;
    onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: MessageKey, vars?: Vars) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore(
    subscribe,
    readLanguage,
    () => DEFAULT_LANGUAGE,
  );

  const setLang = useCallback((next: Language) => {
    sessionLanguage = next;
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
    } catch {
      // Not saved, but still switch for this visit.
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo<LanguageContextValue>(
    () => ({ lang, setLang, t: (key, vars) => translate(lang, key, vars) }),
    [lang, setLang],
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useI18n(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useI18n must be used inside LanguageProvider");
  return ctx;
}
