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

  it("keeps the reference number and send time of a sent report", () => {
    const storage = fakeStorage();
    const sent = saveCase(
      { ...input, report_ref: "LC-261219-4F7K", sent_at: "2026-12-19T08:00:05.000Z" },
      storage,
      new Date("2026-12-19T08:00:05Z"),
    )!;
    expect(sent.report_ref).toBe("LC-261219-4F7K");
    expect(sent.sent_at).toBe("2026-12-19T08:00:05.000Z");
    expect(listCases(storage)).toEqual([sent]);

    // A case saved first and sent later gets them with updateCase.
    const first = saveCase(input, storage, new Date("2026-12-19T07:00:00Z"))!;
    expect(first).not.toHaveProperty("report_ref");
    const updated = updateCase(
      first.id,
      { report_ref: "LC-261219-ABCD", sent_at: "2026-12-19T07:05:00.000Z" },
      storage,
    )!;
    expect(updated.report_ref).toBe("LC-261219-ABCD");
    expect(listCases(storage).find((c) => c.id === first.id)?.sent_at).toBe("2026-12-19T07:05:00.000Z");

    // Sent without a reference number (an older server): null is kept.
    const noRef = saveCase({ ...input, report_ref: null, sent_at: "2026-12-19T09:00:00.000Z" }, storage)!;
    expect(listCases(storage).find((c) => c.id === noRef.id)?.report_ref).toBeNull();
  });

  it("still loads cases saved before report_ref and sent_at existed", () => {
    const old = {
      id: "old-1",
      created_at: "2026-12-18T10:00:00.000Z",
      status: "PROHIBITED",
      rule_id: "B-STICK",
      rule_name_en: "Road sticker",
      rule_name_yo: "Sítíkà ọ̀nà",
      demand_name: null,
      amount_ngn: 2000,
      authority_ids: ["A-OMBUD"],
      drafts: { en: { subject: "S", body: "B" }, yo: { subject: "S", body: "B" } },
      follow_up_date: "2026-12-25",
      escalated_at: null,
    };
    const storage = fakeStorage({ [CASES_KEY]: JSON.stringify([old]) });
    expect(listCases(storage)).toEqual([old]);
    // And a new sent case is added next to it.
    saveCase({ ...input, report_ref: "LC-261219-4F7K", sent_at: "2026-12-19T08:00:00.000Z" }, storage);
    expect(listCases(storage)).toHaveLength(2);
    expect(listCases(storage).find((c) => c.id === "old-1")).toEqual(old);
  });

  it("skips a case whose report_ref or sent_at has the wrong type", () => {
    const storage = fakeStorage();
    const good = saveCase(input, storage)!;
    const raw = JSON.parse(storage.data[CASES_KEY]);
    raw.push({ ...good, id: "bad-ref", report_ref: 42 }, { ...good, id: "bad-time", sent_at: {} });
    storage.data[CASES_KEY] = JSON.stringify(raw);
    expect(listCases(storage).map((c) => c.id)).toEqual([good.id]);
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
    // A sent report adds only its reference number and send time.
    const sent = saveCase({ ...input, report_ref: "LC-261219-4F7K", sent_at: "2026-12-19T08:00:00.000Z" }, fakeStorage())!;
    expect(Object.keys(sent).filter((k) => !(k in saved)).sort()).toEqual(["report_ref", "sent_at"]);
  });
});
