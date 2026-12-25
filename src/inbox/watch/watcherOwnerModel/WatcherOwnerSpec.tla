-------------------------- MODULE WatcherOwnerSpec --------------------------
EXTENDS Naturals, FiniteSets
CONSTANTS Inst
VARIABLES ps, occ, row
Connected == {i \in Inst : ps[i] \in {"claimed", "live", "closing", "hungClaimed", "hungLive"}}
\* What log watchers status shows as running well.
ReadsLive == row.active /\ row.pid /= 0 /\ occ[row.pid] /= 0 /\ row.fresh
\* Two processes never hold one account at the same time.
OneOwner == Cardinality(Connected) <= 1
\* A connected watcher always has the account's row, so a second one is refused.
OwnerHoldsRow == \A i \in Connected : row.inst = i /\ row.pid /= 0 /\ occ[row.pid] = i
\* After the last crash, hang or stop, one watcher runs with a fresh heartbeat and stays.
ComesBack == <>[](ReadsLive /\ \E i \in Inst : ps[i] = "live" /\ row.inst = i)
=============================================================================
