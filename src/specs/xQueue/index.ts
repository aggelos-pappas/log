import { noul } from 'jev-spec'
import { MET, NOT_VIOLATED } from '../types'

const PLAN = 'src/twitter/queue/plan/client.ts'
const RUN = 'src/twitter/queue/run/client.ts'
const MACHINE = 'src/twitter/queue/run/machine.ts'
const OUTCOME = 'src/twitter/queue/run/helpers/outcome.ts'
const TODO = 'src/twitter/queue/run/helpers/todo.ts'
const WRITES = 'src/twitter/queue/run/helpers/writes.ts'
const EVENTS = 'src/twitter/queue/events/client.ts'
const COMMAND = 'src/cli/twitter/helpers/queue.ts'
const ONE = 'src/twitter/queue/one/client.ts'
const STYLE = 'src/twitter/copy/style/client.ts'

export const xQueue = {
  description: 'The X queue every account sends more than one thing through, and the hook that shows what it did',
  specPath: 'docs/specs/xQueue.md',
  codePaths: [
    'src/twitter/queue/plan/client.ts',
    'src/twitter/queue/plan/types.ts',
    'src/twitter/queue/run/client.ts',
    'src/twitter/queue/run/machine.ts',
    'src/twitter/queue/run/helpers/outcome.ts',
    'src/twitter/queue/run/helpers/todo.ts',
    'src/twitter/queue/run/helpers/writes.ts',
    'src/twitter/queue/run/types.ts',
    'src/twitter/live/feed/client.ts',
    'src/twitter/queue/events/client.ts',
    'src/twitter/queue/events/types.ts',
    'scripts/hooks/queue.ts',
    'src/cli/twitter/helpers/queue.ts',
    'src/twitter/queue/one/client.ts',
    'src/twitter/copy/style/client.ts',
    'src/agentHooks/registry/index.ts',
    'python/twitterApi/engine.py',
  ],
  anchors: {
    'REQ-QUEUE-01': [
      { kind: 'value', file: PLAN, name: 'MIN_GAP_FLOOR', equals: 30 },
      { kind: 'symbol', file: PLAN, name: 'systemRandom' },
      { kind: 'symbol', file: PLAN, name: 'drawTimes' },
      { kind: 'symbol', file: PLAN, name: 'planQueue' },
    ],
    'REQ-QUEUE-02': [
      { kind: 'symbol', file: PLAN, name: 'fingerprint' },
      { kind: 'symbol', file: PLAN, name: 'approvalProblem' },
    ],
    'REQ-QUEUE-03': [
      { kind: 'symbol', file: RUN, name: 'runQueue' },
      { kind: 'symbol', file: MACHINE, name: 'queueRunMachine' },
      { kind: 'symbol', file: TODO, name: 'waitUntil' },
    ],
    'REQ-QUEUE-16': [
      { kind: 'symbol', file: COMMAND, name: 'targetsGiven' },
      { kind: 'symbol', file: 'src/twitter/queue/plan/types.ts', name: 'toAPerson' },
    ],
    'REQ-QUEUE-21': [
      { kind: 'symbol', file: ONE, name: 'accountQueuePath' },
      { kind: 'symbol', file: 'src/twitter/queue/store/client.ts', name: 'runOnAccount' },
      { kind: 'symbol', file: 'src/twitter/queue/store/client.ts', name: 'sendAllIncoming' },
      { kind: 'symbol', file: COMMAND, name: 'sendOne' },
    ],
    'REQ-QUEUE-22': [
      { kind: 'symbol', file: ONE, name: 'applyHandoff' },
      { kind: 'string', file: MACHINE, includes: 'dropped' },
    ],
    'REQ-QUEUE-23': [
      { kind: 'symbol', file: ONE, name: 'readyRun' },
      { kind: 'symbol', file: ONE, name: 'resumeWaiting' },
      { kind: 'symbol', file: COMMAND, name: 'parkIncoming' },
    ],
    'REQ-QUEUE-20': [
      { kind: 'symbol', file: STYLE, name: 'styleProblems' },
      { kind: 'symbol', file: STYLE, name: 'copyStyleOf' },
      { kind: 'string', file: COMMAND, includes: 'held, ' },
    ],
    'REQ-QUEUE-15': [
      { kind: 'value', file: 'python/twitterApi/engine.py', name: 'MAX_AUTHOR_FOLLOWERS', equals: 1500 },
      { kind: 'string', file: 'python/twitterApi/engine.py', includes: 'authorTooBig' },
      { kind: 'string', file: MACHINE, includes: 'authorTooBig' },
    ],
    'REQ-QUEUE-05': [
      { kind: 'symbol', file: 'src/twitter/queue/store/client.ts', name: 'takeQueueLock' },
      { kind: 'symbol', file: 'src/twitter/queue/store/client.ts', name: 'releaseQueueLock' },
      { kind: 'string', file: COMMAND, includes: 'queueBusy' },
    ],
    'REQ-QUEUE-06': [
      { kind: 'symbol', file: 'src/twitter/queue/store/client.ts', name: 'takeQueueIncoming' },
      { kind: 'symbol', file: PLAN, name: 'sendIncoming' },
      { kind: 'symbol', file: PLAN, name: 'liveLock' },
    ],
    'REQ-QUEUE-07': [
      { kind: 'symbol', file: PLAN, name: 'addToQueue' },
      { kind: 'symbol', file: PLAN, name: 'fitTimes' },
      { kind: 'symbol', file: PLAN, name: 'spaceOut' },
      { kind: 'symbol', file: PLAN, name: 'takeIncoming' },
      { kind: 'symbol', file: TODO, name: 'mergeAdded' },
    ],
    'REQ-QUEUE-10': [{ kind: 'string', file: COMMAND, includes: 'keepOpen' }],
    'REQ-QUEUE-11': [{ kind: 'symbol', file: EVENTS, name: 'newQueueEvents' }],
    'REQ-QUEUE-12': [
      { kind: 'symbol', file: 'src/twitter/queue/events/types.ts', name: 'QUEUE_EVENT_PATTERNS' },
      { kind: 'symbol', file: EVENTS, name: 'queueContext' },
      { kind: 'string', file: 'src/agentHooks/registry/index.ts', includes: 'scripts/hooks/queue.ts' },
    ],
    'REQ-QUEUE-13': [{ kind: 'symbol', file: EVENTS, name: 'queueContext' }],
    'REQ-QUEUE-14': [
      { kind: 'symbol', file: OUTCOME, name: 'failureOf' },
      { kind: 'symbol', file: OUTCOME, name: 'refusalOf' },
      { kind: 'string', file: MACHINE, includes: 'refusedByX' },
      { kind: 'symbol', file: 'src/twitter/queue/run/types.ts', name: 'MAX_DROPS' },
    ],
    'REQ-QUEUE-17': [
      { kind: 'symbol', file: 'src/inbox/store/client.ts', name: 'whenFree' },
      { kind: 'symbol', file: WRITES, name: 'keptWrites' },
      { kind: 'symbol', file: COMMAND, name: 'linesOut' },
      { kind: 'symbol', file: PLAN, name: 'linesKept' },
      { kind: 'string', file: MACHINE, includes: 'noteCrash' },
    ],
    'REQ-QUEUE-18': [
      { kind: 'symbol', file: OUTCOME, name: 'CHAT_TAKEN' },
      { kind: 'symbol', file: 'src/twitter/queue/run/types.ts', name: 'MAX_TAKEN' },
      { kind: 'string', file: MACHINE, includes: 'putOffTaken' },
      { kind: 'string', file: MACHINE, includes: 'holdTaken' },
    ],
    'REQ-QUEUE-19': [{ kind: 'symbol', file: COMMAND, name: 'gateReasons' }],
  },
  rubrics: {
    'REQ-QUEUE-01': noul('Does planQueue throw before drawing anything when minGap is under the floor, and otherwise draw every event time from the rng it is given (the plan command passing systemRandom) inside the window, at least minGap apart?'),
    'REQ-QUEUE-02': noul('Does runQueue throw before starting the machine or sending anything when approvalProblem finds no approval or a fingerprint that no longer matches the queue?'),
    'REQ-QUEUE-03': noul('Does runQueue start queueRunMachine and send it BEGIN, and does the machine take one event at a time (takeEvent shifts todo in choosing), wait for it through the invoked waitDue actor, and invoke sendItem for it in liking or replying, taking the next event only after that send answered?'),
    'REQ-QUEUE-04': noul('When an event is due less than plan.minGap seconds after lastActed and no nudge is going (the tooSoon guard), does queueRunMachine move its at to lastActed plus minGap or later and push it back into todo (moveForGap) instead of sending it?'),
    'REQ-QUEUE-05': noul('Does the queue run command take the queue lock with takeQueueLock, which takes over a lock whose pid is dead and refuses when a live pid holds it, return queueBusy when it is refused, and release it with releaseQueueLock when the run ends?'),
    'REQ-QUEUE-06': noul('When liveLock(file) is true, does queue add call sendIncoming to add the addition as a queueIncoming row and return without calling saveQueue, and does takeIncoming take every untaken row for that queue and mark it taken in one transaction?'),
    'REQ-QUEUE-07': noul('Does waitUntil call deps.takeAdded while it waits, and does addToQueue place each new item with fitTimes at least minGap from the pending events and then call spaceOut with the new events fixed?'),
    'REQ-QUEUE-08': noul('When an added event is due before dueSeconds plus minGap, does waitUntil return ADDED so queueRunMachine puts the waiting event back (putBackForAdded) and takes the added one first?'),
    'REQ-QUEUE-09': noul('Does addToQueue build the new items with addition.action, so a queue can hold dm, reply and quote items together?'),
    'REQ-QUEUE-10': noul('When todo is empty and deps.keepOpen is true, does queueRunMachine invoke awaitAdded, which keeps polling deps.takeAdded until something is added or deps.cancelled returns true, and go to finished when keepOpen is not set?'),
    'REQ-QUEUE-11': noul('Does newQueueEvents read the queueLog rows after the cursor saved for the session id (queueReader) and move that cursor to the latest queueLog seq, so each session sees every line once?'),
    'REQ-QUEUE-12': noul('Do QUEUE_EVENT_PATTERNS match the held, sent, refused, networkDrop, stopped, cancelled, fellBehind and started lines the run writes, does queueContext open its text with >>> QUEUE, does the hook script write that text as additionalContext, and is the hook registered on SessionStart, UserPromptSubmit and PostToolUse?'),
    'REQ-QUEUE-13': noul('Does queueContext tell the agent to redraft a held item and send it again with twitterQueueSendLive, and say for a refused event or a stop that nothing goes out on that account until the owner says so?'),
    'REQ-QUEUE-14': noul('When failureOf(answer) is not gone, not tooBig, not dmsClosed, not taken and not network, does queueRunMachine go to halted (the refusedByX guard, keepRefusal), which leaves the item status pending without marking the event done or skipped, alerts with mention true naming refusal.code, refusal.detail and refusal.at, and ends with result state halted and result.refusal set, without waiting and calling deps.send again; and does only a network failure (networkError true and no 429) go through retrying, which puts the event back into todo, halting once drops passes MAX_DROPS?'),
    'REQ-QUEUE-21': noul('Does sendOne always use accountQueuePath(account), hand its additions over with sendAllIncoming, return without running when liveLock(path) holds, and does runCommand refuse queueBusy when runOnAccount finds a live run on another queue of the same account?'),
    'REQ-QUEUE-22': noul('Does applyHandoff take out (skipped, replaced by) an item that is pending or held for the same action and target when new words arrive, throw when that item has sentLines, and does queueRunMachine pass over an event whose skipped is dropped instead of sending it or halting?'),
    'REQ-QUEUE-23': noul('Does readyRun remove every event neither done nor skipped before a run begins, does resumeWaiting plan pending items only for --targets waiting or for the same words sent again, and does parkIncoming put what was handed over but not taken in into the queue without planning it?'),
    'REQ-QUEUE-20': noul('Does houseProblems strip URLs, version numbers and web addresses before looking for a banned character, so dots inside a version number or an address are not read as full stops while a real full stop is; and in the queue run does contextChanged run planSend on a worded non-voice item and, when it is refused for a local reason like styleFailed, hold the item with that reason so the run goes on, with itemProblems reporting the same before the run?'),
    'REQ-QUEUE-16': noul('Does QUEUE_ACTIONS include voice and toAPerson treat dm and voice alike in building (user id required), targetOfItem and planning (one send, no like); does the queue check a voice item for an id and words instead of planSend; in src/cli/twitter/helpers/queue.ts does a voice item wait for the catch-up, read the X Chat PIN and refuse xchatPinMissing without it, render with voiceNoteDeps.render, claim the chat with guardSend and send with the engine action xchatVoice; and does the send-time gate pass spoken for a voice item and said from postText whenever an item has one?'),
    'REQ-QUEUE-15': noul('In the engine, does send call author_too_big before like_post_first and follow_author_first for a reply, return event tooBig with code authorTooBig when the author has more than MAX_AUTHOR_FOLLOWERS (1500) followers, and does queueRunMachine, when failureOf returns tooBig (the authorTooBig guard, skipTooBig), mark the item skipped, drop the event with tooBig and go on to the next event instead of halting?'),
    'REQ-QUEUE-17': noul('Do the claim, part, partSent, done and lock release calls of a queued dm go through whenFree, do the queue log lines and saves go through keptWrites with settle awaited before each send, does each sent dm line go onto item.sentLines and get saved, does a later run skip the lines linesOut finds already out, and does the crashed state run noteCrash and saveQueue?'),
    'REQ-QUEUE-18': noul('When failureOf returns taken, does queueRunMachine put the event back 5 to 10 minutes later with the item still pending (putOffTaken) and go on to the next event, and after MAX_TAKEN put-offs hold the item (holdTaken) and go on, never halting for it?'),
    'REQ-QUEUE-19': noul('Does contextChanged return gateReasons(voiced.refused), which gives at least one reason for any non-empty refusal including a one-line one, so the item is held; and is followUp passed to the gate only for a reply or quote, an item marked followUp, or a dm that already has lines out?'),
    unspecifiedBehavior: noul('Does the queue send an item by a route the specification does not describe, such as sending two items at once, sending without approval, sending sooner than minGap after the last send without a nudge, or sending again after X refused a send?'),
  },
  assertions: {
    'REQ-QUEUE-01': MET,
    'REQ-QUEUE-02': MET,
    'REQ-QUEUE-03': MET,
    'REQ-QUEUE-04': MET,
    'REQ-QUEUE-05': MET,
    'REQ-QUEUE-06': MET,
    'REQ-QUEUE-07': MET,
    'REQ-QUEUE-08': MET,
    'REQ-QUEUE-09': MET,
    'REQ-QUEUE-10': MET,
    'REQ-QUEUE-11': MET,
    'REQ-QUEUE-12': MET,
    'REQ-QUEUE-13': MET,
    'REQ-QUEUE-14': MET,
    'REQ-QUEUE-15': MET,
    'REQ-QUEUE-16': MET,
    'REQ-QUEUE-17': MET,
    'REQ-QUEUE-18': MET,
    'REQ-QUEUE-19': MET,
    'REQ-QUEUE-20': MET,
    'REQ-QUEUE-21': MET,
    'REQ-QUEUE-22': MET,
    'REQ-QUEUE-23': MET,
    unspecifiedBehavior: NOT_VIOLATED,
  },
}
