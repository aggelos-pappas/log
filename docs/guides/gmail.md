# gmail

A Gmail account: its session, listing and searching its emails, reading a conversation with its files, the live watch, sending and answering emails or saving them as drafts, and marking, archiving, trashing or taking one out of Spam.

Written by `bun run docs:build` from the code, the skills and AGENTS.md. Not edited by hand: change the command's usage, its skill or the rule, and rebuild.

## Use cases these tools are part of

When the owner asks for one of these, follow its page step by step.

| Use case | What it is | How the owner asks for it |
|---|---|---|
| `getGuide({ useCase: "gmail/emailReply" })` | Reading and answering an email | "check my email", "check my gmail", "find the email from <someone>", "who emailed me about <something>", "reply to <someone> on gmail", "send an email to <someone>", "take that out of spam" |

## The tools in this guide

Each tool's own description carries its full usage, notes, live line and rules; `logGet` gives its exact inputs and a call that works.

| Tool | What it does | Usage |
|---|---|---|
| `gmailSessionCheck` | Check that Gmail still accepts one account's saved session, sending… | `log gmail session check --account <accountName> [--json]` |
| `gmailList` | List or search the account's emails, newest first, marking nothing… | `log gmail list --account <accountName> [--query "<search>"] [--limit <n>] [--page <n>] [--json]` |
| `gmailRead` | Read one email conversation, leaving it unread in Gmail | `log gmail read --account <accountName> --thread <threadId> [--quotes] [--saveTo <folder>] [--json]` |
| `gmailSend` | Send one new email, or save it as a draft | `log gmail send --account <accountName> --to <address[,address]> --subject "<subject>" --text "<email>" [--cc <a,b>] [--bcc <a,b>] [--file <path[,path]>] [--draft] [--overGate] [--approvedBy <who>] [--live] [--json]` |
| `gmailSendLive` | Send one new email, or save it as a draft, live on Gmail | `log gmail send --account <accountName> --to <address[,address]> --subject "<subject>" --text "<email>" [--cc <a,b>] [--bcc <a,b>] [--file <path[,path]>] [--draft] [--overGate] [--approvedBy <who>] [--live] [--json]` |
| `gmailReply` | Answer an email conversation, or save the answer as a draft | `log gmail reply --account <accountName> --thread <threadId> --text "<email>" [--all] [--file <path[,path]>] [--draft] [--overGate] [--approvedBy <who>] [--live] [--json]` |
| `gmailReplyLive` | Answer an email conversation, or save the answer as a…, live on Gmail | `log gmail reply --account <accountName> --thread <threadId> --text "<email>" [--all] [--file <path[,path]>] [--draft] [--overGate] [--approvedBy <who>] [--live] [--json]` |
| `gmailChange` | Mark a conversation read or unread, archive, trash, star it or take… | `log gmail change --account <accountName> --thread <threadId> --to <read\|unread\|archive\|inbox\|trash\|star\|unstar\|notSpam> [--approvedBy <who>] [--live] [--json]` |
| `gmailChangeLive` | Mark a conversation read or unread, archive, trash…, live on Gmail | `log gmail change --account <accountName> --thread <threadId> --to <read\|unread\|archive\|inbox\|trash\|star\|unstar\|notSpam> [--approvedBy <who>] [--live] [--json]` |
| `gmailWatch` | Take in a Gmail account's new messages as they arrive, sending nothing | `log gmail watch --account <accountName> [--seconds <s>] [--inbox] [--json]` |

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
- **Rule 94.** Every platform call goes through Log and its governor, never a scratch client with account tokens/cookies.
- **Rule 105.** One platform/account owns one continuous engine session and push connection.
- **Rule 109.** Read the full relevant chat and current private context before drafting or sending.
- **Rule 123.** Platforms use their existing push/watch path to keep private records current.
- **Rule 133.** Claim a chat before acting; consult recent actions, preserve claim generation and check it before subsequent message parts.
- **Rule 137.** Preserve current context-aware voice and AI-artifact gates for messages sent as The owner.
- **Rule 138.** Media and voice-note context uses the existing private media descriptions and transcripts.
