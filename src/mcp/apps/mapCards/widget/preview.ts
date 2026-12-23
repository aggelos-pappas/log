import { api } from "../../../../memory/map/app/api.ts";
import { noticeOffer, offerOf } from "../../../../memory/map/app/asks/offers.ts";
import { gatherShown, loadAround } from "../../../../memory/map/app/cards/index.ts";
import { imageUrl } from "../../../../memory/map/app/cards/imageUrl.ts";
import { ageText } from "../../../../memory/map/app/cards/talk.ts";
import { readConnect } from "../../../../memory/map/app/connect/index.ts";
import { standingLine, whyWords } from "../../../../memory/map/app/connect/words.ts";
import { PLATFORM_BRANDS } from "../../../../memory/map/app/platformBrands.ts";
import { firstLetter } from "../../../../memory/map/app/words/codes.ts";
import { plainWords } from "../../../../memory/map/app/words/plain.ts";
import type { MapStart, OpenedCard, Shown } from "../../../../memory/map/app/apiTypes.ts";
import type { ChatSent, MapCard } from "../../../../memory/map/app/cards/types.ts";
import { CONNECT_FINISH_PATH } from "../../../../memory/map/app/connect/types.ts";
import type { ConnectStart } from "../../../../memory/map/app/connect/types.ts";
import type { MapAnswer } from "../../../../memory/map/app/mapView/types.ts";
import type { NotificationScreen } from "../../../../memory/map/app/screens/types.ts";
import type { KitCard, KitPart } from "../../kitCards/types.ts";
import type { CondensedBadge, CondensedFace, CondensedLine, CondensedWords } from "../../widgetKit/condensed/types.ts";

export interface Preview {
  words: CondensedWords;
  settling: boolean;
}

const youSaid = "You";
const mostApps = 3;
const sentWords: Readonly<Record<Exclude<ChatSent, "text">, string>> = { post: "Sent a post", picture: "Sent a picture", video: "Sent a video", gif: "Sent a GIF", voiceNote: "Sent a voice note", file: "Sent a file" };
const brandOf = (platform: string) => PLATFORM_BRANDS.find((one) => one.platform === platform);
const labelOf = (platform: string): string => brandOf(platform)?.label ?? platform;
const said = (text: string | null | undefined): string => plainWords(text ?? "").replace(/\s+/g, " ").trim();
const unmarked = (markdown: string): string => said(markdown.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/^\s{0,3}(?:#{1,6}|>|[-*+])\s+/gm, "").replace(/(\*\*|__|\*|`)(.+?)\1/g, "$2"));
const counted = (count: number, one: string, many = `${one}s`): string => `${count.toLocaleString("en")} ${count === 1 ? one : many}`;

function appIcon(platform: string): CondensedBadge | null {
  const brand = brandOf(platform);
  return brand ? { background: brand.background, viewBox: brand.icon.viewBox, path: brand.icon.path } : null;
}

const appFace = (platform: string): CondensedFace | null => (appIcon(platform) ? { app: appIcon(platform) } : null);
const faceOf = (platform: string, name: string, picture: string | null | undefined, square = false): CondensedFace => ({ letter: firstLetter(name), picture: picture ? imageUrl(picture) : null, square, badge: appIcon(platform) });

function cardWords(card: MapCard): CondensedWords {
  const { platform } = card;
  switch (card.type) {
    case "chatMessage": {
      const text = card.sent === "text" ? said(card.text) : sentWords[card.sent];
      return { title: card.sender.name, where: [card.server?.name, card.where].filter(Boolean).join(" \u00b7 "), age: ageText(card.at), lines: [{ text }], face: faceOf(platform, card.sender.name, card.sender.pictureUrl) };
    }
    case "talk": {
      const lines = card.lines.slice(-2).map((line): CondensedLine => ({ who: line.mine ? youSaid : line.who === card.title ? null : line.who, text: said(line.text) || (line.imageUrl ? sentWords.picture : "Sent something") }));
      const name = card.server?.name ?? card.title.replace(/^You(?: and|,) /, "");
      return { title: card.title, where: card.server?.name ?? null, age: ageText(card.at), lines, face: faceOf(platform, name, card.server ? card.server.iconUrl : card.pictureUrl, Boolean(card.server)) };
    }
    case "personContext": {
      const { name, handle, pictureUrl } = card.person;
      const lines = card.said ? [{ text: said(card.said.text) }] : card.facts.slice(0, 2).map((fact) => ({ who: fact.label, text: said(fact.value) }));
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
  if (lead?.kind === "app") return appFace(lead.platform);
  if (lead?.kind === "picture") return { picture: imageUrl(lead.src), square: true };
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
  return { title, lines: words.slice(0, 2).map((one) => ({ who: one.title, text: one.lines[0]?.text ?? one.where ?? "" })), more: counted(cards.length, "card"), face: words.find((one) => one.face)?.face };
}

async function connectWords({ platform, account }: ConnectStart): Promise<Preview> {
  const view = await readConnect(platform, account);
  const settling = Boolean(view.browser || view.step);
  const text = settling ? "The sign-in page is open. Press to carry on there." : whyWords(view);
  return { settling, words: { title: view.label, where: standingLine(view), lines: [{ text }], face: appFace(view.platform) } };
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
  return { title: name, where: screen.kind.label, age: ageText(example.at), lines: [{ text: said(example.said?.text ?? example.target?.text) || about }], more: screen.count > 1 ? `${counted(screen.count, "notification")} like this` : null, face: faceOf(platform, name, example.people[0]?.pictureUrl) };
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
