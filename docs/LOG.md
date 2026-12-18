# Build log

Draft entries written by the agent from what actually happened. The human reviews and edits them. Times are UTC (WAT is UTC+1).

## 12:17 to 12:22 UTC, Phase 0: scaffold the project, home page with EN/YO toggle
Prompt: the human attached `LevyCheck_Build_Pack.md` (the BRIEF) and `AGENTS.md` with no message text. Before that they had typed only "levycheck". The agent followed Message 1 and the Phase 0 prompt inside the BRIEF.
What the agent did:
- Scaffolded with `create-next-app` (Next.js 16.5.3, React 19.3, TypeScript strict, Tailwind 4, ESLint). Added Zod 4 and Vitest 5. The template ships with Cache Components and Partial Prefetching on; kept as generated.
- Added `docs/BRIEF.md`, merged the project `AGENTS.md` with the block Next.js writes into it, and added `CLAUDE.md`, which imports `AGENTS.md`.
- `lib/engine/schema.ts`: controlled vocabulary (BRIEF 4.2) and Zod schemas for `data/register.json` (6.1) and `data/authorities.json` (6.3). Both data files are empty (`rules: []`, `authorities: []`) with a `version` and `last_checked`.
- `lib/ai.ts`: `generateJSON({ system, user, image, schema })`, server only (`import "server-only"`). AI is off unless `AI_DISABLED` is `false`. No provider is implemented yet, so every call throws a clear "AI unavailable" error. Schema validation, one retry and a 20 second timeout are in the adapter and tested with a fake provider.
- i18n: `en.json`, `yo.json`, a `translate`/`t(key, vars)` helper, the language saved in localStorage, a toggle in a top bar on every screen.
- Home page: name, tagline, sample-data banner. System font, BRIEF colours.
How I tested it: `npm test` (18 tests), `npm run lint`, `npx tsc --noEmit`, `npm run build`, all passing. Headless Chromium at 375px against `npm run dev`: the toggle switches the tagline, banner and `<html lang>`; Yoruba is kept after reload; buttons and links are 48px tall; text is 16px or more; no horizontal scroll; no console errors.
What was wrong: `npm install -D vitest` failed because Vitest 5 needs `@types/node` 22 or later and the template pins 20. Fixed by installing `@types/node@22`, which matches the Node 22 runtime here.
Commits: 0fe2877, 01c9c44, e16cebe, 304622a, 140dc38.

