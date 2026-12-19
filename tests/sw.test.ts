// The service worker caches the confirmation page too, under a new cache name,
// and deletes the old caches when it starts.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sw = readFileSync("public/sw.js", "utf8");

describe("public/sw.js", () => {
  it("has /report/sent in the app shell", () => {
    const shell = /const SHELL = (\[[^\]]*\]);/.exec(sw)?.[1];
    expect(JSON.parse(shell!)).toContain("/report/sent");
  });

  it("uses a new cache name, so old caches are replaced", () => {
    const name = /const CACHE = "([^"]+)";/.exec(sw)?.[1];
    expect(name).toBe("levycheck-v2");
  });

  it("deletes every cache but the current one when it activates", () => {
    expect(sw).toContain("keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))");
  });
});
