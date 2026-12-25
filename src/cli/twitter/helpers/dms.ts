import { saveProfileAvatars, avatarSightingOf } from "../../../inbox/profiles/index.ts";
import { timedSync } from "../../../observability/timing/index.ts";
import { spawn } from "node:child_process";
import { join } from "node:path";
import type { TwitterDmMessage, TwitterDmThread, TwitterInboxSync, TwitterSessionAnswer, XChatOpenFailure } from "../../../twitter/account/session/index.ts";
import { storeRead } from "../../../inbox/catchUp/index.ts";
import { xInboxUnopened } from "../../../inbox/store/index.ts";
import { chatContextOf } from "../../../inbox/context/index.ts";
import { markBackfilled, readSourceFor, sourceLine, userIdOfHandle } from "../../../inbox/dbRead/index.ts";
import { lastWordOf, personKeyOf } from "../../../inbox/lastWord/index.ts";
import type { LastWord } from "../../../inbox/lastWord/index.ts";
import { loadConversations, saveConversations, twitterConversationOf } from "../../../search/conversations/index.ts";
import { localAccountId, twitterStateRoot } from "../../../directApi/engine/index.ts";
import { JSON_FLAG, numberOf, parseArgs, parserSpecOf, refuse, refuseError, refuseInput } from "../../runner/helpers/index.ts";
import type { Command, CommandInput } from "../../runner/types.ts";
import { activityLine, activityOf, dropMirrors, postThreadLines, followUpDue, mergeThreads, ONE_INBOX_NOTE, openedNoReply, reactedOnly, storedThreads, waitingOnYou } from "../../../twitter/dm/person/index.ts";
import { PLACEHOLDER, surfaceStored } from "../../../twitter/dm/stored/index.ts";
import { keepSeenNotifications } from "../../../twitter/notification/seen/index.ts";
import { notificationsFresh, notificationStorePath, readNotificationStore } from "../../../twitter/notification/feed/index.ts";
import { governorLine, openTwitterAccount } from "./account.ts";
import { withVoiceNotes } from "../../transcribe/index.ts";

const audioOf = (m: TwitterDmMessage) => (m.media ?? []).filter((a) => a.filename).map((a) => ({ name: a.filename, ...(a.audio !== undefined ? { audio: a.audio } : a.type === "audio" ? { audio: true } : {}), path: a.path ?? null, ...(a.error ? { error: a.error } : {}) }));

export function unopenedReadLine(account: string, who: string, answer: TwitterSessionAnswer): string | null {
  const count = answer.unopened ?? (answer.messages ?? []).filter((m) => m.unopened).length;
  if (!count) return null;
  return `${account}: ${count} message${count === 1 ? "" : "s"} with ${who} arrived but could NOT be opened yet (shown as "could not open"), so they wrote more than this shows; log tries them again for up to 7 days`;
}

export function backfillThread(account: string, messages: readonly TwitterDmMessage[], now: Date): number {
  let stored = 0;
  for (const m of messages) if (!m.unopened && !PLACEHOLDER.test(m.text) && m.conversationId && m.time && storeRead("twitter", account, m.conversationId, "dm", { id: m.id, at: m.time, from: m.fromMe ? "me" : m.senderId, fromMe: m.fromMe === true, text: m.text }, now, "backfill")) stored++;
  return stored;
}

const RECENT_DAYS = 30;

export function backfillInbox(account: string, answer: TwitterSessionAnswer, now: Date): number {
  const since = now.getTime() - RECENT_DAYS * 86_400_000;
  return (answer.conversations ?? []).reduce((n, c) => n + backfillThread(account, c.messages.filter((m) => m.time && Date.parse(m.time) >= since && !PLACEHOLDER.test(m.text)).map((m) => ({ ...m, conversationId: m.conversationId || c.conversationId })), now), 0);
}

