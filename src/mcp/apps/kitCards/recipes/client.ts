import { FACT_TOPICS } from "../../../../memory/map/index.ts";
import type { LogMapItem, LogMapLine, PersonThread } from "../../../../memory/map/index.ts";
import { ago } from "../../../../relate/graph/index.ts";
import type { ConnectedContext } from "../../../../relate/graph/index.ts";
import { KIT_PROMISE_SLOTS, KIT_RECIPE_KINDS, KIT_RECIPE_LIMITS } from "./types.ts";
import type { KitNotice, KitRecipe, KitRecipeCards, KitRecipeDeps, KitRoomName } from "./types.ts";
import { replySteps } from "../../../../inbox/watch/client.ts";

type Card = Record<string, unknown>;

const nameKey = (value: string | null | undefined): string => (value ?? "").trim().replace(/^@/, "").toLowerCase();
const cut = (text: string, most: number): string => (text.length > most ? `${text.slice(0, most - 1)}…` : text);
const flat = (text: string): string => text.replace(/\s+/g, " ").trim();
const msOf = (at: string | null): number | null => {
  const ms = at ? Date.parse(at) : Number.NaN;
  return Number.isFinite(ms) ? ms : null;
};
const listWords = (words: string[]): string => (words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}` : (words[0] ?? ""));
const PROMISE_TOPICS = new Set<string>(KIT_PROMISE_SLOTS.map((slot) => FACT_TOPICS[slot]).filter((topic): topic is string => Boolean(topic)));


const draftSteps = (thread: { platform: string; account: string; conversationId: string }): string =>
  `First claim the chat: \`inboxClaim\` { platform: "${thread.platform}", account: "${thread.account}", chat: "${thread.conversationId}" }. Then ${replySteps(thread.platform, thread.account)}`;

export function recipeOf(value: unknown): KitRecipe | string {
  const given = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  const kind = given ? KIT_RECIPE_KINDS.find((each) => each === given.kind) : undefined;
  if (!given || !kind) return `from.kind must be one of ${KIT_RECIPE_KINDS.join(", ")}`;
  const text = (key: string, most: number = KIT_RECIPE_LIMITS.name): string => (typeof given[key] === "string" ? (given[key] as string).trim().slice(0, most) : "");
  const name = text("name");
  const event = kind === "notification" ? text("event", 64) : "";
  if (kind === "notification" && !event) return "notification needs event: the exact stored event id a hook gave";
  const chat = kind === "promise" || kind === "find" || kind === "notification" ? "" : text("chat");
  if (kind === "find" && !name) return "find needs name: the words to look for";
  if (kind !== "notification" && !name && !chat && kind !== "promise") return `${kind} needs name (who it is about) or chat (the conversation id a hook gave)`;
  const platform = text("platform").toLowerCase();
  const account = text("account");
  const draft = kind === "waiting" ? text("draft", KIT_RECIPE_LIMITS.draft) : "";
  const actor = kind === "notification" ? text("actor", 64) : "";
  const target = kind === "notification" ? text("target", 64) : "";
  return { kind, name, ...(platform ? { platform } : {}), ...(account ? { account } : {}), ...(chat ? { chat } : {}), ...(draft ? { draft } : {}), ...(event ? { event } : {}), ...(actor ? { actor } : {}), ...(target ? { target } : {}) };
}

export function contextFor(contexts: readonly ConnectedContext[], thread: PersonThread | null, name: string): ConnectedContext | null {
  const wanted = new Set([nameKey(name), nameKey(thread?.person)].filter(Boolean));
  const named = contexts.filter((each) => wanted.has(nameKey(each.person.name)) || wanted.has(nameKey(each.person.handle)));
  return named.find((each) => !thread || each.person.platform === thread.platform) ?? named[0] ?? (contexts.length === 1 ? (contexts[0] ?? null) : null);
}

const ID_LIKE = /^[a-z]?\d{6,}$/i;
const APP_WORDS: Readonly<Record<string, string>> = { x: "X", twitter: "X", instagram: "Instagram", discord: "Discord", slack: "Slack", facebook: "Facebook", reddit: "Reddit", linkedin: "LinkedIn", tiktok: "TikTok", youtube: "YouTube", gmail: "Gmail" };

