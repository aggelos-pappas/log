---- MODULE CardRepliesSpec ----
EXTENDS Naturals
CONSTANTS Chats
VARIABLES newest, told, saved, reads, answers, taken, card
None == 0

\* Log only gives a card replies that were written for the chat's newest message at that moment.
AnswersAreForTheNewest == \A a \in answers : a.options \in {None, a.at}

\* Replies are only ever saved for a chat and message the agent was told about.
SavedWasTold == \A c \in Chats : saved[c].for # None => [chat |-> c, mark |-> saved[c].for] \in told

\* A card never goes back to replies written for an older message.
CardNeverGoesBack == [][\A c \in Chats : card'[c] # None => card'[c] >= card[c]]_card

\* An older look never replaces what a newer look showed.
LooksStayInOrder == [][\A c \in Chats : taken'[c] >= taken[c]]_taken
====