export const DMS_USAGE = [
  "Usage: log twitter dms --account <accountName> [--limit <n>] [--waiting] [--with <handle>] [--conversation <id>] [--full] [--force] [--json]",
  "Reads the account's X direct messages on the direct-API engine (no browser; direct unless it has a proxy, rule 80). Sends nothing and marks nothing read.",
  "Without --conversation it syncs the inbox the way X's own chat app does (dm-core): the first read takes the whole X Chat inbox (GetInitialXChatPageQuery, then GetInboxPageRequestQuery pages) and the old DM inbox (dm/inbox_initial_state, then dm/inbox_timeline pages, 1.5 s apart) and keeps them in ~/.logCli/twitter/<account>/inboxSync.json with the newest event's sequence id; every read after that asks X only for what is newer (GetMessageEventsPageQuery from that sequence id, beside one dm/inbox_initial_state), unlocks the PIN and decrypts only when something is new, opening just those conversations' keys (GetInboxPageConversationDataQuery), and keeps each event once by its id. --full reads everything again. Each read saves its conversations for log search and updates the search index in the background with only the chunks that changed. It then lists the newest conversations first, one row per person (their old DM thread and X Chat thread merged): who, when, the last message from either and whether it was yours. --waiting keeps only the ones whose last message isn't yours, the people waiting on a reply, and lists apart the ones that opened your last message, by reacting to it or reading it without replying (read receipts, where the person keeps them on): so each is a follow-up to send, not a reply they're waiting on (--json: followUps). --conversation <id> reads one conversation's messages, oldest first: a legacy id (two user ids joined by a dash) through dm/conversation, an X Chat id (joined by a colon) the same way --with reads it, never the whole inbox.",
  "--with <handle> reads everything with one person by their handle and nobody else: their user id, their legacy thread (dm/conversation) and their X Chat thread (read the way X's own chat app opens a chat, from its dm-core: GetInboxPageConversationDataQuery for that one conversation, then GetConversationPageQuery from the oldest message held, its fetchOlderMessages, up to 5 pages 1.5 s apart while X says there is more), merged into one timeline, oldest first, a message mirrored into both shown once. It never reads the whole inbox. A 429 stops the read with nothing retried, as X's app does (it retries only 5xx), and pauses the account's governor (rule 94). X Chat (encrypted DMs) is opened with the account's X Chat PIN from the account store (`log twitter chat pin`), recovered through Juicebox by the vendored chat-xdk; without a PIN its text stays encrypted. " + ONE_INBOX_NOTE + " X's own answer decides: the session check first, then the inbox's answer. --limit is how many conversations (or messages) to show, default 20, at most 200.",
].join("\n");

export const DMS_INPUT: CommandInput = {
  forms: [
    {
      words: [],
      summary: "Read an X account's direct messages, newest conversations first, sending nothing",
      positionals: [],
      flags: [
        { name: "account", kind: "string", required: true, description: "The TWITTER socialAccount's accountName (its handle)" },
        { name: "limit", kind: "integer", min: 1, max: 200, refusal: "limitInvalid", description: "How many conversations, or messages with --conversation, to show (default 20, at most 200)" },
        { name: "waiting", kind: "boolean", description: "Only the conversations whose last message isn't the account's" },
        { name: "with", kind: "string", description: "A handle, to read that person's thread without looking up its id" },
        { name: "conversation", kind: "string", description: "One conversation's id, to read its messages" },
        { name: "full", kind: "boolean", description: "Read the whole inbox again instead of only what is new since the last read" },
        { name: "force", kind: "boolean", description: "Read past the account's governor (its pause, hourly and daily caps) for this call, only when the owner asked (rule 86)" },
        JSON_FLAG,
      ],
    },
  ],
};

const oneLine = (text: string | null | undefined, max = 140): string => {
  const flat = (text ?? "").replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
};

const whoOf = (thread: TwitterDmThread): string => thread.name || thread.with.map((p) => (p.handle ? `@${p.handle}` : p.userId)).join(", ") || "?";

function threadLine(thread: TwitterDmThread, index: number): string {
  const flags = [thread.box === "request" || thread.request ? "request" : null, thread.unread ? "unread" : null, openedNoReply(thread) ? "they opened it, no reply yet: follow up" : thread.lastFromMe ? "you sent last" : reactedOnly(thread) ? "reacted, so they opened it: follow up" : thread.youReactedOnly ? "waiting on you (you only reacted)" : "waiting on you"].filter(Boolean).join(", ");
  return `  ${index + 1}. ${whoOf(thread)} · ${thread.lastAt ?? "?"} · ${flags}\n     ${thread.lastFromMe ? "you" : "them"}: ${oneLine(thread.lastText) || "(no text)"}\n     conversation ${(thread.conversationIds ?? [thread.conversationId]).join(" + ")}`;
}