export function sharedRoomsText(context: ConnectedContext | null, room: (account: string, room: string) => KitRoomName | null, people: readonly string[]): string {
  const skip = new Set(people.map(nameKey).filter(Boolean));
  const named = (context?.sharedRooms ?? [])
    .filter((each) => each.members > 2)
    .map((each) => {
      const known = room(each.account, each.room);
      const name = each.server ? `${each.server} #${each.room}` : (known?.name ?? (ID_LIKE.test(each.room) ? null : each.room));
      if (name && !ID_LIKE.test(name) && !skip.has(nameKey(name))) return `**${name}**`;
      return `a group of ${each.members} on ${APP_WORDS[known?.platform ?? ""] ?? known?.platform ?? "one app"}`;
    });
  const rooms = [...new Set(named)].slice(0, KIT_RECIPE_LIMITS.rooms);
  if (!rooms.length) return "";
  const more = new Set(named).size - rooms.length;
  return `You are both in ${listWords(more > 0 ? [...rooms, `${more} more`] : rooms)}.`;
}

function introducersPart(context: ConnectedContext | null, self: readonly string[]): Card | null {
  const skip = new Set(self.map(nameKey).filter(Boolean));
  const people = (context?.introducers ?? []).filter((each) => !skip.has(nameKey(each.handle))).slice(0, KIT_RECIPE_LIMITS.introducers).map((each) => ({ name: each.handle.replace(/^@/, ""), ...(context ? { platform: context.person.platform } : {}) }));
  return people.length ? { kind: "people", heading: "Could introduce you", people } : null;
}

export function waitingLines(thread: PersonThread): LogMapLine[] {
  const lastMine = thread.lines.map((line) => line.mine).lastIndexOf(true);
  return thread.lines.slice(lastMine + 1).filter((line) => !line.mine);
}

function sentPictures(lines: readonly LogMapLine[]): Card[] {
  const pictures = lines.flatMap((line) => line.picture ?? []);
  return pictures.length ? [{ kind: "pictures", pictures }] : [];
}

const lead = (thread: PersonThread): Card => ({ kind: "person", name: thread.person, platform: thread.platform });
const idOf = (kind: string, name: string): string => `${kind}:${nameKey(name).replace(/[^a-z0-9._-]+/g, "-")}`;

const selfOf = (thread: PersonThread, context: ConnectedContext | null, name: string): string[] => [thread.person, name, context?.person.name ?? "", context?.person.handle ?? ""];

export function groupWaitingCard(recipe: KitRecipe, thread: PersonThread, now: number, place: { name: string; picture: string } | null = null): Card {
  const waiting = waitingLines(thread);
  const shown = (waiting.length ? waiting : thread.lines.filter((line) => !line.mine).slice(-1)).slice(-KIT_RECIPE_LIMITS.groupLines);
  const last = msOf(thread.lines[thread.lines.length - 1]?.at ?? null);
  const rows = shown.map((line) => ({ title: line.who ?? "Someone", detail: cut(flat(line.text), KIT_RECIPE_LIMITS.quote), lead: { kind: "person", name: line.who ?? "Someone", platform: thread.platform } }));
  return {
    id: idOf("waiting", `${thread.platform}-${thread.conversationId}`),
    family: recipe.draft ? "draft" : "action",
    head: { title: waiting.length ? `${waiting.length} new in ${thread.person}` : thread.person, subtitle: [thread.app, place ? "Server channel" : "Group chat", waiting.length ? ago(last, now) : "you wrote last"], lead: { kind: "app", platform: thread.platform, ...(place ? { place } : {}) } },
    parts: [...(rows.length ? [{ kind: "rows", inline: true, rows }] : []), ...sentPictures(shown), ...(recipe.draft ? [{ kind: "draft", to: thread.person, text: recipe.draft }] : [])],
    buttons: recipe.draft
      ? [{ label: "Send", tone: "primary", ask: `Send this reply in ${thread.person} on ${thread.app}` }, { label: "Discard", tone: "secondary", ask: `Drop the reply in ${thread.person}` }]
      : [{ label: "Draft a reply", tone: "primary", ask: `Draft a reply in ${thread.person} on ${thread.app}. ${draftSteps(thread)}` }, { label: "Open the chat", tone: "secondary", ask: `Open ${thread.person} on ${thread.app}` }],
  };
}

