------------------------- MODULE WatcherOwnerSpots --------------------------
EXTENDS WatcherOwner
Back == \E i \in Inst : ps[i] = "live" /\ row.active /\ row.inst = i
\* An owner crashed and another program got its pid: a new watcher still comes.
PidTaken == row.active /\ row.pid /= None /\ occ[row.pid] = Foreign
PidTakenStillComesBack == PidTaken ~> Back
\* An owner stops answering without dying: it is replaced or wakes.
OwnerHung == \E i \in Inst : ps[i] \in {"hungLive", "hungClaimed"}
HungOwnerIsReplaced == OwnerHung ~> Back
\* A started watcher hangs before it takes the account: another one comes.
StartHung == \E i \in Inst : ps[i] = "hungStart"
HungStartIsReplaced == StartHung ~> Back
\* A new watcher gets the dead owner's own pid.
SamePid == row.active /\ row.pid /= None /\ occ[row.pid] \in Inst /\ occ[row.pid] /= row.inst
SamePidStillComesBack == SamePid ~> Back
NeverPidTaken == ~PidTaken
NeverOwnerHung == ~OwnerHung
NeverStartHung == ~StartHung
NeverSamePid == ~SamePid
NeverBack == ~Back
=============================================================================
