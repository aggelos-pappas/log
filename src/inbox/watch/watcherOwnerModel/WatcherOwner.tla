---------------------------- MODULE WatcherOwner ----------------------------
\* One account's watcher: the processes that may own it, its owners row, its
\* watch.pid file, and the supervisors (MCP servers, hooks) that restart it.
\* Idealizations:
\*  - time is flags: row.fresh is "heartbeat under STALE_MS", file.old is "past START_GRACE_MS".
\*  - reading a pid's start time, re-reading the row and killing that pid is one step.
\*  - a failed kill, an unreadable start time and a forgotten first reading each count as trouble.
\*  - a start time names one process: two processes with one pid never start within 5 s of each other.
\*  - the clock is steady: a clock set back or a long sleep is tested in the code, not modelled.
\*  - an instance name is recycled only when nothing refers to it any more.
\*  - trouble (crash, hang, end, supervisor dying mid-pass) and outside processes taking a pid are bounded.
\*  - sign-in, cooldown and hold decisions are left out: the account is allowed to run.
EXTENDS Naturals, FiniteSets
CONSTANTS Inst, Pid, Sup, MaxTrouble, MaxForeign, Variant
None == 0
Foreign == 99
\* A program that ran watcher i inside itself (an MCP server) and lives on after it ended.
Host(i) == 100 + i
VARIABLES ps, saw, occ, row, file, pc, snap, trouble, foreign
vars == <<ps, saw, occ, row, file, pc, snap, trouble, foreign>>

NoRow == [active |-> FALSE, pid |-> None, inst |-> None, fresh |-> FALSE, seen |-> FALSE]
NoFile == [pid |-> None, inst |-> None, old |-> FALSE]

Init ==
  /\ ps = [i \in Inst |-> "dead"]
  /\ saw = [i \in Inst |-> None] /\ occ = [p \in Pid |-> None]
  /\ row = NoRow /\ file = NoFile
  /\ pc = [s \in Sup |-> "hung"] /\ snap = [s \in Sup |-> NoRow]
  /\ trouble = 0 /\ foreign = 0

PidOf(i) == IF \E p \in Pid : occ[p] = i THEN CHOOSE p \in Pid : occ[p] = i ELSE None
Alive(p) == p /= None /\ occ[p] /= None
Same(p, i) == occ[p] \in {i, Host(i)}
Other(p) == occ[p] /= None /\ occ[p] \notin Inst
Reused(r) == ~r.fresh /\ ~Same(r.pid, r.inst)
Referenced(i) == \/ row.inst = i \/ file.inst = i
                 \/ \E s \in Sup : snap[s].inst = i
                 \/ \E j \in Inst : saw[j] = i
                 \/ \E p \in Pid : occ[p] = Host(i)
\* Names are interchangeable, so one spare instance and one spare never-referenced pid stand for all.
Least(set) == IF set = {} THEN {} ELSE {CHOOSE x \in set : \A y \in set : x <= y}
FreeInst == Least({i \in Inst : ps[i] = "dead" /\ ~Referenced(i)})
KnownPid(p) == p = row.pid \/ p = file.pid \/ \E s \in Sup : snap[s].pid = p
FreePid == LET free == {p \in Pid : occ[p] = None}
           IN {p \in free : KnownPid(p)} \cup Least({p \in free : ~KnownPid(p)})
Kill(p) ==
  /\ ps' = [i \in Inst |-> IF occ[p] = i THEN "dead" ELSE ps[i]]
  /\ occ' = [occ EXCEPT ![p] = None]
Exit(i) == ps' = [ps EXCEPT ![i] = "dead"] /\ occ' = [occ EXCEPT ![PidOf(i)] = None]