export function waitingCard(recipe: KitRecipe, thread: PersonThread, context: ConnectedContext | null, now: number, room: KitRecipeDeps["room"]): Card {
  const waiting = waitingLines(thread);
  const theirs = waiting.length ? waiting : thread.lines.filter((line) => !line.mine).slice(-1);
  const said = theirs.slice(-KIT_RECIPE_LIMITS.quoteLines);
  const last = msOf(thread.lines[thread.lines.length - 1]?.at ?? null);
  const rooms = sharedRoomsText(context, room, selfOf(thread, context, recipe.name));
  const app = thread.app;
  const parts: Card[] = [
    ...(said.length ? [{ kind: "quote", text: cut(said.map((line) => flat(line.text)).join(" "), KIT_RECIPE_LIMITS.quote), name: thread.person, platform: thread.platform }] : []),
    ...sentPictures(said),
    ...(rooms ? [{ kind: "text", markdown: rooms }] : []),
    ...(recipe.draft ? [{ kind: "draft", to: thread.person, text: recipe.draft }] : []),
  ];
  const buttons = recipe.draft
    ? [{ label: "Send", tone: "primary", ask: `Send this reply to ${thread.person} on ${app}` }, { label: "Discard", tone: "secondary", ask: `Drop the reply to ${thread.person}` }]
    : [{ label: "Draft a reply", tone: "primary", ask: `Draft a reply to ${thread.person} on ${app}. ${draftSteps(thread)}` }, { label: "Open the chat", tone: "secondary", ask: `Open my chat with ${thread.person} on ${app}` }];
  return {
    id: idOf("waiting", thread.person),
    family: recipe.draft ? "draft" : "action",
    head: { title: waiting.length ? `${thread.person} is waiting on you` : thread.person, subtitle: [app, waiting.length ? `${waiting.length} ${waiting.length === 1 ? "message" : "messages"}, ${ago(last, now)}` : "you wrote last"], lead: lead(thread) },
    parts,
    buttons,
  };
}

export function personCard(thread: PersonThread, context: ConnectedContext | null, now: number, room: KitRecipeDeps["room"], name: string): Card {
  const lastTheirs = thread.lines.filter((line) => !line.mine).slice(-1)[0];
  const talks = context?.talks ?? [];
  const theirs = talks.reduce((sum, each) => sum + each.theirs, 0);
  const ours = talks.reduce((sum, each) => sum + each.ours, 0);
  const lastTalk = Math.max(0, ...talks.map((each) => each.lastAtMs ?? 0), msOf(thread.lines[thread.lines.length - 1]?.at ?? null) ?? 0);
  const facts = [
    ...(theirs || ours ? [{ label: "Messages", value: `${theirs} from them`, note: `${ours} from you` }] : [{ label: "Messages", value: `${thread.total} in your chat` }]),
    { label: "Last talked", value: lastTalk ? ago(lastTalk, now) : "Not yet", platform: thread.platform },
  ];
  const known = thread.facts.slice(0, KIT_RECIPE_LIMITS.facts).map((fact) => ({ title: FACT_TOPICS[fact.slot] ?? "Known", detail: flat(fact.text) }));
  const self = selfOf(thread, context, name);
  const rooms = sharedRoomsText(context, room, self);
  const introducers = introducersPart(context, self);
  const parts: Card[] = [
    ...(lastTheirs ? [{ kind: "quote", text: cut(flat(lastTheirs.text), KIT_RECIPE_LIMITS.quote), name: thread.person, platform: thread.platform }] : []),
    { kind: "facts", facts },
    ...(known.length ? [{ kind: "rows", inline: true, rows: known }] : []),
    ...(rooms ? [{ kind: "text", markdown: rooms }] : []),
    ...(introducers ? [introducers] : []),
  ];
  return {
    id: idOf("person", thread.person),
    family: "note",
    head: { title: thread.person, subtitle: [thread.app, `${thread.total} ${thread.total === 1 ? "message" : "messages"}`], lead: lead(thread) },
    parts,
    buttons: [{ label: "Open the chat", tone: "primary", ask: `Open my chat with ${thread.person} on ${thread.app}` }, { label: "Draft a message", tone: "secondary", ask: `Draft a message to ${thread.person} on ${thread.app}` }],
  };
}