function withWhom(messages: readonly TwitterDmMessage[]): string {
  const people = messages.filter((m) => !m.fromMe).map((m) => m.from ?? m.senderId).filter((who): who is string => Boolean(who) && !/^\d+$/.test(String(who)));
  return [...new Set(people.map((who) => `@${who}`))].slice(0, 4).join(", ");
}

function messageLine(message: TwitterDmMessage): string {
  return `  ${message.time ?? "?"} ${message.fromMe ? "you" : `@${message.from ?? message.senderId}`}: ${oneLine(message.text, Number.POSITIVE_INFINITY) || "(no text)"}`;
}

function render(account: string, answer: TwitterSessionAnswer, waiting: boolean): string {
  if (!answer.ok) return `log twitter dms: ${account}: ${answer.code}${answer.loginState ? ` (${answer.loginState})` : ""}: ${answer.detail ?? ""}`;
  if (answer.messages) return [`log twitter dms: @${account}, ${withWhom(answer.messages) ? `with ${withWhom(answer.messages)} (conversation ${answer.conversationId})` : `conversation ${answer.conversationId}`}, ${answer.messages.length} message${answer.messages.length === 1 ? "" : "s"}, oldest first, via the direct-API engine (no browser):`, ...answer.messages.map(messageLine)].join("\n");
  const all = answer.threads ?? [];
  const threads = waiting ? all.filter(waitingOnYou) : all;
  const reacted = all.filter(followUpDue);
  const head = `log twitter dms: @${answer.screenName ?? account}, ${threads.length} conversation${threads.length === 1 ? "" : "s"}${waiting ? " waiting on a reply" : `, ${answer.waitingOnYou ?? 0} waiting on a reply`}, newest first, via the direct-API engine (no browser):`;
  const followUps = waiting && reacted.length ? [`${reacted.length} opened your last message (they reacted to it, or read it with no reply): each is a follow-up to send (networkMaxing use case), not a reply they're waiting on:`, ...reacted.map(threadLine)] : [];
  return [head, ...threads.map(threadLine), ...followUps].join("\n");
}

export const twitterDmsDeps: { reindex: () => void } = {
  reindex: () => {
    const repo = join(import.meta.dir, "..", "..", "..", "..");
    const child = spawn("bun", [join(repo, "bin", "log.ts"), "search", "index", "--saved"], { cwd: repo, detached: true, stdio: "ignore", windowsHide: true, env: process.env });
    child.unref();
  },
};

export function requestsLine(account: string, sync: TwitterInboxSync): string | null {
  if (sync.requestsError) return `${account}: message requests NOT read, so people in them are missing here: ${sync.requestsError}`;
  if (sync.requests === undefined) return null;
  return `${account}: ${sync.requests} message request${sync.requests === 1 ? "" : "s"} read (${sync.requestPages ?? 0} X Chat pages), ${sync.requestMessages ?? 0} new message${sync.requestMessages === 1 ? "" : "s"} in them${sync.xchatFinished === false ? "; X has more new events than this read took, so read again" : ""}`;
}

const NEVER_OPENS_WHY: Record<XChatOpenFailure, string> = {
  keyNeverShared: "X never shared its key with this account",
  locked: "X Chat was locked",
  damaged: "its encrypted data is damaged",
  signatureRefused: "its sender's signature doesn't match",
  unreadable: "log can't read its format",
  sourceGone: "its encrypted copy is gone from X",
};

export function unopenedLine(account: string, sync: TwitterInboxSync): string | null {
  const states = sync.unopenedStates ?? {};
  const count = (n: number) => `${n} message${n === 1 ? "" : "s"}`;
  const parts = [
    sync.unopenedMessages ? `${count(sync.unopenedMessages)} in ${sync.unopenedChats} chat${sync.unopenedChats === 1 ? "" : "s"} arrived in the last 14 days but could NOT be opened, so those people wrote more than this list shows` : null,
    states.waitingForUnlock ? `${count(states.waitingForUnlock)} waiting for X Chat to unlock: the owner saves its PIN with \`log twitter chat pin\` in a terminal if none is saved` : null,
    states.waitingForKey ? `${count(states.waitingForKey)} waiting for a key, tried once a day for 7 days and opened at once if the key arrives` : null,
    states.waitingForRetry ? `${count(states.waitingForRetry)} that failed to open, tried once a day for 7 days` : null,
    states.neverOpens ? `${count(states.neverOpens)} that log can't open (${Object.entries(sync.neverOpensWhy ?? {}).map(([why, n]) => `${n}: ${NEVER_OPENS_WHY[why as XChatOpenFailure] ?? why}`).join("; ")}): the owner may still read them in X's own app` : null,
  ].filter(Boolean);
  return parts.length ? `${account}: ${parts.join("; ")}` : null;
}

