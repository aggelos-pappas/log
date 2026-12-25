# Reading and answering an email

Find an email in the account's Gmail, read it, and answer it in the owner's voice, on the account's own session, with no browser.

How the owner asks for it: "check my email", "check my gmail", "find the email from <someone>", "who emailed me about <something>", "reply to <someone> on gmail", "send an email to <someone>", "take that out of spam"

## Run it from a fresh context

Say: **"go on docs/useCases/gmail/emailReply.md for <someone>"**. The agent reads this page and runs the steps.

## The steps

<!-- stepsDiagram: written by `bun run docs:build` from the steps table below, not edited by hand -->
```mermaid
flowchart TD
  s0["1. Check the account is signed in; if it isn't, sign it in (signin…<br/><i>gmailSessionCheck, sessionsSignIn</i>"]
  s1["2. Or start from the alert: log tells you about each new email fro…<br/><i>gmailWatch</i>"]
  s2["3. Otherwise find the email with what Gmail's search box takes: fr…<br/><i>gmailList</i>"]
  s3["4. Read the whole conversation, with its files when they matter<br/><i>gmailRead</i>"]
  s4["5. Draft the answer only from facts the owner gave, and gate it<br/><i>voice</i>"]
  s5["6. Show the owner the draft and who it goes to<br/><i>gmailReply, gmailSend</i>"]
  s6["7. Send it, or save it as a draft<br/><i>gmailReplyLive, gmailSendLive</i>"]
  s7["8. Check it is in Sent, then tell the owner what went out<br/><i>gmailList</i>"]
  s8["9. Tidy up when asked: mark it, archive it, or take it out of Spam<br/><i>gmailChangeLive</i>"]
  s0 --> s1
  s1 --> s2
  s2 --> s3
  s3 --> s4
  s4 --> s5
  s5 --> s6
  s6 --> s7
  s7 --> s8
```
<!-- /stepsDiagram -->

| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 1 | Check the account is signed in; if it isn't, sign it in ([signing in](../inbox/signIn.md)) | `gmailSessionCheck` { account }, then `sessionsSignIn` { account, platform: "gmail" } | `loggedIn` |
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

- Up: [All use cases](../README.md)
- [Gmail](../../platforms/gmail/README.md) · [Signing an account in](../inbox/signIn.md)
- [Connect your agent](../../mcp.md) · [Trust](../../trust.md)
