# research

Research a named app across its store reviews, Reddit and TikTok, or collect social evidence for a topic.

Load next, when the work needs it: getGuide({ topic: "reddit" }) (A Reddit account: its session, reading subreddits, the home feed and posts with their comments, and posting, commenting and voting); getGuide({ topic: "tiktok" }) (TikTok search, full video exports, account sessions and TikTok Studio commands); getGuide({ topic: "ui" }) (Generative UI in the chat: the report tool, where you write a small React view against log's kit and log draws it with data from log.db, or send just data for a starter view; text everywhere else).

Written by `bun run docs:build` from the code, the skills and AGENTS.md. Not edited by hand: change the command's usage, its skill or the rule, and rebuild.

## Use cases these tools are part of

When the owner asks for one of these, follow its page step by step.

| Use case | What it is | How the owner asks for it |
|---|---|---|
| `getGuide({ useCase: "research/citedBrief" })` | Write a cited research brief | "research this company", "research this app", "research this topic", "search Reddit and TikTok" |
| `getGuide({ useCase: "research/marketDiscovery" })` | Discover a market | "discover the higher education market in a country", "map university platforms and student apps", "do market research on higher education" |

## The tools in this guide

Each tool's own description carries its full usage, notes, live line and rules; `logGet` gives its exact inputs and a call that works.

| Tool | What it does | Usage |
|---|---|---|
| `researchAnalyzeEvidence` | Analyze App Store, Google Play, Reddit and TikTok research evidence… | `log research analyze evidence --topic <text> --from <YYYY-MM-DD> --to <YYYY-MM-DD> --evidenceRef <id> [--evidenceRef <id>] [--section <stories\|coverage\|evidence>] [--storyId <id>] [--offset <n>]` |
| `researchAppReviews` | Collect public App Store and Google Play reviews for a specific app | `log research app reviews --topic <app> --from <YYYY-MM-DD> --to <YYYY-MM-DD> --country <cc> --language <ll> [--appStoreId <id>] [--googlePlayId <id>]` |
| `researchMarketPlan` | Preview a country and sector discovery plan | `log research market plan --country <cc> --sector <text> [--language <ll>] [--marketConfig <json>]` |
| `researchMarketRun` | Run market discovery and save a cited inventory with collection… | `log research market run --country <cc> --sector <text> [--language <ll>] [--marketConfig <json>] [--discussionDays <n>] [--shortlistLimit <n>] [--storeResults <n>] [--tiktokPosts <n>] [--redditPosts <n>] [--redditComments <n>] [--tiktokAccount <name>] [--redditAccount <name>] [--live]` |
| `researchMarketRunLive` | Run market discovery and save a cited inventory with…, live on the platform | `log research market run --country <cc> --sector <text> [--language <ll>] [--marketConfig <json>] [--discussionDays <n>] [--shortlistLimit <n>] [--storeResults <n>] [--tiktokPosts <n>] [--redditPosts <n>] [--redditComments <n>] [--tiktokAccount <name>] [--redditAccount <name>] [--live]` |
| `researchMarketSearch` | Discover candidate apps by keyword in a selected storefront | `log research market search --store <appStore\|googlePlay> --query <text> --country <cc> [--language <ll>] [--limit <n>]` |
| `researchMarketSave` | Save a cited market inventory and coverage in the workspace | `log research market save --inventory <json>` |
| `researchMarketExport` | Read a bounded page of a saved market inventory export | `log research market export --marketRef <id> [--offset <byte>]` |

## The work, step by step: researchBrief

From `skills/researchBrief/SKILL.md`.

## Research brief from collected evidence

Load `getGuide({ useCase: "research/citedBrief" })`. Search TikTok and Reddit unless the user narrows the sources. Collect store reviews only for a specific app in scope, after verifying its listings. Analyze the collected workspace references together and report coverage by source.

Run `log research analyze` with the subject, inclusive UTC dates and saved exports. See the [research spec and example](../../docs/specs/research.md).

Read the [synthesis checklist](../../skills/researchBrief/synthesis.md) before writing the brief from the evidence bundle.

## The rules these tools fall under

Each by its number and first line. The full text is in AGENTS.md (`log://agents`); the core rules are in full in `getGuide({ topic: "logMcpInstructions" })`.

- **Rule 30.** Complete the authorized task.
- **Rule 38.** Do not introduce discussions of Meta/Facebook rules, terms, eligibility or account ownership unless The owner raises them.
- **Rule 39.** Use only the scope, options and intent The owner stated or implied.
- **Rule 40.** Do not propose physical infrastructure unless The owner asks.
- **Rule 41.** Paid work must stay within the authorized task and spend.
- **Rule 134.** Existing workspace log.db is the native private record/coordination foundation.
- **Rule 158.** Select the relevant guide/use case from the task.
- **Rule 163.** Agent Log actions go through Log MCP tools; never work around a stale or unavailable MCP with shell Log commands or scratch clients.
- **Rule 172.** The selected persistent cloud workspace owns private accounts, credentials/sessions, messages and execution data in existing SQLite plus protected files.
