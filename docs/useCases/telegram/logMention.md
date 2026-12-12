# @log from Telegram

The owner writes `@log` and what he wants in a Telegram chat, and the session in front of him does it, the same way an @log on X, Discord, Slack or Instagram does.

How the owner asks for it: "make @log work on telegram", "why didn't my telegram @log start anything", "watch my telegram"

## Run it from a fresh context

Say: **"go on docs/useCases/telegram/logMention.md"**. The agent reads this page and runs the steps.

## The steps

<!-- stepsDiagram: written by `bun run docs:build` from the steps table below, not edited by hand -->
```mermaid
flowchart TD
  s0["0. The session still works<br/><i>telegramSessionCheck</i>"]
  s1["1. The account's one live watcher is running<br/><i>telegramWatch</i>"]
  s2["2. The owner writes @log what to do in any Telegram chat<br/><i>the owner, in his own Telegram</i>"]
  s3["3. The @log reaches the session in focus<br/><i>the inbox hook ( THE OWNER MENTIONED LO…</i>"]
  s0 --> s1
  s1 --> s2
  s2 --> s3
```
<!-- /stepsDiagram -->

| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 0 | The session still works | `telegramSessionCheck` { account } | `loggedIn`, Telegram's own answer |
| 1 | The account's one live watcher is running | `telegramWatch` { account } (the inbox hook starts it and keeps it running; a second one attaches) | the watcher is live, or it says it attached to the one owner |
| 2 | The owner writes `@log <what to do>` in any Telegram chat | the owner, in his own Telegram | his message is in log.db as his own (`ownMessage`, source `live`) |
| 3 | The @log reaches the session in focus | the inbox hook (`>>> THE OWNER MENTIONED LOG`), routed like every platform ([inbox/logMention](../inbox/logMention.md)) | the session does what he asked and reports back |

## What the runs taught

- **Only the owner's own messages count.** The @log scan reads only messages Telegram marks as sent by the account, so nobody else in a group can start a session.
- **Only the chats he is active in are taken in.** Other people's messages are kept only in chats the owner wrote in during the last 14 days; the rest of his chats are left alone.

## Related

- Up: [All use cases](../README.md)
- [Telegram events](../../platforms/telegram/events/README.md) · [Telegram guide](../../guides/telegram.md)
