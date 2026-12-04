# youtube

A YouTube account's session, its cookies, and posting or deleting a video through YouTube Studio.

Written by `bun run docs:build` from the code, the skills and AGENTS.md. Not edited by hand: change the command's usage, its skill or the rule, and rebuild.

## Use cases these tools are part of

When the owner asks for one of these, follow its page step by step.

| Use case | What it is | How the owner asks for it |
|---|---|---|
| `getGuide({ useCase: "youtube/delete" })` | Deleting a video on YouTube | "delete the youtube video", "take it down from youtube", "remove the test video from the channel" |
| `getGuide({ useCase: "youtube/post" })` | Posting a video on YouTube | "post this on youtube", "upload the video to youtube", "put it on the channel", "publish it on youtube" |

## The tools in this guide

Each tool's own description carries its full usage, notes, live line and rules; `logGet` gives its exact inputs and a call that works.

| Tool | What it does | Usage |
|---|---|---|
| `youtubeSessionCheck` | Check that YouTube still accepts one account's saved session, sending… | `log youtube session check --account <accountName> [--json]` |
| `youtubePost` | Publish one video to YouTube through the account's own browser | `log youtube post --account <accountName> --video <path> --title "<title>" [--description "<text>"] [--visibility private] [--short] [--madeForKids no] --alteredContent [--channel <channelId>] [--approvedBy <who>] [--live] [--now] [--json]` |
| `youtubePostLive` | Publish one video to YouTube through the account's…, live on YouTube | `log youtube post --account <accountName> --video <path> --title "<title>" [--description "<text>"] [--visibility private] [--short] [--madeForKids no] --alteredContent [--channel <channelId>] [--approvedBy <who>] [--live] [--now] [--json]` |
| `youtubeDelete` | Delete one of the account's own YouTube videos for good through the… | `log youtube delete --account <accountName> --id <videoId> [--approvedBy <who>] [--live] [--now] [--json]` |
| `youtubeDeleteLive` | Delete one of the account's own YouTube videos for…, live on YouTube | `log youtube delete --account <accountName> --id <videoId> [--approvedBy <who>] [--live] [--now] [--json]` |

## The rules these tools fall under

Each by its number and first line. The full text is in AGENTS.md (`log://agents`); the core rules are in full in `getGuide({ topic: "logMcpInstructions" })`.

- **Rule 8.** Platform actions require the user authorization their tool defines.
- **Rule 29.** Record a browser page with the existing inspect tool before implementing actions on it.
- **Rule 30.** Complete the authorized task.
- **Rule 31.** Turn a repeatable recorded browser procedure into its flow, deterministic machine, documentation and matching CLI/MCP surface.
- **Rule 35.** Browser work uses one account browser through its day, with actions as tabs/steps; close only for a logged lifecycle reason.
- **Rule 38.** Do not introduce discussions of Meta/Facebook rules, terms, eligibility or account ownership unless The owner raises them.
- **Rule 39.** Use only the scope, options and intent The owner stated or implied.
- **Rule 40.** Do not propose physical infrastructure unless The owner asks.
- **Rule 41.** Paid work must stay within the authorized task and spend.
- **Rule 73.** For an unknown platform state, collate the goal, account/runtime, action, sent requests, answers, timing and page evidence.
- **Rule 94.** Every platform call goes through Log and its governor, never a scratch client with account tokens/cookies.
