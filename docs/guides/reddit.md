# reddit

Reddit discovery and posting.

Written by `bun run docs:build` from the code, the skills and AGENTS.md. Not edited by hand: change the command's usage, its skill or the rule, and rebuild.

## Use cases these tools are part of

When the owner asks for one of these, follow its page step by step.

| Use case | What it is | How the owner asks for it |
|---|---|---|
| `getGuide({ useCase: "reddit/contributorMaxxing" })` | Contributor maxxing: builders by what they share | "contributormaxxing", "find contributors", "find talented people who are out there who are interested in the same things that we're interested in", "use our reddit to load up gotomarketengineering", "find people who are posting on github inside of that subreddit", "find me all of the best githubs that have been posted in the past 7 days" |

## The tools in this guide

Each tool's own description carries its full usage, notes, live line and rules; `logGet` gives its exact inputs and a call that works.

| Tool | What it does | Usage |
|---|---|---|
| `redditSessionCheck` | Check the session | `log reddit session check --account <name> [--json]` |
| `redditReadSubreddits` | Find communities by keyword | `log reddit read subreddits --account <name> --query <words> [--json]` |
| `redditReadPosts` | List recent posts with links, optionally by host | `log reddit read posts --account <name> --subreddit <name> [--days <n>] [--linksTo <host>] [--json]` |
| `redditReadHome` | Read one home feed page | `log reddit read home --account <name> [--json]` |
| `redditReadPost` | Read a thread with comment IDs | `log reddit read post --account <name> --url <permalink> [--limit <n>] [--keepPartial] [--json]` |
| `redditSearch` | Find posts | `log reddit search --account <name> --query <text> [--absolute] [--limit <1-100>] [--communities <1-5>] [--days <1-365>] [--live] [--json]` |
| `redditSearchLive` | Find posts, live on Reddit | `redditSearch` with `--live` |
| `redditPost` | Post text: a dry run unless --live | `log reddit post --account <a> --subreddit <name> --title <title> [--text <text>] [--flair <flair>] [--overGate] [--approvedBy <who>] [--live] [--json]` |
| `redditPostLive` | Post text: a dry run unless --live, live on Reddit | `redditPost` with `--live` |
| `redditReply` | Comment or reply | `log reddit reply --account <a> --url <permalink> --text <text> [--comment <t1_id>] [--overGate] [--approvedBy <who>] [--live] [--json]` |
| `redditReplyLive` | Comment or reply, live on Reddit | `redditReply` with `--live` |
| `redditVote` | Vote: a dry run unless --live | `log reddit vote --account <name> (--url <post permalink> \| --target <t3_id\|t1_id>) [--direction up\|down\|none] [--approvedBy <who>] [--live] [--json]` |
| `redditVoteLive` | Vote: a dry run unless --live, live on Reddit | `redditVote` with `--live` |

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
- **Rule 53.** Verify current external facts from sources.
- **Rule 73.** For an unknown platform state, collate the goal, account/runtime, action, sent requests, answers, timing and page evidence.
- **Rule 94.** Every platform call goes through Log and its governor, never a scratch client with account tokens/cookies.
- **Rule 109.** Read the full relevant chat and current private context before drafting or sending.
