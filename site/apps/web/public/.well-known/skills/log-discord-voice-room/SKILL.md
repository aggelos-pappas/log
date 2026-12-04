---
name: log-discord-voice-room
description: "Sitting in a Discord voice channel and hearing what is said. A log play (docs/useCases/discord/voiceRoom.md): The owner names a server's voice channel. log joins it with the microphone off, stays there, and saves each stretch of speech as its own audio file with who spoke. Nothing is said, played or typed. It is for getting to know a room before the owner speaks there himself."
when_to_use: "Use when the owner asks for this, in words like: \"join the voice chat in that server\", \"sit in their voice room and listen\", \"are people speaking in there?\", \"leave the voice chat\""
metadata:
  summary: "Sitting in a Discord voice channel and hearing what is said"
---

# Sitting in a Discord voice channel and hearing what is said

This is the log play `discord/voiceRoom`. Before anything else, call the log MCP tool `getGuide({ useCase: "discord/voiceRoom" })`: it returns this page and makes it the session's play, so every log tool's answer says which step you are on and a send with no play loaded is refused (rules 157, 158). Then follow the steps in order.

Draft every message from that person's own thread and the owner's real replies (`voice` with no text, `search`), never from memory, and never send two that read alike (`sameAsSent`).

The owner names a server's voice channel. log joins it with the microphone off, stays there, and saves each stretch of speech as its own audio file with who spoke. Nothing is said, played or typed. It is for getting to know a room before the owner speaks there himself.

How the owner asks for it: "join the voice chat in that server", "sit in their voice room and listen", "are people speaking in there?", "leave the voice chat"

## Run it from a fresh context

Say: **"go on docs/useCases/discord/voiceRoom.md for <account>, <server>, <room>"**. The agent reads this page and runs the steps.

## The steps


| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 1 | Find the server's voice channels by name | `discordChannels` { account, server } | the voice channel the owner meant, by its name |
| 2 | See that the account's live watch is running, and start it if it is not | `watchersStatus` { platform: "discord", account } | the Discord watcher is live |
| 3 | Join the voice channel with the microphone off | `discordRoomJoinLive` { account, server, room, approvedBy: "<owner>", confirmLive: true } | the answer says listening, in that room |
| 4 | Read who is in the room and what was heard | `discordRoomStatus` { account } | the people by name and each saved stretch of speech |
| 5 | Leave when the owner says, or when he has what he wanted | `discordRoomLeaveLive` { account, approvedBy: "<owner>", confirmLive: true } | the answer says left |
| 6 | Tell the owner who was there and who spoke, by name | the reply to the owner | the owner knows what the room is like |

## A call in a DM or group chat

The same tools join a call that is running in a DM or a group chat: `discordRoomJoinLive` { account, chat: "<the chat by name>", approvedBy: "<owner>", confirmLive: true }. A call is joined only when someone else started it and the watch saw it start. log never starts a call and never rings anyone, and it leaves when the call ends. `discordRoomStatus` lists the calls running now. A stage is joined like a voice channel, by its name.

## What to keep in mind

- **Only the room the owner named.** Joining is a live action people in the room can see: the account shows up in the voice channel. Join only when he asked for that room.
- **The microphone stays off.** This play never speaks. Speaking in a room is a separate thing the owner asks for.
- **One connection.** The room is joined on the account's one live Discord connection, the one the watcher holds (rule 105). With no watcher running the join answers that, and nothing else is opened in its place.
- **What is kept.** Each stretch of speech is a small audio file in the account's private folder under `~/.logCli`, named by time and speaker, with its text in log.db. The audio goes to AssemblyAI to be turned into text and nowhere else.
- **Words are on by default.** Each stretch of speech is turned into text through AssemblyAI as it lands, and `discordRoomStatus` shows who said what. A stretch with no words in it shows as not text.
- **A refusal stops it.** If Discord does not give the room, or the voice connection closes, the answer says so and nothing is retried (rule 94).
- **An empty room is an answer.** If nobody is there, say so and leave; do not sit in an empty room.

## Related

- Up: [All use cases](https://github.com/matthewdonsemail-lab/log/blob/main/docs/useCases/README.md)
- [Replying in a Discord server channel](../log-discord-server-reply/SKILL.md)
- [Setting the away switch and its rooms on Discord](../log-discord-away-rooms/SKILL.md)
- [Connect your agent](https://github.com/matthewdonsemail-lab/log/blob/main/docs/mcp.md) · [Trust](https://github.com/matthewdonsemail-lab/log/blob/main/docs/trust.md)
