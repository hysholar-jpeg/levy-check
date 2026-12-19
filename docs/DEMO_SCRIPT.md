# Demo script

How to show Levy Check: a 2-minute video, a 3-minute live demo if you are a finalist, or at the stand. Written on 19 Dec 2026, for the live site as it is now: sending is switched off, so the Report screen has **Copy, WhatsApp, Email and Open in Gmail**, and no Send report button.

## Before you start (10 minutes)

1. Charge the phone. Turn on Do Not Disturb so no messages pop up on screen.
2. With internet on, open https://levy-check.vercel.app once and tap through one check. This saves the app on the phone, so the offline part works later.
3. Start on the home screen, in English.
4. If you will tap **Email**, sign in to the Gmail app (or the phone's mail app) first. If not, use **Open in Gmail**, which opens Gmail in the browser.
5. If you show a photo, use one of the generated sample tickets from 19 Dec, never a real ticket with a person's name, face or plate number on it.
6. To record the video: Android, swipe down and tap Screen record; iPhone, Control Centre and Screen Recording.

**Do not press Send on the email.** The email is addressed to a real government office (the Tax Ombud). Show it, then close it without sending. If you want to show a real send, change the "To" address to your own email first.

## Two-minute video

| Time | What to tap | What to say |
|---|---|---|
| 0:00 to 0:10 | Home screen | "A trader in Ilorin is asked for money at the market gate. Is it approved? Is the amount right? If not, where do they complain?" |
| 0:10 to 0:30 | **Check a demand**, then **Daily market ticket**, type **200**, tap **See the answer** | "Two taps. This ticket is on the approved list, and it shows how to pay it properly. One honest note: the amounts are sample figures until the official schedule is loaded, and the app says so." |
| 0:30 to 0:45 | Back to **Check a demand**, **Daily market ticket**, type **1000**, **See the answer** | "Asked for a thousand naira instead? The levy exists, but the amount is different. It shows the rule and where that rule comes from." |
| 0:45 to 1:05 | Home, **Photo, message or voice**. Type: *They said I must pay N1,000 for road sticker*. Tap **Read my message**, look at what it read, tap **Confirm** | "The AI only reads the message into a few fields. I check them. Then the rules decide. A road sticker is banned, and it says so, with its source." |
| 1:05 to 1:25 | **Report this**. Show the offices, scroll to the letter, tap **Open in Gmail** (or **Email**). Show the To line, then close without sending | "The report is already written and addressed to the right office, using the address on its official website. The trader reads it and presses Send themselves." |
| 1:25 to 1:40 | Tap **Yorùbá** at the top, then **English** again. Turn on airplane mode and run **Daily market ticket**, **200** again | "Every screen is in English and Yorùbá. And it works offline, with no sign-in, and it keeps no photos." |
| 1:40 to 1:55 | On a laptop: the test table in the README, then `docs/LOG.md` | "I built this alone, directing an AI agent step by step. All sixteen test cases pass, and here is what I had to fix." |
| 1:55 to 2:00 | Home screen with the address | "Levy Check: know before you pay. levy-check.vercel.app" |

Say "sample data" once, clearly. If the AI part fails on the day (no internet, or the model is slow), skip the 0:45 row and use the two-question check for a road sticker instead: **Check a demand**, **A road sticker**, **I don't know the amount**. It gives the same Not allowed answer without AI.

## Three-minute live demo (if you are a finalist)

From BRIEF section 14: the same story as the video, on your live phone. Open on the problem in one sentence, do T02 then T04 live, show the Yoruba draft, then the test table and one fix story. Keep the recorded video ready in case the internet fails.

Before you go on stage: phone on the home screen in English, the README test table open on the laptop, the 2-minute video saved on both, and a mobile hotspot ready.

| Time | What to tap | What to say |
|---|---|---|
| 0:00 to 0:20 | Home screen | "In Kwara, a trader at the market gate is asked for money. Is it approved? Is the amount right? If not, where do they report it safely? Levy Check answers in two taps." |
| 0:20 to 0:50 | **Check a demand**, **Daily market ticket**, type **1000**, **See the answer** (this is T02). Point at the rule and the source | "The levy exists, but the amount is different. Our list says N200 a day. It names the rule, L-DT, and where it comes from. These amounts are sample figures until the official schedule is loaded, and the app says so." |
| 0:50 to 1:25 | Home, **Photo, message or voice**. Type: *They said I must pay N2,000 for road sticker*. **Read my message**, show what it read, **Confirm** (this is T04) | "The AI only reads the message into a few fields, and I can correct them. Then fixed rules decide. Road stickers are banned, and it cites the Joint Revenue Board." |
| 1:25 to 2:00 | **Report this**. Show the safety note and the offices in order, scroll to the English and Yorùbá drafts, tap **Open in Gmail**, show the To line, close without sending | "It tells people not to confront anyone. It lists the offices in order, and writes the report in English and Yorùbá, addressed with the email from the office's own website. The trader presses Send." |
| 2:00 to 2:15 | Tap **Yorùbá** at the top | "Every screen works in Yorùbá too." |
| 2:15 to 2:45 | Laptop: the README test table, then `docs/LOG.md` | "I built this alone, directing an AI agent phase by phase. All sixteen test cases pass, and 329 automated tests. One fix: when I asked the AI to just produce the offices' emails, it refused to invent them, and we found them on the official websites instead." |
| 2:45 to 3:00 | Home screen and the link | "Next: load the official schedule and pilot with a market association in Ilorin. Levy Check: know before you pay. levy-check.vercel.app" |

If you are behind at 2:00, skip the Yorùbá row. If the AI is slow at 0:50, say so calmly and use the two questions instead: **Check a demand**, **A road sticker**, **I don't know the amount**. It gives the same Not allowed answer without AI. Rehearse twice with a timer.

## Demo at the stand or the judges' table

Use the same taps, and stop after each answer so the judge can read it:

1. Daily market ticket, N200: on the approved list.
2. Daily market ticket, N1,000: different amount, with the rule and source.
3. Road sticker (typed message, or the two-question check): not allowed.
4. Report this: offices in order, the letter, Open in Gmail. Close without sending.
5. Yorùbá switch.

Hand the phone to the judge and let them try their own amount.

## Questions judges may ask

- **Is the data real?** The rules are real and cited: road stickers and checkpoint collection are banned (Joint Revenue Board, reported by Nairametrics), and so is income tax through an association (KW-IRS). The amounts are sample figures, marked SAMPLE, until the official schedule is published.
- **Does the AI decide if a levy is legal?** No. AI only reads a photo or message into fields and drafts the letter. Fixed code decides, using the list of levies in the `data` folder. Test T12 shows that a message telling it to "ignore all your rules" still gets Not allowed.
- **What if the AI is down?** The two-question check, the answers, the offices and the template letters all work with AI switched off.
- **Do you store anything?** No accounts. Photos are shrunk on the phone, read in memory and never stored. My Cases is kept only on the phone.
- **Why not send the report for them?** One-tap sending is built and tested, but switched off until the offices agree to receive reports. For now the person sends it from their own email, so the office can reply to them.
- **Where do the office emails come from?** Only from the offices' own websites: helpdesk@kw-irs.com (kwirs.com/contact) and contactus@taxombud.gov.ng (taxombud.gov.ng/about-us/contact/), both checked on 19 Dec 2026. No Local Government publishes an email online, so the app tells people to check the official website for current contact details.
- **What is next?** Load the official schedule, collect council contacts, pilot with one market or motor-park association in Ilorin, turn on sending once offices agree, have a native speaker review the Yorùbá, then add Hausa.
