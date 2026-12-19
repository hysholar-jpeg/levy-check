// Reference numbers for sent reports (lib/report-ref.ts): LC-YYMMDD-XXXX.
import { describe, expect, it } from "vitest";
import { REF_ALPHABET, REF_PATTERN, isReportRef, makeReportRef } from "@/lib/report-ref";

const BROWSER_PATTERN = /^LC-\d{6}-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/;

describe("REF_ALPHABET", () => {
  it("has 31 characters, none of them 0, O, 1, I or L, and no repeats", () => {
    expect(REF_ALPHABET).toBe("23456789ABCDEFGHJKMNPQRSTUVWXYZ");
    expect(REF_ALPHABET).toHaveLength(31);
    expect(new Set(REF_ALPHABET).size).toBe(31);
    for (const bad of ["0", "O", "1", "I", "L"]) expect(REF_ALPHABET).not.toContain(bad);
  });
});

describe("makeReportRef", () => {
  it("is LC-YYMMDD-XXXX with the UTC send date", () => {
    const ref = makeReportRef(new Date("2026-12-19T08:00:00Z"));
    expect(ref).toMatch(BROWSER_PATTERN);
    expect(ref.slice(0, 10)).toBe("LC-261219-");
  });

  it("uses the UTC date, not the local one, across a day, month and year end", () => {
    // 23:30 UTC on 31 December is already 1 January in Lagos (UTC+1): still 261231.
    expect(makeReportRef(new Date("2026-12-31T23:30:00Z")).slice(0, 10)).toBe("LC-261231-");
    expect(makeReportRef(new Date("2027-01-01T00:00:00Z")).slice(0, 10)).toBe("LC-270101-");
    expect(makeReportRef(new Date("2030-03-05T12:00:00Z")).slice(0, 10)).toBe("LC-300305-");
  });

  it("always matches the format and uses only the alphabet, over many runs", () => {
    const now = new Date("2026-12-19T08:00:00Z");
    const seen = new Set<string>();
    const refs = new Set<string>();
    for (let i = 0; i < 5000; i++) {
      const ref = makeReportRef(now);
      expect(ref).toMatch(BROWSER_PATTERN);
      expect(ref).toMatch(REF_PATTERN);
      for (const ch of ref.slice(-4)) seen.add(ch);
      refs.add(ref);
    }
    // Every character of the alphabet turns up, and nothing else.
    expect([...seen].sort().join("")).toBe([...REF_ALPHABET].sort().join(""));
    // 31^4 = 923,521 codes a day: 5,000 refs are almost all different.
    expect(refs.size).toBeGreaterThan(4900);
  });

  it("takes its 4 characters from the random bytes, skipping bytes that would bias the pick", () => {
    // 248 = 31 * 8: bytes 248 to 255 are thrown away, so every character is equally likely.
    const bytes = [255, 248, 0, 30, 31, 247];
    const random = (n: number) => {
      const out = new Uint8Array(n);
      for (let i = 0; i < n; i++) out[i] = bytes.shift() ?? 0;
      return out;
    };
    // 0 -> "2", 30 -> "Z", 31 -> "2" (31 mod 31), 247 -> "Z" (247 mod 31 = 30)
    expect(makeReportRef(new Date("2026-12-19T00:00:00Z"), random)).toBe("LC-261219-2Z2Z");
  });

  it("throws for a date that is not a date", () => {
    expect(() => makeReportRef(new Date("soon"))).toThrow();
  });
});

describe("isReportRef", () => {
  it("is true only for the exact format", () => {
    expect(isReportRef("LC-261219-4F7K")).toBe(true);
    expect(isReportRef("LC-261219-ZZZZ")).toBe(true);
    for (const bad of [
      "LC-261219-4F7",
      "LC-261219-4F7KK",
      "lc-261219-4F7K",
      "LC-261219-4f7k",
      "LC-26121-4F7K",
      "LC-261219-0F7K",
      "LC-261219-OF7K",
      "LC-261219-1F7K",
      "LC-261219-IF7K",
      "LC-261219-LF7K",
      " LC-261219-4F7K",
      "LC-261219-4F7K\n",
      "LC-261219-4F7K x",
      "",
    ]) {
      expect(isReportRef(bad), JSON.stringify(bad)).toBe(false);
    }
    for (const notString of [null, undefined, 42, {}, ["LC-261219-4F7K"]]) {
      expect(isReportRef(notString)).toBe(false);
    }
  });
});