\* ---- supervisor pass: replaceHungOwners, then ensureLiveWatchers ----
Hung(s) ==
  /\ pc[s] = "hung"
  /\ IF ~row.active \/ ~Alive(row.pid) \/ row.fresh
     THEN pc' = [pc EXCEPT ![s] = "ensure"] /\ UNCHANGED <<ps, occ, row, snap>>
     ELSE IF ~row.seen
     THEN pc' = [pc EXCEPT ![s] = "ensure"] /\ row' = [row EXCEPT !.seen = TRUE] /\ UNCHANGED <<ps, occ, snap>>
     ELSE /\ snap' = [snap EXCEPT ![s] = row]
          /\ IF Variant = "markFirst"
             THEN /\ row' = [row EXCEPT !.active = FALSE]
                  /\ pc' = [pc EXCEPT ![s] = "kill"] /\ UNCHANGED <<ps, occ>>
             ELSE /\ pc' = [pc EXCEPT ![s] = "mark"] /\ UNCHANGED row
                  /\ IF Reused(row) THEN UNCHANGED <<ps, occ>> ELSE Kill(row.pid)
  /\ UNCHANGED <<saw, file, trouble, foreign>>
Confirmed == row.active /\ Alive(row.pid) /\ ~row.fresh /\ row.seen
\* The start time can't be read, or the first reading is too old: nothing is done.
HungSkips(s) ==
  /\ pc[s] = "hung" /\ Confirmed /\ trouble < MaxTrouble /\ trouble' = trouble + 1
  /\ IF Variant = "killUnreadable"
     THEN /\ Kill(row.pid) /\ snap' = [snap EXCEPT ![s] = row] /\ pc' = [pc EXCEPT ![s] = "mark"]
     ELSE /\ pc' = [pc EXCEPT ![s] = "ensure"] /\ UNCHANGED <<ps, occ, snap>>
  /\ UNCHANGED <<saw, row, file, foreign>>
\* The kill fails: the row stays, so no second watcher starts.
HungSurvives(s) ==
  /\ pc[s] = "hung" /\ Confirmed /\ ~Reused(row) /\ trouble < MaxTrouble /\ trouble' = trouble + 1
  /\ IF Variant = "markSurvivor"
     THEN row' = [row EXCEPT !.active = FALSE, !.seen = FALSE]
     ELSE row' = [row EXCEPT !.seen = FALSE]
  /\ pc' = [pc EXCEPT ![s] = "ensure"]
  /\ UNCHANGED <<ps, saw, occ, file, snap, foreign>>
\* stopStaleWatchers after a code change: the watcher in watch.pid and the row's owner, if it is another.
StopStale(s) ==
  /\ pc[s] = "hung" /\ Alive(file.pid) /\ trouble < MaxTrouble /\ trouble' = trouble + 1
  /\ LET ended == ~row.active /\ row.pid = file.pid /\ row.inst = file.inst
         mine == (Same(file.pid, file.inst) \/ (Variant = "adoptsUnproven" /\ occ[file.pid] = file.inst)) /\ (~ended \/ Variant = "killsEnded")
                 /\ (~(row.active /\ row.pid = file.pid /\ ~Same(row.pid, row.inst)) \/ Variant = "adoptsUnproven")
         owner == mine /\ row.active /\ Alive(row.pid) /\ (Same(row.pid, row.inst) \/ Variant = "staleNoCheck")
         hit == (IF mine THEN {file.pid} ELSE {}) \cup (IF owner THEN {row.pid} ELSE {})
     IN /\ ps' = [i \in Inst |-> IF \E p \in hit : occ[p] = i THEN "dead" ELSE ps[i]]
        /\ occ' = [p \in Pid |-> IF p \in hit THEN None ELSE occ[p]]
  /\ file' = NoFile /\ pc' = [pc EXCEPT ![s] = "ensure"]
  /\ UNCHANGED <<saw, row, snap, foreign>>
LateKill(s) ==
  /\ pc[s] = "kill"
  /\ IF Same(snap[s].pid, snap[s].inst) THEN Kill(snap[s].pid) ELSE UNCHANGED <<ps, occ>>
  /\ pc' = [pc EXCEPT ![s] = "ensure"] /\ snap' = [snap EXCEPT ![s] = NoRow]
  /\ UNCHANGED <<saw, row, file, trouble, foreign>>
