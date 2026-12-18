// Pure size maths for the browser photo helper (lib/image.ts).
import { describe, expect, it } from "vitest";
import { ImageError, targetSize } from "@/lib/image";

describe("targetSize", () => {
  it("scales the long side down to the maximum and keeps the aspect ratio", () => {
    expect(targetSize(4000, 3000)).toEqual({ width: 1280, height: 960 });
    expect(targetSize(3000, 4000)).toEqual({ width: 960, height: 1280 });
    expect(targetSize(4032, 1908, 1280)).toEqual({ width: 1280, height: 606 });
  });

  it("never upscales a small photo", () => {
    expect(targetSize(800, 600)).toEqual({ width: 800, height: 600 });
    expect(targetSize(1280, 1280)).toEqual({ width: 1280, height: 1280 });
  });

  it("honours a custom maximum and never returns 0 pixels", () => {
    expect(targetSize(2000, 1000, 500)).toEqual({ width: 500, height: 250 });
    expect(targetSize(10000, 1, 1280)).toEqual({ width: 1280, height: 1 });
    expect(targetSize(0, 0)).toEqual({ width: 1, height: 1 });
  });
});

describe("ImageError", () => {
  it("carries a typed code", () => {
    const err = new ImageError("too_large");
    expect(err).toBeInstanceOf(Error);
    expect(err.code).toBe("too_large");
  });
});
