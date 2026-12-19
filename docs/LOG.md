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

## Phase 1: register and verdict engine
Prompt: "do all your work now without waiting for my approval i need everyting ready in 1 hour. give me a prompt for claude extension to the vercel work and supabase if needs". The human authorised building all remaining phases without stopping between them. The agent gave a Claude in Chrome prompt for the Vercel deploy, said Supabase is not needed (no accounts, no server storage), and started Phase 1.
What the agent did:
- `data/register.json`: the nine seed rules from BRIEF 6.2. SAMPLE amounts (200, 5,000, 500, 300) have `is_sample: true`; L-PROP and L-USER have no amount (`null`). Every rule has `verify: true`. Sources and URLs are only the ones listed in BRIEF section 16 (NBA Ilorin, Nairametrics, Ilorin.info). How-to-pay text says only "pay against an official receipt; channels to be confirmed".
- `data/authorities.json`: the five offices from BRIEF 6.3. Only KW-IRS has values (helpdesk email and address from a directory listing, the self-service portal), all with `verify: true` and a named source. Every other contact is `null` with `verify: true`.
- `tests/engine.test.ts` written first (T01 to T08, the engine parts of T09, T11, T12, T13, precedence rules, routing, citations, register checks). It failed because the engine did not exist.
- `lib/engine/index.ts`: `evaluate(demand, register)` with rules in BRIEF 5.2 order (low confidence or no demand kind, then prohibition, then levy match and amount/frequency comparison), the three flags, notes, next steps and the routing table in 5.4.
How I tested it: `npm test`: first run, 1 of 69 failed (with no missing fields listed, a low-confidence photo asked only "what for" and not "how much"); fixed, then 73 of 73 passed with the seed-data tests. `npx tsc --noEmit` and `npm run lint` pass.
Commits: 055430f, 050dae2.

## Phases 2, 3 and 4 (first wave): built by two agents in parallel
Prompt: none from the human beyond "do all your work now". The agent ran a workflow with two build agents, each in its own git worktree and branch, with written briefs: `wave1-ui` (Phase 2 screens) and `wave1-server` (the non-screen parts of Phases 3 and 4).
What the agents did:
- `wave1-ui`: the check-session hand-off (`lib/check-session.ts`, tested first), naira formatting, home buttons, the Pick flow at `/check` (one question per screen, progress dots, Back) and the result screen at `/result` (status banner with icon and text, why, source link, register version and date, SAMPLE badge, flags and notes, unsure questions, what to do now, report or how to pay, disclaimer). 116 new strings in English and Yoruba.
- `wave1-server`: Anthropic provider (`lib/providers/anthropic.ts`, plain fetch, tested with a mocked fetch only), A1 extraction schema and mapping (`lib/extract.ts`), `/api/extract` (size limits, rate limit, user text wrapped as data, 503 when AI is off), browser photo downscaling (`lib/image.ts`), template complaint and escalation drafts in English and Yoruba (`lib/complaint.ts`), `/api/complaint` (AI draft checked for length, placeholders and no invented contacts, else 503 so the template is used), My Cases storage (`lib/cases.ts`). Fixture tests for T09, T10, T11, T12, T13, T15, T16.
What went wrong and what the agent fixed:
- The UI agent found that importing the vocabulary from `lib/engine/schema.ts` put Zod (113 KB) into the `/check` and `/result` pages. It moved the arrays to `lib/engine/vocab.ts`; no browser page ships Zod now.
- The UI agent found that "Check another demand" reopened the Pick flow at step 4 with old answers (Next.js keeps visited pages alive). Fixed.
- The server agent added an optional `receipt_stated` field to the A1 schema, because the BRIEF's schema has no receipt field but T11 needs "dem no give me receipt" to give the no_receipt flag.
- On merge, the two agents' English and Yoruba files conflicted (both added keys at the same place). The agent merged them key by key; no key had two different values.
- The two agents had used different codes for riders and drivers (`rider` vs `keke_okada_rider`). The agent aligned the complaint code with the Pick flow.
How it was tested: each agent ran `npm test`, lint, typecheck and build in its own branch (91 and 126 tests). The UI agent drove T01, T02, T04, T07 and T08 through the real screens at 375px in headless Chromium, checked the Yoruba switch, 48px targets, 16px text and no horizontal scroll. After the merge on `main`: 144 tests, lint, typecheck and build pass.
Not tested: the Anthropic provider against the real API (no key in this session); photo downscaling in a real browser.
Commits: wave1-ui 98810d7 to 870b204; wave1-server 6a35e5e to d2f3e16; merge and fixes up to c81d312.

