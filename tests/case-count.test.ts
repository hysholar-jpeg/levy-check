// Saved-case count for the home screen's My Cases link (lib/case-count.ts).
import { describe, expect, it, vi } from "vitest";
import { CASES_KEY, type Case, type StorageLike } from "@/lib/cases";
import { countCases, subscribeToCases } from "@/lib/case-count";

function fakeStorage(initial: Record<string, string> = {}): StorageLike {
  const data = { ...initial };
  return {
    getItem: (k) => (Object.hasOwn(data, k) ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v);
    },
  };
}

function storedCase(id: string): Case {
  return {
    id,
    created_at: "2026-12-18T10:00:00.000Z",
    status: "NOT_ON_LIST",
    rule_id: null,
    rule_name_en: null,
    rule_name_yo: null,
    demand_name: "Security levy",
    amount_ngn: 500,
    authority_ids: ["A-KWIRS"],
    drafts: { en: { subject: "S", body: "B" }, yo: { subject: "S", body: "B" } },
    follow_up_date: "2026-12-25",
    escalated_at: null,
  };
}

function storageEvent(key: string | null) {
  return Object.assign(new Event("storage"), { key });
}

describe("countCases", () => {
  it("is 0 when there is no storage or nothing saved", () => {
    expect(countCases(null)).toBe(0);
    expect(countCases(fakeStorage())).toBe(0);
  });

  it("counts the saved cases", () => {
    const storage = fakeStorage({
      [CASES_KEY]: JSON.stringify([storedCase("a"), storedCase("b")]),
    });
    expect(countCases(storage)).toBe(2);
  });

  it("skips damaged entries, like My Cases does", () => {
    const storage = fakeStorage({
      [CASES_KEY]: JSON.stringify([storedCase("a"), { id: "broken" }, "x"]),
    });
    expect(countCases(storage)).toBe(1);
  });

  it("is 0 for corrupt storage", () => {
    expect(countCases(fakeStorage({ [CASES_KEY]: "{not json" }))).toBe(0);
    expect(countCases(fakeStorage({ [CASES_KEY]: '{"a":1}' }))).toBe(0);
  });

  it("is 0 when reading storage throws (some private modes)", () => {
    const blocked: StorageLike = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {},
    };
    expect(countCases(blocked)).toBe(0);
  });
});

describe("subscribeToCases", () => {
  it("calls back when another tab changes the saved cases or clears storage", () => {
    const target = new EventTarget();
    const onChange = vi.fn();
    subscribeToCases(target, onChange);
    target.dispatchEvent(storageEvent(CASES_KEY));
    target.dispatchEvent(storageEvent(null));
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("ignores changes to other keys, such as the language", () => {
    const target = new EventTarget();
    const onChange = vi.fn();
    subscribeToCases(target, onChange);
    target.dispatchEvent(storageEvent("levycheck.lang"));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("stops calling back after unsubscribe", () => {
    const target = new EventTarget();
    const onChange = vi.fn();
    const unsubscribe = subscribeToCases(target, onChange);
    unsubscribe();
    target.dispatchEvent(storageEvent(CASES_KEY));
    expect(onChange).not.toHaveBeenCalled();
  });
});
