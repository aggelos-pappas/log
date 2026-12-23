Status: draft

# Notifications Specification

| Author(s) | Tags |
| --- | --- |
| The owner | `inbox`, `notifications`, `map` |

# Summary

- **What it does:** gives every platform's notifications one shape, so the map, the cards and people's context all read the same thing.
- **Entrypoints:**
  - `notificationsOf` → `notificationsOf`: Lists what people did towards you on one platform, newest first, from log's own store.

[Plan index](__plan__.md) · [Research](../../research/inbox/notifications.md) · [Proof strategy](../../research/inbox/notifications.md#proof-strategy)

```mermaid
flowchart LR
  X[X feed] --> N[notificationsOf]
  I[interactions] --> N
  M[messages and chats] --> N
  E[events] --> N
  P[identities and profiles] --> N
  N --> S[Notification screens]
  N --> C[Who they are, what you last said]
```

**Caption:** Five stored sources become one list. Each entry leads back to its row and to the person's context.

The caller gives a platform, and may give the kinds it wants and a limit (50 when none is given). It gets back what is stored. An act log never stored can't appear: [what each platform loses](../../research/inbox/notifications.md#what-is-lost) lists those. How each field is filled is in [the field map](../../research/inbox/notifications.md#where-each-field-comes-from).

## Decisions

- **Which platform is the model.** X, because its feed keeps the most: who, what, which post, its pictures and who acted together. Every other platform fills the same fields.
- **What happens to kinds that are not stored.** The catalog names them with their state: stored, dropped, only recorded, or no evidence. The map draws them as waiting, not as empty. This is an assumed decision.
- **How to check it.** With tests that run the reader on a small database. None are written: this plan waits for a yes first. This is an assumed decision.
- **Review.** Two independent reviewers of other model families have not reviewed this plan, so it stays a draft.

# Entrypoints

## 1. `notificationsOf` → [`notificationsOf`](../../src/inbox/notifications/client.ts)

- **Description:** Lists what people did towards you on one platform, newest first, from log's own store.

### Invariants

<details><summary>Every stored act by someone else appears exactly once.</summary>

```mermaid
flowchart LR
  A[Feed row] --> C{Same act already read?}
  B[Interaction row] --> C
  C -- no --> D[One notification]
  C -- yes --> E[Nothing more]
```

**Caption:** A like kept in both the X feed and the interactions table shows once.

**Tests**

<details><summary>Scenario: a like kept in two places</summary>

```gherkin
@integration @planned
Scenario: a like kept in two places
  Given one like stored in the X feed and in interactions
  When X notifications are read
  Then the like is in the list once
```

</details>

<details><summary>Scenario: three likes X sent together</summary>

```gherkin
@integration @planned
Scenario: three likes X sent together
  Given three feed rows with one notification id and one post
  When X notifications are read
  Then one notification comes back with three people
```

</details>

</details>

<details><summary>Your own actions never appear as notifications.</summary>

```mermaid
flowchart LR
  A[Stored row] --> B{Did you do it?}
  B -- yes --> C[Left out]
  B -- no --> D[Shown]
```

**Caption:** Rows with your account's own user id are left out.

**Tests**

<details><summary>Scenario: your own message</summary>

```gherkin
@integration @planned
Scenario: your own message
  Given a Discord chat where you wrote last
  When Discord notifications are read
  Then your message is not in the list
```

</details>

<details><summary>Scenario: your own reaction filed as someone else's</summary>

```gherkin
@integration @planned
Scenario: your own reaction filed as someone else's
  Given an interactions row whose actor is your own user id
  When that platform's notifications are read
  Then the row is not in the list
```

</details>

</details>

<details><summary>Every notification names the stored rows it came from.</summary>

```mermaid
flowchart LR
  A[Notification] --> B[Table and keys] --> C[The row in log.db]
```

**Caption:** The origin field leads back to the exact row.

**Tests**

<details><summary>Scenario: following a mention back</summary>

```gherkin
@integration @planned
Scenario: following a mention back
  Given a Slack mention
  When its origin is looked up
  Then the messages row with that key has the same words
```

</details>

</details>

<details><summary>A channel message counts only when it replies to you or mentions you.</summary>

```mermaid
flowchart LR
  A[Channel message] --> B{Reply to you, or your name?}
  B -- yes --> C[Shown]
  B -- no --> D[Left out]
```

**Caption:** Talk between other people in a server is not a notification.

**Tests**

<details><summary>Scenario: two people talking in a server</summary>

```gherkin
@integration @planned
Scenario: two people talking in a server
  Given a channel message that names nobody
  When Discord notifications are read
  Then it is not in the list
```

</details>

<details><summary>Scenario: someone replies to you in a server</summary>

```gherkin
@integration @planned
Scenario: someone replies to you in a server
  Given a channel message that answers yours
  When Discord notifications are read
  Then it is a reply, with your message as its target
```

</details>

</details>

<details><summary>An act of an unknown kind is shown as other, never dropped.</summary>

```mermaid
flowchart LR
  A[Stored act] --> B{Known kind?}
  B -- yes --> C[Its own kind]
  B -- no --> D[other]
```

**Caption:** New kinds from a platform stay visible until they are named.

**Tests**

<details><summary>Scenario: X sends something new</summary>

```gherkin
@integration @planned
Scenario: X sends something new
  Given a feed row whose words match no known type
  When X notifications are read
  Then it is in the list as other
```

</details>

</details>

<details><summary>A detail log did not store is empty, never guessed.</summary>

```mermaid
flowchart LR
  A[Field] --> B{Stored?}
  B -- yes --> C[Its value]
  B -- no --> D[null]
```

**Caption:** A missing picture or follower count comes back as null.

**Tests**

<details><summary>Scenario: a person with no stored profile</summary>

```gherkin
@integration @planned
Scenario: a person with no stored profile
  Given a Telegram message from someone log has no profile for
  When Telegram notifications are read
  Then their picture and follower count are null
```

</details>

</details>

<details><summary>Reading notifications writes nothing and calls no platform.</summary>

```mermaid
flowchart LR
  A[Read] --> B[(log.db, read only)]
  B --> C[List]
```

**Caption:** The only thing touched is log's own database, and only to read.

**Tests**

<details><summary>Scenario: reading with no network</summary>

```gherkin
@integration @planned
Scenario: reading with no network
  Given a computer with no network and a read-only log.db
  When notifications are read for every platform
  Then every list comes back and the file is unchanged
```

</details>

</details>

# Glossary

<details>
<summary>Glossary</summary>

Shared vocabulary for humans and agents.

## Notifications

**Notification**:
Something another person did towards you, or a platform told you, that log stored.

**Action**:
The kind of a **notification**, such as like, reply or message.

**Target**:
The thing of yours it was about, such as the post that was liked.

**Said**:
The words the other person wrote, when there are any.

**Origin**:
The table and keys of the stored rows a **notification** was read from.

## Checking

**Invariant**:
A rule about what the code does that must hold in every case, checked by its **tests**.
_Avoid_: property, guarantee, promise

**Test**:
One concrete example of an **invariant**, with real values.
_Avoid_: SPOT

## Relationships

- A **notification** has one **action** and at most one **target**.
- A **notification** has one **origin**, which can hold several keys when people acted together.

## Flagged ambiguities

- "mention" meant both a message with your name in it and any message in a room you are in. Settled: only one with your name in it.

## Trusted Computing Base

**The platform watchers** *(assumed)*:
They store what each platform sends, and an act they drop is not seen here. → [`engine.py`](https://github.com/matthewdonsemail-lab/log/blob/6b1cbf02fcd21dec1f835333fc0566a2e763234a/python/slackApi/engine.py)

**log.db** *(assumed)*:
SQLite returns the rows it was given. → [`client.ts`](https://github.com/matthewdonsemail-lab/log/blob/6b1cbf02fcd21dec1f835333fc0566a2e763234a/src/storage/schema/client.ts)

</details>
