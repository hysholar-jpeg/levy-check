"use client";

// useSyncExternalStore renders English on the server and during hydration,
// then switches to the saved language without a hydration error.
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { DEFAULT_LANGUAGE, translate, type Language, type MessageKey, type Vars } from "./index";
import { createLanguageStore, type LanguageStore } from "./store";

let store: LanguageStore | null = null;
function getStore(): LanguageStore {
  store ??= createLanguageStore(window);
  return store;
}

const subscribe = (onChange: () => void) => getStore().subscribe(onChange);
const read = () => getStore().read();
const readOnServer = () => DEFAULT_LANGUAGE;
const setLang = (lang: Language) => getStore().set(lang);

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: MessageKey, vars?: Vars) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore(subscribe, read, readOnServer);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo<LanguageContextValue>(
    () => ({ lang, setLang, t: (key, vars) => translate(lang, key, vars) }),
    [lang],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useI18n(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useI18n must be used inside LanguageProvider");
  return ctx;
}
