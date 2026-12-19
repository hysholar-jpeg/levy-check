import { describe, expect, it } from "vitest";
import { formatDay, formatDateTime, formatNaira } from "@/lib/format";

describe("formatNaira", () => {
  it("writes N and digits with thousands separators (no naira glyph)", () => {
    expect(formatNaira(0)).toBe("N0");
    expect(formatNaira(200)).toBe("N200");
    expect(formatNaira(1500)).toBe("N1,500");
    expect(formatNaira(1000000)).toBe("N1,000,000");
  });

  it("keeps kobo only when there is some", () => {
    expect(formatNaira(1500.5)).toBe("N1,500.50");
  });
});

describe("formatDateTime", () => {
  it("writes day/month/year and 24-hour time on the phone's clock: numbers only, same in English and Yoruba", () => {
    // Built from local parts, so the test passes in any time zone.
    expect(formatDateTime(new Date(2026, 11, 19, 9, 5))).toBe("19/12/2026, 09:05");
    expect(formatDateTime(new Date(2027, 0, 1, 23, 59))).toBe("01/01/2027, 23:59");
    expect(formatDateTime(new Date(2026, 11, 19, 9, 5))).not.toMatch(/[A-Za-z]/);
  });
});

describe("formatDay", () => {
  it("writes a YYYY-MM-DD day as day/month/year", () => {
    expect(formatDay("2026-12-26")).toBe("26/12/2026");
    expect(formatDay("2027-01-04")).toBe("04/01/2027");
  });

  it("leaves anything else as it is", () => {
    expect(formatDay("soon")).toBe("soon");
  });
});
