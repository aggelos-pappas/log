# Relate a person can read: what it holds, how someone gets on the map, what each view means (issue #382)

Status: proposal. Docs, diagrams and mock-ups only. Nothing here changes how Relate runs. Builds on #379 (PR #381, the map draws again), and touches #366 (loose facts, people merged under the wrong name) and #362 (results cut at 8 rows).

Every count on this page was read from the live graph on 2026-12-02 with the read-only `relateQuery` tool (graph built through event 240,027). The example person is real but anonymised: no names, handles, ids or message text.

The visual version of this page, with the mock-ups drawn, is the Relate Readable artifact linked from the PR.

Related: [Relate graph spec](../specs/relateGraph.md) (how the graph is built today) · [People across platforms](peopleAcrossPlatforms.md) (how profiles are joined into one person) · [People spec](../specs/people.md) · [Person facts spec](../specs/personFacts.md).

## The short version

Relate is a copy of log.db drawn as a graph: **who you talk to, where, what you know about them, and how far along you are with each one.** Right now it takes four separate vocabularies to read it (labels, relationship names, fact slots and stages/rings/tiers/lanes), and none of them is drawn anywhere. The proposal is one picture of the schema, one person traced end to end, and a redesign that uses **one set of words**, "steps", for both the state machine and the map.

## 1. What Relate holds

### The picture

```mermaid
flowchart LR
  you["Your account<br/>Account · 6"]
  chat["Chat<br/>Room · 830"]
  server["Server<br/>Server · 28"]
  post["Your post<br/>Post · 396"]
  profile["Profile<br/>Identity · 41,476"]
  person["Person<br/>Person · 11"]
  note["Note<br/>Fact · 1,483"]
  source["Source message<br/>Episode · 1,483"]
  big["Big account<br/>Leader · 291"]
  community["Community<br/>Community · 128"]

  you -->|has chat 830| chat
  you -->|wrote in 742| chat
  you -->|posted 396| post
  chat -->|is in 48| server
  profile -->|wrote in 1,716| chat
  profile -->|is in 2,317| chat
  profile -->|reacted to 1,316| post
  profile -->|follows you 667| you
  profile -->|replied to 73| profile
  profile -->|mentioned 11,729| profile
  profile -->|same person as 24| person
  profile -->|in the circle of 22,217| big
  big -->|runs 291| community
  note -->|is about 1,480| person
  note -->|quoted from 1,483| source
  source -->|names 1,480| person
```

The arrows to and from the owner's account (replies 46 + 88 mentions, 107 mentions of you) are folded into "replied to" and "mentioned" above to keep the picture readable; the full list is in the table below. One `Snapshot` node (not drawn) records which build of log.db the graph is.

### What each kind of thing is

| In the graph | Plain words | Count | What it means | Comes from (log.db) |
| --- | --- | ---: | --- | --- |
| `Account` | Your account | 6 | One of your own logged-in accounts (X, Discord, Slack, Instagram, Reddit…) | `accounts`, plus any account seen in `chats` or `interactions` |
| `Identity` | Profile | 41,476 | One account on one platform belonging to someone else | `identities`, `handleAliases`, every sender in `messages`, actor in `interactions`, member in `memberships`, and every name in the imported network file (`networkPeople`) |
| `Person` | Person | 11 | Several profiles that are the same human, joined | `persons` + `identityLinks` (not revoked) |
| `Room` | Chat | 830 | A DM, group chat or server channel | `chats` (+ the room catalog for channel and server names) |
| `Server` | Server | 28 | A Discord server or Slack workspace that holds channels | `chats.serverId` and the room catalog |
| `Post` | Your post | 396 | A post of yours that someone liked, replied to, quoted or reposted | `interactions.targetRef` / `targetText` |
| `Fact` | Note | 1,483 | Something log noted about a person, with a kind ("slot") | `personFacts` |
| `Episode` | Source message | 1,483 | The message a note was taken from | `messages`, via `personFacts.sourceMessageKeys` |
| `Leader` | Big account | 291 | An account the imported network file treats as a centre of a circle | `networkLeaders` |
| `Community` | Community | 128 | A community a big account runs | `networkCommunities` + `networkRuns` |
| `Snapshot` | Graph build | 1 | Which log.db event the graph is built through | written by the builder |