## Phases 3, 4 and 5 (second wave): scan, report, My Cases, About, offline
Prompt: none from the human beyond "do all your work now". The agent ran a second workflow with two build agents in their own worktrees: `wave2-scan` (the `/scan` screen for photo and text, the About and trust screen) and `wave2-report` (the `/report` screen, My Cases). The agent built the service worker itself on `main`.
What happened:
- `/scan`: the photo is shrunk and re-encoded in the browser, sent once, and never stored. The model's reading is shown for the user to check and edit before the verdict; the verdict still comes from `evaluate()`. Offline, the screen says "This needs internet." and links to the questions.
- `/report`: offices in order with only verified contact details (unknown ones say "Check the official website for current contact details"), template drafts in English and Yoruba with Copy, WhatsApp and Email, and Save to My Cases. `/cases`: saved checks on this phone only, a follow-up date (default 7 days), and an escalation message to the Tax Ombud.
- `/about`: what Levy Check is and is not, how a verdict is decided, what data is kept (none on the server), register version, date and sources. The "Report an error in our list" link is hidden until the human gives an email address (`lib/config.ts`, `REPORT_ERROR_EMAIL = null`).
- Service worker (`public/sw.js`): caches the app pages and their files so the Pick path works offline. First version hung at "installing" because unread 404 responses held connections open; fixed by reading every response, a 5 second timeout per file, and `skipWaiting`. After the fix it activated in about 1 second and T14 passed in headless Chromium (offline T01 gives APPROVED, L-DT, and survives an offline reload).
- On merge, `en.json` and `yo.json` conflicted again; merged key by key, no key had two different values.
- With AI off, the Report screen called `/api/complaint` and `/scan` called `/api/extract`, and both answered 503, which shows as red errors in the browser console. Fix: a small `/api/ai-status` route answers only `{ "available": true or false }`; the screens skip AI calls when it is false, and `/scan` shows "not available, answer a few questions" straight away. Tested first (8 new tests), then checked in the browser: no console errors.
How it was tested: the scan agent: 153 tests and 29 of 30 browser checks (the one failure was a missing `/cases` page, fixed by the merge). The report agent: 157 tests and 38 of 38 browser checks. After both merges on `main`: 166 tests, then 174 with the AI-status tests; lint, typecheck and build pass.
Commits: wave2-scan 25efe06 to 236d813; wave2-report acea514; merges 6af0c0a, d8536c7; service worker c81d312, 01a2a4b; AI status 3bf5e4b.

## Phase 6: test pass T01 to T16
Prompt: none beyond "do all your work now".
What the agent did: wrote one browser script that drives the real screens on a production build (`next start`) in headless Chromium at 375px with AI off, for T01 to T08, T14, T15 and T16, plus a Yoruba check of the T13 result screen. T09 to T13 need a live model, so only their engine and route parts are tested (unit tests with fixed or fake model answers).
What went wrong and what the agent fixed:
- T16 failed: the drafts named the rule and its source but not the rule id "B-STICK". Test changed first (it failed), then the drafts now say "Rule B-STICK." / "Ìlànà B-STICK.". That pushed the Yoruba escalation message to 181 words (limit 180), so the source title is now the last thing dropped when a message is too long; the rule id stays so the office can look it up.
- Two checks in the agent's own script were wrong, not the app: it expected an office code `A-LGREV` (the real code is `A-LG`), and its phone-number pattern matched the date "2026-12-18". Fixed in the script.
Result: all 11 browser cases pass; 174 unit tests pass; no console errors; no horizontal scroll or touch target under 48px on /, /check, /scan, /about, /cases. The table is in the README.
Not tested: photo and text reading with a real model (no key in this session); any case on a real phone or on mobile data. These are for the human.
Commits: ee1e7b9 and the README and log commit after it.

