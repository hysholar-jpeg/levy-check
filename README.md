# Levy Check

Know before you pay.

Levy Check is a mobile-first web app for traders, shop owners and riders in Kwara State, Nigeria. It tells a person whether a levy they were asked to pay is on the approved list, how to pay it properly, or where to report it if it is not. English and Yoruba.

Built for the Kwara AI Summit 2.0 Hackathon (Govern track). The full spec is in [`docs/BRIEF.md`](docs/BRIEF.md); the rules for AI agents are in [`AGENTS.md`](AGENTS.md); the build log is in [`docs/LOG.md`](docs/LOG.md).

**Sample data.** This prototype uses sample amounts. They are placeholders until the official list is loaded, and the app labels them SAMPLE.

**Status:** Phase 0 (scaffold). The checker itself comes in later phases.

## Run it

Needs Node.js 22.12 or later.

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # unit tests (Vitest)
npm run lint
npm run build
```

## Environment variables

See [`.env.example`](.env.example). All are server-side only.

| Name | Meaning |
|---|---|
| `AI_DISABLED` | AI is off unless this is `false` (any letter case). Default: off. |
| `AI_PROVIDER` | Which model provider the server calls (to be confirmed). |
| `AI_MODEL` | Model name for that provider. |
| `AI_API_KEY` | The provider key. Never commit it. |

## Deploy (Vercel)

1. Push this repo to GitHub.
2. In Vercel: Add New, then Project, then import the repo. Vercel detects Next.js; keep the default build settings.
3. Under Environment Variables, set `AI_DISABLED` to `true`. Leave `AI_PROVIDER`, `AI_MODEL` and `AI_API_KEY` unset until the provider is confirmed.
4. Deploy, open the URL on a phone, switch the language, reload: the language should be kept.

## Stack

Next.js (App Router) with TypeScript strict, Tailwind CSS, Zod and Vitest. The verdict engine and data will run in the browser; AI calls go through `lib/ai.ts` on the server only.

## AI tools used

To be completed: the build agent, any planning tools, and the model the app calls at runtime.