export function promiseCards(items: readonly LogMapItem[], name: string): Card[] {
  const wanted = nameKey(name);
  const promises = items.filter((item) => item.kind === "fact" && PROMISE_TOPICS.has(item.topic));
  const theirs = wanted ? promises.filter((item) => nameKey(item.person) === wanted) : promises;
  const words = wanted.split(/\s+/).filter(Boolean);
  const matching = theirs.length || !wanted ? theirs : promises.filter((item) => words.every((word) => `${item.title} ${item.preview}`.toLowerCase().includes(word)));
  return matching.slice(0, KIT_RECIPE_LIMITS.promises).map((item) => ({
    id: `promise:${item.id}`,
    family: "note",
    parts: [{ kind: "text", markdown: `**${item.title}**: ${flat(item.preview)}`, ...(item.person ? { lead: { kind: "person", name: item.person, platform: item.app.toLowerCase() } } : {}) }],
  }));
}

const PLATFORM_OF: Readonly<Record<string, string>> = { x: "twitter", log: "" };

export function findCards(items: readonly LogMapItem[]): Card[] {
  return items.slice(0, KIT_RECIPE_LIMITS.finds).map((item) => {
    const platform = PLATFORM_OF[item.app.toLowerCase()] ?? item.app.toLowerCase();
    const lead = item.person ? { kind: "person", name: item.person, ...(platform ? { platform } : {}) } : platform ? { kind: "app", platform } : { kind: "glyph", glyph: "system" };
    return { id: `find:${item.id}`, family: "note", parts: [{ kind: "text", lead, markdown: `**${item.title}**: ${flat(item.preview)}` }] };
  });
}

const NOTICE_WORDS: Readonly<Record<string, string>> = { like: "liked your post", repost: "reposted your post", reply: "replied to your post", quote: "quoted your post", follow: "followed you", mention: "mentioned you", other: "did something on your account" };

export function notificationCard(recipe: KitRecipe, notice: KitNotice, now: number): Card {
  const app = APP_WORDS[notice.platform] ?? notice.platform;
  const actor = notice.actor?.handle ? `@${notice.actor.handle.replace(/^@/, "")}` : (notice.actor?.name ?? "Someone");
  const at = msOf(notice.at);
  const said = notice.kind === "follow" ? NOTICE_WORDS.follow : (NOTICE_WORDS[notice.kind] ?? NOTICE_WORDS.other);
  const parts: Card[] = [];
  if (notice.post?.text) parts.push({ kind: "quote", text: cut(flat(notice.post.text), KIT_RECIPE_LIMITS.quote), name: actor, platform: notice.platform });
  else if (notice.post?.url) parts.push({ kind: "text", markdown: `The post it points to isn't available here. [Open it on ${app}](${notice.post.url})` });
  else if (notice.target) parts.push({ kind: "text", markdown: `The post it points to isn't available here (${cut(notice.target, 40)}).` });
  const turns = notice.thread.slice(0, KIT_RECIPE_LIMITS.turns);
  if (turns.length) parts.push({ kind: "rows", inline: true, rows: turns.map((turn) => ({ title: turn.mine ? "You" : `@${turn.who.replace(/^@/, "")}`, detail: cut(flat(turn.text), KIT_RECIPE_LIMITS.quote) })) });
  const files = notice.attachments.slice(0, KIT_RECIPE_LIMITS.attachments).map((file) => ({ name: file.name, ...(file.type ? { type: file.type } : {}), ...(file.detail ? { detail: cut(flat(file.detail), KIT_RECIPE_LIMITS.quote) } : {}), ...(file.picture ? { picture: file.picture } : {}) }));
  if (files.length) parts.push({ kind: "files", files });
  const faceless = files.filter((file) => !("picture" in file)).length;
  if (faceless) parts.push({ kind: "text", markdown: `${faceless} ${faceless === 1 ? "attachment has" : "attachments have"} no preview here; the description is kept.` });
  const shown = notice.attachments.length - files.length;
  if (shown > 0) parts.push({ kind: "text", markdown: `${shown} more ${shown === 1 ? "attachment" : "attachments"} not shown.` });
  return {
    id: idOf("notification", notice.eventId),
    family: "note",
    head: { title: actor, subtitle: [app, said, ago(at, now)], lead: notice.actor ? { kind: "person", name: notice.actor.handle ?? notice.actor.name, platform: notice.platform } : { kind: "app", platform: notice.platform } },
    parts,
    buttons: notice.post?.url ? [{ label: "Open the post", tone: "secondary", ask: `Open ${notice.post.url}` }] : [],
  };
}

