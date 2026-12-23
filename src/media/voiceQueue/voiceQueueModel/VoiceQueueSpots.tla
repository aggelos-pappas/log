------------------------- MODULE VoiceQueueSpots --------------------------
\* synth: small concrete behaviors: with no crash and no provider error a note is bought at most once and always ends as words.
EXTENDS VoiceQueue
CalmPaysOnce == paid <= 1
CalmHears == approved ~> words
=============================================================================
