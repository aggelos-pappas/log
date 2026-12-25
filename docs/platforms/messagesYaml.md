# messages.yaml: every type of message a platform has

Every platform has one file, `src/<platform>/messages.yaml`. It lists each type of message people can send there, by the platform's own name for it, and says what log reads it as.

`log platform schema <platform>` (MCP `platformSchema`) shows the list. `bun run check:messageTypes` runs every example in it through log's own reader on every commit, so the list can't say something the code doesn't do.

## Example

```yaml
platform: telegram
reads: all
source: "https://core.telegram.org/schema"
lists:
  - {file: "vendor/telegramClient/TelegramSchema.tl", match: "^(messageMedia\\w+|messageAction\\w+)#"}
types:
  messageMediaDice:
    example: {message: "", media: {_: "messageMediaDice", emoticon: "🎲", value: 6}}
    shown: [{kind: "event", sort: "dice", text: "🎲 landed on 6"}]
notMessages:
  messageMediaEmpty: "Telegram's way of saying there is no media"
```

## Fields

| Field | What it says |
|---|---|
| `reads` | `all`: every type is read and listed. `words`: only a message's words are read. `none`: log doesn't read messages there. |
| `why` | Needed with `words` and `none`: the reason. |
| `order` | The calls that read messages, in the order the platform's own site makes them. Needed when `types` are listed but `reads` isn't `all` yet. See [the order](#the-order). |
| `source` | Where the list of types comes from: the platform's page or the library. |
| `lists` | Files in this repo that name the platform's types: a library's own code, or `src/<platform>/messageTypeNames.txt`, copied from the platform's published list. `match` finds one name a time, `after` starts at a place in the file and stops at the next `}`, and `prefix` goes before each name. Every name found has to be in the file. |
| `types` | One entry per type. `example` is a made-up message as the platform sends it. `shown` is exactly what log reads it as, in the kinds of `CONTENT_SCHEMA` (`src/media/content/types.ts`). `[]` means its own words are all there is. |
| `notRead` | Types the platform has that log doesn't read yet, each with the reason. |
| `notMessages` | Names in a list that aren't messages, such as a read marker, each with the reason. |

A type that comes in several shapes has one entry for each, with the shape after a dot: `messageMediaDocument.voice`, `0.picture`. Discord numbers its types, so its entries are the number and Discord's name: `7.USER_JOIN`.

Examples are made up. Never paste a real message: this repo is public.

## The order

A platform keeps one live connection open and expects every call in the order its own site makes them. `order` writes that down before anything is built:

| Field | What it says |
|---|---|
| `from` | `recording`: log recorded the site doing it. `siteCode`: read in the site's own scripts. `openSource`: read in a client that works with the site. |
| `source` | Which recording, script or client, and what hasn't been tried yet. |
| `steps` | One entry a call: `via`, `call` and what it `does`. |

`via` is `page` (loading a page), `request`, `connect` (opening the live connection) or `live` (sent or received on the connection that is already open). There is exactly one `connect`, and no `live` step comes before it. The check fails otherwise.

`from` isn't proof that log can do it. `reads` turns to `all` only after log has done it with a signed-in account.

## Adding a type

1. Add the entry with its `example` and the `shown` you want.
2. Make the platform's reader in `python/platformKit/content/` give that answer.
3. Run `bun run check:messageTypes`.

If no kind fits, add one to `CONTENT_SCHEMA` with its element under `src/memory/map/app/elements/`. Don't use `unknown` for a type you know.

## A new platform

`log new platform` writes the file with `reads: none`. A reader can be ready before log connects to the platform: list its `types` and the `order`, keep `reads: none` and say in `why` what is missing. Once log reads messages there, the check fails until `reads` is `all`, every type is listed, a reader is in `READERS` (`python/platformKit/content/readers.py`) and the platform's engine calls it.

## What the check can't see

It knows the types in the files under `lists`. Instagram, LinkedIn, Gmail, Discord, Fiverr, TikTok, Reddit and Facebook have a `messageTypeNames.txt`: the names on the platform's published list, in its own web code or in an open source client, with the page and the day it was read. A type added to that page since isn't seen until the file is copied again. A shape of a type (`media.video`) isn't in those lists either, so only its own example holds it. A message of a type nobody listed is still kept: it is saved as `unknown` with the platform's own name for it, and a card says log can't draw it yet.

Related: [What log can do on a platform](schemaYaml.md), [what a message holds](../specs/messageContent.md), [what each platform still misses](firstClass.md)
