--------------------------- MODULE MCCodeChange ---------------------------
EXTENDS CodeChange
S == INSTANCE CodeChangeSpec
QuietFirst == S!QuietFirst
RunsTheLast == S!RunsTheLast
NoSaveNoRestart == S!NoSaveNoRestart
OnlyForOldCode == S!OnlyForOldCode
\* synth: false on purpose: a settled change does restart a watcher, so the promises aren't empty
NeverRestarts == ~restarted.happened
=============================================================================
