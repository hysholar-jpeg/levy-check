// Language choice saved in localStorage (BRIEF section 8: no routing-based
// i18n). Pure module with the window passed in, so it is unit-tested in Node.
import { DEFAULT_LANGUAGE, isLanguage, type Language } from "./index";

export const LANGUAGE_STORAGE_KEY = "levycheck.lang";
const CHANGE_EVENT = "levycheck:lang";

/** The parts of `window` the store uses. */
export interface StoreWindow
  extends Pick<EventTarget, "addEventListener" | "removeEventListener" | "dispatchEvent"> {
  readonly localStorage: Pick<Storage, "getItem" | "setItem">;
}

export interface LanguageStore {
  read(): Language;
  set(lang: Language): void;
  subscribe(onChange: () => void): () => void;
}

export function createLanguageStore(win: StoreWindow): LanguageStore {
  // Choice made in this tab. Used first, so the toggle still works this visit
  // when storage is blocked (some private modes).
  let sessionLanguage: Language | null = null;

  return {
    read() {
      if (sessionLanguage) return sessionLanguage;
      try {
        const saved = win.localStorage.getItem(LANGUAGE_STORAGE_KEY);
        return isLanguage(saved) ? saved : DEFAULT_LANGUAGE;
      } catch {
        return DEFAULT_LANGUAGE;
      }
    },

    set(lang) {
      sessionLanguage = lang;
      try {
        win.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
      } catch {
        // Not saved, but still switched for this visit.
      }
      win.dispatchEvent(new Event(CHANGE_EVENT));
    },

    subscribe(onChange) {
      // A change saved in another tab wins over this tab's earlier choice.
      const onStorage = (event: Event) => {
        if ((event as StorageEvent).key !== LANGUAGE_STORAGE_KEY) return;
        sessionLanguage = null;
        onChange();
      };
      win.addEventListener("storage", onStorage);
      win.addEventListener(CHANGE_EVENT, onChange);
      return () => {
        win.removeEventListener("storage", onStorage);
        win.removeEventListener(CHANGE_EVENT, onChange);
      };
    },
  };
}
