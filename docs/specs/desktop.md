---
title: "The desktop app"
---

# The desktop app

log's notification cards in a corner of the screen, in an installed app for Windows and macOS (Tauri 2, `src/desktop/app`). The app is a see-through window and nothing else: what it shows, what it plays and which chats stay quiet are log's own code (`src/desktop/cards`), run from the log on that computer, so the cards are the map's cards and nothing leaves the machine. Rules 6, 47, 55, 63, 154, 172 and 179.

## The app and log

### REQ-DESKTOP-01: The app starts log's own host and stops with it

The app reads `~/.logCli/desktop/host.json`, which `log desktop start` and the host itself write, and runs that log's `src/desktop/cards/run.ts` with that Bun. With no such file it looks for the global install, and with neither it says how to set log up. The host tells the app one JSON line at a time what to do: `ready` with the page's address, `solid` with the boxes that take the pointer, `place`, `login`, `open` with the addresses to try, and `quit`. The host ends when the app does, and the app starts a host that ended again, up to five times.

Checked by: code

### REQ-DESKTOP-02: The page is served to the app alone

The page is served on `127.0.0.1` at a free port, behind a key made for that run. A request without the key, or from another host or origin, is refused. A card opens `https` links, and `discord` and `tg` links to an app on this computer, and nothing else; the host and the app each check that.

Checked by: code

### REQ-DESKTOP-03: The window never gets in the way

The window is see-through, always on top, off the taskbar and never takes the keyboard. Only the cards and the pill take the pointer; everywhere else a press goes to what is behind.

Checked by: code

## The cards

### REQ-DESKTOP-04: New messages and engagement land as cards

New messages, mentions, replies, likes, reposts and follows from the workspace's own event record land as they arrive, drawn by the map's own notification card. Ignored servers and chats, hated people, muted chats and quiet hours are kept off, a chat the owner has just written in stays quiet for three minutes, and talk in a group shows at most one card in five minutes. A missed card is still in log: the cards only read.

Checked by: code

### REQ-DESKTOP-05: Cards stack, float and make a sound

The newest card is in front, with up to two behind it and the rest waiting. Each plays a short bell as it lands, and goes after nine seconds unless the pointer is on the stack. A card whose picture is still coming waits up to a minute for it first. All three stay while it is: the card under the pointer comes to the front where it lies, and the others go behind it on either side. Cards drift like the map's. A held card tilts with the pull and a light runs through it; let go near and it springs back, thrown further it leaves, and a press opens its chat (REQ-DESKTOP-10). A chat too long for the card loses its oldest messages first, so the newest always shows.

Checked by: code

### REQ-DESKTOP-06: A person looks the same on every card

A card shows the picture log keeps for that person. With none kept, `liveFace` asks Discord, Instagram, Telegram or X for it when a card draws them, through that account's one session and governor, and log keeps it. X hands out faces 48 pixels wide, so log keeps the 200 pixel one instead, and `faceBytes` swaps a small one kept before this the first time a card draws it, from X's public picture address. Someone the platform says has no picture isn't asked about again for three days, and one that didn't come for ten minutes. A Discord person log knows by name alone is found by the message they sent. With no picture at all, it shows up to two initials on a colour picked from the name, so the same name has the same colour on the map, in chat cards and on the desktop. The owner's own picture on a platform with none is the one from their busiest account that has one.

Checked by: code

### REQ-DESKTOP-09: A sent picture shows on every card

A message sent with a picture, GIF or video shows it on every card that draws the message: these cards, the map's and the ones in an AI chat. Several pictures in one message all show. What else a message can hold is in [messageContent.md](messageContent.md). `keptPicture` gives the small copy log.db keeps of a described file, or the file itself while it is there. With neither, `livePicture` reads it from Discord, Instagram, Telegram or X through that account's one session and governor, only when a card draws it, and holds it in memory alone: up to 30 minutes and 16 MB. X Chat's are encrypted, so they open with the saved PIN. A refusal stops picture reads for that account until log's server starts again. A video shows its still.

Instagram's view-once photos are left alone. Slack pictures show only when log kept a copy. While a picture is slow or its engine is starting, the card says what was sent in plain words, asks again by itself and swaps the picture in. An engine that finds no picture says why in log's own output.

Checked by: code

### REQ-DESKTOP-10: A press opens the app itself, on that chat

A press on a card, or on its platform's icon, brings that chat to the front. Discord and Telegram open in their own app when it is on this computer: Discord on the message, a Telegram group on the message and a Telegram person on their chat. Everything else, and those two with no app, opens in the browser: X, Instagram, Slack and Gmail on the chat or email, and a like, reply or mention on its post. Telegram has no link to a small group or to a person without a handle, so there its app only comes to the front.

The desktop app does the opening, because Windows only lets the app that was just pressed put another in front. It tries the addresses in order and stops at the first that opens. An app older than this one opens the browser as before.

Checked by: code

### REQ-DESKTOP-11: What is loading shimmers

A face, photo, video still or link preview that is still coming holds its place with a moving shimmer, on these cards, the map's and the ones in an AI chat. It gives way to the picture, or to the initials or plain words when none comes, and a face that failed is asked for twice more. A card grows or shrinks to fit a link's preview when it lands. With reduced motion on, the shimmer stays still.

Checked by: code

## Settings and commands

### REQ-DESKTOP-07: The pill holds the settings

The pill beside the cards shows the last ones again and opens the settings: where the cards sit, light or dark, the sound and its volume, whether the app opens at sign-in (off until turned on), and closing it. They are kept in log.db's state under `desktopCards`.

Checked by: code

### REQ-DESKTOP-08: Everything is a log command

`log desktop start`, `stop`, `status`, `mute`, `install` and `build` (MCP `desktopStart` and the rest) open, close and describe the app, keep one chat off the cards, open the installer and make a new one. `build` makes the installer for the computer it runs on: an `.exe` that installs for the current user on Windows, a `.dmg` on macOS.

Checked by: code

Related: [the specs index](README.md), [log's desktop app](../desktop.md), [Telegram](telegram.md), [X Chat](xChat.md), [the media describer](mediaDescriber.md)
