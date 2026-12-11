# tiktok

TikTok search, full video exports, account sessions and TikTok Studio commands.

Written by `bun run docs:build` from the code, the skills and AGENTS.md. Not edited by hand: change the command's usage, its skill or the rule, and rebuild.

## Use cases these tools are part of

When the owner asks for one of these, follow its page step by step.

| Use case | What it is | How the owner asks for it |
|---|---|---|
| `getGuide({ useCase: "research/citedBrief" })` | Write a cited research brief | "research this company", "research this app", "research this topic", "search Reddit and TikTok" |
| `getGuide({ useCase: "research/marketDiscovery" })` | Discover a market | "discover the higher education market in a country", "map university platforms and student apps", "do market research on higher education" |
| `getGuide({ useCase: "tiktok/post" })` | Posting a video on TikTok, and deleting it | "post this on tiktok", "put the video on tiktok", "post it to tiktok with this caption", "delete that tiktok", "take the tiktok down" |
| `getGuide({ useCase: "tiktok/videoResearch" })` | Researching public TikTok videos | "find TikTok profiles", "export videos with this hashtag", "search TikTok for this query" |

## The tools in this guide

Each tool's own description carries its full usage, notes, live line and rules; `logGet` gives its exact inputs and a call that works.

| Tool | What it does | Usage |
|---|---|---|
| `tiktokSessionCheck` | Check that TikTok still accepts one account's saved session, sending… | `log tiktok session check --account <accountName> [--json]` |
| `tiktokStats` | Read the account's followers and its own posts' views, likes… | `log tiktok stats --account <accountName> [--limit <n>] [--json]` |
| `tiktokPost` | Post one video on TikTok with no browser | `log tiktok post --account <accountName> --video <path> --caption "<caption>" [--visibility everyone\|friends\|onlyMe] [--approvedBy <who>] [--live] [--json]` |
| `tiktokPostLive` | Post one video on TikTok with no browser, live on TikTok | `log tiktok post --account <accountName> --video <path> --caption "<caption>" [--visibility everyone\|friends\|onlyMe] [--approvedBy <who>] [--live] [--json]` |
| `tiktokDelete` | Delete one of the account's own TikTok posts with no browser | `log tiktok delete --account <accountName> --id <postId> [--approvedBy <who>] [--live] [--json]` |
| `tiktokDeleteLive` | Delete one of the account's own TikTok posts with no…, live on TikTok | `log tiktok delete --account <accountName> --id <postId> [--approvedBy <who>] [--live] [--json]` |
| `tiktokScrape` | Export TikTok video details | `log tiktok scrape --account <name> (--query <text> --live \| --url <link>) [--mode <mode>] [--limit <1-100>] [--pages <1-10>] [--output <file>] [--resume] [--evidence] [--json]` |
| `tiktokScrapeLive` | Export TikTok video details, live on TikTok | `log tiktok scrape --account <name> (--query <text> --live \| --url <link>) [--mode <mode>] [--limit <1-100>] [--pages <1-10>] [--output <file>] [--resume] [--evidence] [--json]` |

## The rules these tools fall under

Each by its number and first line. The full text is in AGENTS.md (`log://agents`); the core rules are in full in `getGuide({ topic: "logMcpInstructions" })`.

- **Rule 8.** Platform actions require the user authorization their tool defines.
- **Rule 19.** Every browser action records its raw HAR and timed step evidence, with no switch to disable capture.
- **Rule 26.** Stream progress while work runs, one meaningful line per stage, with the run log retained.
- **Rule 29.** Record a browser page with the existing inspect tool before implementing actions on it.
- **Rule 30.** Complete the authorized task.
- **Rule 35.** Browser work uses one account browser through its active day, with actions as tabs/steps; close only for a logged lifecycle reason.
- **Rule 38.** Do not introduce discussions of Meta/Facebook rules, terms, eligibility or account ownership unless The owner raises them.
- **Rule 39.** Use only the scope, options and intent The owner stated or implied.
- **Rule 40.** Do not propose physical infrastructure unless The owner asks.
- **Rule 41.** Paid work must stay within the authorized task and spend.
- **Rule 73.** For an unknown platform state, collate the goal, account/runtime, action, sent requests, answers, timing and page evidence.
- **Rule 94.** Every platform call goes through Log and its governor, never a scratch client with account tokens/cookies.
