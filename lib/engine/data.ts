// Typed access to the data files for the browser. The files are checked
// against the Zod schemas in tests/data.test.ts, so the browser bundle does
// not need to ship Zod.
import authoritiesJson from "@/data/authorities.json";
import registerJson from "@/data/register.json";
import type { AuthorityId } from "./index";
import type { Authorities, Authority, Register } from "./schema";

export const REGISTER = registerJson as unknown as Register;
export const AUTHORITIES = authoritiesJson as unknown as Authorities;

export function getAuthority(id: AuthorityId): Authority {
  const found = AUTHORITIES.authorities.find((a) => a.id === id);
  if (!found) throw new Error(`Unknown authority ${id}`);
  return found;
}
