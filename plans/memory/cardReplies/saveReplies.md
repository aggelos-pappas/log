Status: draft

# Replies On A Card Specification

| Author(s) | Tags |
| --- | --- |
| The owner | `map`, `cards`, `replies` |

# Summary

- **What it does:** keeps the 1 to 4 replies an agent wrote for a chat, and shows them on that chat's card only while they still answer its newest message.
- **Entrypoints:**
  - `saveReplies` → `saveReplies`: Puts 1 to 4 replies on a chat's card, only if nobody has written in the chat since the agent was told about it.

[Plan index](__plan__.md) · [Research](../../../research/memory/cardReplies/saveReplies.md) · [Proof strategy](../../../research/memory/cardReplies/saveReplies.md#proof-strategy)

```mermaid
flowchart LR
  M[A message lands] --> C[Card drawn in the chat]
  C -->|chat and its code| A[Agent writes 1 to 4 replies]
  A -->|same code| S{Still the newest message?}
  S -- yes --> K[On the card, numbered]
  S -- no --> R[Refused, read the chat again]
  K -->|the owner picks one| D[A draft with Send and Discard]
  D -->|only the owner's Send| X[Sent]
```

**Caption:** The code stands for the message the replies were written for. A pick makes a draft. This plan ends there: sending is another tool with its own gates.

The caller gives replies, each a chat, the code log gave it beside that chat, and the options. It gets back which chats now show them, which have moved on, and which log doesn't know.

## Decisions

- **What happens when someone writes while the agent is still writing.** The replies are refused and the agent reads the chat again. This is an assumed decision.
- **How long an open card may still show replies after a newer message.** Until its next look at log: 1.5 to 7 seconds while the card is on screen. A pick in that gap still only makes a draft. This is an assumed decision.
- **How to check it.** A model of the timing, with recorded runs of the real code checked against it. The code carries no comments, so contracts written inside it don't fit this project. This is an assumed decision.
- **Folder name.** The model is in `cardRepliesModel`, because folder names here are camelCase. This is an assumed decision.
- **Review.** Two independent reviewers of other model families have not reviewed this plan, so it stays a draft.

# Entrypoints

## 1. `saveReplies` → [`saveReplies`](../../../src/memory/cardReplies/client.ts)

- **Description:** Puts 1 to 4 replies on a chat's card, only if nobody has written in the chat since the agent was told about it.

### Formal Model

<details><summary>Formal model</summary>

[`CardReplies`](../../../src/memory/cardReplies/cardRepliesModel/CardReplies.tla) · [`CardRepliesSpec`](../../../src/memory/cardReplies/cardRepliesModel/CardRepliesSpec.tla)

```tla
\* Log only gives a card replies that were written for the chat's newest message at that moment.
AnswersAreForTheNewest == \A a \in answers : a.options \in {None, a.at}

\* Replies are only ever saved for a chat and message the agent was told about.
SavedWasTold == \A c \in Chats : saved[c].for # None => [chat |-> c, mark |-> saved[c].for] \in told

\* A card never goes back to replies written for an older message.
CardNeverGoesBack == [][\A c \in Chats : card'[c] # None => card'[c] >= card[c]]_card

\* An older look never replaces what a newer look showed.
LooksStayInOrder == [][\A c \in Chats : taken'[c] >= taken[c]]_taken
```

</details>

### Invariants

<details><summary>Log only gives a card replies that were written for the chat's newest message at that moment.</summary>

```mermaid
flowchart LR
  T[Told at message 1] --> L[Message 2 lands] --> S[Save for message 1] --> N[Refused]
```

**Caption:** The agent was slow and the chat moved on, so nothing is put on the card.

**Formal model**

[`AnswersAreForTheNewest`](../../../src/memory/cardReplies/cardRepliesModel/CardRepliesSpec.tla)

```tla
\* Log only gives a card replies that were written for the chat's newest message at that moment.
AnswersAreForTheNewest == \A a \in answers : a.options \in {None, a.at}

SavedWasTold == \A c \in Chats : saved[c].for # None => [chat |-> c, mark |-> saved[c].for] \in told

CardNeverGoesBack == [][\A c \in Chats : card'[c] # None => card'[c] >= card[c]]_card

LooksStayInOrder == [][\A c \in Chats : taken'[c] >= taken[c]]_taken
```

**Tests**

<details><summary>Scenario: James writes again while the agent is writing</summary>

```gherkin
@differential @passed
Scenario: James writes again while the agent is writing
  Given a chat told to the agent at message 1
  When message 2 lands and the agent saves its replies for message 1
  Then the save is refused and the card shows no replies
```

</details>

<details><summary>Scenario: James writes after the replies are on</summary>

```gherkin
@differential @passed
Scenario: James writes after the replies are on
  Given replies on the card for message 1
  When message 2 lands and the card looks again
  Then the replies are gone
```

</details>

</details>

<details><summary>Replies are only ever saved for a chat and message the agent was told about.</summary>

```mermaid
flowchart LR
  G[A guessed code] --> Q{Is it this chat's newest?} -- no --> R[Nothing kept]
```

**Caption:** A wrong or missing code never puts words on a chat.

**Formal model**

[`SavedWasTold`](../../../src/memory/cardReplies/cardRepliesModel/CardRepliesSpec.tla)

```tla
AnswersAreForTheNewest == \A a \in answers : a.options \in {None, a.at}

\* Replies are only ever saved for a chat and message the agent was told about.
SavedWasTold == \A c \in Chats : saved[c].for # None => [chat |-> c, mark |-> saved[c].for] \in told

CardNeverGoesBack == [][\A c \in Chats : card'[c] # None => card'[c] >= card[c]]_card

LooksStayInOrder == [][\A c \in Chats : taken'[c] >= taken[c]]_taken
```

**Tests**

<details><summary>Scenario: a code nobody was given</summary>

```gherkin
@differential @passed
Scenario: a code nobody was given
  Given a chat the agent was never told about
  When it saves replies with a made-up code
  Then the save is refused and what was kept stays the same
```

</details>

</details>

<details><summary>A card never goes back to replies written for an older message.</summary>

```mermaid
flowchart LR
  A[Look 1, slow] --> C[Card]
  B[Look 2, quick] --> C
  C --> K[Keeps look 2]
```

**Caption:** Two looks at log are out at once and the older one comes back last.

**Formal model**

[`CardNeverGoesBack`](../../../src/memory/cardReplies/cardRepliesModel/CardRepliesSpec.tla)

```tla
AnswersAreForTheNewest == \A a \in answers : a.options \in {None, a.at}

SavedWasTold == \A c \in Chats : saved[c].for # None => [chat |-> c, mark |-> saved[c].for] \in told

\* A card never goes back to replies written for an older message.
CardNeverGoesBack == [][\A c \in Chats : card'[c] # None => card'[c] >= card[c]]_card

LooksStayInOrder == [][\A c \in Chats : taken'[c] >= taken[c]]_taken
```

**Tests**

<details><summary>Scenario: the older look comes back last</summary>

```gherkin
@differential @passed
Scenario: the older look comes back last
  Given look 1 taken before message 2 and look 2 after it
  When look 2 arrives and then look 1
  Then the card keeps what look 2 said
```

</details>

</details>

<details><summary>An older look never replaces what a newer look showed.</summary>

```mermaid
flowchart LR
  T[Taken: look 2] --> O{Look 1 arrives} --> D[Dropped]
```

**Caption:** Each look has a number, and a lower one is dropped.

**Formal model**

[`LooksStayInOrder`](../../../src/memory/cardReplies/cardRepliesModel/CardRepliesSpec.tla)

```tla
AnswersAreForTheNewest == \A a \in answers : a.options \in {None, a.at}

SavedWasTold == \A c \in Chats : saved[c].for # None => [chat |-> c, mark |-> saved[c].for] \in told

CardNeverGoesBack == [][\A c \in Chats : card'[c] # None => card'[c] >= card[c]]_card

\* An older look never replaces what a newer look showed.
LooksStayInOrder == [][\A c \in Chats : taken'[c] >= taken[c]]_taken
```

**Tests**

<details><summary>Scenario: a look that never comes back</summary>

```gherkin
@differential @passed
Scenario: a look that never comes back
  Given look 1 lost on the way
  When look 2 arrives
  Then the card shows what look 2 said
```

</details>

</details>

<details><summary>A pick keeps a request for a draft and sends nothing to anyone.</summary>

```mermaid
flowchart LR
  P[Pick] --> W[Draft this, send only when I press Send] --> A[Agent drafts]
```

**Caption:** The pick calls one route, which stores the request.

**Tests**

<details><summary>Scenario: a pick in the chat window</summary>

```gherkin
@integration @planned
Scenario: a pick in the chat window
  Given a card with four replies
  When the first one is clicked
  Then the card says Not sent yet and the chat gets a request for a draft
```

</details>

</details>

# Glossary

<details><summary>Glossary</summary>

Shared vocabulary for humans and agents.

## Words

**Told**:
The chats and codes an answer gave the agent.

**Mark**:
Which message was newest. In the code it is `after`, a short code made from the message's key.

**Look**:
One read of `/api/asks` by an open card.

**Taken**:
The number of the newest look a card has used.

## Relationships

- A saved set belongs to one chat and one mark.

## Flagged ambiguities

- The code calls the mark `after` in the tool and `newest` in the store.

## Trusted Computing Base

**log.db** *(assumed)*:
A save and its check are one step, because `saveReplies` runs in one transaction. → [`saveReplies`](../../../src/memory/cardReplies/client.ts)

**The agent** *(assumed)*:
After a pick it drafts, and sends only on the owner's Send. The model doesn't cover it. → [`repliesAsk`](../../../src/memory/cardReplies/client.ts)

**The words** *(assumed)*:
They are the agent's own. Nothing here checks that they are good. → [`repliesIn`](../../../src/memory/cardReplies/client.ts)

</details>
