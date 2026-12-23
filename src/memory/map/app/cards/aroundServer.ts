import { defaultDbPath, openDatabase } from "../../../../storage/schema/client";
import { FACT_TITLES } from "../../../../memory/map/types";
import type { Platform } from "../../../../cli/runner/helpers/platforms.ts";
import { clipWords } from "../words/codes.ts";
import { spokenWords } from "../words/spoken.ts";
import { xPartiesOf } from "../../../../twitter/dm/person/client.ts";
import { firstLink } from "./links.ts";
import { attachmentOf, personOf, pictureOfAttachment, serverOfChat } from "./chatServer.ts";
import { factLimit, knownPerson, ownerIdOf, pictureOf, type KnownPerson, type PersonCard } from "./personServer.ts";
import type { CardRow, MapCard, RowsCard, TalkCard, TalkLine } from "./types.ts";

interface ChatRow {
  chatId: string;
  platform: Platform;
  account: string;
  conversationId: string;
  kind: string;
  name: string | null;
}

interface MessageRow {
  messageKey: string;
  senderUserId: string;
  fromOwner: number;
  text: string;
  at: string | null;
  who: string | null;
  handle: string | null;
}

interface Side {
  label: string;
  text: string;
}

const directTalks = 2;
const roomTalks = 6;
const directLines = 7;
const linesBefore = 3;
const linesAfter = 2;
const chatLines = 10;
const moreFacts = 8;
const doneRows = 5;
const circleRows = 6;
const circleRooms = 5;
const speakersShown = 9;
const lineMost = 320;
const factMost = 200;

const didWords: Readonly<Record<string, string>> = { like: "Liked your post", repost: "Reposted your post", reply: "Replied to you", quote: "Quoted your post", mention: "Mentioned you", follow: "Followed you", reaction: "Reacted to your message" };
const countWords: Readonly<Record<string, [string, string]>> = { like: ["like", "likes"], repost: ["repost", "reposts"], reply: ["reply", "replies"], quote: ["quote", "quotes"], mention: ["mention", "mentions"], follow: ["follow", "follows"], reaction: ["reaction", "reactions"] };

const messageColumns = "m.messageKey, m.senderUserId, m.fromOwner, m.text, m.sentAt AS at, coalesce(nullif(i.displayName, ''), nullif(i.handle, ''), nullif(m.senderLabel, '')) AS who, nullif(i.handle, '') AS handle";
const messageTables = "messages m LEFT JOIN identities i ON i.platform = m.senderPlatform AND i.userId = m.senderUserId";

const database = () => openDatabase(defaultDbPath());
const plural = (count: number, [one, many]: readonly [string, string]): string => `${count.toLocaleString("en")} ${count === 1 ? one : many}`;
const isoOf = (at: number | null | undefined): string | null => (at ? new Date(at).toISOString() : null);

function chatOf(chatId: string): ChatRow | null {
  return database().prepare("SELECT chatId, platform, account, conversationId, kind, nullif(name, '') AS name FROM chats WHERE chatId = ?").get(chatId) as ChatRow | null;
}

function newestLines(chatId: string, limit: number): MessageRow[] {
  return (database().prepare(`SELECT ${messageColumns} FROM ${messageTables} WHERE m.chatId = ? ORDER BY m.sentAtMs DESC, m.seq DESC LIMIT ?`).all(chatId, limit) as MessageRow[]).reverse();
}

function linesAroundThem(chatId: string, userIds: readonly string[]): MessageRow[] {
  const handle = database();
  const last = handle.prepare("SELECT sentAtMs, seq FROM messages WHERE chatId = ? AND senderUserId IN (SELECT value FROM json_each(?)) ORDER BY sentAtMs DESC, seq DESC LIMIT 1").get(chatId, JSON.stringify(userIds)) as { sentAtMs: number; seq: number } | null;
  if (!last) return [];
  const until = handle.prepare(`SELECT ${messageColumns} FROM ${messageTables} WHERE m.chatId = ? AND (m.sentAtMs, m.seq) <= (?, ?) ORDER BY m.sentAtMs DESC, m.seq DESC LIMIT ?`).all(chatId, last.sentAtMs, last.seq, linesBefore + 1) as MessageRow[];
  const after = handle.prepare(`SELECT ${messageColumns} FROM ${messageTables} WHERE m.chatId = ? AND (m.sentAtMs, m.seq) > (?, ?) ORDER BY m.sentAtMs, m.seq LIMIT ?`).all(chatId, last.sentAtMs, last.seq, linesAfter) as MessageRow[];
  return [...until.reverse(), ...after];
}

