----------------------------- MODULE ReloadProxy -----------------------------
\* One session's front process and the log server behind it (src/mcp/reload/client.ts).
\* A code is one version of log: a folder and its newest file. Moving the installed folder,
\* or editing files in it, changes the wanted code.
\* Idealizations:
\*  - the client has already spoken, with initialize or in the newer protocol, which has none; a cancelled call and a retired server with jobs are left out.
\*  - every change gives a code that is due; "same folder, older file" is covered by the code's own tests.
\*  - a call held past RELOAD_WAIT_MS is left out.
\*  - failed starts of good code, crashes and changes are bounded.
\*  - giving up after MAX_CRASHES in a minute may happen on any crash.
EXTENDS Naturals, Sequences, FiniteSets
CONSTANTS Code, Bad, Req, MaxChange, MaxTrouble, Variant
None == 0
VARIABLES want, cur, swap, failed, pending, queue, sent, done, procs, changes, trouble
vars == <<want, cur, swap, failed, pending, queue, sent, done, procs, changes, trouble>>
Elems(q) == {q[i] : i \in DOMAIN q}
One(c) == IF c = None THEN 0 ELSE 1
AnswerAll(S) == [r \in Req |-> IF r \in S THEN done[r] + 1 ELSE done[r]]

Init ==
  /\ want = 1 /\ cur = 1 /\ swap = None /\ failed = None
  /\ pending = {} /\ queue = <<>> /\ sent = {} /\ done = [r \in Req |-> 0]
  /\ procs = 1 /\ changes = 0 /\ trouble = 0

Tried == want = failed /\ Variant /= "forgetsFailure"
Due == cur /= None /\ swap = None /\ want /= cur /\ ~Tried /\ pending = {}

Launch ==
  /\ swap' = want
  /\ IF Variant = "stopsFirst" THEN cur' = None /\ procs' = procs + 1 - One(cur)
     ELSE cur' = cur /\ procs' = procs + 1

Change(c) ==
  /\ c /= want /\ changes < MaxChange
  /\ want' = c /\ changes' = changes + 1
  /\ UNCHANGED <<cur, swap, failed, pending, queue, sent, done, procs, trouble>>

Request(r) ==
  /\ r \notin sent /\ sent' = sent \cup {r}
  /\ \/ swap /= None /\ queue' = Append(queue, r) /\ UNCHANGED <<cur, swap, pending, done, procs>>
     \/ swap = None /\ cur = None /\ done' = AnswerAll({r}) /\ UNCHANGED <<cur, swap, pending, queue, procs>>
     \/ Due /\ queue' = Append(queue, r) /\ Launch /\ UNCHANGED <<pending, done>>
     \/ swap = None /\ cur /= None /\ ~Due /\ pending' = pending \cup {r} /\ UNCHANGED <<cur, swap, queue, done, procs>>
  /\ UNCHANGED <<want, failed, changes, trouble>>

Answer(r) ==
  /\ cur /= None /\ r \in pending
  /\ pending' = pending \ {r} /\ done' = AnswerAll({r})
  /\ UNCHANGED <<want, cur, swap, failed, queue, sent, procs, changes, trouble>>

Tick ==
  /\ \/ Due
     \/ cur = None /\ swap = None /\ ~Tried
  /\ Launch
  /\ UNCHANGED <<want, failed, pending, queue, sent, done, changes, trouble>>

\* The lines kept during a switch go out again, and the first may find newer code waiting.
Flush(c, f, left) ==
  IF queue /= <<>> /\ want /= c /\ (want /= f \/ Variant = "forgetsFailure")
  THEN swap' = want /\ procs' = left + 1 /\ UNCHANGED <<queue, pending>>
  ELSE swap' = None /\ procs' = left /\ queue' = <<>>
       /\ pending' = IF Variant = "dropsKept" THEN pending ELSE pending \cup Elems(queue)

SwapWorks ==
  /\ swap /= None /\ swap \notin Bad
  /\ cur' = swap /\ Flush(swap, failed, procs - One(cur))
  /\ UNCHANGED <<want, failed, sent, done, changes, trouble>>

SwapFails ==
  /\ swap /= None
  /\ IF swap \in Bad THEN trouble' = trouble ELSE trouble < MaxTrouble /\ trouble' = trouble + 1
  /\ failed' = swap /\ cur' = cur
  /\ IF cur = None
     THEN swap' = None /\ procs' = procs - 1 /\ queue' = <<>> /\ done' = AnswerAll(Elems(queue)) /\ pending' = pending
     ELSE Flush(cur, swap, procs - 1) /\ done' = done
  /\ UNCHANGED <<want, sent, changes>>

Crash ==
  /\ cur /= None /\ trouble < MaxTrouble
  /\ trouble' = trouble + 1 /\ cur' = None
  /\ done' = AnswerAll(pending) /\ pending' = {}
  /\ IF swap /= None
     THEN IF Variant = "startsSecond" THEN swap' = want /\ procs' = procs /\ failed' = failed
          ELSE swap' = swap /\ procs' = procs - 1 /\ failed' = failed
     ELSE \/ swap' = want /\ procs' = procs /\ failed' = failed
          \/ swap' = None /\ procs' = procs - 1 /\ failed' = want
  /\ UNCHANGED <<want, queue, sent, changes>>

Next == \/ \E c \in Code : Change(c)
        \/ \E r \in Req : Request(r) \/ Answer(r)
        \/ Tick \/ SwapWorks \/ SwapFails \/ Crash
Fair == /\ WF_vars(Tick) /\ WF_vars(SwapWorks) /\ WF_vars(SwapFails /\ failed' \in Bad)
        /\ \A r \in Req : WF_vars(Answer(r))
Spec == Init /\ [][Next]_vars /\ Fair

\* Every call is answered at most once.
AnsweredOnce == \A r \in Req : done[r] <= 1
\* No call is lost: it is with the server, kept for the new one, or answered.
NothingLost == \A r \in sent : r \in pending \/ r \in Elems(queue) \/ done[r] = 1
\* No server is left running that nothing uses.
NoStrays == procs = One(cur) + One(swap)
\* A session loses its server only when that server crashes, never by switching.
KeepsServing == [][cur /= None /\ cur' = None => trouble' = trouble + 1]_vars
\* Every call is answered in the end.
AllAnswered == \A r \in Req : r \in sent ~> done[r] = 1
\* Once changes stop, the session runs the wanted code, unless that code was tried and failed.
EndsOnWanted == <>[](swap = None /\ (cur = want \/ failed = want))
NeverSwitches == cur \in {None, 1}
NeverKeepsOld == ~(cur = 1 /\ failed = want /\ want /= 1 /\ swap = None)
==============================================================================
