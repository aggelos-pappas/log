---- MODULE Pace ----
EXTENDS Naturals

CONSTANTS Lowest, LongMost, WaitFirst, WaitMost

VARIABLES level, long, calm, wait, frame

vars == <<level, long, calm, wait, frame>>

Frames == {"quick", "long", "pause"}

NextLong(f) == IF f = "pause" THEN long ELSE IF f = "long" THEN (IF long < LongMost + 1 THEN long + 1 ELSE LongMost + 1) ELSE IF long > 0 THEN long - 1 ELSE 0

NextCalm(f) == IF f = "quick" THEN (IF calm < WaitMost THEN calm + 1 ELSE WaitMost) ELSE 0

NextLevel(l, c) == IF l >= LongMost /\ level < Lowest THEN level + 1 ELSE IF c >= wait /\ level > 0 THEN level - 1 ELSE level

NextWait(after) == IF after <= level THEN wait ELSE IF wait >= WaitMost \div 2 THEN WaitMost ELSE wait * 2

Init == level = 0 /\ long = 0 /\ calm = 0 /\ wait = WaitFirst /\ frame = "quick"

Frame(f) ==
  LET l == NextLong(f)
      c == NextCalm(f)
      after == NextLevel(l, c)
  IN /\ frame' = f
     /\ level' = after
     /\ long' = IF after = level THEN l ELSE 0
     /\ calm' = IF after = level THEN c ELSE 0
     /\ wait' = NextWait(after)

Next == \E f \in Frames : Frame(f)

Spec == Init /\ [][Next]_vars /\ WF_vars(Next)

InRange == level \in 0..Lowest /\ wait \in WaitFirst..WaitMost /\ long \in 0..LongMost + 1 /\ calm \in 0..WaitMost

OneStep == [][level' <= level + 1 /\ level <= level' + 1]_vars

QuickNeverLowers == [][frame' = "quick" /\ long < LongMost => level' <= level]_vars

SlowNeverRaises == [][frame' # "quick" => level' >= level]_vars

PauseChangesNothing == [][frame' = "pause" /\ long < LongMost => level' = level]_vars

RaisedOnlyAfterCalm == [][level' < level => calm + 1 >= wait]_vars

WaitNeverShrinks == [][wait' >= wait]_vars

EachDropWaitsLonger == [][level' > level => wait' = WaitMost \/ wait' >= 2 * wait]_vars

ComesBack == <>[](frame = "quick") => <>(level = 0)
====
