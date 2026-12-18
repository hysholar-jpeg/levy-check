import { describe, expect, it } from "vitest";
import { createLanguageStore, LANGUAGE_STORAGE_KEY, type StoreWindow } from "@/lib/i18n/store";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

function fakeWindow(storage: StoreWindow["localStorage"] | (() => never)): StoreWindow {
  const target = new EventTarget();
  const win = {
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    dispatchEvent: target.dispatchEvent.bind(target),
  } as StoreWindow;
  Object.defineProperty(win, "localStorage", {
    get: typeof storage === "function" ? storage : () => storage,
  });
  return win;
}

function storageEvent(key: string) {
  return Object.assign(new Event("storage"), { key });
}

describe("language store", () => {
  it("defaults to English when nothing is saved", () => {
    expect(createLanguageStore(fakeWindow(memoryStorage())).read()).toBe("en");
  });

  it("reads a saved language and ignores an invalid one", () => {
    const yo = memoryStorage({ [LANGUAGE_STORAGE_KEY]: "yo" });
    expect(createLanguageStore(fakeWindow(yo)).read()).toBe("yo");
    const bad = memoryStorage({ [LANGUAGE_STORAGE_KEY]: "fr" });
    expect(createLanguageStore(fakeWindow(bad)).read()).toBe("en");
  });

  it("saves the choice and notifies subscribers", () => {
    const storage = memoryStorage();
    const store = createLanguageStore(fakeWindow(storage));
    let calls = 0;
    const unsubscribe = store.subscribe(() => calls++);
    store.set("yo");
    expect(store.read()).toBe("yo");
    expect(storage.getItem(LANGUAGE_STORAGE_KEY)).toBe("yo");
    expect(calls).toBe(1);
    unsubscribe();
    store.set("en");
    expect(calls).toBe(1);
  });

  it("still switches for this visit when storage is blocked", () => {
    const store = createLanguageStore(
      fakeWindow(() => {
        throw new Error("SecurityError");
      }),
    );
    expect(store.read()).toBe("en");
    store.set("yo");
    expect(store.read()).toBe("yo");
  });

  it("follows a change saved in another tab, over this tab's earlier choice", () => {
    const storage = memoryStorage();
    const win = fakeWindow(storage);
    const store = createLanguageStore(win);
    let calls = 0;
    store.subscribe(() => calls++);
    store.set("yo");
    storage.setItem(LANGUAGE_STORAGE_KEY, "en"); // the other tab
    win.dispatchEvent(storageEvent(LANGUAGE_STORAGE_KEY));
    expect(store.read()).toBe("en");
    expect(calls).toBe(2);
  });

  it("ignores storage events for other keys", () => {
    const win = fakeWindow(memoryStorage());
    const store = createLanguageStore(win);
    let calls = 0;
    store.subscribe(() => calls++);
    win.dispatchEvent(storageEvent("something.else"));
    expect(calls).toBe(0);
  });
});
