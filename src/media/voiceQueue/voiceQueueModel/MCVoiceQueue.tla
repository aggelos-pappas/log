--------------------------- MODULE MCVoiceQueue ---------------------------
\* synth: checks the model against its promises.
EXTENDS VoiceQueue
S == INSTANCE VoiceQueueSpec
PaidOnce == S!PaidOnce
HeldIsFree == S!HeldIsFree
TriesBounded == S!TriesBounded
OneAtATime == S!OneAtATime
WordsAreKept == S!WordsAreKept
Settles == S!Settles
=============================================================================
