# telegram

A Telegram account: its session, its chats, reading a chat, the live watch, sending, a group's info, leaving or joining a group, and any Telegram Web A method through the account's governor.

Load next, when the work needs it: getGuide({ topic: "sessions" }) (Whether each account's saved session still works, from the platform's own answer, with the next step to sign it back in); getGuide({ topic: "accountBrowser" }) (An account's one browser on any platform: opening it through its gates, stepping through a page in the repl, where every open browser is, the live view for signing in, AdsPower profiles and local accounts).

Written by `bun run docs:build` from the code, the skills and AGENTS.md. Not edited by hand: change the command's usage, its skill or the rule, and rebuild.

## Use cases these tools are part of

When the owner asks for one of these, follow its page step by step.

| Use case | What it is | How the owner asks for it |
|---|---|---|
| `getGuide({ useCase: "telegram/dmReply" })` | Reading and answering a Telegram message | "reply to <someone> on telegram", "what did <someone> say on telegram", "who mentioned me on telegram", "answer that telegram message" |
| `getGuide({ useCase: "telegram/leaveGroup" })` | Reading Telegram chats and leaving a group | "read my telegram chats", "what's in <group> on telegram", "leave <group> on telegram", "get me out of that telegram group" |
| `getGuide({ useCase: "telegram/logMention" })` | @log from Telegram | "make @log work on telegram", "why didn't my telegram @log start anything", "watch my telegram" |

## The tools in this guide

Each tool's own description carries its full usage, notes, live line and rules; `logGet` gives its exact inputs and a call that works.

| Tool | What it does | Usage |
|---|---|---|
| `telegramSessionCheck` | Check that Telegram still accepts one account's saved session… | `log telegram session check --account <accountName> [--json]` |
| `telegramSessionSignIn` | Send a code, sign in with it, or finish 2FA for one account | `log telegram session signIn --account <accountName> [--phone +<country><number>] [--code <code>] [--password <password>] [--apply --approvedBy <who>] [--json]` |
| `telegramSessionSignInLive` | Send a code, sign in with it, or finish 2FA for one…, live on Telegram | `log telegram session signIn --account <accountName> [--phone +<country><number>] [--code <code>] [--password <password>] [--apply --approvedBy <who>] [--json]` |
| `telegramSessionImport` | Import an MTProto session another client of the same account saved… | `log telegram session import --account <accountName> [--from <session.json>] [--json]` |
| `telegramSessionInfo` | What session the engine holds for one account | `log telegram session info --account <accountName> [--json]` |
| `telegramChats` | A Telegram account's chats newest first, with their ids, sending… | `log telegram chats --account <accountName> [--limit <n>] [--archived] [--json]` |
| `telegramRead` | A Telegram chat's latest messages, oldest first, sending nothing | `log telegram read --account <accountName> --chat <id\|@username\|title> [--limit <n>] [--offsetId <messageId>] [--json]` |
| `telegramGroupInfo` | A Telegram group or channel's title, description and member count… | `log telegram group info --account <accountName> --chat <id\|@username\|title> [--json]` |
| `telegramGroupLeave` | Leave a Telegram group or channel, confirmed by Telegram's own… | `log telegram group leave --account <accountName> --chat <id\|@username\|title> [--approvedBy <who>] [--live] [--json]` |
| `telegramGroupLeaveLive` | Leave a Telegram group or channel, confirmed by…, live on Telegram | `log telegram group leave --account <accountName> --chat <id\|@username\|title> [--approvedBy <who>] [--live] [--json]` |
| `telegramGroupJoin` | Join a Telegram group or channel by @username or invite link | `log telegram group join --account <accountName> --chat <@username\|t.me link\|invite link> [--approvedBy <who>] [--live] [--json]` |
| `telegramGroupJoinLive` | Join a Telegram group or channel by @username or…, live on Telegram | `log telegram group join --account <accountName> --chat <@username\|t.me link\|invite link> [--approvedBy <who>] [--live] [--json]` |
| `telegramApiMethods` | Every Telegram Web A method with its id and the log command or call… | `log telegram api methods [--search <text>] [--json]` |
| `telegramApiCall` | Send one Telegram Web A method through the account's session and… | `log telegram api call --account <accountName> --method <name> [--params <json>] [--approvedBy <who>] [--live] [--json]` |
| `telegramApiCallLive` | Send one Telegram Web A method through the account's…, live on Telegram | `log telegram api call --account <accountName> --method <name> [--params <json>] [--approvedBy <who>] [--live] [--json]` |
| `telegramWatch` | Take a Telegram account's messages in as Telegram pushes them, on its… | `log telegram watch --account <accountName> [--seconds <s>] [--inbox] [--json]` |
| `telegramSend` | Send a message on Telegram, on the direct-API engine | `log telegram send --account <accountName> --chat <id\|@username\|title> --text "<message>" [--asOne] [--approvedBy <who>] [--live] [--json]` |
| `telegramSendLive` | Send a message on Telegram, on the direct-API engine, live on Telegram | `log telegram send --account <accountName> --chat <id\|@username\|title> --text "<message>" [--asOne] [--approvedBy <who>] [--live] [--json]` |

## The rules these tools fall under

Each by its number and first line. The full text is in AGENTS.md (`log://agents`); the core rules are in full in `getGuide({ topic: "logMcpInstructions" })`.

- **Rule 8.** Platform actions require the user authorization their tool defines.
- **Rule 26.** Stream progress while work runs, one meaningful line per stage, with the run log retained.
- **Rule 30.** Complete the authorized task.
- **Rule 38.** Do not introduce discussions of Meta/Facebook rules, terms, eligibility or account ownership unless The owner raises them.
- **Rule 39.** Use only the scope, options and intent The owner stated or implied.
- **Rule 40.** Do not propose physical infrastructure unless The owner asks.
- **Rule 41.** Paid work must stay within the authorized task and spend.
- **Rule 73.** For an unknown platform state, collate the goal, account/runtime, action, sent requests, answers, timing and page evidence.
- **Rule 79.** Flow controls must match deterministically by the recorded role/name and scope; ambiguous, missing or disabled controls refuse.
- **Rule 90.** Preserve platform message splitting: draft lines send as separate messages unless The owner explicitly requests the supported asOne behavior.
- **Rule 94.** Every platform call goes through Log and its governor, never a scratch client with account tokens/cookies.
- **Rule 105.** One platform/account owns one continuous engine session and push connection.
- **Rule 109.** Read the full relevant chat and current private context before drafting or sending.
- **Rule 123.** Platforms use their existing push/watch path to keep private records current.
- **Rule 133.** Claim a chat before acting; consult recent actions, preserve claim generation and check it before subsequent message parts.
- **Rule 137.** Preserve current context-aware voice and AI-artifact gates for messages sent as The owner.
- **Rule 160.** Answer eligible chat reads from log.db when the owner is live, caught up and the needed history is present/backfilled.
