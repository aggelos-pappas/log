---
title: "X queue"
---

# X queue

An X account sends more than one thing only through its queue (`log twitter queue send|show|change|drop`, MCP `twitterQueueSend`, `twitterQueueSendLive`, `twitterQueueShow`, `twitterQueueChange`, `twitterQueueDrop`), at random times, one queue and one run per account, a refusal from X stops the run, and the queue hook puts what the run did in front of the agent. Rules 94, 104, 107 and 114.

## Planning

### REQ-QUEUE-01: Every planned send gets a random time at least minGap apart

`queue plan` draws each like and reply a time inside the window from the system random source, at least minGap seconds apart, and refuses a minGap under 30 seconds.

Checked by: code and SubQ

### REQ-QUEUE-02: A run refuses a queue that is not approved as it stands

A run refuses a queue with no approval, or one whose items changed after it was approved (the fingerprint of the account and every item's action, target and copy no longer matches).

Checked by: code and SubQ

## Running

### REQ-QUEUE-03: A run sends one item at a time, in time order

The run takes the next event in time order, waits for its time, sends it and waits for X's answer before it takes the next one. It never sends two items at once.

The run is `queueRunMachine` (`src/twitter/queue/run/machine.ts`), built with `setup()`, named guards and actions, and `onError` on every invoke; `runQueue` starts it and sends `BEGIN`. The machine drives the run: in `waiting` it takes the next event (`taking`, `choosing`), and its waits and checks are invoked actors (`waitDue` for the poll until the event is due, `pause` for a nudge's 20 to 60 s, `awaitAdded` while `--keepOpen` waits for more, `checkContext` for the read right before a reply); the send is the `sendItem` actor in `liking` or `replying`, and X's answer picks the next state (`waiting`, `retrying` for a network drop, or `halted`). A cancel ends in `stopped`, a throw from any actor ends in `crashed`, which says so and saves (REQ-QUEUE-17), and `runQueue` throws it as before. The pacing, the order, the gates, the governor use, the queue log lines and the saves are the same as the loop it replaced: `src/twitter/queue/run/runRecord.test.ts` and `src/cli/twitter/queueRun.test.ts` record them and were written against the loop first.

Checked by: code and SubQ

### REQ-QUEUE-04: Two sends are never closer than minGap

When the next event is due less than minGap seconds after the last send, the run moves it to at least minGap after that send instead of sending it.

Checked by: SubQ

### REQ-QUEUE-05: One run per queue

A run takes the queue's lock, a row in `queueLocks` in `log.db` (`takeQueueLock`), and is refused with `queueBusy` while another live run holds it. A lock whose process is gone is taken over. The run releases it when it ends (`releaseQueueLock`).

Checked by: code and SubQ

## Adding while it runs

### REQ-QUEUE-06: queue add hands new items to a running run

When a run holds the queue's lock, `queue add` hands the addition to the run as a `queueIncoming` row (`sendIncoming`), which the run takes in one transaction (`takeIncoming`), instead of changing the queue itself.

Checked by: code and SubQ

### REQ-QUEUE-07: The run takes additions in as it waits and fits them minGap apart

While it waits for the next send, the run takes in what was added, gives each new item a time inside the addition's window at least minGap from what is planned (`fitTimes`), and moves what was planned after it back to keep the gap (`spaceOut`).

Checked by: code and SubQ

### REQ-QUEUE-08: An addition due sooner goes first

When an added item is due before the send the run is waiting on (within minGap of it), the run stops waiting and sends the added item first.

Checked by: SubQ

### REQ-QUEUE-09: One queue holds every kind of send

An addition keeps its own action (dm, reply or quote), so an account's dms, replies and quotes go out through the same queue and the same run.

Checked by: SubQ

### REQ-QUEUE-10: --keepOpen keeps the run going for more

With `--keepOpen`, a run that has sent everything stays running and takes in what is added, until it is cancelled. Without it, the run finishes when nothing is left.

Checked by: code and SubQ

### REQ-QUEUE-21: An account has one queue and one run, and send is the only way in

`queue send` puts people in the account's own queue (`accountQueuePath`), so nobody names a queue. With a run going on it, what is sent is handed to that run (`sendAllIncoming`); without one, `--live` starts it. A run refuses to start while any queue of the same account has a run (`runOnAccount`). Agents get `queue send`, `queue show`, `queue change` and `queue drop`; the older words are kept for a person at a terminal.

Checked by: code

### REQ-QUEUE-22: Nobody gets two versions, and nobody gets the same words twice

New words for someone who still has an item waiting or held replace it (`applyHandoff`); one that is part-way through is refused instead. Words already sent or waiting for that person are not added again. An item dropped or replaced while the run waits on it is passed over (`takenOut`), and the run goes on.

Checked by: code

### REQ-QUEUE-23: What a stopped run left waiting goes out only when asked

A new run starts with no leftover times (`readyRun`): items an earlier run left waiting stay pending and are named in the answer, and go out only with `--targets waiting`, or when the same words are sent to the same person again. When a run stops, what was handed to it and not yet taken in is put in the queue the same way, unsent.

Checked by: code

## Queue hook

### REQ-QUEUE-11: The hook reads each queue's log since this session's last look

The queue hook reads every queue's log lines (`queueLog` in `log.db`) after this Claude session's own cursor (`queue:<session>`), so each session sees each event once.

Checked by: code and SubQ

### REQ-QUEUE-12: Held items, sends, refusals, stops and starts go into the agent's context

The hook picks held items, sends, refusals, network drops, stops, cancels, falling behind and starts out of the log and puts them into the agent's context under `>>> QUEUE`, on SessionStart, every prompt and every log tool or shell call.

Checked by: code and SubQ

### REQ-QUEUE-13: The hook says what to do

For a held item the hook says to read the person again, redraft, gate it, and send it again with `twitterQueueSendLive`, which replaces the held one. For a refusal it says loudly that the run stopped at X's answer, that the item stays pending and that nothing goes out on that account until the owner says so; for any other stop it says the same.

Checked by: code and SubQ

## Refusals

### REQ-QUEUE-14: A refusal from X stops the run, and only a network drop is tried again

When X refuses a send (a 429, 226 looks automated, 344 daily limit, an empty result, a soft block, the governor, a dead session, or any other answer where X did not send it), the run stops at once: the item stays pending (not sent, not skipped), the run ends halted with the refusal (X's code, its message and the time) and a stop line saying so, and it never waits and asks X again by itself. Nothing goes out on that account until the owner starts a run again (rule 94). A dropped connection with no answer from X (a connection reset, a timeout, the live poll's network test, never a 429) is not a refusal: it is tried again after a short wait, at most `MAX_DROPS` drops in a row, then the run stops with the item pending. A post that is gone (385, 433) is skipped, not a refusal of the account, and so is a reply whose author is over the follower cap (REQ-QUEUE-15). A chat another send holds is not an answer from X either (REQ-QUEUE-18). A dm X refuses part-way stops the run like any other: the lines that went out stay on the item, and the next run carries on after them.

Checked by: code and SubQ

## Who gets a reply

### REQ-QUEUE-15: A reply goes only to an author with 1500 followers or fewer

the owner (2026-11-03): an account that is too large isn't worth it yet, and under 1500 followers is ideal. Before a reply likes, follows or sends anything, the engine reads the author's follower count (`author_too_big`, `MAX_AUTHOR_FOLLOWERS` 1500 in `python/twitterApi/engine.py`). An author over the cap gets nothing: the answer is `event: tooBig`, `code: authorTooBig`, with their count. The queue run treats it like a gone post. The item is marked skipped, the event is dropped with `tooBig`, a `TOO BIG` line says who and how many followers, and the run goes on to the next item. It is never a refusal that stops the run. A spec can lift the cap only when the owner asks: with `maxAuthorFollowers`, or with `force` on a reply he named himself (rule 86). Rule 121.

Checked by: code and SubQ

### REQ-QUEUE-20: The house-style check leaves version numbers and addresses alone, and a local problem holds the item, not the run

`houseProblems` in `src/twitter/copy/style/client.ts` strips URLs, version numbers (`VERSION`) and web addresses (`ADDRESS`) before it looks for a banned character, so the full stops inside `16.1.2` or `example.com` are not read as sentence ends; a real full stop elsewhere is still caught. In the queue run, `contextChanged` in `src/cli/twitter/helpers/queue.ts` runs `specFor` (which calls `planSend`) on a worded, non-voice item before the gate; when the plan is refused for a local reason such as `styleFailed`, it logs `held, <code>` and returns that reason, so the item is held and the run goes on instead of halting as it would for a refusal from X. `itemProblems` runs the same `planSend`, so `queue check` reports the problem before the run starts.

Checked by: code

### REQ-QUEUE-16: A queue sends voice notes, and a dm or voice item is judged against its tweet

`QUEUE_ACTIONS` in `src/twitter/queue/plan/types.ts` includes `voice`, and `toAPerson` treats `dm` and `voice` alike: a voice item is built with the person's user id (`buildQueue`), aimed at that id (`targetOfItem`), planned as one send with no like, and checked for an id and words rather than through `planSend`. In `src/cli/twitter/helpers/queue.ts` a voice item waits for the account to catch up, reads the account's X Chat PIN (`xchatPinMissing` without one), says its text with the clone (`voiceNoteDeps.render`), claims the chat (`guardSend`) and sends it with the engine's `xchatVoice`, releasing the claim after. `queue build` and `queue add` take `--targets` as a file's path or as the list itself in JSON (`targetsGiven`). The send-time gate passes `spoken` for a voice item, and `said` from the item's `postText` whenever it has one, which a dm or voice item built from a target with `post_text` keeps. Rule 156.

Checked by: code and SubQ

## When something breaks

### REQ-QUEUE-17: A locked log.db is waited out, and a dm that stopped part-way carries on at the next line

A write during a run never ends it because another process holds `log.db`. The claim, each line's record and the lock's release wait with `whenFree` (`src/inbox/store/client.ts`, `BUSY_TRIES` tries). The queue's log lines and saves go through `keptWrites` (`src/twitter/queue/run/helpers/writes.ts`), which keeps what couldn't be written, in order, and writes it as soon as the lock is gone; nothing more is sent until it is written. As each line of a dm goes out it is saved on the item (`sentLines`). A run that starts on an item with lines out (`linesOut`, from `sentLines` or, for a message part-way through, from the chat's `partSent` actions since the draft) sends only the lines after them, and `queue show` says how many went out. `queue edit` keeps the lines the new copy still opens with (`linesKept`). If a step throws all the same, `crashed` alerts with what stopped it and how many lines went out, saves the queue, and the chat's claim is given back. A send lease whose send is no longer going in this process never blocks the next one (REQ-STORAGE-10).

Checked by: code and SubQ

### REQ-QUEUE-18: A chat that is taken is put off, and the run goes on

When the chat is held by another send (`chatClaimedElsewhere`, `chatClaimLost`, failure `taken`), the item stays pending and its event is moved 5 to 10 minutes on (`putOffTaken`), while the run sends the rest. After `MAX_TAKEN` put-offs it is held (`holdTaken`) and the run still goes on.

Checked by: code and SubQ

### REQ-QUEUE-19: Every refusal of the send-time gate holds the item

`gateReasons` turns any refusal of the gate into the reasons the item is held for, a one-line one (`ALREADY ANSWERED`) included, so a refused item is never sent. A reply or a quote is not an answer in the dm thread, so the already-answered check doesn't apply to it. An item marked `followUp` (`follow_up` on its target, or `queue edit --followUp`), which only the owner asks for, passes that check too, and the voice gate still runs.

Checked by: code and SubQ