## Phase 8: go live with AI on, fix the phone photo button, add English voice input
Prompt (short): deploy the repo to Vercel; turn AI on; "it only brings camera mode on phone and no import from media"; "add a voice note input that understands English, Yoruba and pidgin"; then "Just use only English speech to text. Implement the easiest one with no or little external reliance."
What the agent did: a second Claude session, working in the human's Chrome, deployed the repo to Vercel (project `levy-check`, auto-deploys from `main`). The human added the AI key in Vercel themselves; the agent never saw it. The agent then ran T11, T12, T13 and the Report screen live with AI on, fixed the photo button, and built the English voice input (decision below).
How I tested it: on https://levy-check.vercel.app in desktop Chrome. T11 (Pidgin text): Different amount, Rule L-DT, no-receipt flag. T12 (injection): Not allowed, Rule B-STICK, the instruction ignored. T13 (a Yoruba sentence about a shop fee): Different amount against the sample N5,000 per year, Rule L-SHOP, the whole result screen in Yoruba. Report screen: the English draft was marked "Drafted with AI", cited B-STICK and had the name and phone placeholders; the Yoruba draft was marked "Drafted from our template". Voice input: 248 unit tests, lint and a production build pass; 35 browser checks with a fake recognizer (unsupported browser, listening, errors, language fallback, leaving the screen while listening, Yoruba labels, the 2,000-character cap); then the live site, with a fake recognizer, through "Read my message" to the review screen.
What was wrong: on a real phone the photo button only opened the camera. The file input had `capture="environment"`, which forces the camera. Removing that one attribute lets people choose a photo from the gallery or files.
What I redirected or changed: the human asked for voice in English, Yoruba and Pidgin. The agent reported that mixed English-Yoruba speech is unreliable in every speech-to-text system it found, so the human narrowed it to English only, with no server code.
Photo reading, checked on 19 Dec: the human ran six generated sample photos on the live site (clear tickets at N200, N1,000 and N300; a blurry ticket; a plant; a ticket with an instruction printed on it) and all behaved as expected, so T09 and T10 pass. Not tested: photographs of real tickets (glare, creases, handwriting); the microphone with a real voice on a phone; any case on a real phone.
Commits: 2ce2e86 (photo button); f00b5e4, 8975d2f, f158c86, 7e03661, 638edb6, d7dc1b7, 969b7d8 and 64197fb (voice input and its docs).

