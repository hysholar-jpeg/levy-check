// The distinct sources behind the register, for the About screen.
import type { Register } from "./engine/schema";

export interface RegisterSource {
  title: string;
  url: string | null;
  date: string | null;
}

/** One entry per distinct (title, url, date), in the order they first appear. */
export function registerSources(register: Pick<Register, "rules">): RegisterSource[] {
  const seen = new Set<string>();
  const out: RegisterSource[] = [];
  for (const rule of register.rules) {
    const source = { title: rule.source_title, url: rule.source_url, date: rule.source_date };
    const key = JSON.stringify(source);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(source);
  }
  return out;
}