export function surfacedLine(account: string, late: { added: number; repaired: number }): string {
  return `${account}: ${late.added} message${late.added === 1 ? "" : "s"} opened late now in the inbox, ${late.repaired} shown as unreadable until now corrected`;
}

export function syncLine(account: string, sync: TwitterInboxSync): string {
  if (sync.mode === "full") return `${account}: full inbox read in ${sync.seconds} s (${sync.xchatConversations ?? 0} X Chat conversations, ${sync.legacyPages} old DM page${sync.legacyPages === 1 ? "" : "s"}), kept from sequence ${sync.maxSequenceId}`;
  return `${account}: synced in ${sync.seconds} s: ${sync.newEvents} new X Chat event${sync.newEvents === 1 ? "" : "s"} since sequence ${sync.since}${sync.newEvents ? `, ${sync.newMessages ?? 0} new message${sync.newMessages === 1 ? "" : "s"}` : ", nothing to decrypt"} (${sync.xchatPages ?? 1} X Chat request${(sync.xchatPages ?? 1) === 1 ? "" : "s"}, ${sync.legacyPages} old DM request${sync.legacyPages === 1 ? "" : "s"})${sync.reopened ? `, ${sync.reopened} older message${sync.reopened === 1 ? "" : "s"} opened that couldn't be before` : ""}`;
}

function keepForSearch(account: string, answer: TwitterSessionAnswer): number {
  const conversations = timedSync("keep.shape", () => (answer.conversations ?? []).map((c) => twitterConversationOf(account, c)).filter((c) => c.messages.length));
  if (!conversations.length) return 0;
  timedSync("keep.save", (span) => {
    span.attrs.conversations = conversations.length;
    span.attrs.messages = conversations.reduce((n, c) => n + c.messages.length, 0);
    saveConversations(conversations);
  });
  if (answer.sync?.mode === "full" || (answer.sync?.newMessages ?? 0) > 0 || (answer.sync?.reopened ?? 0) > 0) timedSync("keep.reindexStart", () => twitterDmsDeps.reindex());
  return conversations.length;
}

export function withEveryStoredChat(account: string, answer: TwitterSessionAnswer, err: (line: string) => void = () => {}): TwitterSessionAnswer {
  const stored = timedSync("dms.storedChats", () => storedThreads(loadConversations(undefined, { platform: "twitter" }).filter((c) => c.account === account)));
  err(`${account}: every stored chat read from log.db too (${stored.length} people), so the list isn't only what X's newest pages returned`);
  return { ...answer, threads: [...(answer.threads ?? []), ...stored] };
}

function onePerPerson(answer: TwitterSessionAnswer): TwitterSessionAnswer {
  const threads = mergeThreads(answer.threads ?? []);
  return { ...answer, threads, waitingOnYou: threads.filter(waitingOnYou).length, reactedToYou: threads.filter(followUpDue).length };
}

const threadOfWord = (word: LastWord): TwitterDmThread => ({
  conversationId: word.conversationIds[0] ?? word.personKey,
  conversationIds: word.conversationIds,
  box: "inbox",
  type: word.kind === "group" ? "group" : "oneToOne",
  with: [{ handle: word.with, userId: "" }],
  lastAt: word.lastAt,
  lastFromMe: word.lastFromMe,
  lastText: word.lastText,
  unread: false,
  messagesLoaded: 0,
});

export function withDbLastWord(answer: TwitterSessionAnswer, words: readonly LastWord[]): TwitterSessionAnswer {
  const byPerson = new Map(words.map((w) => [w.personKey, w]));
  const seen = new Set<string>();
  const threads = (answer.threads ?? []).map((t) => {
    const word = [t.conversationId, ...(t.conversationIds ?? [])].map((id) => byPerson.get(personKeyOf(id))).find(Boolean);
    if (!word) return t;
    seen.add(word.personKey);
    return { ...t, lastAt: word.lastAt, lastFromMe: word.lastFromMe, lastText: word.lastText, youReactedOnly: word.youReactedOnly || undefined, openedByThem: word.lastFromMe ? t.openedByThem : false };
  });
  const missing = words.filter((w) => !seen.has(w.personKey)).map(threadOfWord);
  const all = [...threads, ...missing].sort((x, y) => Date.parse(y.lastAt ?? "") - Date.parse(x.lastAt ?? ""));
  return { ...answer, threads: all, waitingOnYou: all.filter(waitingOnYou).length, reactedToYou: all.filter(followUpDue).length };
}