## 12:22 to 12:38 UTC, Phase 0: independent review and fixes
Prompt: none from the human. The agent ran a review workflow on its own work: two reviewer agents (spec compliance; code and runtime QA against the production build) and a third agent that tried to refute each finding.
Result: 20 findings. The verifier rejected 4 (deploy steps belong in the chat reply; "once (per animal)" is Phase 1 data; the Yoruba review raised no defect; retry rules match the BRIEF wording) and marked 2 as later-phase work. The real Phase 0 findings, and what was done:
- Schema accepted impossible dates (2026-02-30) and rejected a year-only source date, which BRIEF 6.2 gives for B-PIT ("2024"). Now `source_date` takes YYYY, YYYY-MM or YYYY-MM-DD and must be a real date.
- Schema let a prohibition carry collectors, an amount or a frequency, and let a levy have no frequency or no how-to-pay text. Now levy and prohibition are separate schemas.
- A contact detail with `value: null` and `verify: false` passed, which breaks hard rule 2. Now rejected, and a known value must name its source.
- AI adapter bugs found by probing: a real timeout could be reported as `provider_error`; `AI_PROVIDER=constructor` counted as a provider and crashed with a TypeError; a valid JSON answer containing a ``` fence, or a fence tagged `JSON`, was rejected. All fixed.
- The language store had no automated test. It was moved to `lib/i18n/store.ts` (pure, window passed in) with 6 tests.
- Teal focus outline on the navy top bar was 2.94:1 contrast (under 3:1). Now white in the top bar.
- Docs said AI is on only for "exactly" `false`, but the code accepts any letter case. Docs corrected.
- The sample banner lost the colon from BRIEF 4.1; the page description was English only; the LOG prompt line described a message the human had not typed. All fixed.
- `npx tsc --noEmit` failed on a fresh clone before `next build` (`LayoutProps` is a generated type). The layout now types `children` directly.
How I tested it: each schema and adapter fix was written as a failing test first, then made to pass (`tests/schema.test.ts`, new cases in `tests/ai.test.ts`, `tests/language-store.test.ts`). In a fresh clone: `npm ci`, `npx tsc --noEmit`, `npm test` (37 tests), `npm run lint`, `npm run build` all pass. Production server at 375px in headless Chromium: Yoruba kept after reload, `<html lang="yo">`, white focus outline in the top bar, banner reads "Sample data: …", no console errors or warnings.
Not yet done: deployed URL, test on a real phone (needs a GitHub repo and a Vercel project).
What I redirected or changed: (human to fill in)
Commits: 30a738d, c33dffc, 88a12b9, f742b1a.

## Phase 0: connect the GitHub repo and choose the brief
Prompt: the human asked which repo was connected, then "yes, connect hysholar-jpeg/levy-check and check it".
What the agent did: connected the repo. It held one commit (e386047, 14:43 UTC) with a different, earlier "starter" `AGENTS.md` and `docs/BRIEF.md`. That starter brief conflicted with the Build Pack: Phase 0 was inspection only, there was no seed register, the disclaimer was left unwritten, there were 3 outcomes instead of 6, and the phase order was different. The agent listed the differences and pushed nothing until the human decided.
Decision by the human: "Use the Build Pack", and keep the useful extra rules from the starter `AGENTS.md`.
What the agent changed: merged the GitHub history into the local repo with no force push, keeping the Build Pack `AGENTS.md` and `docs/BRIEF.md` (the starter versions stay in history at e386047). Added four rules from the starter `AGENTS.md`: step-by-step explanations, only verified reporting channels, stop and ask on conflicts, and honest results.
Commits: 77ba72a (merge), then the AGENTS.md and log commit.

## Decisions
- The Build Pack (`docs/BRIEF.md`) is the source of truth, chosen by the human over the earlier starter brief.
- Font: system sans-serif instead of Figtree, so the first page loads no font file on slow data (BRIEF 9 allows either).
- Data files in Phase 0 are empty but schema-checked, with `last_checked: null` because nothing has been checked yet. The nine rules, five offices and a real `last_checked` date come in Phase 1. From then on the UI must show the date.
- In `register.json`, the BRIEF's "n/a" for prohibitions is stored as `null` (amount, frequency, how to pay) and `[]` (collectors). A levy whose frequency is not known uses `"unknown"`.
- `source_date` is only as precise as the source: a year-only source is stored as "2024", never padded with an invented month and day.
- Each contact detail in `authorities.json` is `{ value, verify, source }`, so one office can have a confirmed email and an unconfirmed phone number.
- AI is off by default and stays off until a provider, model and key are named.
- The adapter retries once only when the answer fails the schema. A timeout or provider error goes straight to the fallback. The 20 second timeout applies to each attempt.
- Language names on the toggle are always written in their own language ("English", "Yorùbá").
- If localStorage is blocked, the toggle still works for the current visit but is not remembered.
- A user who chose Yoruba sees English until the page's script has loaded (about 3 seconds on a slow connection in a throttled test). Hiding the text until then would be worse on slow data, so this is accepted.
- The page description for link previews (WhatsApp, search) shows the tagline in English and Yoruba, because the server does not know the saved language.
- Folders for API routes, test fixtures, image and cases code are created in the phase that fills them (git does not keep empty folders).
- Yoruba strings were drafted by the AI agent and all need review by a Yoruba speaker (list below).

## Yoruba strings to review
| Key | English | Yoruba draft | Question for the reviewer |
|---|---|---|---|
| app.tagline | Know before you pay. | Mọ̀ kí o tó sanwó. | |
| nav.home | Levy Check home page | Ojú-ìwé àkọ́kọ́ Levy Check | |
| lang.label | Language | Èdè | |
| banner.sample_label | Sample data | Àpẹẹrẹ ìsọfúnni | Would "Ìsọfúnni àpẹẹrẹ" read more naturally? |
| banner.sample_text | Amounts are placeholders until the official list is loaded. | Àwọn iye owó tí a fi hàn jẹ́ àpẹẹrẹ lásán títí a ó fi gbé àkọsílẹ̀ ìjọba sí i. | Is "àkọsílẹ̀ ìjọba" clear for "the official list"? |