async function within<T>(work: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([work.catch(() => fallback), new Promise<T>((done) => { timer = setTimeout(() => done(fallback), ms); })]);
  } finally {
    clearTimeout(timer);
  }
}

const appOf = (platform: string): string => APP_WORDS[platform] ?? platform;

function routeFacts(thread: PersonThread | null, context: ConnectedContext | null, now: number): Card | null {
  const talks = context?.talks ?? [];
  const theirs = talks.reduce((sum, each) => sum + each.theirs, 0);
  const ours = talks.reduce((sum, each) => sum + each.ours, 0);
  const lastTalk = Math.max(0, ...talks.map((each) => each.lastAtMs ?? 0), msOf(thread?.lines[thread.lines.length - 1]?.at ?? null) ?? 0);
  if (!theirs && !ours && !thread) return null;
  return { kind: "facts", facts: [{ label: "Messages", value: theirs || ours ? `${theirs} from them` : `${thread?.total ?? 0} in your chat`, ...(theirs || ours ? { note: `${ours} from you` } : {}) }, { label: "Last talked", value: lastTalk ? ago(lastTalk, now) : "Not yet", ...(context ? { platform: context.person.platform } : {}) }] };
}

function lastSaid(thread: PersonThread | null): string {
  const line = thread?.lines.filter((each) => !each.mine).slice(-1)[0];
  return line ? cut(flat(line.text), 90) : "";
}

function stepRows(steps: string[]): Card {
  return { kind: "rows", heading: "How it goes", rows: steps.map((title, at) => ({ title, lead: { kind: "hint", hint: String(at + 1) } })) };
}

