---
name: log-gmail-email-reply
description: "Reading and answering an email. A log play (docs/useCases/gmail/emailReply.md): Find an email in the account's Gmail, read it, and answer it in the owner's voice, on the account's own session, with no browser."
when_to_use: "Use when the owner asks for this, in words like: \"check my email\", \"check my gmail\", \"find the email from <someone>\", \"who emailed me about <something>\", \"reply to <someone> on gmail\", \"send an email to <someone>\", \"take that out of spam\""
metadata:
  summary: "Reading and answering an email"
---

# Reading and answering an email

This is the log play `gmail/emailReply`. Before anything else, call the log MCP tool `getGuide({ useCase: "gmail/emailReply" })`: it returns this page and makes it the session's play, so every log tool's answer says which step you are on and a send with no play loaded is refused (rules 157, 158). Then follow the steps in order.

Draft every message from that person's own thread and the owner's real replies (`voice` with no text, `search`), never from memory, and never send two that read alike (`sameAsSent`).

Find an email in the account's Gmail, read it, and answer it in the owner's voice, on the account's own session, with no browser.

How the owner asks for it: "check my email", "check my gmail", "find the email from <someone>", "who emailed me about <something>", "reply to <someone> on gmail", "send an email to <someone>", "take that out of spam"

## Run it from a fresh context

Say: **"go on docs/useCases/gmail/emailReply.md for <someone>"**. The agent reads this page and runs the steps.

## The steps


| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 1 | Check the account is signed in; if it isn't, sign it in ([signing in](../log-inbox-sign-in/SKILL.md)) | `gmailSessionCheck` { account }, then `sessionsSignIn` { account, platform: "gmail" } | `loggedIn` |
| 2 | Or start from the alert: log tells you about each new email from a person, with its conversation. If alerts stopped, the watch is the account's one owner and is started again by `watchersStart` | `gmailWatch` { account } | the conversation's `thread-f:` id, straight to step 4 |
| 3 | Otherwise find the email with what Gmail's search box takes: `from:sam`, `in:spam`, `is:unread`, or plain words | `gmailList` { account, query } | the conversation's `thread-f:` id |
| 4 | Read the whole conversation, with its files when they matter | `gmailRead` { account, thread, saveTo? } | what they asked, and what was said before |
| 5 | Draft the answer only from facts the owner gave, and gate it | `voice` { to, context, text } | it passes, or the owner says to send it anyway |
| 6 | Show the owner the draft and who it goes to | `gmailReply` { account, thread, text }, or `gmailSend` for a new email | the owner says to send it |
| 7 | Send it, or save it as a draft | `gmailReplyLive` or `gmailSendLive` { account, text, approvedBy: "<owner>", confirmLive: true, overGate?, draft? } | Gmail takes it |
| 8 | Check it is in Sent, then tell the owner what went out | `gmailList` { account, query: "in:sent to:<address>" } | the sent email, with its time |
| 9 | Tidy up when asked: mark it, archive it, or take it out of Spam | `gmailChangeLive` { account, thread, to, approvedBy: "<owner>", confirmLive: true } | Gmail takes the change |

## What the runs taught

- **Search the way a person would write it.** "Paid posts" found only newsletters. Adding "collaboration" and leaving out Gmail's promotions (`-category:promotions -unsubscribe`) found the one real person.
- **Gmail's answer to a click is not proof.** A "not spam" click in the browser looked done while the email stayed in Spam. List `in:spam` again and read what is there.
- **A reply in a spam conversation stays out of Sent.** Take the conversation out of Spam so the answer to it lands in the inbox.

## Related

- Up: [All use cases](https://github.com/matthewdonsemail-lab/log/blob/main/docs/useCases/README.md)
- [Gmail](https://github.com/matthewdonsemail-lab/log/blob/main/docs/platforms/gmail/README.md) · [Signing an account in](../log-inbox-sign-in/SKILL.md)
- [Connect your agent](https://github.com/matthewdonsemail-lab/log/blob/main/docs/mcp.md) · [Trust](https://github.com/matthewdonsemail-lab/log/blob/main/docs/trust.md)