## Phase 8b (human request): two-question check and one-tap Send report
Prompts (the human's words, shortened): "Those questions are much, for people that are not really educated, and because of timing." "When they want to report, I like that the content is already drafted. I just want them to click Report and the information goes right to the ministry ... the user just needs to know that the report has been sent." Then: "ITS BREVO THAT I WANT TO USE." And: hand anything the human must do as a bold "Prompt for Claude extension".
What the agent did: two workflows, each with build agents in their own worktrees and an adversarial reviewer per branch, plus a researcher for official contact emails.
- Round 1: `/check` became two steps (what for, how much, with "I don't know the amount"). Who asked, how often, receipt, place, LGA and trade are no longer asked; the demand sends them as unknown (`null`). Send report: a big button on `/report`, a preview of the exact email, `/api/report` that re-runs the engine on the server, never trusts text or a recipient from the phone, sends only Different amount / Not on our list / Not allowed, rate-limits, and logs nothing.
- Reviewers found: free text typed by the user (up to 80 characters, including phone numbers, names, links and new lines) reached the email; the screen first showed the old layout and then switched, which repeated AI calls and allowed one report to be saved twice; the provider was Resend, not Brevo; privacy text still said "Nothing is sent to us"; the anonymous email still offered a photo; the Yoruba part was sent without review; returning to `/check` could reopen step 2 with an old, hidden choice; T02's offices change once the collector is not asked.
- Round 2 fixed all of these: Brevo provider (mocked tests only); the email never contains text typed by the user (the rule name or a generic description instead); English only in the email, with a Yoruba translation on screen that says only the English is sent; three-state loading with no layout switch and no double save; global limits of 20 per hour and 100 per day on top of 3 per phone per 10 minutes; honest privacy text in English and Yoruba; `/check` resets when you leave it; step 2 shows the chosen kind and how often our list says it is paid.
- The second reviewers found 3 small issues, fixed by the agent on `main`: a long typed name could push the page sideways; the busy message blamed "this phone" when every phone together hit the limit; the note under the Yoruba translation said "check before sending" although it is never sent.
- Contacts: the researcher found candidate emails through web search but could not open the pages (network). With the human's approval, this session was allowed to reach the official sites, and the agent loaded them itself: `kwara@pcc.gov.ng` on pcc.gov.ng/kwara-state, `contactus@taxombud.gov.ng` on taxombud.gov.ng, and `helpdesk@kw-irs.com` with the GRA address on kwirs.com (the Kwara government address irs.kw.gov.ng forwards there). These are now in `data/authorities.json` with `verify: false` and the page as source. Phone numbers were not added (sources disagree). No email was found for the Local Government revenue offices or the Police complaint unit, so they stay empty.
How it was tested: 260 unit tests, typecheck, lint and build pass. A browser run on a production build at 375px (AI off, no email key): T01 to T08, T14, T15, T16 pass with the new two-question inputs; the send flow passes with a faked server answer (preview, sent panel, one saved case, busy messages, Yoruba note); with no key the old Report screen shows; no console errors online.
Not tested: a real email through Brevo (the key goes in Vercel, not here); a real phone.
Commits: wave3-pick 3c80b0f, 75f8239; wave3-send up to 45d106b; merge and test fix 862fd7c; wave4-pick up to ab60fb3; wave4-send up to 05f980e; review fixes ea9ba84; contacts ea2de0c; docs after it.

## Phase 9 (human request): report confirmation page and a warmer home page
Prompts (the human's words): "a confirmation page for the succesful report", then "the landing page it too plain". Also: "do this [turn on one-tap sending] or give prompt for claude extension to do it now".
What the agent did: one workflow with two build agents in their own worktrees, each followed by a reviewer (an adversarial reviewer for the confirmation page, a visual critic with screenshots for the home page). The agent then merged both branches and fixed the confirmed findings on `main`. Turning on sending is the human's step: the agent wrote a **Prompt for Claude extension**; the Claude extension in the human's Chrome added the non-secret Brevo settings in Vercel, and the human creates and pastes the key themselves.
- Confirmation page `/report/sent`: a green tick, "Your report has been sent.", a reference number made on the server (`LC-YYMMDD-XXXX`, from 31 letters and digits that cannot be confused, chosen without bias), a Copy button, where it went, what was reported (rule, amount, answer, send time), three next steps with the follow-up date My Cases uses, and buttons to check another demand, open My Cases or go home. The reference is also at the start of the email subject and on the last line of the email body. The page reads a small receipt in the phone's session storage that holds only 9 fixed fields (no typed text). Opening the page with no report shows "No report has been sent yet." The service worker caches the page (cache name bumped to `levycheck-v2`).
- Found by the build agent in the browser: Next.js keeps hidden pages alive, so after sending and coming back, the Send button stayed on "Sending..." and could not be tapped. Fixed following the bundled Next.js guide on preserving UI state.
- Found by the reviewer, fixed by the agent: if a person saved check A with Save, then started a new check B in the same tab and tapped Send, B's reference number was written onto A's case and no case was saved for B. Now each check gets a fresh Report screen (keyed by the check), and Send only updates a saved case that matches the current answer.
- Home page: navy band with the tagline and a receipt picture (inline SVG, no image files), a white card with the main button "Check a demand" (2 quick questions), "Photo, message or voice" and My Cases with a count, the sample-data notice, How it works in 3 steps, Good to know (rules decide, no sign-in, checks work without internet, English and Yorùbá) and a Stay safe card.
- Found by the visual critic (score 7 of 10), fixed by the agent: the sample-data notice had moved to the bottom of a 2-screen page (moved back to the first screen); the second button was taller than the main one on phones; the name showed twice; one-word last lines at 320px; a curved amber edge on the Stay safe card; four trust boxes looked like buttons; step 3 promised "one tap", which is only true once the Brevo key is set (now "Pay the right way, or send a report."). Also: My Cases now shows the reference number of a sent report, and the Yoruba for "My Cases" is now the same everywhere.
How it was tested: 319 unit tests, typecheck, lint and production build pass. Browser on the production build at 375px with a faked send answer: 38 confirmation-page checks pass (one POST on a double tap, heading focused, reference shown and copied, 9 receipt fields, one case with the reference, no resend on reload, Back or Forward, empty and tampered receipts, Yoruba, 48px targets, 16px text, offline); Save then Send in one check makes one case; a new check after Save gets its own case. Home page at 320, 375 and 1280px in English and Yoruba: no horizontal scroll, no target under 48px, no console errors, the sample notice starts at 581px at 375x800. The JS and CSS sent to the phone grew by about 4 to 5 KB (gzip).
Not tested: a real email through Brevo (waiting for the key in Vercel); a real phone.
Commits: wave5-sent d55b54b to 76d6c79; wave5-home fc33324 to 9d242ab; merges d0f8d08 and a275bab; review fixes and docs after them.

## Decisions
- The Build Pack (`docs/BRIEF.md`) is the source of truth, chosen by the human over the earlier starter brief.
- The human asked for all phases in one go with a 1-hour deadline, so phases are built back to back, with parallel agents where the work does not overlap.
- Supabase is not used: the BRIEF has no accounts and no server storage (My Cases lives in the browser). The optional anonymous counter (stretch) is skipped.
- AI provider: none was named, so the adapter gets an Anthropic provider, switched off by default (`AI_DISABLED=true`). Without a key, everything except photo/text reading works.
- `collector_not_authorised` is only raised for a known collector type. "Not sure" or missing means unclear, not unauthorised.
- A NOT_ON_LIST verdict cites the sources of the levy list it was checked against, so every verdict except UNSURE carries a citation from the register.
- The Public Complaints Commission is added to the report list when an official (KW-IRS or LG) did not give a receipt, for verdicts that lead to a report.
- When the collector is "not sure", the first offices are "KW-IRS or the Local Government revenue office, whichever is named on the ticket", then the Tax Ombud.
- Step 4 of the Pick flow: only trade, demand kind and collector are required; frequency, receipt, place and LGA are optional (unanswered means unknown).
- The rule id (for example "Rule L-DT") is shown next to the rule name so testers can match results to the register.
- Offices are listed on the Report screen, not the result screen (BRIEF 4.1).
- Complaint drafts never quote register amounts, because they are SAMPLE placeholders; they only say the amount is different.
- "I can provide a photo of the ticket" appears in a draft only when the check started from a photo.
- An AI draft is also rejected if it contains an email, link or phone-like number, or leaves out the source title.
- Recommended runtime model in `.env.example` is the provider default from the claude-api skill; the human may choose a cheaper, faster one.
- With low confidence and no specific missing fields, the follow-up questions are "what was it for" and "how much"; a photo also gets "retake the photo".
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
- Yoruba strings were drafted by the AI agent and all need review by a Yoruba speaker (list below, and every string in `docs/YORUBA_REVIEW.md`).
- On `/scan`, the model's reading is always shown for the user to check before the verdict; a reading below the confidence threshold gives "Not sure yet" with questions.
- The escalation message is template only (no AI), so it works with AI off.
- The Email button on the Report screen fills in the recipient only when the office's email is in the data file with a source; otherwise the user types it.
- "Report an error in our list" stays hidden until the human gives an email address: the agent does not invent one.
- Every screen except home has a link back home; the About page is linked from the home page.
- The browser asks `/api/ai-status` before any AI call. It answers only true or false, never the provider, model or key.
- In complaint messages, if a draft is too long, extras are dropped in this order: place and date in the subject, the greeting, then the source title. The rule id always stays.
- The app has no sign-in. A login page on the deployed link comes from Vercel's Deployment Protection, which the human turns off in Vercel settings.
- Voice input on `/scan` (added at the human's request, outside the BRIEF): an English-only microphone button under the text box, using the browser's own speech recognition (`SpeechRecognition` / `webkitSpeechRecognition`, language `en-NG`, one retry with `en-US`). There is no server route, key or cost, and the app never records, keeps or sends the sound. In Chrome the browser itself sends the sound to Google, so `scan.voice_privacy` says so. The words go into the same text box and can be edited; nothing changes after that (A1, "We read this", Confirm, engine). The box is read-only and Read my message is off while the microphone is open. The button is hidden in browsers without speech recognition (for example Firefox). It does not understand Yoruba or Pidgin: English-Yoruba mixed speech is not reliable with any speech-to-text tried, so the demo must not depend on it. Code: `lib/speech.ts` (tested in `tests/speech.test.ts`) and `components/VoiceInput.tsx`.
- Phase 8 (human request): the check asks only what for and how much. Unasked answers are unknown (`null`), never guessed. Because of that, T02 and T07 now list "KW-IRS or the LG office, whichever is named on the ticket" before the Tax Ombud, and the Pick path no longer produces the no-receipt, wrong-collector or frequency notes; the engine still supports them for the photo and text path.
- Send report goes to the Levy Check reports desk (`REPORT_EMAIL_TO`), not straight to a ministry, while the register is sample data: a "different amount" report against a sample amount could be wrong. Direct sending needs all three: `REPORT_SEND_TO_OFFICES=true`, an office email confirmed on its official website (`verify: false`), and a register with no sample data.
- The sent email is anonymous and English only, and contains no text typed by the user. The user's own typed name stays only in the messages they send themselves (copy, WhatsApp, email).
- Email provider: Brevo, chosen by the human.
- The reference number is made on the server and only after the email was accepted, so a failed send never shows a number. Dates on the confirmation page are numbers only (19/12/2026, 10:41) because phone browsers have no Yoruba month names.
- Home step 3 says "send a report", not "in one tap", so it stays true when the Brevo key is not set and the app falls back to copy, WhatsApp and email.

## Yoruba strings to review
| Key | English | Yoruba draft | Question for the reviewer |
|---|---|---|---|
| app.tagline | Know before you pay. | Mọ̀ kí o tó sanwó. | |
| nav.home | Levy Check home page | Ojú-ìwé àkọ́kọ́ Levy Check | |
| lang.label | Language | Èdè | |
| banner.sample_label | Sample data | Àpẹẹrẹ ìsọfúnni | Would "Ìsọfúnni àpẹẹrẹ" read more naturally? |
| banner.sample_text | Amounts are placeholders until the official list is loaded. | Àwọn iye owó tí a fi hàn jẹ́ àpẹẹrẹ lásán títí a ó fi gbé àkọsílẹ̀ ìjọba sí i. | Is "àkọsílẹ̀ ìjọba" clear for "the official list"? |
| scan.voice_denied | The microphone is blocked. Allow the microphone for this site in your browser, or type instead. | A ti dí gbohùngbohùn. Gba gbohùngbohùn láàyè fún ojú-òpó yìí nínú aṣàwákiri rẹ, tàbí kọ ọ́ dípò. | Is "gbohùngbohùn" the word people use for the microphone? Is "ojú-òpó" right for "site" (elsewhere we use "ojú-ìwé" for "page")? |
| scan.voice_failed | Voice did not work. Please type instead. | Ohùn kò ṣiṣẹ́. Jọ̀wọ́ kọ ọ́ dípò. | Is "Ohùn kò ṣiṣẹ́" clear for "Voice did not work"? |
| scan.voice_hint | Speak in English. Check the words in the box before you tap Read my message. | Sọ̀rọ̀ ní èdè Gẹ̀ẹ́sì. Ṣàyẹ̀wò àwọn ọ̀rọ̀ inú àpótí náà kí o tó tẹ Ka ọ̀rọ̀ mi. | Is "àpótí náà" clear for "the box"? |
| scan.voice_listening | Listening. Speak in English. | À ń gbọ́. Sọ̀rọ̀ ní èdè Gẹ̀ẹ́sì. | Is "À ń gbọ́" clear for "Listening"? |
| scan.voice_no_speech | We did not hear anything. Tap the microphone button and try again. | A kò gbọ́ nǹkankan. Tẹ bọ́tìnì gbohùngbohùn kí o tún gbìyànjú. | Is "bọ́tìnì gbohùngbohùn" (microphone button) understood? |
| scan.voice_privacy | Your phone's browser turns your voice into words and may send the sound to its maker (Chrome sends it to Google). We never receive or keep the sound. | Ẹ̀rọ aṣàwákiri fóònù rẹ ló ń sọ ohùn rẹ di ọ̀rọ̀, ó sì lè fi ohùn náà ránṣẹ́ sí olùṣe é (Chrome máa ń fi ránṣẹ́ sí Google). A kò ní gba ohùn náà, a kò sì ní tọ́jú rẹ̀. | Are "ẹ̀rọ aṣàwákiri" (browser) and "olùṣe é" (its maker) natural? |
| scan.voice_start | Speak instead of typing | Sọ̀rọ̀ dípò kíkọ | Is "Sọ̀rọ̀ dípò kíkọ" natural for "Speak instead of typing"? |
| scan.voice_stop | Stop | Dáwọ́ dúró | Is "Dáwọ́ dúró" the right "Stop" for a button? |
| sent.ref_title | Your reference number | Nọ́ńbà ìtọ́kasí rẹ | Is "nọ́ńbà ìtọ́kasí" a natural, plain way to say "reference number"? |
| sent.ref_keep | Keep this number. Say it if you follow up. | Tọ́jú nọ́ńbà yìí. Sọ ọ́ tí o bá ń tẹ̀lé ẹ̀sùn náà. | Does "tí o bá ń tẹ̀lé ẹ̀sùn náà" read as "if you follow up on the report"? |
| sent.next_title | What happens next | Ohun tí yóò ṣẹlẹ̀ tókàn | Is "tókàn" right, or is "lẹ́yìn èyí" more natural? |
| sent.no_promise | We cannot promise a reply. Your name and phone number were not sent. | A kò lè ṣèlérí pé wọn yóò dáhùn. A kò fi orúkọ rẹ tàbí nọ́ńbà fóònù rẹ ránṣẹ́. | Is "ṣèlérí" (promise) plain enough? |
| sent.label_sent | Sent on | Ọjọ́ tí a fi ránṣẹ́ | The value has a time as well as a date. Is this still right? |
| home.trust_rules | Rules decide, not AI | Ìlànà ló ń pinnu, kì í ṣe AI | "Ìlànà" (rule) or "òfin" (law)? The About page uses "àwọn òfin". |
| home.trust_private | No sign-in. No name needed. | Kò sí wíwọlé. A kò nílò orúkọ rẹ. | Is "wíwọlé" understood as sign-in? Would "Kò sí àkáǹtì" be clearer? |
| home.safety_text | Do not argue with collectors. Ask for a receipt, keep the ticket, and report afterwards. | Má ṣe bá àwọn agbowó jiyàn. Béèrè fún rìsíìtì, tọ́jú tíkẹ́ẹ̀tì náà, kí o sì fi ẹ̀sùn sílẹ̀ lẹ́yìn náà. | Is "agbowó" neutral (not accusing) for collectors? |
| home.cases | My Cases | Àwọn Ẹ̀sùn Mi | Changed from "Àwọn Ẹjọ́ Mi" to match the My Cases page title. Confirm. |
