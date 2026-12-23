---------------------------- MODULE VoiceQueue ----------------------------
\* synth: one voice note with its audio on disk, the describer that owns the queue, and a reader that transcribes the same audio on request.
\* synth: idealized: time is order only, a retry gap is a step that may happen later, and a provider pause (which gives the try back) is left out.
\* synth: idealized: the database commits each step whole, and a crash happens between steps.
EXTENDS Naturals

CONSTANTS MaxAttempts, MaxCrashes, MaxErrors

VARIABLES pc, holder, holderAlive, job, transcript, words, rec, attempts, approved, paid, queuePaid, lost, ended, crashes, errors

vars == <<pc, holder, holderAlive, job, transcript, words, rec, attempts, approved, paid, queuePaid, lost, ended, crashes, errors>>

Workers == {"describer", "reader"}

Init ==
  /\ pc = [w \in Workers |-> "idle"]
  /\ holder = "none"
  /\ holderAlive = FALSE
  /\ job = FALSE
  /\ transcript = FALSE
  /\ words = FALSE
  /\ rec = "none"
  /\ attempts = 0
  /\ approved \in BOOLEAN
  /\ paid = 0
  /\ queuePaid = 0
  /\ lost = 0
  /\ ended = 0
  /\ crashes = 0
  /\ errors = 0

