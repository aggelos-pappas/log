---- MODULE CardReplies ----
\* The replies on a chat's card: messages land, the agent is told the chats, writes, and saves; an open card reads.
\* Idealized: a message is its number in the chat; the options written for message n are the number n;
\* chat apps, agents and cards may stop at any time, and may be slow for any length of time.
EXTENDS Naturals, FiniteSets

CONSTANTS Chats, MaxMessages, MaxReads, ChecksMark, OrdersReads
None == 0

VARIABLES
    newest,
    told,
    saved,
    reads,
    answers,
    taken,
    card
vars == <<newest, told, saved, reads, answers, taken, card>>

Init ==
    /\ newest = [c \in Chats |-> 1]
    /\ told = {}
    /\ saved = [c \in Chats |-> [mark |-> None, for |-> None]]
    /\ reads = 0
    /\ answers = {}
    /\ taken = [c \in Chats |-> 0]
    /\ card = [c \in Chats |-> None]

\* synth: anyone writes in the chat, on their platform
Land(c) ==
    /\ newest[c] < MaxMessages
    /\ newest' = [newest EXCEPT ![c] = @ + 1]
    /\ UNCHANGED <<told, saved, reads, answers, taken, card>>

\* src: src/mcp/apps/mapCards/helpers/replies.ts chatsToAnswer, the chat and its newest message
Tell(c) ==
    /\ told' = told \cup {[chat |-> c, mark |-> newest[c]]}
    /\ UNCHANGED <<newest, saved, reads, answers, taken, card>>

\* src: src/memory/cardReplies/client.ts saveReplies, the options are written for the message the agent was told
Save(t) ==
    /\ ChecksMark => t.mark = newest[t.chat]
    /\ saved' = [saved EXCEPT ![t.chat] = [mark |-> newest[t.chat], for |-> t.mark]]
    /\ UNCHANGED <<newest, told, reads, answers, taken, card>>

\* src: src/memory/cardReplies/client.ts repliesFor
Served(c) == IF saved[c].mark = newest[c] THEN saved[c].for ELSE None

\* src: src/memory/map/app/asks/store.ts readAsks, the read starts and log answers it, in one step of log.db
Read(c) ==
    /\ reads < MaxReads
    /\ reads' = reads + 1
    /\ answers' = answers \cup {[turn |-> reads + 1, chat |-> c, options |-> Served(c), at |-> newest[c]]}
    /\ UNCHANGED <<newest, told, saved, taken, card>>

\* src: src/memory/map/app/asks/store.ts readAsks, the answer arrives, in any order
Arrive(a) ==
    /\ answers' = answers \ {a}
    /\ IF OrdersReads /\ a.turn < taken[a.chat]
       THEN UNCHANGED <<taken, card>>
       ELSE /\ taken' = [taken EXCEPT ![a.chat] = a.turn]
            /\ card' = [card EXCEPT ![a.chat] = a.options]
    /\ UNCHANGED <<newest, told, saved, reads>>

\* synth: the chat app drops an answer on the way
Lose(a) ==
    /\ answers' = answers \ {a}
    /\ UNCHANGED <<newest, told, saved, reads, taken, card>>

Next ==
    \/ \E c \in Chats : Land(c) \/ Tell(c) \/ Read(c)
    \/ \E t \in told : Save(t)
    \/ \E a \in answers : Arrive(a) \/ Lose(a)

Spec == Init /\ [][Next]_vars
====
