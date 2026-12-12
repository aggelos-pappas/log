<p align="center">
  <img src="banner.png" alt="log: your social inboxes, inside your AI agent" width="100%" />
</p>

<p align="center">
  <a href="https://x.com/i/status/2120938715820474690"><img src="media/readme/hermesIntro.gif" alt="Introducing log by ListeningKit, in collaboration with Hermes Agent: Hermes asks who is waiting for a reply, log reads every inbox, and the answer lands on Discord in your own voice" width="100%" /></a>
  <br><sub><a href="https://x.com/i/status/2120938715820474690">Watch the launch video on X →</a></sub>
</p>

<h3 align="center">Your AI agent knows your people, remembers what you promised, and spots the deals you'd miss.</h3>
<p align="center">log connects your X, Discord, Slack, Instagram, Reddit and LinkedIn to the agent you already use,<br>and shows you everything right inside the chat. Nothing is sent until you say yes.</p>

<p align="center">
  <a href="#get-started-in-two-lines"><b>Install in two lines →</b></a> ·
  <a href="docs/useCases/README.md"><b>See what you can ask →</b></a> ·
  <a href="https://github.com/matthewdonsemail-lab/log"><b>Star the repo ⭐</b></a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@listeningkit/log"><img src="https://img.shields.io/npm/v/@listeningkit/log?color=cb3837&label=npm&logo=npm" alt="npm: @listeningkit/log" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="License: MIT" /></a>
  <a href="docs/mcp.md"><img src="https://img.shields.io/badge/MCP-logMcp-7c3aed" alt="MCP server: logMcp" /></a>
  <a href="https://log.listeningkit.com/docs"><img src="https://img.shields.io/badge/docs-log.listeningkit.com-2ea44f" alt="Docs: log.listeningkit.com" /></a>
</p>

## Get started in two lines

```bash
curl -fsSL https://log.listeningkit.com/install.sh | sh
claude mcp add log -- logMcp
```

On Windows: `irm https://log.listeningkit.com/install.ps1 | iex`. Then ask your agent: *"who's waiting on a reply from me?"*

**[Full install guide →](docs/install.md)** · **[Sign in your accounts →](docs/accounts.md)**

## See it, right in your chat

log comes with its own apps that open inside your agent's chat (MCP Apps). You don't read a wall of text: you see the people, the chats and what you remember, and you can click on them.

<table>
<tr>
<td width="50%" valign="top">
<img src="media/readme/cardsApp.png" alt="Cards in the chat: a drafted reply to Sam Rivera on Discord with Send and Discard buttons, a promise to Priya Shah on X, and how many chats are waiting" width="100%" />
<p><b>Cards.</b> Who's waiting on you, what you promised, a reply drafted in your voice. Press <b>Send</b> or <b>Discard</b> right there.</p>
</td>
<td width="50%" valign="top">
<img src="media/readme/threadApp.png" alt="A chat with Sam Rivera on Discord drawn as a thread, with Catch me up, Draft a reply and a promise to pick" width="100%" />
<p><b>A person's chat.</b> The conversation, and what to do next: catch up, draft a reply, follow up on a promise.</p>
</td>
</tr>
<tr>
<td colspan="2" valign="top">
<img src="media/readme/mapApp.png" alt="The log map: everything log remembers as dots grouped into regions such as Promises and money, Who they are, and Pictures and files" width="100%" />
<p><b>Your log map.</b> Everything log has learned about your people, laid out so you can zoom, search and open any of it: promises, money owed, what they're building, where they work.</p>
</td>
</tr>
</table>

Just ask: *"show me everyone I promised something to"*, *"what do I know about Sam?"*, *"open my chat with Priya"*.

**[How the apps work →](docs/mcp.md)**

## What it does

