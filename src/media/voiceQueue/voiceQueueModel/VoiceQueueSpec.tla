-------------------------- MODULE VoiceQueueSpec --------------------------
\* synth: what the voice note queue promises, stated over the model's variables.
EXTENDS Naturals

CONSTANT MaxAttempts
VARIABLES pc, holder, transcript, words, rec, attempts, approved, paid, queuePaid, lost, ended

\* A voice note is paid for once, except when the provider ends its job or the process dies before the job's id is kept.
PaidOnce == paid <= 1 + lost + ended

\* The queue never pays for an older voice note the owner has not approved.
HeldIsFree == ~approved => queuePaid = 0

\* A voice note is tried at most the allowed number of times.
TriesBounded == attempts <= MaxAttempts

\* Two processes never transcribe the same audio at the same time.
OneAtATime == ~(pc["describer"] \in {"claimed", "bought", "polling"} /\ pc["reader"] \in {"claimed", "bought", "polling"})

\* A message shows words only when its transcript is kept.
WordsAreKept == words => transcript

\* An approved voice note ends as words or as failed, never silently stuck.
Settles == approved ~> (words \/ rec = "failed")
=============================================================================
