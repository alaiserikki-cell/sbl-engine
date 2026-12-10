# SBL.so Content Distribution Engine

Turns one piece of original content into channel-native posts, routes them through human approval, schedules them (simulated), gives every approved post a tracked short link, and recommends the next 3 moves.

**Trigger → Input → Context → Processing → Claude → Output.** Nothing is scheduled without your approval. Live publishing is off.

## Run it

```bash
npm install
cp .env.example .env.local   # then add your key
npm run dev                  # http://localhost:3000
```

| Env var | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Claude API key. Never commit it; `.env*` is git-ignored. |
| `ANTHROPIC_MODEL` | Defaults to `claude-sonnet-5-5`. |
| `MOCK_CLAUDE=1` | Optional. Forces the offline stand-in. |
| `GEMINI_API_KEY` | Optional backup. Used automatically when the Claude key is missing or rejected. |
| `GEMINI_MODEL` | Optional. Defaults to `gemini-3.8-flash`. |
| `SBL_ANTHROPIC_BASE_URL` | Optional. Overrides `https://api.anthropic.com`. |

With no key set the app runs in **MOCK MODE** (purple badge): a built-in stand-in builds the brief and assets from the input text so you can click through the whole flow offline. The first mock draft scores 8.1 on purpose so you can see the auto-rewrite.

## Where things live

| Component (map) | Code |
|---|---|
| Input form + Load sample | `components/InputTab.tsx`, `lib/sample.ts` |
| `analyze`, `pickChannels`, `generateAsset`, `evaluate` (Claude) | `lib/tasks.ts`, prompts in `prompts/` |
| Format check (zod + one retry) | `lib/claude.ts` (`callJSON`), schemas in `lib/schemas.ts` |
| Code guardrails (banned words, emoji, caps, invented numbers, link rules, lengths) | `lib/checks.ts` (runs with every `evaluate`) |
| Auto-rewrite loop (8.5 threshold, 2 retries, then `needs_human`) | `components/Engine.tsx` (`runPipeline`) |
| Review gate | `components/AssetsTab.tsx` |
| `schedule`, CSV, .ics | `lib/schedule.ts`, `components/ScheduleTab.tsx` |
| `buildTracking`, lead-source map | `lib/tracking.ts` |
| `/r/[code]` click counter | `app/r/[code]/route.ts`, `app/api/links/route.ts`, `lib/clickStore.ts` |
| `simulateMetrics` | `lib/metrics.ts` |
| `recommendNext` (rules, then Claude writes) | `lib/rules.ts`, `prompts/next_moves.ts` |
| Browser storage | `lib/storage.ts` (one `Campaign` in localStorage) |

Prompts are `.ts` files (one per prompt) so they bundle reliably on Vercel. `BRAND_PREAMBLE` + the brief form the cached system prefix of every generation call.

## Guardrails

- Facts: the brief is built only from the input; `evaluate` (Claude) plus `lib/checks.ts` cap the score at 5 for any number not in the source, and an asset with fact issues cannot be approved.
- Only approved assets get a tracking link and a calendar slot. Undo, edit, regenerate or reject removes both.
- Every simulated number carries a SIMULATED badge; only `/r` clicks are TRACKED.
- No link in the LinkedIn body (checked in code); the link goes in the first comment.

## Deploy (Vercel)

1. Push the repo to GitHub and import it in Vercel.
2. In Project Settings → Environment Variables set `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL`. Do not put them in the repo.
3. Deploy, then run the sample once and click a tracking link.

**Known limit:** click counts live in server memory, as specified. On Vercel they reset when the function instance is recycled, and a short link opened on a different instance than the one that registered it returns 404 until the Track tab is reopened (it re-registers all links). For anything beyond a demo, swap `lib/clickStore.ts` for a KV store.

## Known limitation: click counts on Vercel

`/r/{code}` clicks are counted in server memory. On Vercel, requests are spread across several copies of the function and each keeps its own memory, so the TRACKED click count can read lower than the real number (or 0). Redirects always work. Locally (`npm run dev`) counts are exact. For reliable counts in production, move `lib/clickStore.ts` to a shared store such as Upstash Redis.
