# ui

Generative UI in the chat: the log Map first for people, chats, memories and the network, with their context, then log's cards (showCards, report) for the rest; text only where a host can't draw.

Written by `bun run docs:build` from the code, the skills and AGENTS.md. Not edited by hand: change the command's usage, its skill or the rule, and rebuild.

## The tools in this guide

Each tool's own description carries its full usage, notes, live line and rules; `logGet` gives its exact inputs and a call that works.

| Tool | What it does | Usage |
|---|---|---|
| `report` | Show a view |  |
| `reportData` | The numbers behind a report, from log.db only | `log report data --source <twitterDmsBySender\|dmsBySender\|identityProfile\|waitingOnYou> [--platform <p>] [--account <accountName>] [--since <7d\|4w\|12h\|2026-11-01>] [--limit <n>] [--userId <id>] [--handle <handle>] [--json]` |

## The work, step by step: report

From `skills/report/SKILL.md`.

## report

**The log Map comes first.** For people, conversations, memories, relationships or the network, call `logMap` before anything else: it draws them with all their context ([The log map](#the-log-map)). People are visual: draw every card, never only write it out. `report` is for figures and views the map does not draw; text is only for hosts that cannot draw.

`report` is log's generative UI. You decide what the person should see and write it as a small React view. log compiles it and draws it in the chat, with the data read from log.db in the same call.

- **Where it draws:** inline in an MCP Apps host (Claude, ChatGPT, Cursor), and in Hermes Desktop when the result ends with a `::logapp{tool="report" view="…"}` line: put it in your reply alone. Elsewhere (Claude Code, Codex) it is text: show it as is.

### One call, no code

```json
{ "title": "Who's been messaging you on X", "subtitle": "last 30 days", "data": { "dms": { "source": "twitterDmsBySender", "since": "30d" } } }
```

This draws the starter view, which shows:
- headline stats, each with a line of what it means (top 10 share, new this week, busiest day)
- messages per day
- who messages most
- a table of people with their 30-day activity, when they last wrote and what they said

log.db holds only what has been read. If the inbox may be behind, read it with `twitterDms` first (rule 160).

### The data sources

Each entry in `data` names one `source`. Every source reads log.db only, with no platform call.

| `source` | Inputs | What it hands the view |
| --- | --- | --- |
| `twitterDmsBySender` | `account?`, `since?`, `limit?` | Who messaged the X account in one-to-one DMs: people, counts, activity, latest message |
| `dmsBySender` | `platform`, `account?`, `since?`, `limit?` | The same, for any platform with chats in log.db. A platform with none is refused with `reportSourceNoData` |
| `identityProfile` | `platform`, and `userId` or `handle` | One person: name, handle, bio, follower count, verified, `extra` (location, following, posts, premium and so on) and the avatar as a data URI. Drawn as a person card with no code. A person with no stored profile is refused with `identityProfileMissing` |

```json
{ "title": "Who is this", "data": { "person": { "source": "identityProfile", "platform": "twitter", "handle": "fakeBird" } } }
```

Profiles are kept when a session check or `twitterFollowers` sees them; nothing fetches a profile just to draw it.

### Your own view

Send `code` with the same `data`, and shape the view to the question. A question about one person gets that person; a question about the week gets the week. Start from what would help the person decide or act, and keep it short.

```jsx
import { Page, Card, Grid, Stat, Bars, Quote, Avatar, Row, Stack, Badge, Time, fmt } from "log";

export default function App({ data, title, subtitle }) {
  const r = data.dms;
  const p = r.senders[0];
  return (
    <Page title={title} subtitle={subtitle}>
      <Card>
        <Row gap={14}>
          <Avatar name={p.name} size={48} />
          <Stack gap={2} style={{ flex: 1 }}><strong>{p.name}</strong><span className="sb-stat-hint">@{p.handle}</span></Stack>
          <Badge tone="accent">{Math.round((p.count / r.messages) * 100)}% of your DMs</Badge>
        </Row>
      </Card>
      <Grid min={150}>
        <Stat label="Messages" value={fmt(p.count)} hint={`rank 1 of ${r.people}`} />
        <Stat label="Last message" value={<Time value={p.lastAt} />} />
      </Grid>
      <Card title="Latest message"><Quote>{p.lastMessage}</Quote></Card>
      <Card title="How they compare"><Bars data={r.senders.slice(0, 5).map((s) => ({ label: s.name, value: s.count }))} unit="msgs" /></Card>
    </Page>
  );
}
```

- **Imports:** only from `"log"` and `"react"`, at the top. `import()` is refused with `viewImportRefused`. End with `export default function App({ data, title, subtitle })`.
- **Layout:**
  - `Page { title, subtitle, actions }`
  - `Card { title, actions, pad }`; use `pad={false}` around a `Table`
  - `Grid { min }`
  - `Row` and `Stack`, each `{ gap }`
- **Numbers:**
  - `Stat { label, value, hint, tone }`
  - `Badge { tone: neutral|good|bad|warn|accent }`
  - `fmt(n)` formats a number, and `Time { value }` shows how long ago
- **Charts:**
  - `Bars { data: [{ label, value }], unit }` for ranked lists
  - `BarChart` for columns over time
  - `LineChart { series: [{ name, values }], labels }`
  - `Sparkline { values, width }`
- **People and words:**
  - `Avatar { name, size, src }`, `src` a `data:image/` URI such as a profile's `avatar`
  - `Quote`
  - `Icon { name }`, with Font Awesome 6 names in camelCase (`xTwitter`, `discord`, `message`, `users`, `clock`)
- **Detail:**
  - `Table { rows, columns: [{ key, title, render, align, width }], limit }`
  - `Tabs`, `Details`, `Empty`
- **Your own CSS:** plain CSS works. Use the `--sb-*` variables (`--sb-text`, `--sb-muted`, `--sb-accent`, `--sb-surface`), which follow light and dark mode.
- **Live data:**
  - `useTool(name, args)` calls a log read tool from inside the view and returns `{ data, loading, error, reload }`.
  - Wrap it in `<Query q={…}>{(data) => …}</Query>`.
  - Only call read tools.

- Interaction, from Lynx:
  - Pages: `Routes` with `Link` and `BackLink` (`useRoute` gives the path), so a table can open a page per person.
  - Asking: `AskButton { prompt }` and `FollowUps { prompts }` put a question into the chat, and `askAgent(text)` does it from code. End an overview with 2 or 3 follow-ups.
  - Pointing: `Pointable { about }` and `tellAgent(text)` tell the agent what the person is looking at without sending a message.
  - Forms: `Button`, `Input`, `Select`, `Textarea`, `Field`, `Modal` and `useAction(fn)`.
  - Also `Markdown`, `FullscreenButton`, `downloadCsv(name, rows)` and `openExternal(url)`. `ErrorNote` offers "Ask the agent to fix it".
  - A view never sends anything itself: an ask goes through the chat, where every send gate still applies.

A view that doesn't compile, imports from anywhere else, or breaks while drawing is refused with `reportFieldInvalid`, with the line or error to fix.

The older `blocks` list (`heading`, `text`, `stat`, `barChart`, `lineChart`, `table`, `personList`, `callout`) still works and is drawn with the same kit.

### After it is drawn

In an MCP Apps host the person already sees the view, so say what it means in a sentence or two, not the numbers again.

### How it is built

- **Code:** `src/mcp/apps/report/view` holds:
  - the kit (`kit.tsx`, `kit.css`)
  - the widget that runs the view in the chat (`widget.tsx`)
  - the server side: the sucrase compile and the text version (`server.tsx`)
  - the starter views (`starters/`)
- **Data:** the sources are one registry, `REPORT_SOURCES` in `src/mcp/apps/report/helpers/sources.ts`. A new source is one entry there (schema, reader, starter, text).

### The log map

`logMap` draws everything log remembers as a map the person moves around in: saved notes, facts about people, and described pictures and files. Regions are zoomed into, each memory gets a card when the person is close, and an open memory shows where it came from.

Pass `find` to look for words across all of it: every memory stays, the matches gather in the middle, and the rest dims. Matching reads the chats too, so a word said in a conversation brings that chat onto the map (it opens as a thread). `query` keeps only the matches.

Pass `person` (and `platform` to pick one app) to open that person's chat instead: the conversation as a thread, with suggestions to pick. What the person picks there arrives as their next message to you. Nothing is sent to the other person from it, so a reply is still drafted, shown and approved the usual way.

```json
{ "person": "Sam", "platform": "discord" }
```

```json
{ "query": "invoice" }
```

### The map in the chat

`showAround` opens the log Map itself in the chat, on a person, a chat, a platform's notifications or everything log remembers. Clicking a card shows what is around that person on every platform, and new messages and notifications arrive by themselves. Use it when the question is about someone, a message that just landed, or who knows whom. What the person types or picks on a card reaches you as their next message with an ask id: answer on that same card with `showCards` and `answers` set to the id.

When cards of chats that wait on the owner are drawn, the answer ends with those chats. Write 1 to 4 replies for each and put them on in one call: `suggestReplies` with `replies`, each a `chat`, its `after` code from that answer and its `options`. The code says which message they were written for: if someone has written since, nothing is put on and you read the chat again. They show numbered under the card's input, for the owner to pick from. Nothing is sent: a pick reaches you as an ask, and you answer it with a draft to approve. They leave the card when a newer message lands.

### Cards the person answers

`showCards` draws cards that are all built the same way: a head (who or what it is about, a title, and whether it is working, done or failed), a body of parts, and buttons. Use it whenever the person has to read something and answer it:

- a message you drafted, to approve: family `draft`, a `draft` part they can edit, and Send and Discard buttons
- a question with answers: family `ask`, the answers as buttons (three or more are numbered) and an `answer` part for their own words
- something you propose: family `action`
- a job that is running: family `task`, with `progress` on the head

To show one thing from an app the way that kind of thing looks, give the card an `item` instead of a head and parts:

- a chat with one person: `{ "face": "conversation", "person": "Sam", "platform": "discord", "turns": [...] }` shows their picture, the app's badge and the last two turns
- a group chat or channel: face `thread`, with a `title` and `turns` that each name who wrote them
- an `email`, an `event`, a `task`, a `document`, a `page`, a `picture` or a `notice`

A list of people is a `rows` part where every row has a `person` lead (name as the title, their role or handle as the detail). A table is a `sheet` part: `cells` row by row, the column names first.

Add `"opened": true` to an item for its opened card: every turn of a chat, an event's when and where in wells with who is invited (`attendees`, each `going`, `declined`, `maybe` or `waiting`) and a Join button (`join`).

Each part is a block that fits many kinds of data, not only the example it was drawn from:

- `text`: quiet grey words with the ones that matter in `**bold**`. `[[gmail]]` puts an app's logo inline and `[label](https://…)` is a bold underlined link. A `lead` puts a tile at its left; alone in a card with no head it is a one-line card ("Your **$874.99** rent is due **Nov 1**.")
- `rows` with `inline: true`: one line each, the title bold and the detail quiet after it, a small logo first ("**Flight** leaves Thursday, 8:05 AM"; who is invited and whether they are going)
- `facts`: wells with a label, a big value, `was` struck through and a `note` under; a `platform` puts its logo by the label (`{ "label": "Your ride", "value": "7:35 PM", "was": "7:05", "platform": "uber" }`)
- `days`: when things happen across a week, as one span over the days that are `on`, a logo where it starts and the last day's `note` at its end: a delivery, a trip, the days a meeting runs
- `steps`: how far along anything with stages is (`label` "10 min left", `done` 2, `of` 5), over a `picture` such as a map, with a `heading`: an order, a build, a review
- `chart`: `points` as a line (or `shape` "steps" for a balance), the `value` big above it, `period`, money `up` and `down`, and `axis` dates under it
- `pictures` with `captions`, `poster` (one big picture with an app chip and a caption over it), `player` (`look` card with `covers` either side, or pill tinted from the cover)
- `table`, `quote` (a bubble with their face), `people` (faces in a well; `missing: true` for someone not on it yet) and `files` (pills, or preview tiles when each has a `picture`)

A row's `end` stays quiet when it is a word ("Going") and goes bold when it is a figure ("-$240"), green when it starts with +; `on: true` tints the row. An `app` lead takes more `platforms`: two show as a badge on its corner, three fan out behind it. A `date` lead is a calendar leaf with the month and day.

To show something log holds, pass `from` instead of writing the cards, and log builds them from log.db and the Relate graph:

- `{ "kind": "waiting", "chat": "<conversation id>", "platform": "instagram", "account": "<account>" }`: a chat waiting on the owner. In a direct chat it shows their face, what they sent since the owner last wrote, and the rooms you share. In a group chat each person shows on one line. Add `draft` for Send and Discard
- `{ "kind": "person", "name": "Sam" }`: who someone is: their last message, how much you talk and when, what log knows about them, shared rooms and who could introduce you
- `{ "kind": "promise", "name": "Sam" }`: each promise or debt with them, one line each

A hook gives the chat id, so pass `chat` with the same `platform` and `account`; `name` works when there is no id. When the cards are drawn, the answer to the agent is one line per card, so nothing is read twice.

A `person` lead takes a name and platform; log adds their picture and the platform's badge. Each button's `ask` is what pressing it says to you, as their next message. A draft they edited comes with it, so send the edited text. Nothing is sent to anyone from a card.

```json
{ "cards": [{ "family": "draft", "head": { "title": "Reply to Sam", "subtitle": ["Discord"], "lead": { "kind": "person", "name": "Sam", "platform": "discord" } }, "parts": [{ "kind": "draft", "to": "Sam", "text": "sounds good, thursday works" }], "buttons": [{ "label": "Send", "tone": "primary", "ask": "Send the reply to Sam on Discord" }, { "label": "Discard", "ask": "Drop the reply to Sam" }] }] }
```

- The person switches between topics, time, apps and people in the map itself; `grouping` only shapes the text version.
- `query` keeps only the memories that match.
- Each card shows the platform's logo, who it is about ("You promised" a person) and what was said; opened, it shows the conversation around it.
- It reads log.db only, stays open, and picks up new memories by itself.
- The map, `showCards` and `report` are drawn by log's own map app, the same page as `showAround`; nothing extra is installed. In a host that can't draw, they come back as text and the result says `drawn: false`: say so to the person instead of telling them to look at a card.
- Use it first for anything about a person, a chat, a memory, a room or the network: the map carries their context. After it draws, say what stands out in a sentence or two.

## The rules these tools fall under

Each by its number and first line. The full text is in AGENTS.md (`log://agents`); the core rules are in full in `getGuide({ topic: "logMcpInstructions" })`.

- **Rule 30.** Complete the authorized task.
- **Rule 38.** Do not introduce discussions of Meta/Facebook rules, terms, eligibility or account ownership unless The owner raises them.
- **Rule 39.** Use only the scope, options and intent The owner stated or implied.
- **Rule 40.** Do not propose physical infrastructure unless The owner asks.
- **Rule 41.** Paid work must stay within the authorized task and spend.
- **Rule 134.** Existing workspace log.db is the native private record/coordination foundation.
- **Rule 154.** Show people/chats by meaningful names and handles; keep routing ids internal unless needed for the specific technical artifact.
- **Rule 160.** Answer eligible chat reads from log.db when the owner is live, caught up and the needed history is present/backfilled.
