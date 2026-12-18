// My Cases in localStorage (lib/cases.ts), with a fake storage.
import { describe, expect, it } from "vitest";
import {
  CASES_KEY,
  caseFieldsFromVerdict,
  defaultFollowUp,
  deleteCase,
  listCases,
  saveCase,
  updateCase,
  type NewCase,
  type StorageLike,
} from "@/lib/cases";
import { evaluate } from "@/lib/engine";
import { REGISTER } from "@/lib/engine/data";

function fakeStorage(initial: Record<string, string> = {}): StorageLike & {
  data: Record<string, string>;
} {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (Object.hasOwn(data, k) ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v);
    },
  };
}

const verdict = evaluate(
  {
    demand_kind: "road_sticker",
    amount_ngn: 2000,
    frequency: null,
    collector_type: "union_association",
    place_type: null,
    receipt: "no",
    lga: null,
    source: "pick",
    confidence: 1,
    missing_fields: [],
  },
  REGISTER,
);

const input: NewCase = {
  ...caseFieldsFromVerdict(verdict),
  demand_name: "Road sticker",
  amount_ngn: 2000,
  drafts: {
    en: { subject: "S", body: "B [your name] [your phone number]" },
    yo: { subject: "S yo", body: "B yo [your name] [your phone number]" },
  },
};

describe("defaultFollowUp", () => {
  it("is 7 days later, across month and year ends", () => {
    expect(defaultFollowUp("2026-12-18")).toBe("2026-12-25");
    expect(defaultFollowUp("2026-12-28T23:30:00.000Z")).toBe("2027-01-04");
    expect(defaultFollowUp("2028-02-25")).toBe("2028-03-03");
  });

  it("throws on a value that is not a date", () => {
    expect(() => defaultFollowUp("soon")).toThrow();
  });
});

describe("cases in storage", () => {
  it("saves a case with an id, a created time and a follow-up date 7 days later", () => {
    const storage = fakeStorage();
    const saved = saveCase(input, storage, new Date("2026-12-18T10:00:00Z"))!;
    expect(saved.id).toBeTruthy();
    expect(saved.created_at).toBe("2026-12-18T10:00:00.000Z");
    expect(saved.follow_up_date).toBe("2026-12-25");
    expect(saved.escalated_at).toBeNull();
    expect(saved.status).toBe("PROHIBITED");
    expect(saved.rule_id).toBe("B-STICK");
    expect(saved.authority_ids).toEqual(["A-OMBUD", "A-POLICE", "A-KWIRS"]);
    expect(listCases(storage)).toEqual([saved]);
    expect(JSON.parse(storage.data[CASES_KEY])).toHaveLength(1);
  });

  it("lists newest first, updates and deletes", () => {
    const storage = fakeStorage();
    const a = saveCase(input, storage, new Date("2026-12-01T00:00:00Z"))!;
    const b = saveCase({ ...input, follow_up_date: "2027-01-01" }, storage, new Date("2026-12-10T00:00:00Z"))!;
    expect(b.follow_up_date).toBe("2027-01-01");
    expect(listCases(storage).map((c) => c.id)).toEqual([b.id, a.id]);

    const updated = updateCase(a.id, { escalated_at: "2026-12-09T08:00:00.000Z" }, storage)!;
    expect(updated.escalated_at).toBe("2026-12-09T08:00:00.000Z");
    expect(updated.created_at).toBe(a.created_at);
    expect(listCases(storage).find((c) => c.id === a.id)?.escalated_at).toBe(
      "2026-12-09T08:00:00.000Z",
    );
    expect(updateCase("missing", { escalated_at: null }, storage)).toBeNull();

    expect(deleteCase(a.id, storage)).toBe(true);
    expect(deleteCase(a.id, storage)).toBe(false);
    expect(listCases(storage).map((c) => c.id)).toEqual([b.id]);
  });

  it("survives corrupt or unexpected storage", () => {
    expect(listCases(fakeStorage({ [CASES_KEY]: "{not json" }))).toEqual([]);
    expect(listCases(fakeStorage({ [CASES_KEY]: '{"a":1}' }))).toEqual([]);
    expect(listCases(fakeStorage({ [CASES_KEY]: "null" }))).toEqual([]);

    const storage = fakeStorage({ [CASES_KEY]: "{not json" });
    const saved = saveCase(input, storage)!;
    expect(listCases(storage)).toEqual([saved]);
  });

  it("skips damaged entries and keeps good ones", () => {
    const storage = fakeStorage();
    const good = saveCase(input, storage)!;
    const raw = JSON.parse(storage.data[CASES_KEY]);
    raw.push({ id: "x", status: "LEGAL" }, 42, null);
    storage.data[CASES_KEY] = JSON.stringify(raw);
    expect(listCases(storage)).toEqual([good]);
  });

  it("does nothing without storage (server render)", () => {
    expect(listCases(null)).toEqual([]);
    expect(saveCase(input, null)).toBeNull();
    expect(updateCase("x", {}, null)).toBeNull();
    expect(deleteCase("x", null)).toBe(false);
  });

  it("stores no personal data fields", () => {
    const saved = saveCase(input, fakeStorage())!;
    expect(Object.keys(saved).sort()).toEqual(
      [
        "amount_ngn",
        "authority_ids",
        "created_at",
        "demand_name",
        "drafts",
        "escalated_at",
        "follow_up_date",
        "id",
        "rule_id",
        "rule_name_en",
        "rule_name_yo",
        "status",
      ].sort(),
    );
  });
});
