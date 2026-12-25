--------------------------- MODULE MCWatcherOwner ---------------------------
EXTENDS WatcherOwner, TLC
SameSup == Permutations(Sup)
S == INSTANCE WatcherOwnerSpec
OneOwner == S!OneOwner
OwnerHoldsRow == S!OwnerHoldsRow
ComesBack == S!ComesBack
\* A supervisor never ends a process that isn't the account's watcher.
OnlyWatchersKilled == [][(\E s \in Sup : pc'[s] /= pc[s]) => \A p \in Pid : Other(p) => occ'[p] = occ[p]]_vars
=============================================================================