\* reconcileWatchers reads a dead or reused row, then marks it in a later step.
Reconcile(s) ==
  /\ pc[s] = "hung" /\ row.active /\ (~Alive(row.pid) \/ Reused(row))
  /\ snap' = [snap EXCEPT ![s] = row] /\ pc' = [pc EXCEPT ![s] = "mark"]
  /\ UNCHANGED <<ps, saw, occ, row, file, trouble, foreign>>
Unchanged(s) == row.inst = snap[s].inst /\ row.fresh = snap[s].fresh
Mark(s) ==
  /\ pc[s] = "mark"
  /\ row' = IF row.pid = snap[s].pid /\ (Variant = "noHeartbeatCheck" \/ Unchanged(s))
            THEN [row EXCEPT !.active = FALSE, !.seen = FALSE] ELSE row
  /\ pc' = [pc EXCEPT ![s] = "ensure"] /\ snap' = [snap EXCEPT ![s] = NoRow]
  /\ UNCHANGED <<ps, saw, occ, file, trouble, foreign>>
Ensure(s) ==
  /\ pc[s] = "ensure"
  /\ IF Variant = "pidFileBlocks" /\ Alive(file.pid)
     THEN pc' = [pc EXCEPT ![s] = "hung"] /\ UNCHANGED <<ps, occ, file>>
     ELSE IF row.active /\ Alive(row.pid) /\ ~Reused(row)
     THEN /\ file' = IF file.pid = row.pid THEN file
                     ELSE IF Same(row.pid, row.inst) THEN [pid |-> row.pid, inst |-> row.inst, old |-> FALSE]
                     ELSE IF Variant = "adoptsUnproven" THEN [pid |-> row.pid, inst |-> occ[row.pid], old |-> FALSE] ELSE file
          /\ pc' = [pc EXCEPT ![s] = "hung"] /\ UNCHANGED <<ps, occ>>
     ELSE IF Alive(file.pid) /\ ~(row.active /\ row.pid = file.pid) /\ Same(file.pid, file.inst)
             /\ (Variant = "killsEnded" \/ ~(row.pid = file.pid /\ row.inst = file.inst))
     THEN IF file.old /\ Variant /= "noStartGrace"
          THEN Kill(file.pid) /\ pc' = [pc EXCEPT ![s] = "spawn"] /\ UNCHANGED file
          ELSE pc' = [pc EXCEPT ![s] = "hung"] /\ UNCHANGED <<ps, occ, file>>
     ELSE pc' = [pc EXCEPT ![s] = "spawn"] /\ UNCHANGED <<ps, occ, file>>
  /\ UNCHANGED <<saw, row, snap, trouble, foreign>>
StartHangs == /\ Alive(file.pid) /\ Same(file.pid, file.inst) /\ file.old
              /\ ~(row.pid = file.pid /\ (row.active \/ row.inst = file.inst))
\* The same step when a start time can't be read: it waits.
EnsureWaits(s) ==
  /\ pc[s] = "ensure" /\ trouble < MaxTrouble /\ trouble' = trouble + 1
  /\ Alive(file.pid) \/ (row.active /\ Alive(row.pid))
  /\ pc' = [pc EXCEPT ![s] = "hung"]
  /\ UNCHANGED <<ps, saw, occ, row, file, snap, foreign>>
\* The same step when the kill of a hung start fails: another is started anyway.
StartSurvives(s) ==
  /\ pc[s] = "ensure" /\ trouble < MaxTrouble /\ trouble' = trouble + 1
  /\ ~(row.active /\ Alive(row.pid) /\ ~Reused(row)) /\ StartHangs
  /\ pc' = [pc EXCEPT ![s] = "spawn"]
  /\ UNCHANGED <<ps, saw, occ, row, file, snap, foreign>>
