# Submission kit (draft)

From BRIEF section 14. Recount characters if you change a word. Replace the bracketed parts before submitting.

## Title (69 characters, limit 80)

```text
Levy Check: is this levy approved, and where do you report it if not?
```

## Description (limit 600 characters)

```text
Traders, shop owners and keke riders in Kwara can face several levies and often can't tell which are approved, how to pay, or where to complain. Levy Check is a mobile web guide: pick your trade or photograph a ticket, and it compares the demand with a register of approved levies and banned collections (sample data in this prototype), explains the rule behind its answer, says when it is unsure, then shows how to pay officially or drafts a complaint for the right office, in English and Yoruba. Tested on 16 sample cases. I directed an AI agent task by task and logged what I fixed.
```

Before submitting, make sure every claim in it is true on the live link. The AI key is set in production, so text reading works live, but no photo has been read live yet. Run T09 and T10 on a phone first, and keep "photograph a ticket" only if a real photo gives a sensible reading; otherwise change it to "pick your trade or type what happened" and recount. "Tested on 16 sample cases" is true end to end for 14 cases today: T01 to T08 and T14 to T16 pass in the browser, and T11 to T13 passed on the live link with AI on (see the README table). T09 and T10 are the photo cases and have not been run live. Until you have run them, write "Tested on 16 sample cases, 14 end to end" (that adds 15 characters: recount against the 600 limit).

## Links

- Prototype: https://levy-check.vercel.app
- Repo: https://github.com/hysholar-jpeg/levy-check

## Tools used (the rules require naming them)

- Build agent: Claude Code (cloud session) running Claude Opus 5.5 (the model named in the commit trailers), directing sub-agents for parallel build waves and reviews.
- Planning: ChatGPT (OpenAI), used before the event to write the Build Pack (`docs/BRIEF.md`).
- Runtime model the app calls: Anthropic Claude `claude-opus-5-5` (set in `AI_MODEL`), through `lib/ai.ts` on the server only, for two jobs: reading a photo or message into fields, and drafting the complaint message. It never decides a verdict; fixed rules in code do. AI is switched on in the live deployment; with it off the app still works through the question path and template messages.
- Speech to text (optional, English only): the microphone button on the scan screen uses the browser's own speech recognition. In Chrome that is Google's service, called by the browser, not by our server. The app never records, receives or stores the sound.

## Five slides (PDF)

1. **The problem.** Who is asked to pay, how often, and why it is confusing. Use only facts you have checked (BRIEF section 16). One image: a sample ticket.
2. **The answer.** Pick or photograph, check, cited verdict, pay or report. One phone screenshot of a result.
3. **How AI is used, and how I directed it.** AI reads tickets and drafts letters; rules decide; tests prove it. The 16-case test table and two fix stories from `docs/LOG.md`.
4. **Impact and fit for Kwara.** Works offline and on cheap phones; English and Yoruba; neutral toward KW-IRS and routes disputes to it first.
5. **What is next.** Load the official schedule; pilot with a market or park association; add Local Government offices; Hausa.

## Fix stories you can use (all real, from docs/LOG.md)

- A reviewer agent found that a real AI timeout was reported as a provider error, and that `AI_PROVIDER=constructor` crashed the adapter. Tests were written first, then fixed.
- An agent found that the question pages were loading a 113 KB validation library they did not need; it moved the word lists out so phones on slow data load less.
- The offline mode hung on install because pages that did not exist yet were left unread; the fix reads every response and adds a 5-second time limit, then the airplane-mode test (T14) passed.
- You chose the Build Pack over an earlier starter brief that was already in the GitHub repo; the agent stopped and asked instead of picking.
- A test on a real phone showed the photo button only opened the camera, with no way to choose a photo from the gallery. One attribute (`capture`) on the file input forced it; removing it fixed it (commit 2ce2e86).
- Asked to add voice input for English, Yoruba and Pidgin, the agent first checked what speech-to-text can do. Mixed English-Yoruba speech is unreliable in every system found, so you chose English only, using the browser's own recognition (no server, no key). The words land in the text box so a person can correct a misheard amount before anything is checked.

## Two-minute video script

| Time | Show | Say |
|---|---|---|
| 0:00 to 0:10 | A hand holding a sample ticket | "A trader in Ilorin is asked for money. Is it approved? How much? Where do they complain?" |
| 0:10 to 0:35 | Pick flow, T01 then T02 | "Levy Check answers in under a minute. Here the ticket is approved. Here the amount is different, and it shows the rule and where it comes from." |
| 0:35 to 1:05 | Photo or typed message for a road sticker (T04), result (needs the AI key; without it, use the Pick path) | "The AI only reads the ticket. The rules decide. A road sticker is banned, and it says so with its source." |
| 1:05 to 1:25 | Report screen, English and Yoruba drafts, WhatsApp | "It shows who to tell, and writes the message in English and Yoruba." |
| 1:25 to 1:40 | UNSURE result; airplane mode run | "When it is not sure, it asks. It works offline, and keeps no photos." |
| 1:40 to 1:55 | Test table and log | "I directed an AI agent step by step. Sixteen tests, and here is what I had to fix." |
| 1:55 to 2:00 | Logo and link | "Levy Check: know before you pay." |

Say "sample data" once, clearly. Do not show real personal data.
