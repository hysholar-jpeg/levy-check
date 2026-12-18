// Tiny i18n helper (BRIEF section 8). Pure module: safe in browser and tests.
import en from "./en.json";
import yo from "./yo.json";

export type MessageKey = keyof typeof en;
export type Messages = Record<MessageKey, string>;

export const LANGUAGES = ["en", "yo"] as const;
export type Language = (typeof LANGUAGES)[number];
export const DEFAULT_LANGUAGE: Language = "en";

// Typed against the English keys: a key missing from yo.json fails the build.
const yoMessages: Messages = yo;
export const DICTIONARIES: Record<Language, Messages> = { en, yo: yoMessages };

export type Vars = Record<string, string | number>;

/** Replace {name} placeholders. Unknown placeholders are left as they are. */
export function interpolate(template: string, vars: Vars = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name)
      ? String(vars[name])
      : match,
  );
}

export function translate(lang: Language, key: MessageKey, vars?: Vars): string {
  const text = DICTIONARIES[lang][key] ?? DICTIONARIES.en[key];
  return interpolate(text, vars);
}

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && (LANGUAGES as readonly string[]).includes(value);
}
