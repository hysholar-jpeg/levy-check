import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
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

describe("privacy text", () => {
  it("never claims that nothing is sent, now that Send report can email a report", () => {
    for (const [key, value] of Object.entries(en)) {
      expect(value, key).not.toMatch(/nothing (is )?sent/i);
    }
    expect(yo["cases.local"]).not.toContain("A kò fi nǹkan kan ránṣẹ́ sí wa");
  });

  it("says what Send report emails, and that nothing is kept on our server, in both languages", () => {
    for (const key of ["cases.local", "about.data_server"] as const) {
      expect(en[key], key).toContain(
        "If you tap Send report, the report is emailed for you, without your name or phone number. It goes to the office we show, or to the Levy Check reports desk, which passes it on. The desk sees every report.",
      );
      expect(en[key], key).toContain("Nothing is kept on our server. There are no accounts.");
      expect(yo[key], key).toContain(yo["report.send"]);
      expect(yo[key], key).toContain("Kò sí àkáǹtì.");
    }
    expect(en["cases.local"]).toMatch(/^Your cases are stored only on this phone\./);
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

/** Every .ts, .tsx and .js file under these folders (the app's own code). */
function sourceFiles(dirs: string[]): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(tsx?|js)$/.test(name)) out.push(path);
    }
  };
  dirs.forEach(walk);
  return out;
}

describe("removed strings", () => {
  // The small success panel on the Report screen was replaced by the page
  // /report/sent. Its strings that nothing uses any more are gone.
  const REMOVED = ["report.sent_saved"];

  it("are in neither dictionary", () => {
    for (const key of REMOVED) {
      expect(Object.keys(en), key).not.toContain(key);
      expect(Object.keys(yo), key).not.toContain(key);
    }
  });

  it("are not used anywhere in the app's code", () => {
    const files = sourceFiles(["app", "components", "lib", "public"]);
    expect(files.length).toBeGreaterThan(20);
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      for (const key of REMOVED) expect(text.includes(key), `${key} in ${file}`).toBe(false);
    }
  });

  it("the old success panel is gone from the Report screen", () => {
    const report = readFileSync("components/ReportView.tsx", "utf8");
    expect(report).not.toContain("report-sent");
    expect(report).not.toContain("report.sent_");
    expect(report).toContain('router.replace("/report/sent")');
  });
});