Approve == \* src: export function approveCatchUp(now: number = Date.now()): VoiceSettings {
  /\ ~approved
  /\ approved' = TRUE
  /\ UNCHANGED <<pc, holder, holderAlive, job, transcript, words, rec, attempts, paid, queuePaid, lost, ended, crashes, errors>>

SaveKept == \* src: if (wordsReady(note, deps.root)) return { next: 'save', hash: null }
  /\ pc["describer"] = "idle"
  /\ transcript
  /\ ~words
  /\ words' = TRUE
  /\ rec' = "none"
  /\ UNCHANGED <<pc, holder, holderAlive, job, transcript, attempts, approved, paid, queuePaid, lost, ended, crashes, errors>>

StartTry == \* src: startAttempt(note.key, deps.now())
  /\ pc["describer"] = "idle"
  /\ ~transcript
  /\ ~words
  /\ approved \* src: if (!settings || !mayBePaidFor(note, settings)) return { next: 'heldForApproval' }
  /\ rec # "failed" \* src: return !record || (record.state !== 'failed' && record.nextAt <= now)
  /\ IF attempts >= MaxAttempts \* src: if (before && before.attempts >= MAX_ATTEMPTS) return
     THEN /\ rec' = "failed"
          /\ UNCHANGED <<pc, attempts>>
     ELSE /\ rec' = "transcribing"
          /\ attempts' = attempts + 1
          /\ pc' = [pc EXCEPT !["describer"] = "wantsClaim"]
  /\ UNCHANGED <<holder, holderAlive, job, transcript, words, approved, paid, queuePaid, lost, ended, crashes, errors>>

ReaderAsks == \* src: export async function transcribeFile(
  /\ pc["reader"] = "idle"
  /\ ~transcript
  /\ pc' = [pc EXCEPT !["reader"] = "wantsClaim"]
  /\ UNCHANGED <<holder, holderAlive, job, transcript, words, rec, attempts, approved, paid, queuePaid, lost, ended, crashes, errors>>

Cached(w) == \* src: if (cached) return { ok: true, transcript: cached, cached: true }
  /\ pc[w] = "wantsClaim"
  /\ transcript
  /\ pc' = [pc EXCEPT ![w] = "idle"]
  /\ UNCHANGED <<holder, holderAlive, job, transcript, words, rec, attempts, approved, paid, queuePaid, lost, ended, crashes, errors>>

Claim(w) == \* src: const claimed = claimAudio(hash, token)
  /\ pc[w] = "wantsClaim"
  /\ holder = "none" \/ ~holderAlive \* src: if (row?.body.held && now - row.updatedAt < CLAIM_STALE_MS && alive(row.body.pid)) return null
  /\ holder' = w
  /\ holderAlive' = TRUE
  /\ pc' = [pc EXCEPT ![w] = "claimed"]
  /\ UNCHANGED <<job, transcript, words, rec, attempts, approved, paid, queuePaid, lost, ended, crashes, errors>>

RecheckKept(w) == \* src: if (kept) return { ok: true, transcript: kept, cached: true }
  /\ pc[w] = "claimed"
  /\ transcript
  /\ pc' = [pc EXCEPT ![w] = "idle"]
  /\ holder' = "none"
  /\ holderAlive' = FALSE
  /\ UNCHANGED <<job, transcript, words, rec, attempts, approved, paid, queuePaid, lost, ended, crashes, errors>>

Buy(w) == \* src: const created = await fetcher(`${ASSEMBLY_AI_API}/transcript`
  /\ pc[w] = "claimed"
  /\ ~transcript
  /\ ~job \* src: if (!jobId) {
  /\ paid' = paid + 1
  /\ queuePaid' = IF w = "describer" THEN queuePaid + 1 ELSE queuePaid
  /\ pc' = [pc EXCEPT ![w] = "bought"]
  /\ UNCHANGED <<holder, holderAlive, job, transcript, words, rec, attempts, approved, lost, ended, crashes, errors>>

KeepJob(w) == \* src: resumed?.keep(jobId)
  /\ pc[w] = "bought"
  /\ job' = TRUE
  /\ pc' = [pc EXCEPT ![w] = "polling"]
  /\ UNCHANGED <<holder, holderAlive, transcript, words, rec, attempts, approved, paid, queuePaid, lost, ended, crashes, errors>>

Resume(w) == \* src: let jobId = resumed?.id ?? null
  /\ pc[w] = "claimed"
  /\ ~transcript
  /\ job
  /\ pc' = [pc EXCEPT ![w] = "polling"]
  /\ UNCHANGED <<holder, holderAlive, job, transcript, words, rec, attempts, approved, paid, queuePaid, lost, ended, crashes, errors>>

Heard(w) == \* src: writeTranscript(answer.transcript, root)
  /\ pc[w] = "polling"
  /\ transcript' = TRUE
  /\ job' = FALSE
  /\ holder' = "none"
  /\ holderAlive' = FALSE
  /\ pc' = [pc EXCEPT ![w] = "idle"]
  /\ UNCHANGED <<words, rec, attempts, approved, paid, queuePaid, lost, ended, crashes, errors>>

ProviderError(w) == \* src: if (GONE_JOB.includes(polled.status) || state.status === 'error') resumed?.keep(null)
  /\ pc[w] = "polling"
  /\ errors < MaxErrors
  /\ errors' = errors + 1
  /\ ended' = ended + 1
  /\ job' = FALSE
  /\ holder' = "none"
  /\ holderAlive' = FALSE
  /\ pc' = [pc EXCEPT ![w] = "idle"]
  /\ rec' = IF w = "describer" THEN (IF attempts >= MaxAttempts THEN "failed" ELSE "retryLater") ELSE rec \* src: const state = attempts >= MAX_ATTEMPTS ? 'failed' : 'retryLater'
  /\ UNCHANGED <<transcript, words, attempts, approved, paid, queuePaid, lost, crashes>>

Crash(w) == \* synth: the process dies between two steps and is started again
  /\ crashes < MaxCrashes
  /\ pc[w] # "idle"
  /\ crashes' = crashes + 1
  /\ lost' = IF pc[w] = "bought" THEN lost + 1 ELSE lost
  /\ holderAlive' = IF holder = w THEN FALSE ELSE holderAlive
  /\ pc' = [pc EXCEPT ![w] = "idle"]
  /\ UNCHANGED <<holder, job, transcript, words, rec, attempts, approved, paid, queuePaid, ended, errors>>

Work(w) == Cached(w) \/ Claim(w) \/ RecheckKept(w) \/ Buy(w) \/ KeepJob(w) \/ Resume(w) \/ Heard(w)

Next ==
  \/ Approve
  \/ SaveKept
  \/ StartTry
  \/ ReaderAsks
  \/ \E w \in Workers : Work(w) \/ ProviderError(w) \/ Crash(w)

Fairness == \* synth: the describer keeps looking, and a call that began goes on; no fairness for approval, readers, errors or crashes
  /\ WF_vars(SaveKept)
  /\ WF_vars(StartTry)
  /\ \A w \in Workers : WF_vars(Work(w))

Spec == Init /\ [][Next]_vars /\ Fairness
=============================================================================
