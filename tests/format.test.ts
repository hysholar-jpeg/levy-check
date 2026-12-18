import { describe, expect, it } from "vitest";
import { formatNaira } from "@/lib/format";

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