function lineOf(chat: ChatRow, row: MessageRow, ownerId: string | null): TalkLine {
  const attachment = attachmentOf(row.messageKey);
  const mine = Boolean(row.fromOwner) || row.senderUserId === ownerId;
  const imageUrl = pictureOfAttachment(row.messageKey, attachment);
  const said = row.text.trim() || !imageUrl ? spokenWords(row.text, attachment?.kind ?? null) : "";
  return {
    who: mine ? "You" : (row.who ?? "Someone"),
    person: mine || !row.senderUserId ? null : `${chat.platform}:${row.senderUserId}`,
    pictureUrl: pictureOf(chat.platform, row.senderUserId),
    mine,
    text: said.length > lineMost ? clipWords(said, lineMost) : said,
    link: firstLink(row.text),
    imageUrl,
    at: row.at,
  };
}

function personSpokenTo(chat: ChatRow, ownerId: string | null): { name: string; pictureUrl: string | null } | null {
  const handle = database();
  const members = handle.prepare("SELECT userId FROM memberships WHERE platform = ? AND roomId = ?").all(chat.platform, chat.chatId) as { userId: string }[];
  const wrote = handle.prepare("SELECT DISTINCT senderUserId AS userId FROM messages WHERE chatId = ? AND fromOwner = 1").all(chat.chatId) as { userId: string }[];
  const mine = new Set([ownerId, ...wrote.map((one) => one.userId)]);
  const userId = [...members.map((one) => one.userId), ...xPartiesOf(chat.conversationId)].find((id) => id && !mine.has(id));
  if (!userId) return null;
  const { name } = personOf(chat.platform, userId);
  return name ? { name, pictureUrl: pictureOf(chat.platform, userId) } : null;
}

function talkOf(chat: ChatRow, rows: readonly MessageRow[], side: Side | null, pictureUrl: string | null): TalkCard | null {
  const ownerId = ownerIdOf(chat.platform);
  const lines = rows.map((row) => lineOf(chat, row, ownerId)).filter((line) => line.text || line.imageUrl);
  if (!lines.length) return null;
  const place = serverOfChat(chat.platform, chat.account, chat.conversationId);
  const others = [...new Set(lines.filter((line) => !line.mine).map((line) => line.who))];
  const alone = !others.length && !place && chat.kind === "dm" ? personSpokenTo(chat, ownerId) : null;
  const title = place ? `#${place.channel ?? chat.name ?? "channel"}` : (side?.label ?? chat.name ?? alone?.name ?? (chat.kind === "dm" && others.length === 1 ? others[0] : null) ?? (["You", ...others.slice(0, 3)].join(", ")));
  return { type: "talk", platform: chat.platform, id: `talk:${chat.chatId}`, chatId: chat.chatId, at: lines[lines.length - 1]!.at, title, about: side?.text || null, server: place?.server ?? null, pictureUrl: place ? null : (pictureUrl ?? alone?.pictureUrl ?? null), lines };
}

function talksOf({ card, context }: KnownPerson): TalkCard[] {
  const picture = (platform: string): string | null => {
    const identity = card.identities.find((one) => one.platform === platform);
    return identity ? pictureOf(platform, identity.userId) : null;
  };
  const name = context.person.name;
  const direct = card.chats.filter((chat) => chat.oneToOne).slice(0, directTalks).map((chat) => {
    const found = chatOf(chat.chatId);
    return found && talkOf(found, newestLines(chat.chatId, directLines), { label: `You and ${name}`, text: `${chat.theirs.toLocaleString("en")} from them · ${chat.ours.toLocaleString("en")} from you` }, picture(chat.platform));
  });
  const rooms = card.chats.filter((chat) => !chat.oneToOne && chat.theirs > 0).slice(0, roomTalks).map((chat) => {
    const found = chatOf(chat.chatId);
    const ids = card.identities.filter((one) => one.platform === chat.platform).map((one) => one.userId);
    const talk = found && talkOf(found, linesAroundThem(chat.chatId, ids), null, null);
    return talk && { ...talk, about: `${plural(chat.theirs, ["message", "messages"])} from ${name}` };
  });
  return [...direct, ...rooms].filter((one): one is TalkCard => Boolean(one));
}

