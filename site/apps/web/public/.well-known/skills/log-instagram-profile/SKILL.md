---
name: log-instagram-profile
description: "Changing an Instagram profile. A log play (docs/useCases/instagram/profile.md): Change the account's display name, bio, link or username with Instagram's own web profile save, the call the Edit profile page's Submit sends (`POST /api/v1/web/accounts/edit/`, recorded with `log inspect` on 2026-12-04), on the account's web session. No browser. The profile is read the way that page reads it (`web_form_data`) before and after, and Instagram's own answer decides: every new value must show in it, or the run says which didn't take."
when_to_use: "Use when the owner asks for this, in words like: \"change the bio on instagram\", \"rename the instagram account\", \"change the instagram username to this\", \"rebrand the instagram\""
metadata:
  summary: "Changing an Instagram profile"
---

# Changing an Instagram profile

This is the log play `instagram/profile`. Before anything else, call the log MCP tool `getGuide({ useCase: "instagram/profile" })`: it returns this page and makes it the session's play, so every log tool's answer says which step you are on and a send with no play loaded is refused (rules 157, 158). Then follow the steps in order.

Draft every message from that person's own thread and the owner's real replies (`voice` with no text, `search`), never from memory, and never send two that read alike (`sameAsSent`).

Change the account's display name, bio, link or username with Instagram's own web profile save, the call the Edit profile page's Submit sends (`POST /api/v1/web/accounts/edit/`, recorded with `log inspect` on 2026-12-04), on the account's web session. No browser. The profile is read the way that page reads it (`web_form_data`) before and after, and Instagram's own answer decides: every new value must show in it, or the run says which didn't take.

How the owner asks for it: "change the bio on instagram", "rename the instagram account", "change the instagram username to this", "rebrand the instagram"

## Run it from a fresh context

Say: **"go on docs/useCases/instagram/profile.md"**, with the new name, bio, link or username. The agent reads this page and runs the steps.

## The steps


| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 0 | Read the profile as it is now | `instagramProfileShow` { account } | Instagram's answer gave the username, name, bio and link |
| 1 | Check the change without sending | `instagramProfileEdit` { account, name, bio, link, username } | the dry run names every value it would set |
| 2 | Show the owner the old and new values, and get a yes | the reply to the owner | the owner approved these values |
| 3 | Change it | `instagramProfileEditLive` { account, name, bio, link, username, approvedBy, confirmLive: true } | Instagram's answer, read again, shows every new value |
| 4 | Tell the owner what came back | the reply to the owner | the before and after, or Instagram's refusal as it was given |

## What to know

- **Limits are checked before anything is sent.** A name of at most 30 characters, a bio of at most 150, a username of 1-30 letters, digits, dots and underscores (no leading, trailing or double dot), an http(s) link (or "" to clear it).
- **The before is printed**, so any change can be put back with the same command.
- **The profile picture isn't built yet.** Its web call hasn't been recorded; until it is, the picture is changed by hand.
- **The link may not take.** Instagram's web page says links are edited only in the app; a link it ignores comes back as `profileNotChanged`.
- **Use the account's web session.** The mobile API (instagrapi `account_edit`) refused the web login on 2026-12-03 (`LoginRequired`) and Instagram signed the session out, so the edit goes through the web call only.
- **A username Instagram won't give** (taken, or changed too recently) comes back as `profileRefused` with Instagram's words.
- **A rebrand isn't done in one go.** On an old account the name, username and bio go out on different days, a change at a time (rule 94).
- **A refusal stops the run.** Nothing is retried (rule 94).

## Related

- Up: [All use cases](https://github.com/matthewdonsemail-lab/log/blob/main/docs/useCases/README.md)
- [The Instagram platform](https://github.com/matthewdonsemail-lab/log/blob/main/docs/platforms/instagram/README.md) · [Commenting on Instagram](../log-instagram-comment/SKILL.md)
