---- MODULE MCCardReplies ----
EXTENDS CardReplies
Intent == INSTANCE CardRepliesSpec
AnswersAreForTheNewest == Intent!AnswersAreForTheNewest
SavedWasTold == Intent!SavedWasTold
CardNeverGoesBack == Intent!CardNeverGoesBack
LooksStayInOrder == Intent!LooksStayInOrder
====
