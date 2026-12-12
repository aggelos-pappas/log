# Telegram Web A's TL schema

`api.tl` is Telegram Web A's TL schema, copied from
`Ajaxy/telegram-tt` → `src/lib/gramjs/tl/static/api.tl` at commit
`96f6294763b2` (2026-12-07), fetched with the GitHub API:

```bash
gh api repos/Ajaxy/telegram-tt/contents/src/lib/gramjs/tl/static/api.tl --jq '.content' | base64 -d > api.tl
```

It names every constructor and method the web client can speak, `name#id`, so a
recorded call can be named by its id (the CRC32 of the name).

Compared with `vendor/telegramClient/TelegramSchema.tl` (layer 225): 1,228
method names here against 1,095 there, every one of those 1,095 included here,
and 133 that are only here (`account.webBrowserSettings`, `ephemeral.*`,
`communities.*`, `auth.firebasePnv*`, ...).

The upstream repository is Telegram Web A, GPL v3; this folder holds only the
schema file.