Spawn(s) ==
  /\ pc[s] = "spawn"
  /\ \E i \in FreeInst, p \in FreePid :
       /\ ps' = [ps EXCEPT ![i] = "starting"]
       /\ occ' = [occ EXCEPT ![p] = i]
       /\ snap' = [snap EXCEPT ![s] = [NoRow EXCEPT !.pid = p, !.inst = i]]
  /\ pc' = [pc EXCEPT ![s] = "file"]
  /\ UNCHANGED <<saw, row, file, trouble, foreign>>
WriteFile(s) ==
  /\ pc[s] = "file"
  /\ file' = [pid |-> snap[s].pid, inst |-> snap[s].inst, old |-> FALSE]
  /\ pc' = [pc EXCEPT ![s] = "hung"] /\ snap' = [snap EXCEPT ![s] = NoRow]
  /\ UNCHANGED <<ps, saw, occ, row, trouble, foreign>>
SupStep(s) == Hung(s) \/ LateKill(s) \/ Mark(s) \/ Ensure(s) \/ Spawn(s) \/ WriteFile(s)

\* ---- the watcher process: claimWatcher, heartbeat, release ----
PreRead(i) ==
  /\ ps[i] = "starting"
  /\ saw' = [saw EXCEPT ![i] = IF row.active /\ row.pid /= PidOf(i) /\ Alive(row.pid) /\ Reused(row) THEN row.inst ELSE None]
  /\ ps' = [ps EXCEPT ![i] = "claiming"]
  /\ UNCHANGED <<occ, row, file, pc, snap, trouble, foreign>>
Claim(i) ==
  /\ ps[i] = "claiming"
  /\ LET mine == row.pid = PidOf(i)
         blocked == row.active /\ ~mine /\ Alive(row.pid) /\ ~(saw[i] = row.inst /\ ~row.fresh)
     IN IF mine /\ (Variant = "samePidShortcut" \/ (row.active /\ row.inst = i))
        THEN ps' = [ps EXCEPT ![i] = "claimed"] /\ UNCHANGED <<occ, row>>
        ELSE IF blocked THEN Exit(i) /\ UNCHANGED row
        ELSE /\ row' = [active |-> TRUE, pid |-> PidOf(i), inst |-> i, fresh |-> TRUE, seen |-> FALSE]
             /\ ps' = [ps EXCEPT ![i] = "claimed"] /\ UNCHANGED occ
  /\ saw' = [saw EXCEPT ![i] = None]
  /\ UNCHANGED <<file, pc, snap, trouble, foreign>>
Connect(i) ==
  /\ ps[i] = "claimed" /\ ps' = [ps EXCEPT ![i] = "live"]
  /\ file' = [pid |-> PidOf(i), inst |-> i, old |-> FALSE]
  /\ UNCHANGED <<saw, occ, row, pc, snap, trouble, foreign>>
Beat(i) ==
  /\ ps[i] = "live" /\ row.pid = PidOf(i)
  /\ row' = [row EXCEPT !.active = TRUE, !.fresh = TRUE, !.seen = FALSE]
  /\ UNCHANGED <<ps, saw, occ, file, pc, snap, trouble, foreign>>
\* The process exits, or it is a server that lives on without its watcher.
Release(i) ==
  /\ ps[i] = "closing"
  /\ \/ Exit(i)
     \/ ps' = [ps EXCEPT ![i] = "dead"] /\ occ' = [occ EXCEPT ![PidOf(i)] = Host(i)]
  /\ row' = IF row.pid = PidOf(i) THEN [row EXCEPT !.active = FALSE] ELSE row
  /\ file' = IF file.pid = PidOf(i) THEN NoFile ELSE file
  /\ UNCHANGED <<saw, pc, snap, trouble, foreign>>
ProcStep(i) == PreRead(i) \/ Claim(i) \/ Connect(i) \/ Beat(i) \/ Release(i)

