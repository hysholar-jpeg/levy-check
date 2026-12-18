# Build log

Draft entries written by the agent from what actually happened. The human reviews and edits them.

## 2026-12-18 Phase 0: scaffold the project, home page with EN/YO toggle
Prompt (short): BRIEF and AGENTS.md attached; do Phase 0 (scaffold per Plan A, folders and empty data files, `lib/ai.ts`, home page with name, tagline, EN/YO toggle and sample-data banner; make dev, test and build pass; commit; explain deploy).
What the agent did:
- Scaffolded with `create-next-app` (Next.js 16.5.3, React 19.3, TypeScript strict, Tailwind 4, ESLint). Added Zod 4 and Vitest 5. The template ships with Cache Components and Partial Prefetching switched on; kept as generated.
- Added `docs/BRIEF.md`, merged the project `AGENTS.md` with the block Next.js writes into it, and added `CLAUDE.md` that imports `AGENTS.md`.
- `lib/engine/schema.ts`: controlled vocabulary (BRIEF 4.2) and Zod schemas for `data/register.json` (6.1) and `data/authorities.json` (6.3). Both data files are empty (`rules: []`, `authorities: []`) with a `version` and `last_checked`.
- `lib/ai.ts`: `generateJSON({ system, user, image, schema })`, server only. AI is off unless `AI_DISABLED` is exactly `false`. No provider is implemented yet, so every call throws a clear "AI unavailable" error. Schema validation, one retry and a 20 second timeout are already in the adapter, tested with a fake provider.
- i18n: `en.json`, `yo.json`, a `translate`/`t(key, vars)` helper, language saved in localStorage, toggle in a top bar on every screen.
- Home page: name, tagline, sample-data banner. System font, BRIEF colours.
How I tested it:
- `npm test`: 18 tests pass (i18n key parity and placeholders, data files match the schemas, AI adapter disabled by default, missing config, unknown provider, retry, timeout, key never in error messages).
- `npm run lint`, `npx tsc --noEmit`, `npm run build`: pass.
- Headless Chromium at 375px against `npm run dev`: toggle switches tagline, banner and `<html lang>`; Yoruba is kept after reload; buttons and links are 48px tall; text 16px or more; no horizontal scroll; no console errors or warnings.
- Not yet tested on a real phone or a deployed URL (needs a repo and a Vercel project).
What was wrong:
- `npm install -D vitest` failed: Vitest 5 wants `@types/node` 22 or later and the template pins 20. Fixed by installing `@types/node@22`, which matches the Node 22 runtime here.
What I redirected or changed: (human to fill in)
Commit: (see git log, `phase-0: ...`)

## Decisions
- Font: system sans-serif instead of Figtree, so the first page loads no font file on slow data (BRIEF 9 allows either).
- Data files in Phase 0 are empty but schema-checked. The nine rules and five offices come in Phase 1.
- Each contact detail in `authorities.json` is `{ value, verify, source }`, so one office can have a confirmed email and an unconfirmed phone number.
- AI is off by default and stays off until a provider, model and key are named.
- Language names on the toggle are always written in their own language ("English", "Yorùbá").
- If localStorage is blocked, the toggle still works for the current visit but is not remembered.
- Yoruba strings were drafted by the AI agent and need review by a Yoruba speaker (all of them; see the uncertain list below).

## Yoruba strings to review
| Key | English | Yoruba draft |
|---|---|---|
| app.tagline | Know before you pay. | Mọ̀ kí o tó sanwó. |
| nav.home | Levy Check home page | Ojú-ìwé àkọ́kọ́ Levy Check |
| lang.label | Language | Èdè |
| banner.sample_label | Sample data | Àpẹẹrẹ ìsọfúnni |
| banner.sample_text | Amounts are placeholders until the official list is loaded. | Àwọn iye owó tí a fi hàn jẹ́ àpẹẹrẹ lásán títí a ó fi gbé àkọsílẹ̀ ìjọba sí i. |
