import { describe, expect, it } from "vitest";
import register from "@/data/register.json";
import authorities from "@/data/authorities.json";
import { Authorities, Register } from "@/lib/engine/schema";

describe("data files", () => {
  it("register.json matches the BRIEF 6.1 schema and has a version", () => {
    const parsed = Register.parse(register);
    expect(parsed.version).not.toBe("");
  });

  it("authorities.json matches the BRIEF 6.3 schema and has a version", () => {
    const parsed = Authorities.parse(authorities);
    expect(parsed.version).not.toBe("");
  });

  it("rejects a contact detail that has no verify flag", () => {
    const bad = {
      version: "x",
      last_checked: null,
      authorities: [
        {
          id: "A-TEST",
          name_en: "n",
          name_yo: "n",
          handles_en: "h",
          handles_yo: "h",
          contacts: {
            website: { value: null, source: null },
            phone: { value: null, verify: true, source: null },
            email: { value: null, verify: true, source: null },
            address: { value: null, verify: true, source: null },
            portal: { value: null, verify: true, source: null },
          },
          note_en: null,
          note_yo: null,
        },
      ],
    };
    expect(Authorities.safeParse(bad).success).toBe(false);
  });
});

describe("seed data (BRIEF 6.2 and 6.3)", () => {
  it("authorities.json has the five offices used by the routing table", () => {
    const parsed = Authorities.parse(authorities);
    expect(parsed.authorities.map((a) => a.id).sort()).toEqual(
      ["A-KWIRS", "A-LG", "A-OMBUD", "A-PCC", "A-POLICE"].sort(),
    );
  });

  it("every contact value is flagged for verification (none confirmed yet)", () => {
    const parsed = Authorities.parse(authorities);
    for (const a of parsed.authorities) {
      for (const [kind, c] of Object.entries(a.contacts)) {
        expect(c.verify, `${a.id}.${kind}`).toBe(true);
      }
    }
  });

  it("no phone number, Tax Ombud or PCC contact is filled in (none are in the BRIEF)", () => {
    const parsed = Authorities.parse(authorities);
    for (const a of parsed.authorities) {
      expect(a.contacts.phone.value, a.id).toBeNull();
      if (a.id !== "A-KWIRS") {
        for (const c of Object.values(a.contacts)) expect(c.value, a.id).toBeNull();
      }
    }
  });

  it("both files carry a real last_checked date", () => {
    expect(Register.parse(register).last_checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Authorities.parse(authorities).last_checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
