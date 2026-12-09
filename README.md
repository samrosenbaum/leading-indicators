# Leading Indicators Coach

An agent that tells a Vercel rep where they stand on their weekly Leading Indicators (goal: **10 customer meetings**) and then helps close the gap with pipeline generation:

| Capability | Tool | Data source (first available wins) |
|---|---|---|
| "How am I doing this week?" | `getLeadingIndicators` | Index MCP dashboard → Google Calendar (external attendees) → Salesforce Events → demo data |
| Top 5 accounts to reach out to, with why-now | `getTopAccounts`, `getAccountDetail` | Warehouse signals → Salesforce accounts → demo data |
| Angle + ship-ready email / LinkedIn DM | `presentDraft` (copy + open-in-mail buttons) | the model, grounded in signals + best sequences |
| One-click Slack Connect channel, kickoff auto-posted **as the rep** when the prospect joins | `createSharedSlackChannel` (approval-gated) + `/api/slack/events` | Slack |
| What's working: top sequences, what top reps do differently | `getWhatsWorking` | Outreach API + Index leaderboard → demo data |
| New Vercel value → PG plays | `getRecentReleases` + weekday cron DM | `#edp-announcements` |
| Competitor watch (e.g. Cloudflare pricing changes) | `getCompetitorNews` + weekday cron DM | AI Gateway Perplexity search, cached 12h |

Every integration is optional. With nothing configured, the whole app runs on seeded demo data, so you can demo it on day one and turn on real sources one at a time. The header badges show which sources are live.

## Run it

```bash
pnpm install
cp .env.example .env.local   # add AI_GATEWAY_API_KEY at minimum
pnpm dev                     # http://localhost:3000
```

Checks that need no keys:

```bash
pnpm smoke        # every service, on whatever sources are configured
pnpm test:agent   # agent loop + approval gate with a scripted mock model
pnpm typecheck
```

## Architecture

```
app/
  page.tsx                     chat UI (useChat) with rich cards for scorecard, accounts, drafts, Slack approval
  api/chat                     ToolLoopAgent → UI message stream
  api/slack/events             Slack Events: prospect joins → post queued kickoff as the rep
  api/slack/simulate-join      demo-only: simulate the join when Slack isn't connected
  api/cron/edp-scan            weekdays: #edp-announcements → PG plays → DM rep
  api/cron/competitor-scan     weekdays: web scan → items that touch the rep's book → DM rep
lib/
  agent/                       agent + instructions (the playbook lives here)
  tools/                       tool definitions (thin, call services)
  services/                    business logic: pacing, account scoring, playbook, releases, competitors
  data/sources/                adapters: index-mcp, salesforce, google-calendar, warehouse, outreach
  data/mock.ts                 seeded demo data
  slack.ts, kv.ts              Slack Connect flow, Upstash Redis REST (in-memory locally)
```

Notes on the design:
- **Index MCP tools are passed straight to the agent**, so it can query any Index dashboard. `getLeadingIndicators` also looks up an Index tool matching `/leading.?indicator/` by name, because the tool names on the Index server aren't fixed yet. Once you know the exact tool and its output, pin them in `lib/services/leading-indicators.ts#parseIndexSnapshot`.
- **Account scoring** (`lib/services/accounts.ts`) is deterministic and easy to explain: signal weight × strength × recency decay (14-day half-life), a bonus for several signals at once, a bonus for whitespace, and a penalty if the account was touched in the last 7 days. Tune `SIGNAL_WEIGHTS` against real signal→meeting conversion from the warehouse.
- **Slack Connect** uses `conversations.create` → `conversations.inviteShared` (one email per call), then stores the kickoff in KV. The kickoff posts with the rep's **user token**, so it comes from the rep and not from a bot. Duplicate join events don't post it twice.
- Creating a channel needs **human approval** (`toolApproval`); the UI shows a one-click "Create & invite" card.

## Going live, one source at a time

1. **LLM**: link a Vercel project and run `vercel env pull`. OIDC handles AI Gateway auth.
2. **Slack**: create the app from `slack-manifest.yaml`, install it, and set `SLACK_BOT_TOKEN`, `SLACK_USER_TOKEN`, `SLACK_SIGNING_SECRET` and `SLACK_REP_USER_ID`. Invite the bot to `#edp-announcements`. Slack Connect must be enabled for the workspace.
3. **KV**: add Upstash Redis from the Vercel Marketplace (sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`). It's needed in production so the kickoff that was queued at channel creation is still there when the join event arrives.
4. **Index MCP**: set `INDEX_MCP_URL` and `INDEX_MCP_TOKEN`.
5. **Calendar / Salesforce / Outreach**: tokens in env (MVP). See the roadmap for per-rep OAuth.
6. **Warehouse**: expose the signals query as an HTTP endpoint that returns `Account[]` (see `lib/data/types.ts`), and set `WAREHOUSE_SIGNALS_URL`.
7. **Crons**: set `CRON_SECRET`. The schedules are in `vercel.json`.

## Roadmap

**MVP (this repo).** Single rep from env vars, web chat, all 7 capabilities, demo-data fallback, cron digests by DM.

**Phase 2: multi-rep and in Slack**
- SSO (Okta/Google) for rep identity. Per-rep OAuth for Google Calendar, Salesforce and Slack user tokens, stored encrypted.
- Use the agent from Slack DMs and the Slack assistant pane (AI SDK + Chat SDK `@chat-adapter/slack`), so reps never leave Slack.
- Monday-morning "your week" DM and a Wednesday pacing nudge when `pace` is `behind` or `at-risk`.
- Send drafts directly: create an Outreach prospect and add them to the best-matching sequence; Gmail draft creation.

**Phase 3: learning loop**
- Log every suggested account, draft, and channel against meetings booked (warehouse) to measure the agent's own lift.
- Fit `SIGNAL_WEIGHTS` from conversion data; join Outreach replies to Salesforce meetings for a true `meetingRate`.
- Competitor and release items matched to accounts by embeddings rather than stack-string matching.
