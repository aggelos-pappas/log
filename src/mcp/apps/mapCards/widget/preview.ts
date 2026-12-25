import { api } from "../../../../memory/map/app/api.ts";
import { noticeOffer, offerOf } from "../../../../memory/map/app/asks/offers.ts";
import { gatherShown, loadAround } from "../../../../memory/map/app/cards/index.ts";
import { pictureHere } from "../../../../memory/map/app/cards/imageUrl.ts";
import { ageText } from "../../../../memory/map/app/cards/talk.ts";
import { readConnect } from "../../../../memory/map/app/connect/index.ts";
import { browserUse, liveTitle, standingLine, whyWords } from "../../../../memory/map/app/connect/words.ts";
import { lineOf } from "../../../../memory/map/app/elements/index.ts";
import type { SentWords } from "../../../../memory/map/app/elements/types.ts";
import { initialsOf, tintOf } from "../../../../memory/map/app/words/initials.ts";
import { plainWords } from "../../../../memory/map/app/words/plain.ts";
import { appFace, appIcon, brandOf } from "./appFace.ts";
import type { MapStart, OpenedCard, Shown } from "../../../../memory/map/app/apiTypes.ts";
import { roomTitle, roomWords } from "../../../../memory/map/app/cards/sentTypes.ts";
import type { CardRoom } from "../../../../memory/map/app/cards/sentTypes.ts";
import type { CardServer, MapCard } from "../../../../memory/map/app/cards/types.ts";
import { CONNECT_FINISH_PATH } from "../../../../memory/map/app/connect/types.ts";
import type { ConnectStart } from "../../../../memory/map/app/connect/types.ts";
import type { MapAnswer } from "../../../../memory/map/app/mapView/types.ts";
import type { NotificationScreen } from "../../../../memory/map/app/screens/types.ts";
import type { KitCard, KitPart } from "../../kitCards/types.ts";
import type { CondensedFace, CondensedLine, CondensedWords } from "../../widgetKit/condensed/types.ts";

export interface Preview {
  words: CondensedWords;
  settling: boolean;
  live?: boolean;
}