export function routeCards(name: string, target: ConnectedContext, targetThread: PersonThread | null, via: { handle: string; context: ConnectedContext | null; thread: PersonThread | null; rooms: number; lastDmAtMs: number | null } | null, others: readonly string[], now: number, room: KitRecipeDeps["room"]): Card[] {
  const targetName = target.person.name || target.person.handle || name;
  const platform = target.person.platform;
  const app = appOf(platform);
  const viaName = via ? via.context?.person.name || via.handle.replace(/^@/, "") : null;
  const cards: Card[] = [];
  const path = [
    { title: "You", detail: via ? `Start with ${viaName}` : `Start with ${targetName}`, lead: { kind: "glyph", glyph: "user" } },
    ...(via && viaName ? [{ title: viaName, detail: `They can introduce you to ${targetName}`, lead: { kind: "person", name: via.handle.replace(/^@/, ""), platform } }] : []),
    { title: targetName, detail: via ? `${viaName} introduces you` : target.talks.some((each) => each.kind === "dm" && each.ours > 0) ? "You already talk; go straight to them" : "Talk to them yourself", lead: { kind: "person", name: target.person.handle ?? targetName, platform } },
  ];
  cards.push({ id: idOf("route", `${targetName}-path`), family: "note", head: { title: `The way to ${targetName}`, subtitle: [app, via ? `${path.length - 1} steps` : "no one between you yet"], lead: { kind: "glyph", glyph: "forward" } }, parts: [{ kind: "rows", rows: path }], buttons: [] });
  if (via && viaName) {
    const said = lastSaid(via.thread);
    const why = [via.lastDmAtMs ? `You've DMed them, last ${ago(via.lastDmAtMs, now)}` : "", via.rooms ? `They share ${via.rooms} ${via.rooms === 1 ? "room" : "rooms"} with ${targetName}` : ""].filter(Boolean).join(". ");
    const facts = routeFacts(via.thread, via.context, now);
    cards.push({
      id: idOf("route", `${viaName}-step`),
      family: "action",
      head: { title: viaName, subtitle: ["Step 1", app, "who can introduce you"], lead: { kind: "person", name: via.handle.replace(/^@/, ""), platform } },
      parts: [
        ...(said ? [{ kind: "quote", text: said, name: via.handle.replace(/^@/, ""), platform }] : []),
        ...(facts ? [facts] : []),
        ...(why ? [{ kind: "text", markdown: `**Why them:** ${why}.` }] : []),
        stepRows([said ? "Open with their last message" : "Open with something about them", "Keep it about them, no ask yet", "When it's warm, ask for the intro"]),
      ],
      buttons: [{ label: "Draft it", tone: "primary", ask: `Draft an opener to ${viaName} on ${app}: about them only, no ask yet. Later I want an intro to ${targetName}.` }, { label: "Open the chat", tone: "secondary", ask: `Open my chat with ${viaName} on ${app}` }],
    });
  }
  const said = lastSaid(targetThread);
  const rooms = sharedRoomsText(target, room, [targetName, target.person.handle ?? "", viaName ?? ""]);
  const known = (target.facts ?? []).slice(0, KIT_RECIPE_LIMITS.facts).map((fact) => ({ title: FACT_TOPICS[fact.slot] ?? "Known", detail: flat(fact.text) }));
  const facts = routeFacts(targetThread, target, now);
  cards.push({
    id: idOf("route", `${targetName}-step`),
    family: "action",
    head: { title: targetName, subtitle: [via ? "Step 2" : "Step 1", app, "where you're going"], lead: { kind: "person", name: target.person.handle ?? targetName, platform } },
    parts: [
      ...(said ? [{ kind: "quote", text: said, name: target.person.handle ?? targetName, platform }] : []),
      ...(facts ? [facts] : []),
      ...(known.length ? [{ kind: "rows", inline: true, rows: known }] : []),
      ...(rooms ? [{ kind: "text", markdown: rooms }] : []),
      stepRows([via ? `${cut(viaName ?? "", 24)} introduces you` : rooms ? "Open with a room you share" : said ? "Open with their last message" : "Open with something about them", "Keep it about them, not you", "The ask comes later"]),
    ],
    buttons: [{ label: "Draft it", tone: "primary", ask: via ? `Draft what I'd say to ${targetName} on ${app} once ${viaName} introduces us: an opener about them, no ask yet.` : `Draft an opener to ${targetName} on ${app}: about them only, no ask yet.` }, { label: "Who they are", tone: "secondary", ask: `Show me who ${targetName} is as a card` }],
  });
  if (others.length) cards.push({ id: idOf("route", `${targetName}-others`), family: "note", head: { title: "Other ways in", subtitle: [`${others.length} more ${others.length === 1 ? "person" : "people"}`] }, parts: [{ kind: "people", heading: `Could also introduce you to ${targetName}`, people: others.map((handle) => ({ name: handle.replace(/^@/, ""), platform })) }], buttons: [] });
  return cards;
}

export async function wayCards(name: string, deps: KitRecipeDeps): Promise<Card[]> {
  const relate = (person: string) => within(deps.relate(person), KIT_RECIPE_LIMITS.relateMs, [])
  const target = contextFor(await relate(name), null, name)
  if (!target) return []
  const platform = target.person.platform
  const ranked = [...target.introducers].sort((a, b) => Number(Boolean(b.lastDmAtMs)) - Number(Boolean(a.lastDmAtMs)) || b.rooms - a.rooms || (b.lastDmAtMs ?? 0) - (a.lastDmAtMs ?? 0))
  const talking = target.talks.some((each) => each.kind === "dm" && each.ours > 0)
  const first = talking ? undefined : ranked[0]
  const via = first ? { ...first, context: contextFor(await relate(first.handle), null, first.handle), thread: deps.thread({ person: first.handle.replace(/^@/, ""), platform }) } : null
  const targetThread = deps.thread({ person: target.person.handle ?? name, platform })
  return routeCards(name, target, targetThread, via, ranked.slice(talking ? 0 : 1, (talking ? 0 : 1) + KIT_RECIPE_LIMITS.introducers).map((each) => each.handle), deps.now(), deps.room)
}

