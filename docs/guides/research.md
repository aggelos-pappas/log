# research

Research a named app across its store reviews, Reddit and TikTok, or collect social evidence for a topic.

Load next, when the work needs it: getGuide({ topic: "reddit" }) (A Reddit account: its session, reading subreddits, the home feed and posts with their comments, and posting, commenting and voting); getGuide({ topic: "tiktok" }) (TikTok search, full video exports, account sessions and TikTok Studio commands); getGuide({ topic: "ui" }) (Generative UI in the chat: the report tool, where you write a small React view against log's kit and log draws it with data from log.db, or send just data for a starter view; text everywhere else).

Written by `bun run docs:build` from the code, the skills and AGENTS.md. Not edited by hand: change the command's usage, its skill or the rule, and rebuild.

## Use cases these tools are part of

When the owner asks for one of these, follow its page step by step.

| Use case | What it is | How the owner asks for it |
|---|---|---|
| `getGuide({ useCase: "research/citedBrief" })` | Write a cited research brief from TikTok, Reddit and relevant app reviews | "research this company", "what are people saying about this topic", "research this app", "research the Moodle app", "what are people saying about this app", "research this", "gather and analyze", "search Reddit and TikTok" |

## The tools in this guide

Each tool's own description carries its full usage, notes, live line and rules; `logGet` gives its exact inputs and a call that works.

| Tool | What it does | Usage |
|---|---|---|
| `researchAnalyzeEvidence` | Analyze App Store, Google Play, Reddit and TikTok research evidence… | `log research analyze evidence --topic <text> --from <YYYY-MM-DD> --to <YYYY-MM-DD> --evidenceRef <id> [--evidenceRef <id>] [--section <stories\|coverage\|evidence>] [--storyId <id>] [--offset <n>]` |
| `researchAppReviews` | Collect public App Store and Google Play reviews for a specific app | `log research app reviews --topic <app> --from <YYYY-MM-DD> --to <YYYY-MM-DD> --country <cc> --language <ll> [--appStoreId <id>] [--googlePlayId <id>]` |

## The work, step by step: researchBrief

From `skills/researchBrief/SKILL.md`.

## Research brief from collected evidence

For MCP, load `getGuide({ useCase: "research/citedBrief" })`. That play collects evidence through saved accounts, then runs the shared analyzer using private workspace references. Check the coverage section and page through the ranked stories and their evidence as needed.

Search TikTok and Reddit for the requested subject unless the user narrows the sources. Skip store reviews for company, brand and other topic research unless the request also puts a specific app in scope. For an app in scope, verify the official store listings and gather review evidence with `researchAppReviews`. Carry its workspace references into the same analysis as the social evidence. Report written review coverage by storefront and date window and cite store reviews alongside the relevant posts and videos.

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