const youSaid = "You";
const mostApps = 3;
const useWords = { signIn: "The sign-in page is open. Press to carry on there.", yours: "Its browser is open. Press to use it.", needsYou: "Its browser needs you. Press to open the page.", working: "log is using its browser. Press to watch." } as const;
const labelOf = (platform: string): string => brandOf(platform)?.label ?? platform;
const said = (text: string | null | undefined): string => plainWords(text ?? "").replace(/\s+/g, " ").trim();
const quietSent = "Sent something";
function sentLine(sent: SentWords, otherwise = quietSent): CondensedLine {
  const { text, marks } = lineOf(sent);
  const words = said(text);
  return { text: words || (marks.length ? "" : otherwise), marks: marks.map((mark) => ({ ...mark, words: said(mark.words) })) };
}
const unmarked = (markdown: string): string => said(markdown.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/^\s{0,3}(?:#{1,6}|>|[-*+])\s+/gm, "").replace(/(\*\*|__|\*|`)(.+?)\1/g, "$2"));
const counted = (count: number, one: string, many = `${one}s`): string => `${count.toLocaleString("en")} ${count === 1 ? one : many}`;

const pictureOf = (picture: string | null | undefined): Pick<CondensedFace, "picture" | "load"> => (picture ? { picture, load: () => pictureHere(picture) } : {});
const faceOf = (platform: string, name: string, picture: string | null | undefined, square = false): CondensedFace => ({ letter: initialsOf(name), tint: tintOf(name), ...pictureOf(picture), square, badge: appIcon(platform) });

const roomLine = (room: CardRoom): string => [room.server, roomWords(room)].filter(Boolean).join(" \u00b7 ");

function roomFace(platform: string, room: CardRoom, server: CardServer | null): CondensedFace {
  if (server) return faceOf(platform, server.name, server.iconUrl, true);
  return room.faces.length ? { faces: room.faces.map(({ name, pictureUrl }) => faceOf(platform, name, pictureUrl)), badge: appIcon(platform) } : faceOf(platform, room.name, null);
}

function cardWords(card: MapCard): CondensedWords {
  const { platform } = card;
  switch (card.type) {
    case "chatMessage": {
      const line = sentLine(card);
      if (card.room) return { title: card.room.name, where: roomLine(card.room), group: true, age: ageText(card.at), lines: [{ who: card.sender.name, ...line }], face: roomFace(platform, card.room, card.server) };
      return { title: card.sender.name, where: card.where, age: ageText(card.at), lines: [line], face: faceOf(platform, card.sender.name, card.sender.pictureUrl) };
    }
    case "talk": {
      const lines = card.lines.slice(-2).map((line): CondensedLine => ({ who: line.mine ? youSaid : line.who === card.title ? null : line.who, ...sentLine(line) }));
      if (card.room) return { title: card.title, where: roomLine(card.room), group: true, age: ageText(card.at), lines, face: roomFace(platform, card.room, card.server) };
      const name = card.server?.name ?? card.title.replace(/^You(?: and|,) /, "");
      return { title: card.title, where: card.server?.name ?? null, age: ageText(card.at), lines, face: faceOf(platform, name, card.server ? card.server.iconUrl : card.pictureUrl, Boolean(card.server)) };
    }
    case "personContext": {
      const { name, handle, pictureUrl } = card.person;
      const lines = card.said ? [sentLine(card.said)] : card.facts.slice(0, 2).map((fact) => ({ who: fact.label, text: said(fact.value) }));
      return { title: name, where: card.how ?? (handle ? `@${handle}` : null), age: ageText(card.said?.at ?? card.at), lines: lines.length ? lines : [{ text: `On ${labelOf(platform)}` }], face: faceOf(platform, name, pictureUrl) };
    }
    case "rows": {
      const first = card.rows[0];
      return { title: card.title, age: ageText(card.at), lines: card.rows.slice(0, 2).map((row) => ({ who: row.label, text: said(row.text) })), more: card.rows.length > 2 ? `and ${card.rows.length - 2} more` : null, face: card.look === "people" && first ? faceOf(first.platform, first.label.replace(/^@/, ""), first.pictureUrl) : appFace(platform) };
    }
    default: {
      const person = card.people[0];
      return { title: offerOf(card).about.title, age: ageText(card.at), lines: card.post.text ? [{ text: said(card.post.text) }] : [], face: faceOf(platform, person?.name ?? person?.handle ?? "Someone", person?.pictureUrl) };
    }
  }
}

function partLines(part: KitPart): CondensedLine[] {
  switch (part.kind) {
    case "text": return [{ text: unmarked(part.markdown) }];
    case "note": return [{ text: said(part.text) }];
    case "quote": return [{ who: part.name, text: said(part.text) }];
    case "draft": return [{ who: "Draft", text: said(part.text) }];
    case "rows": return part.rows.map((row) => (row.detail ? { who: row.title, text: said(row.detail) } : { text: said([row.title, row.end].filter(Boolean).join(" ")) }));
    case "facts": return part.facts.map((fact) => ({ who: fact.label, text: said(fact.value) }));
    case "days": return part.days.map((day) => ({ who: day.day, text: said(day.label) }));
    case "chart": return [{ text: said([part.value, part.label, part.change].filter(Boolean).join(" ")) }];
    case "steps": return [{ text: said(`${part.label}: ${part.done} of ${part.of}`) }];
    case "table": return part.cells.slice(1).map((row) => ({ text: said(row.join(" \u00b7 ")) }));
    case "sheet": return part.cells.slice(1).map((row) => ({ text: said(row.join(" \u00b7 ")) }));
    case "people": return [{ text: said(part.people.map((one) => one.name).join(", ")) }];
    case "files": return part.files.map((file) => ({ text: said(file.name) }));
    case "link": return [{ text: said(part.label ?? part.url) }];
    case "player": return [{ text: said([part.title, part.detail].filter(Boolean).join(" \u00b7 ")) }];
    case "poster": return [{ text: said(part.caption ?? part.label ?? "A picture") }];
    case "pictures": return [{ text: counted(part.pictures.length, "picture") }];
    default: return [];
  }
}

function kitFace({ head: { lead }, item }: KitCard): CondensedFace | null {
  if (lead?.kind === "person") return faceOf(lead.platform ?? item?.platform ?? "", lead.name, lead.picture);
  if (lead?.kind === "app") return lead.place ? faceOf(lead.platform, lead.place.name, lead.place.picture, true) : appFace(lead.platform);
  if (lead?.kind === "picture") return { ...pictureOf(lead.src), square: true };
  if (item?.person) return faceOf(item.platform ?? "", item.person.name, item.person.picture);
  return item?.platform ? appFace(item.platform) : null;
}

function kitWords(kit: KitCard): CondensedWords {
  const { head, item } = kit;
  const turns = (item?.turns ?? []).slice(-2).map((turn): CondensedLine => ({ who: turn.mine ? youSaid : turn.name, text: said(turn.text) }));
  const own = [...(turns.length ? turns : item?.words ? [{ text: said(item.words) }] : []), ...kit.parts.flatMap(partLines)].filter(({ text }) => text);
  const choices = kit.buttons.map(({ label }) => label).join(" \u00b7 ");
  const lines = own.slice(0, choices ? 1 : 2);
  const where = [...head.subtitle, head.progress && `${head.progress.label}${head.progress.value === undefined ? "" : ` ${Math.round(head.progress.value)}%`}`].filter(Boolean).join(" \u00b7 ");
  return { title: said(head.title || item?.title || item?.subject || item?.person?.name) || "A card", where, lines, more: choices || null, face: kitFace(kit) };
}

const openedWords = (card: OpenedCard): CondensedWords => ("map" in card ? cardWords(card.map) : kitWords(card.kit));

async function shownWords({ title, cards }: Shown): Promise<CondensedWords> {
  await gatherShown(cards);
  const words = cards.map(openedWords);
  const first = words[0]!;
  if (words.length === 1) return first;
  if (first.title === title) return { ...first, more: counted(cards.length, "card") };
  return { title, lines: words.slice(0, 2).map((one) => ({ who: one.title, text: one.lines[0]?.text ?? one.where ?? "", marks: one.lines[0]?.marks })), more: counted(cards.length, "card"), face: words.find((one) => one.face)?.face };
}

async function connectWords({ platform, account, opening }: ConnectStart): Promise<Preview> {
  const view = await readConnect(platform, account);
  const settling = Boolean(view.browser || view.step || (opening && Date.now() < opening));
  const text = view.browser ? useWords[browserUse(view.browser)] : settling ? `Opening ${view.label}'s page\u2026` : whyWords(view);
  return { settling, live: Boolean(view.browser), words: { title: view.browser ? liveTitle(view) : view.label, where: standingLine(view), lines: [{ text }], face: appFace(view.platform) } };
}

export async function settleConnect({ platform, account }: ConnectStart): Promise<void> {
  const view = await readConnect(platform, account);
  if (view.account && !view.step && view.browser?.signIn === "signedIn") await api(CONNECT_FINISH_PATH, { method: "POST", body: { platform, account: view.account } });
}

async function screenWords(asked: string): Promise<CondensedWords> {
  const [platform = "", kind = ""] = asked.split("/");
  const { screens } = await api<{ screens: NotificationScreen[] }>(`/api/notifications/screens?platform=${platform}`);
  const screen = screens.find((one) => one.kind.action === kind) ?? screens[Number(kind) || 0];
  const about = `${labelOf(platform)} notifications`;
  if (!screen?.example) return { title: about, where: screen?.kind.label ?? null, lines: [{ text: "Nothing new here yet." }], face: appFace(platform) };
  const { example } = screen;
  const { title } = noticeOffer(screen, example).about;
  const name = title.slice(0, Math.max(0, title.length - screen.kind.label.length - 2)) || "Someone";
  const { room } = screen;
  return { title: name, where: room ? `${screen.kind.label} in ${roomTitle(room)}` : screen.kind.label, group: Boolean(room), age: ageText(example.at), lines: [screen.said || screen.target ? sentLine((screen.said ?? screen.target)!, about) : { text: said(example.said?.text ?? example.target?.text) || about }], more: screen.count > 1 ? `${counted(screen.count, "notification")} like this` : null, face: faceOf(platform, name, example.people[0]?.pictureUrl) };
}

async function mapWords({ find }: MapStart): Promise<CondensedWords> {
  const { items } = await api<MapAnswer>("/api/map");
  return { title: "log Map", where: find ? `Looking for \u201c${find}\u201d` : null, lines: [{ text: items.length ? `Everything log remembers, on one map: ${counted(items.length, "thing")} to look through.` : "Nothing stored yet." }] };
}

async function appsWords(): Promise<CondensedWords> {
  const { counts } = await api<{ counts: Record<string, number> }>("/api/waiting").catch(() => ({ counts: {} as Record<string, number> }));
  const waiting = Object.entries(counts).filter(([, count]) => count > 0).sort(([, left], [, right]) => right - left);
  const all = waiting.reduce((sum, [, count]) => sum + count, 0);
  const text = waiting.length ? waiting.slice(0, mostApps).map(([platform, count]) => `${count} on ${labelOf(platform)}`).join(" \u00b7 ") : "Nobody is waiting on you.";
  return { title: "Your apps", where: all ? `${counted(all, "chat")} waiting on you` : null, lines: [{ text }] };
}

const settled = async (words: Promise<CondensedWords>): Promise<Preview> => ({ words: await words, settling: false });

async function aroundWords(start: MapStart): Promise<CondensedWords> {
  const { cards } = await loadAround(start.person ? { person: start.person } : { chatId: start.chatId! });
  if (!cards.length) throw new Error("log has nothing stored for this yet.");
  return cardWords(cards[0]!);
}

export function previewOf(start: MapStart): Promise<Preview> {
  if (start.connect) return connectWords(start.connect);
  if (start.shown?.cards.length) return settled(shownWords(start.shown));
  if (start.map) return settled(mapWords(start));
  if (start.person || start.chatId) return settled(aroundWords(start));
  return settled(start.screen ? screenWords(start.screen) : appsWords());
}
