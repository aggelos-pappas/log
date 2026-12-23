------------------------------- MODULE Replay -------------------------------
\* Each recorded run of the real ReloadProxy must be a run of the model.
\* A step the model can't take leaves TLC in a deadlock.
EXTENDS ReloadProxy, Traces
VARIABLES t, n
all == <<vars, t, n>>
E == Traces[t][n + 1]
Has == n < Len(Traces[t])
Matches ==
  /\ want' = E.want /\ cur' = E.cur /\ swap' = E.swap /\ failed' = E.failed
  /\ pending' = E.pending /\ queue' = E.queue /\ procs' = E.procs
  /\ \A r \in Req : done'[r] = E.done[r]
Step ==
  \/ E.ev = "change" /\ Change(E.arg)
  \/ E.ev = "request" /\ Request(E.arg)
  \/ E.ev = "answer" /\ Answer(E.arg)
  \/ E.ev = "tick" /\ (Tick \/ (~ENABLED Tick /\ UNCHANGED vars))
  \/ E.ev = "works" /\ SwapWorks
  \/ E.ev = "fails" /\ SwapFails
  \/ E.ev = "crash" /\ Crash
RInit == Init /\ t \in DOMAIN Traces /\ n = 0
RNext == \/ Has /\ Step /\ Matches /\ n' = n + 1 /\ t' = t
         \/ ~Has /\ UNCHANGED all
RSpec == RInit /\ [][RNext]_all
=============================================================================
