-------------------------- MODULE CodeChangeSpec --------------------------
\* synth: what the restart rule promises, stated over the model's variables.
EXTENDS Naturals

CONSTANTS Settle, LookEvery
VARIABLES now, disk, savedAt, edits, runs, restarted

\* A live watcher is never restarted while its code is still being changed.
QuietFirst == restarted.quiet >= Settle

\* Once the code stops changing, its watcher soon runs that code.
RunsTheLast == now - savedAt >= Settle + 2 * LookEvery => runs = disk

\* No watcher is restarted when no code was saved.
NoSaveNoRestart == edits = 0 => ~restarted.happened

\* A watcher that started between two edits is never restarted for them.
OnlyForOldCode == ~restarted.needless
=============================================================================
