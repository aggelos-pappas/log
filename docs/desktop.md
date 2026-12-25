---
title: "The desktop app"
---

# The desktop app

New messages, mentions, likes and follows as cards in a corner of your screen, with a sound. It is a small app for Windows and macOS that shows what the log on your computer already has. What it must do is in [its spec](specs/desktop.md).

## Install

```bash
log desktop install
log desktop start
```

`install` opens the installer. When there isn't one yet it builds it first, which needs [Rust](https://rustup.rs) and takes a few minutes. The app isn't signed yet, so Windows or macOS may ask you to confirm it the first time.

macOS builds are made on a Mac: `log desktop build` there, or the `desktop` workflow on GitHub, which keeps the `.dmg` with its run.

## Use

- A card goes by itself after nine seconds. Keep the pointer on the stack and they all stay.
- Move the pointer onto a card behind and it comes to the front.
- Press a card, or the logo on it, to open that chat: in Discord's or Telegram's own app when you have it, otherwise in the browser. Throw it to be rid of it.
- log's logo on the pill brings the last cards back. The cog opens the settings.
- `log desktop mute <chat>` keeps one chat off the cards. `log desktop status` shows what is on, and `log desktop stop` closes the app.

## When nothing shows

`~/.logCli/desktop/cards.log` holds what went wrong. Nothing shows for a chat you have just written in, for ignored or muted chats, or while quiet hours are on.
