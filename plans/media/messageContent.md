Status: draft

# Message content Specification

| Author(s) | Tags |
| --- | --- |
| The owner | `cards`, `media`, `group-chats`, `schema` |

# Summary

- **What it does:** reads whatever was sent, on any platform, into one schema, and draws it inside every card.
- **Entrypoints:**
  - `contentOf`: says what one stored message holds.
  - `drawSent`: draws it.
  - `roomOf`: says whether a chat is a group.

[Plan index](__plan__.md) · [Research](../../research/media/messageContent.md) · [Proof strategy](../../research/media/messageContent.md#proof-strategy)

```mermaid
flowchart LR
  A[Message arrives] --> B[That platform's reader]
  B --> C[Typed parts saved with the message]
  C --> D[contentOf]
  O[Older message] --> T[Text and attachments]
  T -- enough --> D
  T -- only says something was sent --> L[Asked live, once, when a card draws it]
  L --> D
  D --> E[drawSent]
  E --> F[Map card]
  E --> G[Chat card]
  E --> H[Desktop card]
```

**Caption:** One message from the platform to a card. Every card takes the same last step.

## Decisions

- **Where the details live.** In the event's payload, so log.db's tables don't change. This is an assumed decision.
- **Older messages.** They are completed when a card draws them, never in bulk, so nothing is read from a platform for a card nobody opens. This is an assumed decision.
- **Pictures.** Drawn live and never saved. **Answer:** log isn't meant to store all media, only to render it.
- **A chat with one other person.** Never drawn as a group, even where the platform's own flag says group. This is an assumed decision.
- **Annotations in code.** Left out: a checker's annotations live in comments, and this project's code carries none.
- **Review.** Two independent reviewers of other model families have not reviewed this plan, so it stays a draft.

# Entrypoints

## 1. [`contentOf`](../../src/media/content/client.ts)

### Guarantees

- Every part has a kind the schema names, and only the fields that kind lists.
- A file's place on this computer never reaches a card.
- A message that only says something was sent is marked thin.

## 2. [`drawSent`](../../src/memory/map/app/elements/index.ts)

### Guarantees

- Every kind in the schema has its own element, and a kind without one doesn't compile.
- A phone call is drawn inside the message on every platform that has calls.
- A link is drawn once.
- A picture that can't load leaves words, never a blank tile.

## 3. [`roomOf`](../../src/memory/map/app/cards/roomServer.ts)

### Guarantees

- A chat with two or more other people is a group.
- A chat with one other person is not.

```gherkin
Scenario: A group gets a picture, a caption and a link
  Given a group of 15 people
  When someone sends a picture with "look" and a link to a post on X
  Then the card shows the picture, "look" and the post
  And the card's head shows three faces and "Group chat · 15 people"

Scenario: An old message only says that something was sent
  Given a stored message with no words and no file
  When a card draws it
  Then a shimmer holds its place
  And what was sent replaces it once the platform answers

Scenario: The platform refuses
  Given Instagram refuses a read
  When a card draws an old Instagram message
  Then the card says what was sent in words
  And nothing more is asked until log's server starts again
```
