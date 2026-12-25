# Gmail events

What `log gmail watch`, its catch-up and `log gmail read` keep in log.db for a Gmail account. The names are the event types in `KNOWN_TYPES.gmail` (`src/inbox/store/types.ts`).

| Event type | From Gmail | What log does with it |
|---|---|---|
| `message` | An email from someone else, in the inbox or a conversation there | From a person: goes to the inbox. Automated or in a bulk tab: kept with source `backfill`, waking nobody |
| `ownMessage` | An email the account sent, by the owner or by log | Kept as the owner's own |
| `watching` | log | The watcher started |
| `open` | log | Gmail opened with the saved login; carries the account's address and the position it starts from |
| `closed` | log | Three looks in a row failed to connect: a gap opens and is caught up later |

A chat is a conversation (`thread-f:…`), its name is the subject, and a sender's id is the email address. Quoted earlier emails are left out of the text, which is kept up to 20,000 characters. Attachments are kept by name; `gmailRead` with `saveTo` downloads them.

## Related

- Up: [Gmail](../README.md)
- [Event types](../../../eventTypes.md) · [Gmail spec](../../../specs/gmail.md)
