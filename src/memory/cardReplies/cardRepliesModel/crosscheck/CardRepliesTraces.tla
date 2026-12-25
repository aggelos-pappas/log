---- MODULE CardRepliesTraces ----
\* Every recorded run of the real code, one after the other, must be a run of the model.
EXTENDS Naturals, Sequences, CardRepliesRuns
CONSTANTS Chats, MaxMessages, MaxReads, ChecksMark, OrdersReads
VARIABLES newest, told, saved, reads, answers, taken, card, run, step
vars == <<newest, told, saved, reads, answers, taken, card, run, step>>
M == INSTANCE CardReplies

Seen(r, s) ==
    /\ newest = Runs[r][s].newest
    /\ saved = Runs[r][s].saved
    /\ reads = Runs[r][s].reads
    /\ card = Runs[r][s].card

TraceInit == M!Init /\ run = 1 /\ step = 1 /\ Seen(1, 1)

Step ==
    /\ run <= Len(Runs)
    /\ step < Len(Runs[run])
    /\ step' = step + 1
    /\ run' = run
    /\ LET do == Runs[run][step + 1].do IN
       \/ do[1] = "land" /\ M!Land(do[2])
       \/ do[1] = "tell" /\ M!Tell(do[2])
       \/ do[1] = "save" /\ \E t \in told : t.chat = do[2] /\ t.mark = do[3] /\ M!Save(t)
       \/ do[1] = "read" /\ M!Read(do[2])
       \/ do[1] = "arrive" /\ \E a \in answers : a.turn = do[3] /\ M!Arrive(a)
       \/ do[1] = "lose" /\ \E a \in answers : a.turn = do[3] /\ M!Lose(a)
    /\ Seen(run, step)'

NextRun ==
    /\ run <= Len(Runs)
    /\ step = Len(Runs[run])
    /\ run' = run + 1
    /\ step' = 1
    /\ newest' = [c \in Chats |-> 1]
    /\ told' = {}
    /\ saved' = [c \in Chats |-> [mark |-> 0, for |-> 0]]
    /\ reads' = 0
    /\ answers' = {}
    /\ taken' = [c \in Chats |-> 0]
    /\ card' = [c \in Chats |-> 0]

TraceSpec == TraceInit /\ [][Step \/ NextRun]_vars
RunsLeft == run <= Len(Runs)
====
