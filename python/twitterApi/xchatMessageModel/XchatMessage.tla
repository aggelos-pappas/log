---------------------------- MODULE XchatMessage ----------------------------
\* One encrypted X Chat message, from the moment X has it to the inbox: the live
\* watcher and the catch-up share one unlocked client, and one saved state.
\* Idealizations:
\*  - one message, one key, one chat; other chats appear only as a catch-up that unlocks again.
\*  - a save is one step (one database transaction), so a crash falls before or after it.
\*  - tries are counted, not timed: the day between two tries is left out.
\*  - X shares the key at any moment, or never; X keeps answering reads.
\*  - refusals (429), a wrong PIN and damaged messages are tested in the code, not modelled.
EXTENDS Naturals
CONSTANTS MaxTries, MaxCrash, Variant
VARIABLES arrived, shared, up, signers, held, pushed, waiting, cursorPast, saved, tries, inbox, crashes
vars == <<arrived, shared, up, signers, held, pushed, waiting, cursorPast, saved, tries, inbox, crashes>>

Init ==
  /\ arrived = FALSE /\ shared = FALSE /\ up = TRUE /\ signers = TRUE /\ held = FALSE
  /\ pushed = FALSE /\ waiting = FALSE /\ cursorPast = FALSE
  /\ saved = "none" /\ tries = 0 /\ inbox = FALSE /\ crashes = 0

\* A key change is accepted only by a client that knows who signed it.
CanOpen == held \/ (shared /\ signers)
Sealed == saved \in {"waiting", "neverOpens"}
Deliver == inbox' = TRUE

Arrive == ~arrived /\ arrived' = TRUE
          /\ UNCHANGED <<shared, up, signers, held, pushed, waiting, cursorPast, saved, tries, inbox, crashes>>
Share == ~shared /\ shared' = TRUE
         /\ UNCHANGED <<arrived, up, signers, held, pushed, waiting, cursorPast, saved, tries, inbox, crashes>>

Push ==
  /\ up /\ arrived /\ ~pushed /\ pushed' = TRUE
  /\ IF CanOpen
     THEN held' = TRUE /\ saved' = "open" /\ Deliver /\ UNCHANGED waiting
     ELSE waiting' = TRUE /\ saved' = (IF saved = "none" THEN "waiting" ELSE saved) /\ UNCHANGED <<held, inbox>>
  /\ UNCHANGED <<arrived, shared, up, signers, cursorPast, tries, crashes>>

\* The key reaches the client by itself: a pushed key change, or another read of the chat.
KeyComes ==
  /\ up /\ shared /\ signers /\ ~held /\ held' = TRUE
  /\ UNCHANGED <<arrived, shared, up, signers, pushed, waiting, cursorPast, saved, tries, inbox, crashes>>

LiveRetry ==
  /\ up /\ waiting /\ held /\ waiting' = FALSE /\ saved' = "open" /\ Deliver
  /\ UNCHANGED <<arrived, shared, up, signers, held, pushed, cursorPast, tries, crashes>>

\* A catch-up unlocks, reads what is past the cursor, tries what waits, then saves once.
Reads == IF Variant = "freshChat" THEN FALSE ELSE signers
SyncOpens == held \/ (shared /\ signers /\ (~cursorPast \/ (Sealed /\ tries < MaxTries)))
Sync ==
  /\ up /\ arrived
  /\ signers' = Reads
  /\ cursorPast' = TRUE
  /\ IF saved = "open" THEN UNCHANGED <<held, saved, tries>>
     ELSE IF SyncOpens THEN held' = TRUE /\ saved' = "open" /\ UNCHANGED tries
     ELSE /\ UNCHANGED held
          /\ tries' = IF Sealed /\ tries < MaxTries THEN tries + 1 ELSE tries
          /\ saved' = IF tries' >= MaxTries THEN "neverOpens" ELSE "waiting"
  /\ inbox' = (inbox \/ (saved' = "open" /\ (Variant /= "afterGap" \/ ~cursorPast)))
  /\ UNCHANGED <<arrived, shared, up, pushed, waiting, crashes>>

\* The process stops: what it held in memory is gone. The broken variant had already moved the cursor.
Crash ==
  /\ up /\ crashes < MaxCrash /\ crashes' = crashes + 1
  /\ up' = FALSE /\ held' = FALSE /\ waiting' = FALSE
  /\ cursorPast' = (cursorPast \/ (Variant = "cursorFirst" /\ arrived))
  /\ UNCHANGED <<arrived, shared, signers, pushed, saved, tries, inbox>>
Start ==
  /\ ~up /\ up' = TRUE /\ signers' = TRUE /\ waiting' = Sealed
  /\ UNCHANGED <<arrived, shared, held, pushed, cursorPast, saved, tries, inbox, crashes>>

Next == Arrive \/ Share \/ Push \/ KeyComes \/ LiveRetry \/ Sync \/ Crash \/ Start
Spec == Init /\ [][Next]_vars /\ WF_vars(Start) /\ WF_vars(Sync) /\ WF_vars(KeyComes) /\ WF_vars(LiveRetry)

\* A message past the cursor is always saved, opened or with its encrypted source.
NeverLost == cursorPast => saved /= "none"
\* The keys a message needs are never refused because a catch-up replaced the client.
SignersKept == up => signers
\* The tries stop, and only then does a message say it never opens.
Bounded == tries <= MaxTries /\ (saved = "neverOpens" => tries = MaxTries)
OpenStays == [][saved = "open" => saved' = "open"]_vars
\* A message whose key X shares ends up readable in the inbox, however late.
SharedKeyOpens == (arrived /\ shared) ~> inbox
=============================================================================