Code: `src/relate/graph/helpers/project.ts` (`projectionOf`), `src/relate/graph/helpers/network.ts`, `src/relate/graph/helpers/memory.ts`, writes in `src/relate/graph/client.ts` (`writeProjection`, `writeEdges`).

### What each arrow is

| In the graph | From → to | Plain words | Count | Comes from (log.db) |
| --- | --- | --- | ---: | --- |
| `HAS_ROOM` | Account → Room | your account has this chat | 830 | `chats` |
| `SAID` | Account → Room | you wrote in this chat (message count, first and last time) | 742 | `messages` where `fromOwner = 1` |
| `SAID` | Identity → Room | they wrote in this chat | 1,716 | `messages` grouped by sender and chat |
| `MEMBER_OF` | Identity → Room | they are in this chat | 2,317 | `memberships` |
| `IN_SERVER` | Room → Server | this channel is in this server | 48 | `chats.serverId` |
| `POSTED` | Account → Post | you posted this | 396 | `interactions` |
| `ENGAGED` | Identity → Post | they liked / replied / quoted / reposted your post | 1,316 | `interactions` with a target |
| `FOLLOWED` | Identity → Account | they followed you (seen live) | 221 | `interactions` with no target |
| `FOLLOWS` | Identity → Account | they follow you (from the network file) | 446 | `networkPeople.followsOwner` |
| `REPLIED_TO` | Identity ↔ Identity / Account | they replied to someone's message | 27 + 46 to you | `messages.replyToKey` |
| `MENTIONED` (chat) | Identity / Account → Identity / Account | they @-mentioned someone in a chat | 305 | `@` in `messages.text` |
| `MENTIONED` (network) | Identity → Identity | one mentions the other publicly (from the network file) | 11,424 | `networkMentions` |
| `LINKED_TO` | Identity → Person | this profile is this person | 24 | `identityLinks` (each carries who linked it and why) |
| `IN_CIRCLE_OF` | Identity → Leader | in this big account's circle | 22,217 | `networkCircles` |
| `RUNS` | Leader → Community | this big account runs this community | 291 | `networkRuns` |
| `ABOUT` | Fact → Person / Identity | this note is about them | 478 + 1,002 | `personFacts.personId` or `platform`/`userId` |
| `FROM` | Fact → Episode | the message this note was taken from | 1,483 | `personFacts.sourceMessageKeys` |
| `MENTIONS` | Episode → Person / Identity | this source message is about them | 478 + 1,002 | same |
| `SUPERSEDES` | Fact → Fact | this note replaces an older one | 11 | `personFacts.supersededBy` |

### What the counts say (the things a picture makes obvious)

- **94% of profiles are names from the network file, not people you've met.** 38,852 of 41,476 profiles are placeholders made from the imported X network (`networkPeople`); 2,624 come from your own chats, posts and follows. Today they share one label, so "41,260 people" on the map mostly means "names in a spreadsheet".
- **97% of "mentioned" arrows are from the network file too** (11,424 of 11,729). Only 305 are real @-mentions in your chats. Same arrow name, two very different meanings.
- **Only 11 people are joined across platforms**, from 24 profiles, all linked by hand on 22 Nov. Everyone else is a single profile.
- **95% of notes are "promise" notes.** `promisedByOwner` 743 and `promisedByThem` 669 out of 1,483. The slot names don't say who owes what to whom, and most are ordinary plans, not commitments (#366).
- **One person holds 444 of the 1,483 notes.** That's the wrong-merge case from #366: another person's DMs and the owner's own pitch filed under one name. A person view that shows "where each note came from" would make it jump out (section 2).

## 2. One person, end to end

Person A (anonymised) is someone the owner talks to on X and Discord.

