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