export async function recipeCards(from: unknown, deps: KitRecipeDeps): Promise<KitRecipeCards> {
  const cards: Card[] = [];
  const places: KitRecipeCards["places"] = {};
  const dropped: { path: string; why: string }[] = [];
  const add = (recipe: KitRecipe, thread: PersonThread, card: Card): void => {
    cards.push(card);
    places[String(card.id)] = { platform: thread.platform, conversationId: thread.conversationId, stored: recipe.draft ? null : recipe.kind === "person" ? "person" : "chat" };
  };
  const given = Array.isArray(from) ? from.slice(0, KIT_RECIPE_LIMITS.from) : [];
  const now = deps.now();
  const related = new Map<string, Promise<ConnectedContext[]>>();
  const relateOnce = (person: string): Promise<ConnectedContext[]> => {
    const key = nameKey(person);
    const known = related.get(key);
    if (known) return known;
    const asked = within(deps.relate(person), KIT_RECIPE_LIMITS.relateMs, []);
    related.set(key, asked);
    return asked;
  };
  for (const [at, value] of given.entries()) {
    const path = `from[${at}]`;
    const recipe = recipeOf(value);
    if (typeof recipe === "string") {
      dropped.push({ path, why: recipe });
      continue;
    }
    if (recipe.kind === "notification") {
      const notice = deps.notice(recipe.event ?? "");
      if (!notice) dropped.push({ path, why: `log holds no notification event ${recipe.event ?? ""}` });
      else if (recipe.actor && notice.actor?.userId !== recipe.actor) dropped.push({ path, why: `event ${notice.eventId} was not done by actor ${recipe.actor}` });
      else if (recipe.target && notice.target !== recipe.target) dropped.push({ path, why: `event ${notice.eventId} does not point at post ${recipe.target}` });
      else cards.push(notificationCard(recipe, notice, now));
      continue;
    }
    if (recipe.kind === "find") {
      const found = findCards(await deps.find(recipe.name, KIT_RECIPE_LIMITS.findRead));
      if (!found.length) dropped.push({ path, why: `log holds no memory with "${recipe.name}"` });
      cards.push(...found);
      continue;
    }
    if (recipe.kind === "promise") {
      const found = promiseCards(deps.promises(KIT_RECIPE_LIMITS.promiseRead), recipe.name);
      if (!found.length) dropped.push({ path, why: `log holds no promise${recipe.name ? ` matching "${recipe.name}"` : ""}` });
      cards.push(...found);
      continue;
    }
    const thread = recipe.chat ? deps.chat({ conversationId: recipe.chat, platform: recipe.platform ?? null, account: recipe.account ?? null }) : deps.thread({ person: recipe.name, platform: recipe.platform ?? null });
    if (!thread) {
      dropped.push({ path, why: recipe.chat ? `log holds no chat ${recipe.chat}${recipe.platform ? ` on ${recipe.platform}` : ""}` : `log holds no chat with "${recipe.name}"${recipe.platform ? ` on ${recipe.platform}` : ""}` });
      continue;
    }
    if (thread.group) {
      if (recipe.kind === "waiting") add(recipe, thread, groupWaitingCard(recipe, thread, now, deps.logo?.(thread) ?? null));
      else dropped.push({ path, why: `${thread.person} is a group chat; person needs one person's chat` });
      continue;
    }
    const context = contextFor(await relateOnce(thread.person), thread, recipe.name);
    add(recipe, thread, recipe.kind === "waiting" ? waitingCard(recipe, thread, context, now, deps.room) : personCard(thread, context, now, deps.room, recipe.name));
  }
  return { cards, places, dropped };
}
