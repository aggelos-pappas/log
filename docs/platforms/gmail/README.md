# Gmail

log reads and answers a Gmail account's email with the account's own login, through the same requests Gmail's web page makes. There is no browser open while it works and no Google API key. Every command is `log gmail <command> …`, and each one is an MCP tool named `gmail<Command>`.

## Connect an account

1. Add it: `log localAccount add --platform gmail --account <your address>` (MCP `localAccountAdd`).
2. Sign in: `log sessions signIn --platform gmail --account <your address>` (MCP `sessionsSignIn`). The account's own browser opens on Google's sign-in page. The owner types the password and approves the two-step check; the agent never does.
3. Once the inbox shows, finish: `log sessions signIn --platform gmail --account <your address> --done`. The browser closes, the login is saved to the account, and Gmail is asked whether it works.

`log start` offers the same steps from a menu, and so does Gmail's card on the console's Connections page. When Google signs the account out, `log gmail session check` says so: run steps 2 and 3 again.

## Use it

| Command | What it does |
| --- | --- |
| `log gmail list --query "from:sam"` | Lists or searches, with what Gmail's own search box takes. Marks nothing read |
| `log gmail read --thread <id>` | Reads a conversation and leaves it unread; `--saveTo` downloads its files |
| `log gmail reply --thread <id> --text "…"` | Answers it, with Gmail's quote under it; `--all` answers everyone |
| `log gmail send --to … --subject … --text "…"` | Sends a new email; `--file` attaches files |
| `log gmail watch` | Takes in new email as it arrives. log keeps it running by itself |
| `log gmail change --thread <id> --to archive` | Also `read`, `unread`, `inbox`, `trash`, `star`, `unstar` and `notSpam` |

`reply`, `send` and `change` only show what they would do until they get `--live --approvedBy <who>`. `--draft` saves an email in Drafts instead of sending it. The voice check reads an email before it goes; `--overGate` sends it anyway when the owner said so.

The shared tools work too: `chatsList`, `messagesRead`, `messagesWatch` and `messagesSend` take a Gmail account.

## New email

The watch asks Gmail for new email every 5 minutes, so an alert can be up to 5 minutes behind. Gmail's web page has no push connection log can listen to yet, and every request counts towards the account's 500 a day. That is about 300 a day for looking, and one more for each look that finds new email, however many arrived.

- Email from a person is told to you, like a message on X.
- Promotions, social, forums, updates and automated senders are kept in log.db without waking anyone. A conversation you have written in is always told, unless the sender is automated.
- Drafts, spam and trash are left out.
- The first watch starts from now. Older email comes in when you read it.

The event types are in [Gmail events](events/README.md).

## How it works

| Part | Where |
| --- | --- |
| The account and its saved login | The account store `socialAccounts`, platform `GMAIL`, through `src/gmail/account/session` |
| The commands | `src/cli/gmail` |
| The engine | `python/gmailApi`, on the shared `python/platformKit/engine.py`; each account's governor is under `~/.logCli/gmail/<account>` |
| The client | `vendor/workingGmail`, a Python port of [felipefdl/working](https://github.com/felipefdl/working) (MIT), with its protocol guide in `rust/gmail-protocol.md` |

The engine opens `mail.google.com` once with the saved login and takes the page's own token. Then it makes three kinds of request: `/sync/u/0/i/bv` lists, `/sync/u/0/i/fd` reads a conversation, and `/sync/u/0/i/s` changes something. An email is saved as a draft first, then that same draft is sent, as Gmail's own page does it. Gmail's code 0 is the only success, and nothing is sent twice.

## Not built yet

Forwarding, signatures, the owner's own labels, sending or discarding a draft saved earlier, and reacting to an email.

## Related

- Up: [All use cases](../../useCases/README.md)
- [Reading and answering an email](../../useCases/gmail/emailReply.md) · [Gmail spec](../../specs/gmail.md) · [Gmail guide](../../guides/gmail.md) · [Browsers](../../browsers.md)
- Across: [YouTube](../youtube/README.md) · [Fiverr](../fiverr/README.md)
