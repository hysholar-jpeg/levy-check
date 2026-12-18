import { describe, expect, it } from "vitest";
import { ContactDetail, RegisterRule } from "@/lib/engine/schema";

const levy = {
  id: "L-TEST",
  type: "levy",
  demand_kind: "daily_market_ticket",
  name_en: "n",
  name_yo: "n",
  explain_en: "e",
  explain_yo: "e",
  allowed_collectors: ["lg_official"],
  amount_ngn: 200,
  frequency: "per_day",
  how_to_pay_en: "Pay only against an official receipt or ticket.",
  how_to_pay_yo: "y",
  legal_basis: "b",
  source_title: "t",
  source_url: null,
  source_date: "2026-10-29",
  is_sample: true,
  verify: true,
};

const prohibition = {
  ...levy,
  id: "B-TEST",
  type: "prohibition",
  demand_kind: "road_sticker",
  allowed_collectors: [],
  amount_ngn: null,
  frequency: null,
  how_to_pay_en: null,
  how_to_pay_yo: null,
  is_sample: false,
};

const ok = (v: unknown) => RegisterRule.safeParse(v).success;

describe("RegisterRule source_date", () => {
  it("accepts a full date, a year-month and a year only (BRIEF 6.2 gives B-PIT as 2024)", () => {
    expect(ok({ ...levy, source_date: "2026-10-29" })).toBe(true);
    expect(ok({ ...levy, source_date: "2026-10" })).toBe(true);
    expect(ok({ ...levy, source_date: "2024" })).toBe(true);
    expect(ok({ ...levy, source_date: null })).toBe(true);
  });

  it("rejects dates that cannot exist", () => {
    expect(ok({ ...levy, source_date: "2026-13-01" })).toBe(false);
    expect(ok({ ...levy, source_date: "2026-02-30" })).toBe(false);
    expect(ok({ ...levy, source_date: "29 Oct 2026" })).toBe(false);
  });
});

describe("RegisterRule levy vs prohibition", () => {
  it("accepts a valid levy and a valid prohibition", () => {
    expect(ok(levy)).toBe(true);
    expect(ok(prohibition)).toBe(true);
  });

  it("a levy with no official amount is allowed (amount null)", () => {
    expect(ok({ ...levy, amount_ngn: null })).toBe(true);
  });

  it("a levy needs a frequency ('unknown' when not known) and how-to-pay text", () => {
    expect(ok({ ...levy, frequency: null })).toBe(false);
    expect(ok({ ...levy, frequency: "unknown" })).toBe(true);
    expect(ok({ ...levy, how_to_pay_en: null })).toBe(false);
    expect(ok({ ...levy, how_to_pay_yo: null })).toBe(false);
  });

  it("a prohibition has no collectors, amount, frequency or how-to-pay (BRIEF 6.1: n/a)", () => {
    expect(ok({ ...prohibition, allowed_collectors: ["kwirs_official"] })).toBe(false);
    expect(ok({ ...prohibition, amount_ngn: 999 })).toBe(false);
    expect(ok({ ...prohibition, frequency: "per_day" })).toBe(false);
    expect(ok({ ...prohibition, how_to_pay_en: "pay here" })).toBe(false);
  });
});

describe("ContactDetail (unknown means null plus verify: true)", () => {
  const okC = (v: unknown) => ContactDetail.safeParse(v).success;

  it("rejects an unknown value that is not flagged for verification", () => {
    expect(okC({ value: null, verify: false, source: null })).toBe(false);
    expect(okC({ value: null, verify: true, source: null })).toBe(true);
  });

  it("a known value must name its source", () => {
    expect(okC({ value: "helpdesk@example.test", verify: true, source: null })).toBe(false);
    expect(okC({ value: "helpdesk@example.test", verify: true, source: "Directory listing" })).toBe(true);
  });
});
