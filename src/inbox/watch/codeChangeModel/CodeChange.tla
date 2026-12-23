---------------------------- MODULE CodeChange ----------------------------
\* synth: saves to the code a watcher runs, the look at it, and the restart it decides.
\* synth: every step takes its own moment, so no two things happen at the same time.
EXTENDS Naturals

CONSTANTS Contents, Settle, MaxTime, MaxEdits, MaxStarts, LookEvery
VARIABLES now, disk, savedAt, edits, starts, saved, lastLook, kept, stamp, seen, since, from, undone, runs, startedAt, startedClean, restarted

vars == <<now, disk, savedAt, edits, starts, saved, lastLook, kept, stamp, seen, since, from, undone, runs, startedAt, startedClean, restarted>>
code == <<saved, lastLook, kept, stamp, seen, since, from, undone>>
None == "none"
\* src: at - edit.to < UNDONE_KEPT_MS (a day, longer than the model runs, so left out)
LastUndone(u) == CHOOSE t \in {e.to : e \in u} : \A e \in u : e.to <= t
Min(a, b) == IF a < b THEN a ELSE b

Init ==
  /\ now = 1 /\ savedAt = 0 /\ edits = 0 /\ starts = 0
  /\ disk \in Contents /\ kept = disk /\ stamp = 0
  /\ saved = FALSE /\ lastLook = 0
  /\ seen = None /\ since = 0 /\ from = 0 /\ undone = {}
  /\ runs = disk /\ startedAt = 0
  \* synth: whether the watcher started on the known code, with no save between the looks around its start
  /\ startedClean = TRUE
  /\ restarted = [happened |-> FALSE, quiet |-> Settle, needless |-> FALSE]

Moves == now < MaxTime /\ now' = now + 1
\* synth: LookEvery bounds the time between two looks, as the keeper does; the safety check leaves it open
InTime == now + 1 - lastLook <= LookEvery

\* synth: someone saves a file, possibly back to what it was
Save(c) ==
  /\ Moves /\ InTime /\ edits < MaxEdits
  /\ disk' = c /\ savedAt' = now' /\ edits' = edits + 1 /\ saved' = TRUE
  /\ startedClean' = (startedClean /\ startedAt < lastLook)
  /\ UNCHANGED <<starts, lastLook, kept, stamp, seen, since, from, undone, runs, startedAt, restarted>>

\* synth: the watcher ended by itself and a new one started on the code of that moment
StartAnew ==
  /\ Moves /\ InTime /\ starts < MaxStarts
  /\ runs' = disk /\ startedAt' = now' /\ starts' = starts + 1
  /\ startedClean' = (disk = kept /\ ~saved /\ seen = None)
  /\ UNCHANGED <<disk, savedAt, edits, code, restarted>>

Idle == Moves /\ InTime /\ UNCHANGED <<disk, savedAt, edits, starts, code, runs, startedAt, startedClean, restarted>>

\* src: const from = Math.min(kept.seen?.from ?? at, saved ? lastLook : at)
From(at) == Min(IF seen # None THEN from ELSE at, IF saved THEN lastLook ELSE at)
\* src: const since = kept.seen?.hash === hash && !saved ? Math.min(kept.seen.since, at) : at
Since(at) == IF seen = disk /\ ~saved THEN since ELSE at

Look ==
  /\ Moves
  /\ saved' = FALSE /\ lastLook' = now'
  /\ IF disk = kept
       \* src: undone: saved || kept.seen ? withEdit(undone, { from, to: at }) : undone
       THEN /\ kept' = kept /\ stamp' = stamp /\ seen' = None /\ since' = 0 /\ from' = 0
            /\ IF saved \/ seen # None
                 THEN undone' = undone \cup {[from |-> From(now'), to |-> now']}
                 ELSE UNCHANGED undone
       \* src: if (at - since >= settleMs) return { hash, stamp: since, seen: null, undone: [] }
       ELSE /\ IF now' - Since(now') >= Settle
                 THEN undone' = {} /\ kept' = disk /\ stamp' = Since(now') /\ seen' = None /\ since' = 0 /\ from' = 0
                 ELSE undone' = undone /\ kept' = kept /\ stamp' = stamp /\ seen' = disk /\ since' = Since(now') /\ from' = From(now')
  \* src: if (startedAt < kept.stamp) return true
  \* src: if (kept.seen || !last || at - last.to < settleMs) return false
  \* src: return kept.undone.some((edit) => startedAt >= edit.from && startedAt < edit.to)
  /\ IF startedAt < stamp' \/ (seen' = None /\ undone' # {} /\ now' - LastUndone(undone') >= Settle /\ \E e \in undone' : startedAt >= e.from /\ startedAt < e.to)
       THEN runs' = disk /\ startedAt' = now' /\ startedClean' = TRUE
            /\ restarted' = [happened |-> TRUE, quiet |-> now' - savedAt, needless |-> startedClean /\ startedAt >= stamp']
       ELSE UNCHANGED <<runs, startedAt, startedClean, restarted>>
  /\ UNCHANGED <<disk, savedAt, edits, starts>>

Next == Idle \/ StartAnew \/ Look \/ \E c \in Contents : Save(c)
Spec == Init /\ [][Next]_vars
=============================================================================