1. **Reads your inboxes.** DMs, group chats, replies and mentions on every account you connect, live as they arrive.
2. **Remembers your people.** Who they are, what they're working on, what you promised them and what they owe you. These facts are kept on your machine and get better over time.
3. **Finds what you'd miss.** Someone waiting three days for a reply. A promise that's due. A lead that went quiet.
4. **Drafts replies in your voice.** Every draft is checked against how you really write to that person.
5. **Sends only when you say so.** You see every message first. Nothing goes out without your yes.

**[Browse the plays: step-by-step things to ask →](docs/useCases/README.md)**

## Where we're going

Most business now happens in DMs. The deals, the intros and the promises live in chats spread across six apps, and nobody can keep up with all of them.

log is a new way to work those chats: your agent keeps a lasting memory of your people and your business, shows you what matters inside the chat, and helps you act on it, in your own voice. We're building toward an agent that knows your world well enough to bring you the next deal before you go looking for it.

**[Read the roadmap →](https://github.com/matthewdonsemail-lab/log/issues)**

## You stay in control

- **You approve every send.** Replies wait for your yes by default.
- **Your voice, checked.** Drafts that don't sound like you are sent back.
- **Daily limits on every account.** If a platform says no, log stops and doesn't retry.
- **Your data stays on your machine.** Chats and memories live in `~/.logCli`. Your agent never sees your sign-ins.

**[Every control, and how to check it yourself →](docs/trust.md)**

## Works with your agent

| Agent | Connect |
|---|---|
| Claude Code | `claude mcp add log -- logMcp` |
| Hermes | `hermes plugins pack install https://log.listeningkit.com/hermes-pack.yaml` ([the log plugin](hermesPlugin/README.md)) |
| Codex, Cursor, OpenCode and other MCP clients | add `logMcp` as an MCP server ([how](docs/mcp.md)) |
| Claude, ChatGPT and Grok | the hosted server, `https://mcp.listeningkit.com/mcp` |

**[What each agent can do →](docs/harnesses/README.md)**

## Platforms

[X](docs/platformGuides/x.md) · [Discord](docs/platformGuides/discord.md) · [Slack](docs/platformGuides/slack.md) · [Instagram](docs/platforms/instagram/README.md) · [Reddit](docs/platformGuides/reddit.md) · [LinkedIn](docs/platformGuides/linkedin.md) · [TikTok](docs/platforms/tiktok/README.md)

Each one uses your own signed-in account, one connection at a time, the way the platform's own app does.

## How it works

```
your accounts ──► log on your machine ──► your agent's chat
  (X, Discord,      reads, remembers,       cards, map, threads,
   Slack, ...)      drafts, waits for you   your yes before sending
```

log runs on your computer. It keeps one live connection per account, saves every message and every fact it learns in one local database, and gives your agent tools (MCP) to read, remember and draft. When something new comes in, your agent gets one short line and shows you a card.

**[The full picture →](docs/howItWorks.md)** · **[Every command and tool →](docs/reference.md)**

## Relate: connected context

Every DM, group, server channel, post and like log stores becomes one [Relate](https://www.npmjs.com/package/@relate/relate) graph on your machine: who you know, which rooms you share, who replied to whom, and the same person across platforms. On top of it sit **person facts**: what someone does, what they're building, what you promised them and what they owe you, each one tied to the exact message it came from. A correction closes the old fact instead of editing it. Your agent reads this graph before it drafts a reply, and the map draws it in your chat.

**Try it in five minutes, no accounts needed.** The repo carries a demo store built from made-up people:

```bash
bun install
bun scripts/relate/demoStore.ts      # rebuilds docs/relate/demoGraph.rl from a synthetic log.db
```

Then open it with Relate's CLI:

```bash
# who could introduce you to linus: people in his rooms you already DM
relate --read-only -d docs/relate/demoGraph.rl "MATCH (p:Identity {handleLower:'linus_k', platform:'twitter'})-[:MEMBER_OF]->(r:Room)<-[:MEMBER_OF]-(m:Identity) WHERE NOT m.owner AND m.key <> p.key MATCH (m)-[:MEMBER_OF|SAID]->(:Room {kind:'dm'}) RETURN DISTINCT r.name AS room, m.handle AS introducer"

# what log knows about each person, and the message each fact came from
relate --read-only -d docs/relate/demoGraph.rl "MATCH (f:Fact)-[:ABOUT]->(i:Identity), (f)-[:FROM]->(e:Episode) WHERE f.closedAt IS NULL RETURN i.handle AS who, f.slot AS slot, f.text AS fact, e.at AS said"

# a fact that changed: the new one supersedes the old, nothing is edited
relate --read-only -d docs/relate/demoGraph.rl "MATCH (new:Fact)-[:SUPERSEDES]->(old:Fact) RETURN new.text AS now, old.text AS was"
```

**With your own accounts**, the graph builds on install and stays current within a fraction of a second of each new message:

```bash
log relate status                          # the graph and how far it lags log.db
log relate ask "linus"                     # who they are, shared rooms, who could introduce you
log people facts recall "who owes me money" # facts by meaning, with the message behind each
```

The log Map (`logMap`) is the first way in, from MCP and the CLI alike: ask about a person, a conversation, a memory or your network and it is drawn there first, with all its context: your memories and the people behind them, and for any person, room or server the rooms around them and every step between you, with the facts and messages behind each step. People are shown as cards, not written out; text is only for hosts that can't draw.

**[The Relate graph →](docs/relateGraph.md)** · **[Person facts →](docs/specs/personFacts.md)**

## The models

Small models do the labelling on your machine, on the CPU. Nothing is sent out for it, except tier 2 of person facts. Each one has one job, and its output is what you see in the map and the cards:

| Model | Its job | Where you see it |
|---|---|---|
| [GLiNER2.5 small](https://huggingface.co/fastino/gliner2.5-small-v1) | Tier 1 of person facts: picks out the messages that might hold a fact or a promise, with a slot (job, building, promise, debt...) and how sure it is | Facts on cards and in the map |
| SubQ decider (tier 2, an API) | Decides each candidate: a new fact, an update that closes the old one, or nothing | Which facts are kept, and what replaces what |
| [Qwen3.5 0.8B](https://huggingface.co/ggml-org/Qwen3.5-0.8B-GGUF), run by [llama.cpp](https://github.com/ggml-org/llama.cpp) | Names the map's topics and regions from a few examples of each, and labels a profile bio when the classifier is unsure | The map's headings ("Video work", "Money", "Hiring") |
| [all-MiniLM-L6-v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2) | Meaning vectors: search by meaning, grouping the map into topics, and the prompt router | Find and search results, what sits together on the map |
| [LFM2.5-VL 450M](https://huggingface.co/onnx-community/LFM2.5-VL-450M-ONNX) | Describes pictures, memes and video frames as text | Picture cards, and pictures found by find |
| [go_emotions](https://huggingface.co/SamLowe/roberta-base-go_emotions-onnx) | The top emotions of each new message | Inbox ranking |
| [Wolf Defender small](https://huggingface.co/patronus-studio/wolf-defender-prompt-injection-small) | Scores what other people wrote for prompt injection before your agent reads it | Messages held back from your agent |

**How the labels are kept readable.** A small model gets things wrong, so log checks its work before you see it:

- **Map headings.** Each topic's examples go to Qwen with what kind of thing each one is ("You promised: …", "Jobs: …"), so it names the subject, not a word that happens to repeat. A slow or empty answer is asked again; the model is only set aside after three misses in a row, and then only that topic falls back to its one most shared word, never two words glued with "and". Labels are cut to four words without a dangling "the" or "for".
- **Promises and debts follow log's own definition.** A promise is something one side commits to do for the other later ("I will open a PR in about 3 hours", "Will send you everything today"); a debt is "I owe you" or "you owe me" between the two of them. GLiNER marks a lot of ordinary chat as a promise ("People believe in you…", "we would make bank"), so every promise and debt is checked against that definition by the same rule (`fitsSlot`): when the decider records a fact, when the draft check looks for a promise already made, and when the map, the person cards and the Relate context show one. A line that doesn't fit is never shown as a promise; it stays in log.db with its source.
- **One item, once.** The same fact can come from the Relate graph, the person's card and the map. The context list keeps it once, with where it was said and how you know the person.

`log models` lists what is installed and `log models --fetch` gets what is missing. **[Local models →](docs/useCases/log/localModels.md)**

## For developers

```bash
git clone https://github.com/matthewdonsemail-lab/log
cd log
bun install
bun run check
```

**[Contributing →](docs/contributing.md)** · **[The rules agents work by →](AGENTS.md)** · **[All docs →](https://log.listeningkit.com/docs)**

## Releases

Newest first. `log update` moves you to the newest one ([how updates work](docs/updates.md)).

<!-- releases:start: written by `bun run docs:releases` from CHANGELOG.md and src/models/manifest, not edited by hand -->
| Version | Date | What's in it | Models |
| --- | --- | --- | --- |
| [0.6.0](https://github.com/matthewdonsemail-lab/log/compare/v0.5.0...v0.6.0) | 2026-12-12 | add Antigravity harness, MCP Apps entrypoints, /antigravity page, and rename memoryMap to logMap (+284 more) | added: Qwen3.5-0.8B-GGUF@1c0b529, llama.cpp@b12909 |
| [0.5.0](https://github.com/matthewdonsemail-lab/log/compare/v0.4.0...v0.5.0) | 2026-11-26 | the relationship state machine as a Hermes GenUI block, its states explaining each point (+44 more) | added: gliner2.5-small-v1@b5d42bf |
| [0.4.0](https://github.com/matthewdonsemail-lab/log/compare/v0.3.0...v0.4.0) | 2026-11-21 | agentWording keeps risk words out of what agents read; rules reworded (+9 more) | same as 0.3.0 |
| [0.3.0](https://github.com/matthewdonsemail-lab/log/pull/212) | 2026-11-20 | one live browser view for console and chat, hidden window when streamed (+41 more) | first pinned: wolf-defender-prompt-injection-small@2484cc9, all-MiniLM-L6-v2@751bff3, roberta-base-go_emotions-onnx@90ee0c1, LFM2.5-VL-450M-ONNX@24e6300, myuri@5.0.0 |
| [0.2.1](https://github.com/matthewdonsemail-lab/log/pull/179) | 2026-11-20 | The relate graph, the live inbox push (messages during tool calls, burst batching, late copies dropped), inbox labels and ignoring a server or chat (+2 more) | not pinned (newest by name) |
| [0.2.0](https://github.com/matthewdonsemail-lab/log/pull/166) | 2026-11-15 | The one-command Hermes pack, the catalog review, the README rewrite and the catch-up machine (+1 more) | not pinned (newest by name) |
<!-- releases:end -->

## Referral links

Some plays link to services log works with (treg, Memelord, Inworld, Fish Audio), and those links carry ListeningKit's referral code (`ref=` or `aff=`). It costs you nothing extra; remove the code from the link if you'd rather not.

## License

MIT

---

<p align="center"><b>If log saves you a missed deal, <a href="https://github.com/matthewdonsemail-lab/log">give it a star ⭐</a> and <a href="#get-started-in-two-lines">install it in two lines</a>.</b></p>

<a href="https://star-history.com/#matthewdonsemail-lab/log&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=matthewdonsemail-lab/log&type=Date&theme=dark" />
    <img src="https://api.star-history.com/svg?repos=matthewdonsemail-lab/log&type=Date" alt="Stargazers of matthewdonsemail-lab/log over time" width="100%" />
  </picture>
</a>
