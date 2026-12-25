------------------------------- MODULE Replay -------------------------------
\* Each recorded trace of the real functions must be a run of WatcherOwner.
\* A recorded step the model can't take leaves TLC in a deadlock.
EXTENDS WatcherOwner, Traces, Sequences
VARIABLES t, n
R == 1
E == Traces[t][n + 1]
all == <<vars, t, n>>
Matches(e) ==
  /\ \A i \in Inst : ps'[i] = e.ps[i]
  /\ \A p \in Pid : occ'[p] = e.occ[p]
  /\ row'.active = e.active /\ row'.pid = e.pid /\ row'.fresh = e.fresh /\ row'.seen = e.seen
  /\ (e.pid /= None => row'.inst = e.inst)
  /\ file'.pid = e.fpid /\ (e.fpid /= None => file'.old = e.old)
Advance == n' = n + 1 /\ t' = t
Stay == UNCHANGED <<t, n>>
Has == n < Len(Traces[t])
Is(ev) == Has /\ E.ev = ev
RInit == Init /\ t \in DOMAIN Traces /\ n = 1
SkipsRead == E.unread /\ Confirmed
KillFails == E.survive /\ Confirmed /\ ~Reused(row)
OwnerRuns == row.active /\ Alive(row.pid)
ReadFails == E.unread /\ (OwnerRuns \/ Alive(file.pid))
StartStays == E.survive /\ (~OwnerRuns \/ Reused(row)) /\ StartHangs
Pass == /\ Is("pass")
        /\ \/ ~SkipsRead /\ ~KillFails /\ Hung(R) /\ Stay
           \/ SkipsRead /\ HungSkips(R) /\ Stay
           \/ KillFails /\ HungSurvives(R) /\ Stay
           \/ Mark(R) /\ Stay
           \/ Spawn(R) /\ occ'[E.p] = E.i /\ Stay
           \/ ((IF ReadFails THEN EnsureWaits(R) ELSE IF StartStays THEN StartSurvives(R) ELSE Ensure(R)) \/ WriteFile(R))
              /\ IF pc'[R] = "hung" THEN Matches(E) /\ Advance ELSE Stay
Reconciled == /\ Is("reconcile")
              /\ IF row.active /\ (~Alive(row.pid) \/ Reused(row))
                 THEN row' = [row EXCEPT !.active = FALSE, !.seen = FALSE] /\ UNCHANGED <<ps, saw, occ, file, pc, snap, trouble, foreign>>
                 ELSE UNCHANGED vars
              /\ Matches(E) /\ Advance
Claiming == /\ Is("claim")
            /\ \/ (PreRead(E.i) \/ (Claim(E.i) /\ ps'[E.i] = "claimed")) /\ Stay
               \/ Claim(E.i) /\ ps'[E.i] = "dead" /\ Matches(E) /\ Advance
               \/ Connect(E.i) /\ Matches(E) /\ Advance
Ended == /\ Is("end")
         /\ \/ End(E.i) /\ Stay
            \/ Release(E.i) /\ Matches(E) /\ Advance
Stopped == /\ Is("stopStale")
           /\ \/ StopStale(R) /\ Stay
              \/ Spawn(R) /\ occ'[E.p] = E.i /\ Stay
              \/ (Ensure(R) \/ WriteFile(R)) /\ IF pc'[R] = "hung" THEN Matches(E) /\ Advance ELSE Stay
One(ev, A) == Is(ev) /\ A /\ Matches(E) /\ Advance
Finished == ~Has /\ UNCHANGED all
RNext == \/ Pass \/ Stopped \/ Reconciled \/ Claiming \/ Ended \/ Finished
         \/ One("crash", Crash(E.i)) \/ One("hang", Hang(E.i)) \/ One("wake", Wake(E.i)) \/ One("beat", Beat(E.i))
         \/ One("foreignTakes", ForeignTakes(E.p)) \/ One("foreignLeaves", ForeignLeaves(E.p))
         \/ One("goStale", GoStale) \/ One("growOld", GrowOld)
RSpec == RInit /\ [][RNext]_all
=============================================================================
