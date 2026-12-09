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
| Plays library: what's working across teams, run in one click | `getPlays`, `getPlayDetail` + Plays page | Play miner over Slack wins, meeting notes, Gong, Salesforce, Outreach (`lib/services/plays.ts`) |

## Demo mode (default)

The app runs end to end with **no keys and no connections**:

- A scripted "demo brain" (`lib/agent/demo-model.ts`) plugs into the real `ToolLoopAgent` as its language model. It routes each question to the right tools and writes the answer from their results. Tools, the approval gate, streaming and the UI all run exactly as they would in production.
- The data (`lib/data/mock.ts`, `lib/agent/demo-content.ts`) is realistic but fictional: companies, contacts, signals, sequences, #edp-announcements posts and competitor news. Dates are generated relative to today, so the demo always looks current.
- The Slack Connect flow runs in the UI: approve, the channel is created, the prospect "joins", and the kickoff appears as the rep.

Set `AGENT_MODE=live` (plus `AI_GATEWAY_API_KEY`) to swap in a real model. Any integration you configure then replaces its demo data.

### Demo script (about 5 minutes)

1. **"How am I doing this week?"** Scorecard: 6/10, at risk, with the meeting list, the trend and the touch math.
2. **"Who should I reach out to?"** Top 5 accounts ranked by signal, with why now, angle and persona for each.
3. **"Draft outreach for my #1 account"** Ready-to-send email + LinkedIn DM with Copy / Add to Outreach / Open in Gmail.
4. **"Open a Slack Connect channel"** Approve, then watch the prospect join and the kickoff post as the rep.
5. **"What's working for top reps?"** Sequence reply rates, top reps vs. the median, and 3 habits to steal.
6. **"Plays from new releases"** and **"Competitor news"** turn #edp-announcements and competitor moves into plays for specific accounts.
7. **"Help me hit my number"** pulls it all together into a day-by-day plan, with the touch math behind it.
8. **Plays (sidebar)** is a library of what's working across teams, found automatically in Slack win threads, team meeting notes, call recordings, Salesforce and Outreach. Each play shows proof, steps, a template, its sources and the accounts in your book it fits. **Run on N accounts** drafts step 1 for each match and queues the rest of the cadence. The home screen flags the newest play that fits your book.

## The plan behind the scorecard

The per-rep plan pace below books ~$600K a quarter, 109% of the $550K committed quota. It lives in `lib/config.ts` (`plan`).

| Leading indicator | Per rep per week | Per quarter | Minimum to hit commit |
| --- | --- | --- | --- |
| First meetings booked | 10.8 | 140 | 9.9 a week |
| First meetings held | 9.2 | 119 | 8.4 a week |
| SQOs created | 3.7 | 48 | 3.4 a week |
| Pipeline created | $137K | $1.8M (3x quota) | $126K a week |
| SQO to Stage 2 | 50% | | |
| Total meetings (incl. follow-ups and customer meetings) | ~23 | | |

Each indicator is judged against plan pace for the share of the work week gone (Pacific time): **ahead** at or above plan pace, **on track** at or above the commit minimum, **behind** within 25% of it, **at risk** below that. Meeting-held indicators are judged on where the week lands (held + still on the calendar). The quarter forecast is QTD pipeline pace × 13 weeks ÷ 3x coverage.

## Run it

```bash
pnpm install
pnpm dev          # http://localhost:3000, demo mode, no keys needed
```

Checks:

```bash
pnpm test:demo    # every demo prompt through the real agent
pnpm test:conversation  # multi-turn: "yes" follow-ups, "them", account questions, peers
pnpm test:agent   # agent loop + approval gate
pnpm smoke        # every service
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
  agent/                       agent, instructions, demo brain + demo playbook content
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