function rowsCard(platform: Platform, id: string, title: string, look: RowsCard["look"], rows: CardRow[]): RowsCard[] {
  return rows.length ? [{ type: "rows", look, platform, id, at: rows[0]!.at, title, rows }] : [];
}

function knownRows(platform: Platform, { card, context, userId }: KnownPerson): RowsCard[] {
  const seen = new Set(context.facts.map((fact) => fact.value));
  const rows: CardRow[] = [];
  for (const fact of card.facts.slice(factLimit)) {
    const text = clipWords(fact.quote || fact.text, factMost);
    if (rows.length >= moreFacts || seen.has(text)) continue;
    seen.add(text);
    rows.push({ label: FACT_TITLES[fact.slot]?.(context.person.name) ?? fact.slot, text, platform, person: null, pictureUrl: null, at: null });
  }
  return rowsCard(platform, `known:${userId}`, `More about ${context.person.name}`, "words", rows);
}

function didRows(platform: Platform, card: PersonCard, name: string): RowsCard[] {
  const handle = database();
  const ids = card.identities.map((one) => JSON.stringify([one.platform, one.userId]));
  const theirs = "json_array(platform, actorUserId) IN (SELECT value FROM json_each(?)) AND kind IN (SELECT value FROM json_each(?))";
  const platforms = JSON.stringify([...new Set(card.identities.map((one) => one.platform))]);
  const asked = [JSON.stringify(ids), JSON.stringify(Object.keys(didWords)), platforms] as const;
  const counts = handle.prepare(`SELECT kind, count(*) AS times FROM interactions WHERE ${theirs} AND platform IN (SELECT value FROM json_each(?)) GROUP BY kind ORDER BY times DESC`).all(...asked) as { kind: string; times: number }[];
  if (!counts.length) return [];
  const rows = handle.prepare(`SELECT platform, kind, nullif(text, '') AS text, nullif(targetText, '') AS targetText, atMs FROM interactions WHERE ${theirs} AND platform IN (SELECT value FROM json_each(?)) ORDER BY coalesce(atMs, 0) DESC LIMIT ?`).all(...asked, doneRows) as { platform: Platform; kind: string; text: string | null; targetText: string | null; atMs: number | null }[];
  const summary: CardRow = { label: "In all", text: counts.map(({ kind, times }) => (kind === "follow" ? "follows you" : plural(times, countWords[kind]!))).join(" · "), platform, person: null, pictureUrl: null, at: null };
  return rowsCard(platform, `did:${ids[0]}`, `What ${name} did`, "words", [summary, ...rows.map((row) => ({ label: didWords[row.kind]!, text: clipWords(row.text ?? row.targetText ?? "", factMost), platform: row.platform, person: null, pictureUrl: null, at: isoOf(row.atMs) }))]);
}