\* ---- time ----
GoStale == /\ row.fresh /\ ~\E i \in Inst : ps[i] \in {"claimed", "live"} /\ row.pid = PidOf(i)
           /\ row' = [row EXCEPT !.fresh = FALSE]
           /\ UNCHANGED <<ps, saw, occ, file, pc, snap, trouble, foreign>>
GrowOld == /\ file.pid /= None /\ ~file.old
           /\ ~(file.inst \in Inst /\ ps[file.inst] \in {"starting", "claiming", "claimed", "closing"})
           /\ file' = [file EXCEPT !.old = TRUE]
           /\ UNCHANGED <<ps, saw, occ, row, pc, snap, trouble, foreign>>

\* ---- trouble, bounded and never fair ----
Running == {"starting", "claiming", "claimed", "live", "closing", "hungStart", "hungClaimed", "hungLive"}
Trouble == trouble < MaxTrouble /\ trouble' = trouble + 1 /\ UNCHANGED <<foreign>>
Crash(i) == Trouble /\ ps[i] \in Running /\ Exit(i) /\ saw' = [saw EXCEPT ![i] = None] /\ UNCHANGED <<row, file, pc, snap>>
Hang(i) == /\ Trouble /\ ps[i] \in {"starting", "claimed", "live"}
           /\ ps' = [ps EXCEPT ![i] = IF ps[i] = "starting" THEN "hungStart" ELSE IF ps[i] = "claimed" THEN "hungClaimed" ELSE "hungLive"]
           /\ UNCHANGED <<saw, occ, row, file, pc, snap>>
Wake(i) == /\ ps[i] \in {"hungStart", "hungClaimed", "hungLive"}
           /\ ps' = [ps EXCEPT ![i] = IF ps[i] = "hungStart" THEN "starting" ELSE IF ps[i] = "hungClaimed" THEN "claimed" ELSE "live"]
           /\ UNCHANGED <<saw, occ, row, file, pc, snap, trouble, foreign>>
End(i) == Trouble /\ ps[i] = "live" /\ ps' = [ps EXCEPT ![i] = "closing"] /\ UNCHANGED <<saw, occ, row, file, pc, snap>>
SupDies(s) == Trouble /\ pc[s] /= "hung" /\ pc' = [pc EXCEPT ![s] = "hung"] /\ snap' = [snap EXCEPT ![s] = NoRow]
              /\ UNCHANGED <<ps, saw, occ, row, file>>
ForeignTakes(p) == /\ foreign < MaxForeign /\ occ[p] = None /\ occ' = [occ EXCEPT ![p] = Foreign] /\ foreign' = foreign + 1
                   /\ UNCHANGED <<ps, saw, row, file, pc, snap, trouble>>
ForeignLeaves(p) == /\ Other(p) /\ occ' = [occ EXCEPT ![p] = None]
                    /\ UNCHANGED <<ps, saw, row, file, pc, snap, trouble, foreign>>

Next == \/ \E s \in Sup : SupStep(s) \/ Reconcile(s) \/ SupDies(s)
                       \/ HungSkips(s) \/ HungSurvives(s) \/ StopStale(s) \/ EnsureWaits(s) \/ StartSurvives(s)
        \/ \E i \in Inst : ProcStep(i) \/ Crash(i) \/ Hang(i) \/ Wake(i) \/ End(i)
        \/ \E p \in FreePid : ForeignTakes(p)
        \/ \E p \in Pid : ForeignLeaves(p)
        \/ GoStale \/ GrowOld
Fairness == /\ \A s \in Sup : WF_vars(SupStep(s))
            /\ \A i \in Inst : WF_vars(PreRead(i) \/ Claim(i) \/ Connect(i) \/ Release(i)) /\ WF_vars(Beat(i))
            /\ WF_vars(GoStale) /\ WF_vars(GrowOld)
Spec == Init /\ [][Next]_vars
FairSpec == Spec /\ Fairness
=============================================================================