```mermaid
flowchart TD
  m1["Messages on X<br/>2 DMs · 30 messages from them"]
  m2["Messages on Discord<br/>2 DMs + 1 group · 1,171 from them"]
  i1["X profile<br/>follows you · in the network file"]
  i2["Discord profile"]
  p["Person A<br/>2 profiles joined"]
  n["17 notes<br/>14 you said you'd · 3 they said they'd"]
  s["Step: Talking<br/>both of you wrote in a DM"]
  c["Map: inner circle<br/>close, orange"]

  m1 -->|sender of| i1
  m2 -->|sender of| i2
  i1 -->|joined by the owner, 22 Nov| p
  i2 -->|joined by the owner, 22 Nov| p
  p -->|read from 17 messages| n
  p -->|furthest along on Discord| s
  s -->|step decides the circle| c
```

1. **Messages.** log.db holds Person A's messages in `messages`: on X two DM threads (28 + 2 messages from them), on Discord two DMs (1,106 + 47) and one group chat (18). Relate turns each sender-and-chat pair into a `SAID` arrow with a count and first/last time, and each membership into `MEMBER_OF` (`projectionOf` in `src/relate/graph/helpers/project.ts`).
2. **Profiles.** Each platform account is its own `Identity`, keyed `platform:userId`. The X one also follows the owner (`FOLLOWS`, from the network file), so it's flagged as in the network.
3. **Person (merging).** The two profiles are joined by `LINKED_TO` arrows to one `Person`. The link stores who made it and the reason: here the owner confirmed it in chat on 22 Nov. Links come from `identityLinks` (`src/people/`: `peopleSuggest` proposes, `peopleLink` / `peopleUnlink` decide). **This is where a wrong merge happens**, and nothing on screen shows it today.
4. **Notes.** log reads the messages and writes `personFacts` (`peopleFactsExtract`, `src/people/facts/`). For Person A that's 17 notes between July and October: 14 `promisedByOwner` ("you said you'd…") and 3 `promisedByThem` ("they said they'd…"). Each note points back to the one message it came from (`FROM` → `Episode`).
5. **Step.** `src/relate/machine/helpers/stages.ts` reads the evidence per platform (`stepsOf` → `standingOf`). Each platform is its own row of steps (a "lane"): New → DM opened → In conversation. On both X and Discord both sides wrote in a DM, so both rows reach **In conversation**. With two rows, `joinedStanding` picks the one furthest along (Discord, more recent) as the lead.
6. **Circle on the map.** `src/relate/map/mapFrom.ts` turns the step into a ring with `TIER_RING`: In conversation, You reached out and Engaged all go to ring 1, "engaged with you", drawn orange. Inside the ring, people are ordered by `matterOf` (recent activity, fit, open promises), and only the top 6 per ring show.

### The same trace for the wrong merge

Person B (anonymised) has 3 profiles (X, Instagram, Discord) and **444 notes**, 30% of all notes in the graph. In a person view that groups notes by the chat they came from, it shows at once that most come from conversations that aren't with Person B. That's the visual #366 needs.

## 3. How big companies show the same thing

Searched with Parallel (search and extract) on 2026-12-02, and read on each product's own help or docs page. Every screenshot link was checked that day and returned an image. Where a vendor publishes no static screenshot, the table says so.

