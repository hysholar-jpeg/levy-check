import { describe, expect, it } from "vitest";
import en from "@/lib/i18n/en.json";
import yo from "@/lib/i18n/yo.json";
import { interpolate, isLanguage, translate } from "@/lib/i18n";

const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

describe("i18n dictionaries", () => {
  it("yo.json has exactly the same keys as en.json", () => {
    expect(Object.keys(yo).sort()).toEqual(Object.keys(en).sort());
  });

  it("no string is empty in either language", () => {
    for (const dict of [en, yo]) {
      for (const [key, value] of Object.entries(dict)) {
        expect(value.trim(), key).not.toBe("");
      }
    }
  });

  it("keeps the same {placeholders} in both languages", () => {
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(placeholders(yo[key]), key).toEqual(placeholders(en[key]));
    }
  });
});

describe("translate and interpolate", () => {
  it("returns the string for the chosen language", () => {
    expect(translate("en", "app.tagline")).toBe("Know before you pay.");
    expect(translate("yo", "app.tagline")).toBe(yo["app.tagline"]);
  });

  it("fills {placeholders} and leaves unknown ones untouched", () => {
    expect(interpolate("version {version}, {date}", { version: "0.1" })).toBe(
      "version 0.1, {date}",
    );
    expect(interpolate("N{amount}", { amount: 200 })).toBe("N200");
  });

  it("recognises only en and yo", () => {
    expect(isLanguage("en")).toBe(true);
    expect(isLanguage("yo")).toBe(true);
    expect(isLanguage("fr")).toBe(false);
    expect(isLanguage(null)).toBe(false);
  });
});