function circleOf(platform: Platform, { card, context, userId }: KnownPerson): RowsCard[] {
  const handle = database();
  const ownerId = ownerIdOf(platform);
  const notes = new Map<string, string>();
  const talks = handle
    .prepare("SELECT other, sum(times) AS times FROM (SELECT toId AS other, times FROM networkTalks WHERE platform = ?1 AND fromId = ?2 UNION ALL SELECT fromId AS other, times FROM networkTalks WHERE platform = ?1 AND toId = ?2) GROUP BY other ORDER BY times DESC LIMIT ?3")
    .all(platform, userId, circleRows * 2) as { other: string; times: number }[];
  for (const { other, times } of talks) notes.set(other, `${plural(times, ["reply", "replies"])} between them`);
  for (const room of card.chats.filter((chat) => chat.platform === platform && !chat.oneToOne && chat.theirs > 0).slice(0, circleRooms)) {
    if (notes.size >= circleRows * 2) break;
    const found = chatOf(room.chatId);
    const place = found && serverOfChat(platform, found.account, found.conversationId);
    const where = place ? `${place.server.name} #${place.channel ?? "channel"}` : (found?.name ?? "a group you share");
    const speakers = handle.prepare("SELECT senderUserId AS id FROM messages WHERE chatId = ? AND fromOwner = 0 AND senderUserId != '' GROUP BY senderUserId ORDER BY count(*) DESC LIMIT ?").all(room.chatId, circleRows) as { id: string }[];
    for (const { id } of speakers) if (!notes.has(id)) notes.set(id, `Also in ${where}`);
  }
  const find = handle.prepare("SELECT coalesce(nullif(displayName, ''), nullif(handle, '')) AS name FROM identities WHERE platform = ? AND userId = ?");
  const rows = [...notes].filter(([id]) => id !== userId && id !== ownerId).flatMap(([id, text]) => {
    const name = (find.get(platform, id) as { name: string | null } | null)?.name;
    return name ? [{ label: name, text, platform, person: `${platform}:${id}`, pictureUrl: pictureOf(platform, id), at: null }] : [];
  });
  return rowsCard(platform, `circle:${userId}`, `People around ${context.person.name}`, "people", rows.slice(0, circleRows));
}

function accountsOf(platform: Platform, { card, context, userId }: KnownPerson): RowsCard[] {
  if (card.identities.length < 2) return [];
  const rows = card.identities.map((identity): CardRow => {
    const here = card.perPlatform.find((stats) => stats.platform === identity.platform);
    const text = here ? `${(here.theirs + here.theirsInGroups).toLocaleString("en")} from them · ${here.ours.toLocaleString("en")} from you` : "No messages yet";
    return { label: identity.handle ? `@${identity.handle.replace(/^@/, "")}` : (identity.name ?? context.person.name), text, platform: identity.platform as Platform, person: `${identity.platform}:${identity.userId}`, pictureUrl: pictureOf(identity.platform, identity.userId), at: isoOf(here?.lastAtMs) };
  });
  return rowsCard(platform, `accounts:${userId}`, `${context.person.name}'s accounts`, "people", rows);
}

export const aroundTalk = (known: KnownPerson): TalkCard | null => talksOf(known)[0] ?? null;

export function aroundPerson(platform: Platform, who: string): MapCard[] {
  const known = knownPerson(platform, who);
  if (!known) return [];
  const [first, ...talks] = talksOf(known);
  return [known.context, ...(first ? [first] : []), ...circleOf(platform, known), ...talks, ...knownRows(platform, known), ...didRows(platform, known.card, known.context.person.name), ...accountsOf(platform, known)];
}

function chatNamed(platform: string, conversationId: string): string | null {
  return (database().prepare("SELECT chatId FROM chats WHERE platform = ? AND conversationId = ? ORDER BY coalesce(lastMessageAtMs, 0) DESC LIMIT 1").get(platform, conversationId) as { chatId: string } | null)?.chatId ?? null;
}

interface AskedChat {
  chatId?: string;
  platform?: string;
  conversationId?: string;
}

export function chatTalk(asked: AskedChat): TalkCard | null {
  const chatId = asked.chatId ?? chatNamed(asked.platform ?? "", asked.conversationId ?? "");
  const chat = chatId ? chatOf(chatId) : null;
  return chat && talkOf(chat, newestLines(chat.chatId, chatLines), null, null);
}

export function aroundChat(asked: AskedChat): MapCard[] {
  const talk = chatTalk(asked);
  const chat = talk && chatOf(talk.chatId);
  if (!chat) return [];
  const speakers = database().prepare("SELECT senderUserId AS id FROM messages WHERE chatId = ? AND fromOwner = 0 AND senderUserId != '' GROUP BY senderUserId ORDER BY max(sentAtMs) DESC LIMIT ?").all(chat.chatId, speakersShown) as { id: string }[];
  const ownerId = ownerIdOf(chat.platform);
  return [talk, ...speakers.filter(({ id }) => id !== ownerId).flatMap(({ id }) => knownPerson(chat.platform, id)?.context ?? [])];
}