| Product | What it shows | Screenshot | What Relate should copy | Source |
| --- | --- | --- | --- | --- |
| Neo4j Bloom | Graph exploration with a legend panel and saved "perspectives" | <img src="https://neo4j.com/docs/bloom-user-guide/current/_images/legend-panel-intro.png" width="220" alt="Bloom legend panel"> | A legend that never leaves the screen: every category with its colour, icon and a live count of how many are showing; click a row to select them all | [legend panel](https://neo4j.com/docs/bloom-user-guide/current/bloom-visual-tour/legend-panel/), [perspectives](https://neo4j.com/docs/bloom-user-guide/current/bloom-perspectives/bloom-perspectives/) |
| Neo4j Browser / Explore | `db.schema.visualization` and the Explore scene | <img src="https://neo4j.com/docs/aura/_images/bloom-ui.png" width="220" alt="Neo4j Explore"> | Show the schema (one box per kind, one arrow per link) before the data, and open on "show a sample" or "search for a person", never on a blank canvas or a hairball | [procedures](https://neo4j.com/docs/operations-manual/current/procedures/), [Explore overview](https://neo4j.com/docs/aura/explore/explore-visual-tour/explore-overview/), [scene](https://neo4j.com/docs/aura/explore/explore-visual-tour/scene-interactions/) |
| LinkedIn | Degrees of connection, Sales Navigator TeamLink "Best path in" | no public screenshot | A small "1st / 2nd / 3rd" badge next to every name, everywhere that person appears | [degrees](https://www.linkedin.com/help/linkedin/answer/a545636), [TeamLink](https://www.linkedin.com/help/sales-navigator/answer/a101027) |
| Salesforce | Buyer Relationship Map | no public screenshot (help pages render images in the browser) | Person cards in fixed buckets, a colour only on the roles that matter (decision maker green, detractor red), and a prompt when a key role is missing | [help](https://help.salesforce.com/s/articleView?id=005388587&language=en_US&type=1), [role values](https://developer.salesforce.com/docs/platform/object-reference/references/standard-objects/object-contact.html) |
| HubSpot | Record timeline, deal board | <img src="https://knowledge.hubspot.com/hs-fs/hubfs/Knowledge_Base_2023-24-25/KB-Records/Record%20Pages/record-page-use-all-activity-filters.png?width=500&height=566&name=record-page-use-all-activity-filters.png" width="220" alt="HubSpot timeline filters"> | One timeline on the person's page with filters by type, and a board with one column per stage and cards that move between them | [timeline](https://knowledge.hubspot.com/records/filter-activities-on-a-record-timeline), [board](https://knowledge.hubspot.com/records/use-the-updated-board-view) |
| Attio | Record timeline, connection strength | <img src="https://a.storyblok.com/f/234930/3840x2160/26b300c62d/filter-activity-timeline.png" width="220" alt="Attio timeline filter"> | Strength as named words (no connection … very strong) next to first and last contact; auto-filled values get their own colour and icon so they stand apart from what a person typed | [enriched data](https://attio.com/help/reference/managing-your-data/enriched-data), [timeline](https://attio.com/changelog/2026/new-activity-timeline) |
| Affinity | Relationship strength, warm intro paths | <img src="https://mintcdn.com/support-affinity/-rHSeCgysap8c4--/images/features-ri/leveraging-your-connections-and-relationship-strengths/2.jpg?fit=max&auto=format&n=-rHSeCgysap8c4--&q=85&s=2dc3ae508b654f774c77854288f8df45" width="220" alt="Affinity strength bars"> | Strength from how recent and how often you talk, drawn as green / orange / grey bars, and a ranked list of who can introduce you, strongest first | [strength](https://support.affinity.co/s/article/Leveraging-your-Connections-and-Relationship-Strengths), [warm intros](https://support.affinity.co/s/article/Warm-Intro-Agent) |
| Linear | Issue statuses | <img src="https://webassets.linear.app/images/ornj730p/production/c52f79b144c3ed5ed124e85d02e619b3429b1395-1922x1350.png" width="220" alt="Linear statuses"> | A few fixed categories in a fixed order, each with a name, colour and one-line description; teams rename inside a category, never reorder the categories | [issue properties](https://linear.app/docs/issue-property) |
| Stripe | PaymentIntent lifecycle | <img src="https://d37ugbyn3rpeym.cloudfront.net/docs/og-image/payments.paymentintents.lifecycle.ogimage.png" width="220" alt="Stripe lifecycle page preview"> (page preview only) | Every state in plain words next to its exact code value, in lifecycle order, with one line on what moves it on | [lifecycle](https://docs.stripe.com/payments/paymentintents/lifecycle) |
| Pipedrive | Pipeline view (same kind as HubSpot's board) | <img src="https://kb-cms.pipedriveassets.com/pv1.png" width="220" alt="Pipedrive pipeline"> | Stage columns of cards, each card showing who, and an icon for the next thing to do; sorted by next activity | [pipeline view](https://support.pipedrive.com/en/article/pipeline-view) |
| Kumu | Network map legends (same kind as Bloom) | page preview only | "Colour by" a field builds the legend by itself, capped at about 7 colours | [legends](https://docs.kumu.io/guides/legends) |

### What the redesign takes from them

| Pattern | From | Where it goes in Relate |
| --- | --- | --- |
| Legend always on screen, with live counts per colour | Neo4j Bloom, Kumu | the network map: one row per step, with its count |
| Schema first, then a sample or a search | Neo4j Browser / Explore | section 1's picture becomes the map's empty state; the map opens on "show the people you talk to" or "find a person" |
| A badge on every name | LinkedIn degrees | the step pill ("talking", "follows you") on every person, everywhere |
| Strength in named words, from recency and frequency | Attio, Affinity | "why they're here" reads like "talking, last 10 days ago" instead of "Ring 1 — In conversation" |
| Ranked "who can introduce you" | Affinity, LinkedIn TeamLink | the route view, renamed "who can introduce you" |
| One timeline per person, filters by type | HubSpot, Attio | the person view's "what happened" column |
| Auto-filled values look different | Attio | notes log extracted are marked; notes you confirmed are not |
| Stages as a board of cards | HubSpot, Pipedrive | "everyone by step" can switch between the left-to-right steps and a board |
| Fixed categories, plain label next to the code name | Linear, Stripe | one set of step names across platforms; the rename tables below list each plain word beside its code name |
| Colour only where it matters, prompt when something's missing | Salesforce | the person view flags "notes from chats that aren't with this person" in amber, so a wrong merge stands out |

## 4. Redesign

The mock-ups are drawn in the artifact. In words:

### One vocabulary: steps

Today a person has a **stage** (one per platform **lane**), a **tier** (the stage's level across platforms), and a **ring** on the map (made from the tier). That's three names for one idea. The proposal: call it the **step**, show it as a coloured pill everywhere, and make the map's circles *be* the steps, grouped:

| Map circle (new) | Steps in it | Was |
| --- | --- | --- |
| Talking | Talking, You wrote first, Noticed you | ring 1 "engaged with you" |
| Around you | In your places | ring 2 "talks to your people" |
| Follows you | Follows you | ring 3 "follows you" |
| Known | Known | ring 4 "known" |

### The network map

- Circles labelled with their step name and count, right on the circle, and the legend always on screen.
- Each person's dot carries their platform icons and the colour of their step. Hovering shows "why they're here" in one sentence: *"Talking: you both wrote in a Discord DM, last 2 days ago."*
- Filter chips above the map: platform, step, "quiet 14+ days", "has open promises".
- Names from the network file (people never met) are hidden by default behind a "show 38,852 from your network file" toggle and drawn as hollow dots, so the 24 people you actually know aren't lost among 41,000 names.
- "See more" in each circle instead of a silent cut at 6 (#362).

### The person view

- Header: name, step pill, and every joined profile with **why it was joined** ("you confirmed it, 22 Nov") and an "unlink" action.
- A timeline of what happened, newest first, grouped by day, each line with its platform icon: "they DMed you", "you replied", "noted: they said they'd send the spec".
- Notes split into three plain groups: **About them** (job, works at, lives in, how you know them, into), **Plans and promises** ("you said you'd…", "they said they'd…"), **Money** ("you owe them", "they owe you"). Each note shows the chat it came from, so a note from someone else's chat stands out.
- The step journey as a left-to-right stepper per platform, with the next move in plain words: *"Your move: reply on Discord."*

### The relationship state machine

- Drawn left to right like a lifecycle: Known → Follows you → In your places → Noticed you → You wrote first → Talking.
- Each step shows how many people stand there, and how many are quiet 14+ days.
- Arrows say whose move it is: solid for yours ("DM them"), dashed for theirs ("they replied").
- Per platform, the steps that don't apply are greyed out rather than given different names, so X and Discord read as the same machine.

## 5. Every proposed rename

Internal names stay in code and Cypher; these are the words people see on screen, in tool text and in docs. Each rename is recorded in the spec (`docs/specs/relateGraph.md`) when it ships.

### Things

| Now | Proposed | Why |
| --- | --- | --- |
| `Account` | Your account | says whose it is |
| `Identity` | Profile | one account on one platform |
| `Identity` (placeholder) | Name from your network file | never met, only listed |
| `Person` | Person | already plain |
| `Room` | Chat (DM, group chat, channel) | what people call it |
| `Server` | Server (Discord) / Workspace (Slack) | each platform's own word |
| `Post` | Your post | it's always yours |
| `Fact` | Note | plain |
| `Episode` | Source message | where the note came from |
| `Leader` | Big account | a centre of a circle in the network file |
| `Community` | Community | already plain |
| `Snapshot` | Graph build | what it records |

### Arrows

| Now | Proposed |
| --- | --- |
| `HAS_ROOM` | has chat |
| `SAID` | wrote in |
| `MEMBER_OF` | is in |
| `IN_SERVER` | is in server |
| `POSTED` | posted |
| `ENGAGED` | reacted to (liked, replied, quoted, reposted) |
| `FOLLOWED` / `FOLLOWS` | follows you (seen live / from network file) |
| `REPLIED_TO` | replied to |
| `MENTIONED` (chat) | mentioned in a chat |
| `MENTIONED` (network) | mentions publicly (network file) |
| `LINKED_TO` | is the same person as |
| `IN_CIRCLE_OF` | in the circle of |
| `RUNS` | runs |
| `ABOUT` | is about |
| `FROM` | taken from |
| `MENTIONS` | names |
| `SUPERSEDES` | replaces |

### Note kinds (slots)

| Now | Proposed | Group |
| --- | --- | --- |
| `promisedByOwner` | You said you'd… | Plans and promises |
| `promisedByThem` | They said they'd… | Plans and promises |
| `owes` | You owe them | Money |
| `owedToOwner` | They owe you | Money |
| `job` | Job | About them |
| `workplace` | Works at | About them |
| `building` | Building | About them |
| `location` | Lives in | About them |
| `relationship` | How you know them | About them |
| `interest` | Into | About them |

And for #366: a "promise" note should only be a real commitment to the other person; an ordinary plan ("i can use this week to set it up") goes under **Plans**, not **Promises**.

### Views and map words

| Now | Proposed |
| --- | --- |
| stage / tier / ring | step |
| lane | platform row ("on X", "on Discord") |
| ladder | the steps |
| ring 1 "engaged with you" | Talking |
| ring 2 "talks to your people" | Around you |
| ring 3 "follows you" | Follows you |
| ring 4 "known" | Known |
| tone | step colour |
| slot | kind of note |
| why | why they're here |
| next | your move / their move |
| quiet | quiet 14+ days |
| network view ("Your network as a state machine") | Everyone by step |
| person view ("Where you are with …") | Person |
| route view ("How to reach …") | Who can introduce you |

### Step names

| Now | Proposed |
| --- | --- |
| New | Known |
| Follows you | Follows you |
| Near you / In your groups or circles / Shares a server / Same channel / Shares a group / Shares a workspace | In your places |
| Engaged with you / Replied or mentioned / Reacted to you / Mentioned or reacted / Replied to you | Noticed you |
| You reached out / DM opened (you) | You wrote first |
| DM opened (them) | They wrote first |
| In conversation | Talking |

Each platform keeps its own detail in the "why" line ("in the same Discord channel", "liked your post"), but the step name is the same everywhere.

## What this PR doesn't do

No code, schema or tool text changes. The renames, the map toggle, the note groups and the person timeline are each follow-up work, specced here and tracked on #382.
