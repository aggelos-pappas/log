---
name: log-discord-away-rooms
description: "Setting the away switch and its rooms on Discord. A log play (docs/useCases/discord/awayRooms.md): The owner picks the server channels log may answer in while he is not there, and turns that on or off. The list holds rooms by name: one channel of a server, or a whole server. Nothing is sent by setting it. With the switch off, or in a room that is not listed, nothing is answered for him."
when_to_use: "Use when the owner asks for this, in words like: \"you can answer in the help channel of that server while I'm away\", \"turn away on\", \"stop answering for me\", \"which rooms are you allowed in?\""
metadata:
  summary: "Setting the away switch and its rooms on Discord"
---

# Setting the away switch and its rooms on Discord

This is the log play `discord/awayRooms`. Before anything else, call the log MCP tool `getGuide({ useCase: "discord/awayRooms" })`: it returns this page and makes it the session's play, so every log tool's answer says which step you are on and a send with no play loaded is refused (rules 157, 158). Then follow the steps in order.

Draft every message from that person's own thread and the owner's real replies (`voice` with no text, `search`), never from memory, and never send two that read alike (`sameAsSent`).

The owner picks the server channels log may answer in while he is not there, and turns that on or off. The list holds rooms by name: one channel of a server, or a whole server. Nothing is sent by setting it. With the switch off, or in a room that is not listed, nothing is answered for him.

How the owner asks for it: "you can answer in the help channel of that server while I'm away", "turn away on", "stop answering for me", "which rooms are you allowed in?"

## Run it from a fresh context

Say: **"go on docs/useCases/discord/awayRooms.md for <account>"**. The agent reads this page and runs the steps.

## The steps


| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 1 | Show the switch and the rooms listed now | `discordAwayStatus` { account } | the rooms by name, and whether away is on |
| 2 | List each room the owner named, a channel of a server or the whole server | `discordAwayAdd` { account, server, channel, by: "<owner>" } | the room is on the list by its name |
| 3 | Take off any room the owner no longer wants | `discordAwayRemove` { account, server, channel, by: "<owner>" } | the room is gone from the list |
| 4 | Turn away on when the owner said to answer for him | `discordAwayOn` { account, by: "<owner>" } | status says away is on |
| 5 | Turn away off when the owner said to stop | `discordAwayOff` { account, by: "<owner>" } | status says away is off |
| 6 | Tell the owner the switch and the rooms by name | the reply to the owner | the owner knows where log may answer for him |

## What to keep in mind

- **Only the rooms the owner named.** A room is never added because it looks busy or useful.
- **Off means off.** `discordAwayOff` { account, by } stops it at once; the list is kept for next time.
- **A whole server** is listed by leaving the channel out. Prefer one channel unless the owner said the server.
- **Looking through the rooms.** `discordAwayLook` { account } reads each listed room once and gives back who answered the owner there and which questions are still open, with how old each is and what others already said. Answer the people who answered him first. Then at most one open question per look, and only one he can really help with from what he has said before: skip chatter, and skip a question someone already answered well.
- **A look every 20 minutes is enough.** Where the agent can follow a timer it runs the look on each tick; elsewhere it runs it when it is next woken. A refused read, a 429 or a challenge stops the look and every later look on that account: the timer is not armed again, nothing is retried, and looks start again only when the owner says to go on (rule 94).
- **Answering still follows the server reply play**: one person at a time, as a Discord reply, voice-checked, two lines at most, never an offer in a channel. See [Replying in a Discord server channel](../log-discord-server-reply/SKILL.md).

## Related

- Up: [All use cases](https://github.com/matthewdonsemail-lab/log/blob/main/docs/useCases/README.md)
- [Replying in a Discord server channel](../log-discord-server-reply/SKILL.md)
- [Connect your agent](https://github.com/matthewdonsemail-lab/log/blob/main/docs/mcp.md) · [Trust](https://github.com/matthewdonsemail-lab/log/blob/main/docs/trust.md)
