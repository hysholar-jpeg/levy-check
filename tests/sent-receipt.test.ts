// The "sent receipt" (lib/sent-receipt.ts): what the confirmation page
// /report/sent shows after Send report. Kept in sessionStorage, with no free
// text and no contact details.
import { describe, expect, it } from "vitest";
import { buildPickDemand } from "@/lib/check-session";
import { evaluate } from "@/lib/engine";
import { REGISTER } from "@/lib/engine/data";
import {
  SENT_RECEIPT_KEY,
  createSentStore,
  makeSentReceipt,
  parseSentReceipt,
  serializeSentReceipt,
  type SentReceipt,
} from "@/lib/sent-receipt";

const KEYS = [
  "amount_ngn",
  "authority_id",
  "case_id",
  "demand_kind",
  "ref",
  "rule_id",
  "sent_at",
  "status",
  "to",
].sort();

const t04 = buildPickDemand({ demand_kind: "road_sticker", amount_ngn: 2000 });
const verdict = evaluate(t04, REGISTER);

const receipt: SentReceipt = {
  ref: "LC-261219-4F7K",
  sent_at: "2026-12-19T08:00:05.000Z",
  to: "inbox",
  authority_id: "A-OMBUD",
  status: "PROHIBITED",
  rule_id: "B-STICK",
  demand_kind: "road_sticker",
  amount_ngn: 2000,
  case_id: "case-1",
};

function fakeStorage(initial: Record<string, string> = {}) {
  const data: Record<string, string> = { ...initial };
  return {
    data,
    getItem: (k: string) => (Object.hasOwn(data, k) ? data[k] : null),
    setItem: (k: string, v: string) => {
      data[k] = String(v);
    },
  };
}

describe("makeSentReceipt", () => {
  it("keeps only the 9 receipt fields: no demand name, trade or contact details", () => {
    const session = {
      demand: t04,
      trade: "rider",
      demand_name: "Mr Bello 0803 123 4567",
      date_iso: "2026-12-19",
      created_at: "2026-12-19T07:59:00Z",
    };
    const made = makeSentReceipt({
      outcome: { kind: "sent", to: "inbox", authority_id: "A-OMBUD", ref: "LC-261219-4F7K" },
      authorityId: "A-OMBUD",
      verdict,
      demand: session.demand,
      caseId: "case-1",
      sentAt: new Date("2026-12-19T08:00:05Z"),
    });
    expect(made).toEqual(receipt);
    expect(Object.keys(made).sort()).toEqual(KEYS);
    const json = serializeSentReceipt(made);
    for (const bad of ["Bello", "0803", "rider", "@"]) expect(json).not.toContain(bad);
  });

  it("keeps a null ref, a null case id and an unknown amount", () => {
    const noAmount = buildPickDemand({ demand_kind: "road_sticker", amount_ngn: null });
    const made = makeSentReceipt({
      outcome: { kind: "sent", to: "office", authority_id: null, ref: null },
      authorityId: "A-KWIRS",
      verdict: evaluate(noAmount, REGISTER),
      demand: noAmount,
      caseId: null,
      sentAt: new Date("2026-12-19T08:00:05Z"),
    });
    expect(made.ref).toBeNull();
    expect(made.case_id).toBeNull();
    expect(made.amount_ngn).toBeNull();
    expect(made.to).toBe("office");
    expect(made.authority_id).toBe("A-KWIRS");
  });
});

describe("parseSentReceipt", () => {
  it("round trips through serializeSentReceipt", () => {
    expect(parseSentReceipt(serializeSentReceipt(receipt))).toEqual(receipt);
    const nulls = { ...receipt, ref: null, rule_id: null, demand_kind: null, amount_ngn: null, case_id: null };
    expect(parseSentReceipt(serializeSentReceipt(nulls))).toEqual(nulls);
  });

  it("drops any extra keys, such as a typed demand name", () => {
    const raw = JSON.stringify({ ...receipt, demand_name: "Mr Bello", phone: "0803" });
    const parsed = parseSentReceipt(raw)!;
    expect(Object.keys(parsed).sort()).toEqual(KEYS);
    expect(JSON.stringify(parsed)).not.toContain("Bello");
  });

  it("is null for nothing, bad JSON or the wrong shape", () => {
    for (const raw of [null, "", "{not json", "null", "42", '"x"', "[]", "{}"]) {
      expect(parseSentReceipt(raw), String(raw)).toBeNull();
    }
  });

  it("is null when any field has the wrong type or value", () => {
    const bad: Record<string, unknown>[] = [
      { ref: "LC-261219-0000" },
      { ref: 42 },
      { ref: undefined },
      { sent_at: "yesterday" },
      { sent_at: 1766131205000 },
      { sent_at: null },
      { to: "someone@example.com" },
      { to: null },
      { authority_id: "A-NOPE" },
      { authority_id: null },
      { status: "APPROVED" },
      { status: "UNSURE" },
      { status: "LEGAL" },
      { rule_id: 7 },
      { demand_kind: "bribe" },
      { amount_ngn: "2000" },
      { amount_ngn: -1 },
      { case_id: 5 },
    ];
    for (const change of bad) {
      const value = { ...receipt, ...change };
      for (const [k, v] of Object.entries(change)) if (v === undefined) delete (value as Record<string, unknown>)[k];
      expect(parseSentReceipt(JSON.stringify(value)), JSON.stringify(change)).toBeNull();
    }
  });
});

describe("createSentStore", () => {
  it("saves under levycheck.sent and loads the same receipt", () => {
    const storage = fakeStorage();
    const store = createSentStore(() => storage);
    expect(store.load()).toBeNull();
    store.save(receipt);
    expect(SENT_RECEIPT_KEY).toBe("levycheck.sent");
    expect(JSON.parse(storage.data[SENT_RECEIPT_KEY])).toEqual(receipt);
    expect(store.load()).toEqual(receipt);
    // The same object while nothing changes (for useSyncExternalStore).
    expect(store.load()).toBe(store.load());
  });

  it("gives null for a damaged saved value", () => {
    const store = createSentStore(() => fakeStorage({ [SENT_RECEIPT_KEY]: "{broken" }));
    expect(store.load()).toBeNull();
  });

  it("tells subscribers when a new receipt is saved, until they unsubscribe", () => {
    const store = createSentStore(() => fakeStorage());
    let calls = 0;
    const stop = store.subscribe(() => {
      calls++;
    });
    store.save(receipt);
    expect(calls).toBe(1);
    const second = { ...receipt, ref: "LC-261219-ABCD", sent_at: "2026-12-19T09:00:00.000Z" };
    store.save(second);
    expect(calls).toBe(2);
    expect(store.load()).toEqual(second);
    stop();
    store.save(receipt);
    expect(calls).toBe(2);
  });

  it("keeps the receipt in memory when storage is blocked", () => {
    const store = createSentStore(() => {
      throw new Error("blocked");
    });
    store.save(receipt);
    expect(store.load()).toEqual(receipt);
  });
});
