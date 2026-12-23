Status: draft

# Connection gaps Specification

| Author(s) | Tags |
| --- | --- |
| The owner | `watchers`, `gaps`, `alerts` |

# Summary

- **What it does:** keeps each account's live connection up while log's code is edited, and announces only the gaps that last.
- **Entrypoints:**
  - `watchers start` → `superviseWatchers`: Starts the watchers that aren't running and restarts the ones on old code.

[Plan index](__plan__.md) · [Research](../../research/inbox/connectionGaps.md) · [Proof strategy](../../research/inbox/connectionGaps.md#proof-strategy)

```mermaid
flowchart LR
  A[A file is saved] --> B{Code a watcher runs?}
  B -- no, or a test --> N[Nothing]
  B -- yes --> C{Content changed?}
  C -- no --> N
  C -- yes --> D{No save for 10 minutes?}
  D -- not yet --> D
  D -- yes --> E[One restart]
  E --> G[Gap kept, then caught up]
  X[The platform closes the connection] --> G
  G --> H{Still open after 2 minutes?}
  H -- no --> Q[No alert]
  H -- yes --> L[One alert with the real times]
```

**Caption:** What restarts a watcher, and which gaps reach the owner.

## Decisions

- **How long to wait.** 10 minutes after the last save. In the week measured, that joins the 50 rounds of restarts into 27, before leaving out tests and saves with no change. This is an assumed decision.
- **Which gaps to announce.** Those still open after 2 minutes. Half of all restart gaps closed within 13 seconds. This is an assumed decision.
- **Testing a change.** `watchers start` with a platform or an account named doesn't wait.
- **Review.** Two independent reviewers of other model families have not reviewed this plan, so it stays a draft.

# Entrypoints

## 1. `watchers start` → [`superviseWatchers`](../../src/platformKit/watcher/client.ts)

- **Description:** Starts the watchers that aren't running and restarts the ones on old code.

### Invariants

<details><summary>A live watcher is never restarted while its code is still being changed.</summary>

```mermaid
flowchart LR
  A[Save] --> B[Wait starts again] --> C[10 quiet minutes] --> D[Restart]
```

**Caption:** Each save starts the wait again.

**Formal model** ([CodeChangeSpec.tla](../../src/inbox/watch/codeChangeModel/CodeChangeSpec.tla))

```tla
\* A live watcher is never restarted while its code is still being changed.
QuietFirst == restarted.quiet >= Settle
```

**Tests**

<details><summary>Scenario: a burst of edits is one change</summary>

```gherkin
@test
Scenario: a burst of edits is one change
  Given a watcher on the first code
  When a file is saved every 5 minutes for an hour
  Then nothing restarts during that hour
  And one restart follows, 10 minutes after the last save
```

</details>

<details><summary>Scenario: a file changed away and back between two looks</summary>

```gherkin
@test
Scenario: a file changed away and back between two looks
  Given a change seen at minute 1
  When it is undone at minute 8 and made again at minute 9
  Then the wait starts again
```

</details>

</details>

<details><summary>Once the code stops changing, its watcher soon runs that code.</summary>

```mermaid
flowchart LR
  A[Last save] --> B[10 quiet minutes] --> C[Watcher on that code]
```

**Caption:** The last code always gets run.

**Formal model** ([CodeChangeSpec.tla](../../src/inbox/watch/codeChangeModel/CodeChangeSpec.tla))

```tla
\* Once the code stops changing, its watcher soon runs that code.
RunsTheLast == now - savedAt >= Settle + 2 * LookEvery => runs = disk
```

**Tests**

<details><summary>Scenario: a watcher that started in the middle of an edit later undone</summary>

```gherkin
@test
Scenario: a watcher that started in the middle of an edit later undone
  Given an edit made at minute 1 and undone at minute 4
  When a watcher started at minute 3
  Then only that watcher is restarted
```

</details>

</details>

<details><summary>No watcher is restarted when no code was saved.</summary>

```mermaid
flowchart LR
  A[Test saved, or same content] --> B[Nothing]
```

**Caption:** A save that changes no code does nothing.

**Formal model** ([CodeChangeSpec.tla](../../src/inbox/watch/codeChangeModel/CodeChangeSpec.tla))

```tla
\* No watcher is restarted when no code was saved.
NoSaveNoRestart == edits = 0 => ~restarted.happened
```

**Tests**

<details><summary>Scenario: a test file, and a file saved with no change</summary>

```gherkin
@test
Scenario: a test file, and a file saved with no change
  Given a live Slack watcher
  When a test, an unchanged file and Discord's engine are saved
  Then the Slack watcher stays up
```

</details>

</details>

<details><summary>A gap is announced at most once, and only when it lasts.</summary>

```mermaid
flowchart LR
  A[Gap opens] --> B{Open after 2 minutes?}
  B -- no --> C[Kept, no alert]
  B -- yes --> D[One alert]
```

**Caption:** Short gaps are kept but not announced.

**Tests**

<details><summary>Scenario: the platform closes a quiet connection</summary>

```gherkin
@test
Scenario: the platform closes a quiet connection
  Given the last message came in 42 minutes ago
  When the connection closes and is caught up 5 seconds later
  Then the gap is kept
  And no alert is shown
```

</details>

<details><summary>Scenario: the connection stays down</summary>

```gherkin
@test
Scenario: the connection stays down
  When a gap is still open after 2 minutes
  Then one alert gives the time it closed
  And, apart from it, the time of the last event
```

</details>

</details>

# Glossary

<details><summary>Glossary</summary>

Shared vocabulary for humans and agents.

## Connections

**Watcher**: the one process that holds an account's live connection.

**Gap**: a stretch of time in which messages may have been missed, kept until they have been read.

**Test**: an example with real values that is run against the code.

## Relationships

One account has one watcher. A watcher has at most one open gap.

## Flagged ambiguities

"Behind" means a gap is open. It doesn't mean a message was missed.

## Trusted Computing Base

- The platform hands over what was missed when it is asked from the last position.
- A look at the code runs regularly while an MCP server or a hook is running.

</details>
