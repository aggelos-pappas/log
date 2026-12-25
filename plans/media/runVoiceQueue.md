Status: draft

# Voice note queue Specification

| Author(s) | Tags |
| --- | --- |
| The owner | `voice-notes`, `describer`, `queue` |

# Summary

- **What it does:** turns every voice note, sent or received, into words inside its message, without anyone asking.
- **Entrypoints:**
  - `media describer` → `runVoiceQueue`: Works through every message that still shows an audio marker.

[Plan index](__plan__.md) · [Research](../../research/media/runVoiceQueue.md) · [Proof strategy](../../research/media/runVoiceQueue.md#proof-strategy)

```mermaid
flowchart LR
  A[Voice note arrives] --> B[Watch saves its audio]
  B --> C[Message shows an audio marker]
  C --> D{One describer looks}
  D -- no file yet --> W[Waits, no try used]
  W --> D
  D -- older note --> H[Held until the owner approves the cost]
  D -- sound already known --> S[Words saved, free]
  D -- new --> T[AssemblyAI, sound claimed by its hash]
  T -- words --> S
  T -- fails --> R[Tried again, 5 at most]
  R --> D
  R --> F[Failed, with an alert]
  S --> I[Search reads the chat again]
```

**Caption:** One voice note from arrival to searchable words, with every place it can wait or stop.

## Decisions

- **Older notes.** Transcribe the ones from before the queue began? They cost money. **Assumed:** they are held until the owner approves.
- **Provider.** The plan keeps AssemblyAI, which log already used.
- **Queue storage.** The queue is read from the messages themselves, so log 0.6.0 servers on the same database aren't affected by a schema change. This is an assumed decision.
- **Review.** Two independent reviewers of other model families have not reviewed this plan, so it stays a draft.

# Entrypoints

## 1. `media describer` → [`runVoiceQueue`](../../src/media/voiceQueue/machine.ts)

- **Description:** Works through every message that still shows an audio marker.

### Guarantees

Each is checked by the model in [`voiceQueueModel`](../../src/media/voiceQueue/voiceQueueModel/VoiceQueueSpec.tla) and by the tests beside the code.

- A voice note is paid for once, except when the provider ends its job or the process dies before the job's id is kept.
- The queue never pays for an older voice note the owner has not approved.
- A voice note is tried at most the allowed number of times.
- Two processes never transcribe the same audio at the same time.
- A message shows words only when its transcript is kept.
- An approved voice note ends as words or as failed, never silently stuck.

```gherkin
Scenario: The describer is killed in the middle of a voice note
  Given a voice note whose AssemblyAI job was already created and kept
  When the describer is killed and started again
  Then the same job is read to its end
  And the message shows its words
  And nothing is paid for twice

Scenario: The provider refuses every note
  Given AssemblyAI answers 402
  When the queue tries a note
  Then the queue pauses for 30 minutes and alerts once
  And no note loses a try
```

### What is trusted

- AssemblyAI returns the right words, and a kept job id can be read again.
- SQLite commits each step whole.
- Each platform's account session gives the audio file.
