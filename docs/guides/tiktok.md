# tiktok

TikTok video tools.

Written by `bun run docs:build` from the code, the skills and AGENTS.md. Not edited by hand: change the command's usage, its skill or the rule, and rebuild.

## Use cases these tools are part of

When the owner asks for one of these, follow its page step by step.

| Use case | What it is | How the owner asks for it |
|---|---|---|
| `getGuide({ useCase: "tiktok/post" })` | Posting a video on TikTok, and deleting it | "post this on tiktok", "put the video on tiktok", "post it to tiktok with this caption", "delete that tiktok", "take the tiktok down" |
| `getGuide({ useCase: "tiktok/videoResearch" })` | Researching public TikTok videos | "export videos with this hashtag", "search TikTok for this query" |

## The tools in this guide

Each tool's own description carries its full usage, notes, live line and rules; `logGet` gives its exact inputs and a call that works.

| Tool | What it does | Usage |
|---|---|---|
| `tiktokSessionCheck` | Check the saved session | `log tiktok session check --account <name> [--json]` |
| `tiktokStats` | Read follower and post stats | `log tiktok stats --account <name> [--limit <n>] [--json]` |
| `tiktokPost` | Post a video | `log tiktok post --account <name> --video <path> --caption "<caption>" [--visibility everyone\|friends\|onlyMe] [--approvedBy <who>] [--live] [--json]` |
| `tiktokPostLive` | Post a video, live on TikTok | `log tiktok post --account <name> --video <path> --caption "<caption>" [--visibility everyone\|friends\|onlyMe] [--approvedBy <who>] [--live] [--json]` |
| `tiktokDelete` | Delete your post | `log tiktok delete --account <name> --id <postId> [--approvedBy <who>] [--live] [--json]` |
| `tiktokDeleteLive` | Delete your post, live on TikTok | `log tiktok delete --account <name> --id <postId> [--approvedBy <who>] [--live] [--json]` |
| `tiktokSearch` | Find videos | `log tiktok search --account <name> --query <text> [--limit <n>] [--pages <n>] [--live] [--json]` |
| `tiktokSearchLive` | Find videos, live on TikTok | `log tiktok search --account <name> --query <text> [--limit <n>] [--pages <n>] [--live] [--json]` |
| `tiktokScrape` | Export videos | `log tiktok scrape --account <a> (--query <q> --live \| --url <u>) [--mode <m>] [--limit <n>] [--pages <n>] [--output <f>] [--resume] [--json]` |
| `tiktokScrapeLive` | Export videos, live on TikTok | `log tiktok scrape --account <a> (--query <q> --live \| --url <u>) [--mode <m>] [--limit <n>] [--pages <n>] [--output <f>] [--resume] [--json]` |

## The rules these tools fall under

Each by its number and first line. The full text is in AGENTS.md (`log://agents`); the core rules are in full in `getGuide({ topic: "logMcpInstructions" })`.

- **Rule 8.** Platform actions require the user authorization their tool defines.
- **Rule 19.** Every browser action records its raw HAR and timed step evidence, with no switch to disable capture.
- **Rule 26.** Stream progress while work runs, one meaningful line per stage, with the run log retained.
- **Rule 29.** Record a browser page with the existing inspect tool before implementing actions on it.
- **Rule 30.** Complete the authorized task.
- **Rule 35.** Browser work uses one account browser through its day, with actions as tabs/steps; close only for a logged lifecycle reason.
- **Rule 38.** Do not introduce discussions of Meta/Facebook rules, terms, eligibility or account ownership unless The owner raises them.
- **Rule 39.** Use only the scope, options and intent The owner stated or implied.
- **Rule 40.** Do not propose physical infrastructure unless The owner asks.
- **Rule 41.** Paid work must stay within the authorized task and spend.
- **Rule 73.** For an unknown platform state, collate the goal, account/runtime, action, sent requests, answers, timing and page evidence.
- **Rule 94.** Every platform call goes through Log and its governor, never a scratch client with account tokens/cookies.
