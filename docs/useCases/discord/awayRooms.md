# Setting the away switch and its rooms on Discord

The owner picks the server channels log may answer in while he is not there, and turns that on or off. The list holds rooms by name: one channel of a server, or a whole server. Nothing is sent by setting it. With the switch off, or in a room that is not listed, nothing is answered for him.

How the owner asks for it: "you can answer in the help channel of that server while I'm away", "turn away on", "stop answering for me", "which rooms are you allowed in?"

## Run it from a fresh context

Say: **"go on docs/useCases/discord/awayRooms.md for <account>"**. The agent reads this page and runs the steps.

## The steps

<!-- stepsDiagram: written by `bun run docs:build` from the steps table below, not edited by hand -->
```mermaid
flowchart TD
  s0["1. Show the switch and the rooms listed now<br/><i>discordAwayStatus</i>"]
  s1["2. List each room the owner named, a channel of a server or the wh…<br/><i>discordAwayAdd</i>"]
  s2["3. Take off any room the owner no longer wants<br/><i>discordAwayRemove</i>"]
  s3["4. Turn away on when the owner said to answer for him<br/><i>discordAwayOn</i>"]
  s4["5. Turn away off when the owner said to stop<br/><i>discordAwayOff</i>"]
  s5["6. Tell the owner the switch and the rooms by name<br/><i>the reply to the owner</i>"]
  s0 --> s1
  s1 --> s2
  s2 --> s3
  s3 --> s4
  s4 --> s5
```
<!-- /stepsDiagram -->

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
- **Answering still follows the server reply play**: one person at a time, as a Discord reply, voice-checked, two lines at most, never an offer in a channel. See [Replying in a Discord server channel](serverReply.md).

## Related

- Up: [All use cases](../README.md)
- [Replying in a Discord server channel](serverReply.md)
- [Connect your agent](../../mcp.md) · [Trust](../../trust.md)