export const dmsCommand: Command = {
  usage: DMS_USAGE,
  platform: "twitter",
  name: "dms",
  effect: "read",
  input: DMS_INPUT,
  summary: "Read an X account's direct messages and who is waiting on a reply, on the direct-API engine, sending nothing",
  args: "--account <a> [--limit <n>] [--waiting] [--with <handle>] [--conversation <id>] [--force] [--json]",
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(DMS_INPUT));
    if (!parsed.ok) return refuseInput("twitter dms", parsed.error, DMS_USAGE);
    const ref = parsed.flags["account"];
    if (typeof ref !== "string") return { code: 1, error: "inputInvalid", stderr: `log twitter dms: --account is needed\n${DMS_USAGE}` };
    const limit = numberOf(parsed, "limit") ?? 20;
    const conversation = parsed.flags["conversation"];
    if (conversation !== undefined && (typeof conversation !== "string" || !/^[\dg]+(?:[-:]\d+)?$/.test(conversation))) return refuse("twitter dms", "conversationInvalid", "--conversation is X's conversation id (digits, or two user ids joined by a dash)");
    const withHandle = parsed.flags["with"];
    if (withHandle !== undefined && (typeof withHandle !== "string" || !withHandle.trim())) return refuse("twitter dms", "targetMissing", "--with names a handle");
    const waiting = parsed.flags["waiting"] === true;
    try {
      if (typeof withHandle === "string" && parsed.flags["full"] !== true && parsed.flags["force"] !== true) {
        const started = performance.now();
        const needle = withHandle.trim().replace(/^@/, "");
        const userId = userIdOfHandle("twitter", ref, needle);
        const held = chatContextOf("twitter", ref, { handle: needle, userId });
        const source = await readSourceFor("twitter", ref, `with:${needle.toLowerCase()}`, held.messages.length, limit);
        if (source.from === "refused") return refuse("twitter dms", "accountBehind", source.refused);
        const unopenedHeld = source.from === "db" ? xInboxUnopened(ref, { userId, handle: needle }, context.now?.() ?? new Date()) : 0;
        if (unopenedHeld) context.err(`${ref}: @${needle} has ${unopenedHeld} X Chat message${unopenedHeld === 1 ? "" : "s"} that didn't open, so this reads X for them instead of only log.db`);
        if (source.from === "db" && !unopenedHeld) {
          const messages: TwitterDmMessage[] = dropMirrors(held.messages.map((m) => ({ id: m.id, conversationId: m.conversationId, time: m.time, senderId: m.senderId, text: m.mediaLines.length ? [m.text, ...m.mediaLines].filter(Boolean).join("\n") : m.text, fromMe: m.fromMe }))).slice(-limit);
          const store = readNotificationStore(notificationStorePath(ref));
          const otherId = userId ?? messages.find((m) => !m.fromMe)?.senderId ?? null;
          const activity = activityOf(Object.values(store?.rows ?? {}), { userId: otherId, handle: needle }).slice(0, 30);
          context.err(sourceLine(source, "X", ref, performance.now() - started));
          if (!messages.length && !activity.length) return refuse("twitter dms", "targetMissing", `@${needle} has no conversation with this account in the .db and nothing of theirs is in its notifications`);
          const answer = { ok: true, messages, conversationId: messages[messages.length - 1]?.conversationId } as TwitterSessionAnswer & { messages: TwitterDmMessage[] };
          if (parsed.flags["json"]) return { code: 0, stdout: JSON.stringify({ engine: "db", account: ref, source, ...answer, activity }, null, 2) };
          const thread = messages.length ? render(ref, answer, false) : `log twitter dms: @${ref} has no conversation with @${needle} in the .db yet`;
          const activityLines = activity.length ? [`  what @${needle} did on your posts, newest first (${activity.length}):`, ...activity.flatMap((r, n) => [`    ${activityLine(r)}`, ...(n < 3 ? postThreadLines(r, "        ") : [])])] : [`  @${needle} hasn't liked, retweeted, replied to, quoted, mentioned or followed you in the notifications kept`];
          return { code: 0, stdout: [thread, ...activityLines].join("\n") };
        }
        context.err(sourceLine(source, "X", ref, 0));
      }
      const knownId = localAccountId(ref, twitterStateRoot());
      const early = knownId ? context.accounts.loginSecrets(knownId).catch(() => null) : null;
      const opened = await openTwitterAccount(context, "twitter dms", ref);
      if (!opened.ok) return opened.result;
      if (parsed.flags["force"] === true) {
        const engine = opened.engine;
        opened.engine = (spec) => engine({ ...spec, force: true });
        context.err(`${opened.account.accountName}: reading past the governor for this call, as the owner asked (rule 86)`);
      }
      const secrets = early && knownId === opened.account.id ? await early : await context.accounts.loginSecrets(opened.account.id).catch(() => null);
      const chatPin = secrets?.messengerPin ?? undefined;
      const full = parsed.flags["full"] === true;
      const read = (spec: { limit: number; conversationId?: string; withHandle?: string; export?: boolean; full?: boolean }) => opened.engine({ action: "inbox", ...spec, ...(chatPin ? { chatPin } : {}) });
      let convoId = typeof conversation === "string" ? conversation : undefined;
      if (typeof withHandle === "string") {
        const needle = withHandle.trim().replace(/^@/, "");
        context.err(`${opened.account.accountName}: reading @${needle}'s conversations only (their DM thread, then their X Chat the way X's app opens a chat: GetInboxPageConversationDataQuery, then older pages)${chatPin ? ", X Chat opened with the saved PIN" : ""}`);
        const person = await read({ limit, withHandle: needle });
        if (!person.answer.ok) return { code: 1, stdout: render(opened.account.accountName, person.answer, false) };
        const answer = { ...person.answer, messages: await withVoiceNotes({ platform: "twitter", account: opened.account.accountName, conversationId: `with:${needle}` }, dropMirrors(person.answer.messages ?? []).slice(-limit), audioOf, context.err) };
        const unopenedWith = unopenedReadLine(opened.account.accountName, `@${needle}`, answer);
        if (unopenedWith) context.err(unopenedWith);
        backfillThread(opened.account.accountName, answer.messages, context.now?.() ?? new Date());
        if (answer.ok) markBackfilled("twitter", opened.account.accountName, `with:${needle.toLowerCase()}`, context.now?.() ?? new Date());
        context.err(`${opened.account.accountName}: and what @${needle} did on the account's posts (its notifications, what is new read first)`);
        const kept = readNotificationStore(notificationStorePath(opened.account.accountName));
        const notes = notificationsFresh(kept, context.now?.() ?? new Date()) ? { answer: { ok: true } as TwitterSessionAnswer } : await opened.engine({ action: "notifications", screenName: opened.account.accountName });
        const store = notes.answer.storePath ? readNotificationStore(notes.answer.storePath) : readNotificationStore(notificationStorePath(opened.account.accountName));
        keepSeenNotifications(opened.account.accountName, store);
        const otherId = answer.messages.find((m) => !m.fromMe)?.senderId ?? null;
        const activity = activityOf(Object.values(store?.rows ?? {}), { userId: otherId, handle: needle }).slice(0, 30);
        if (!answer.messages.length && !activity.length) return refuse("twitter dms", "targetMissing", `@${needle} has no conversation with this account and nothing of theirs is in its notifications`);
        const merged = { ...person, answer: { ...answer, governor: notes.answer.governor ?? answer.governor } };
        if (parsed.flags["json"]) return { code: answer.ok ? 0 : 1, stdout: JSON.stringify({ engine: "directApi", library: "twikit", account: opened.account.accountName, ...answer, activity, notificationsRead: notes.answer.ok === true }, null, 2) };
        const governor = governorLine(merged);
        const thread = answer.messages.length ? render(opened.account.accountName, answer, false) : `log twitter dms: @${opened.account.accountName} has no conversation with @${needle} yet`;
        const activityLines = activity.length
          ? [`  what @${needle} did on your posts, newest first (${activity.length}):`, ...activity.flatMap((r, n) => [`    ${activityLine(r)}`, ...(n < 3 ? postThreadLines(r, "        ") : [])])]
          : [`  @${needle} hasn't liked, retweeted, replied to, quoted, mentioned or followed you in the notifications kept${notes.answer.ok ? "" : ` (the notifications read failed: ${notes.answer.code ?? "?"}, so this is from what was kept)`}`];
        return { code: answer.ok ? 0 : 1, stdout: [thread, ...activityLines, ...(governor ? [governor] : [])].join("\n") };
      }
      context.err(`${opened.account.accountName}: ${convoId ? `conversation ${convoId}` : "inbox"} read on the direct-API engine, X called directly${chatPin ? ", X Chat opened with the saved PIN" : ""}`);
      const raw = await read({ limit, ...(typeof convoId === "string" ? { conversationId: convoId } : { export: true, ...(full ? { full } : {}) }) });
      if (raw.answer.sync) context.err(syncLine(opened.account.accountName, raw.answer.sync));
      const requestsRead = raw.answer.sync ? requestsLine(opened.account.accountName, raw.answer.sync) : null;
      if (requestsRead) context.err(requestsRead);
      const unopened = raw.answer.sync ? unopenedLine(opened.account.accountName, raw.answer.sync) : null;
      if (unopened) context.err(unopened);
      const unopenedOne = convoId && raw.answer.ok ? unopenedReadLine(opened.account.accountName, `conversation ${convoId}`, raw.answer) : null;
      if (unopenedOne) context.err(unopenedOne);
      if (raw.answer.ok && raw.answer.conversations) {
        const added = backfillInbox(opened.account.accountName, raw.answer, context.now?.() ?? new Date());
        if (added) context.err(`${opened.account.accountName}: ${added} message${added === 1 ? "" : "s"} X had that log.db didn't, added now`);
        const late = surfaceStored(opened.account.accountName, context.now?.() ?? new Date());
        if (late.added || late.repaired) context.err(surfacedLine(opened.account.accountName, late));
        const kept = keepForSearch(opened.account.accountName, raw.answer);
        if (kept) context.err(`${opened.account.accountName}: ${kept} conversations kept for log search${raw.answer.sync?.mode === "full" || (raw.answer.sync?.newMessages ?? 0) > 0 ? ", the index updating in the background with what changed" : ", nothing new to index"}`);
      }
      const { conversations: _kept, ...answered } = raw.answer;
      const lean = answered.messages ? { ...answered, messages: await withVoiceNotes({ platform: "twitter", account: opened.account.accountName, conversationId: convoId ?? "" }, answered.messages, audioOf, context.err) } : answered;
      if (lean.ok && lean.messages) backfillThread(opened.account.accountName, lean.messages, context.now?.() ?? new Date());
      const everyChat = waiting && lean.ok && lean.threads ? withEveryStoredChat(opened.account.accountName, lean, context.err) : lean;
      const words = everyChat.ok && everyChat.threads ? lastWordOf({ platform: "twitter", account: opened.account.accountName }) : [];
      if (words.length) context.err(`${opened.account.accountName}: who wrote last is read from log.db by time (${words.length} people, each one's old DM and X Chat judged together)`);
      const run = everyChat.ok && everyChat.threads ? { ...raw, answer: withDbLastWord(onePerPerson(everyChat), words) } : { ...raw, answer: everyChat };
      if (run.answer.ok) {
        const seen = new Set<string>();
        const people = (run.answer.threads ?? []).flatMap((t) => t.with ?? []).filter((p) => {
          const key = `${p.userId}:${p.pictureUrl ?? ""}`;
          if (!p.pictureUrl || seen.has(key)) return false;
          seen.add(key);
          return true;
        }).slice(0, 100);
        await saveProfileAvatars("twitter", opened.account.accountName, people.map(avatarSightingOf), context.now?.() ?? new Date());
      }
      const code = run.answer.ok ? 0 : 1;
      if (parsed.flags["json"]) {
        const answer = waiting && run.answer.threads ? { ...run.answer, threads: run.answer.threads.filter(waitingOnYou), followUps: run.answer.threads.filter(followUpDue) } : run.answer;
        return { code, stdout: JSON.stringify({ engine: "directApi", library: "twikit", account: opened.account.accountName, ...answer }, null, 2) };
      }
      const governor = governorLine(run);
      return { code, stdout: [render(opened.account.accountName, run.answer, waiting), ...(governor ? [governor] : [])].join("\n") };
    } catch (error) {
      return refuseError("twitter dms", error);
    }
  },
};
