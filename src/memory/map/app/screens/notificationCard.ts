import { PLATFORM_BRANDS } from "../platformBrands.ts";
import { groupFaces, groupLine } from "../cards/groupFace.ts";
import { drawSent } from "../elements/index.ts";
import { postSoon } from "../elements/link/index.ts";
import { gatherLinks } from "../elements/gather.ts";
import { linksIn, linksOf, statusIdOf } from "../elements/plan.ts";
import { roomTitle, unsent } from "../cards/sentTypes.ts";
import type { CardSent } from "../cards/sentTypes.ts";
import { attachMiniProfile, attachPeopleList } from "../cards/miniProfile.ts";
import type { CardPerson } from "../cards/types.ts";
import { wearFace } from "../cards/wearFace.ts";
import { gatherNames, sayWords } from "../words/index.ts";
import type { ContentPart } from "../../../../media/content/types.ts";
import type { LogNotification, NotificationAction, NotificationMedia, NotificationPerson } from "../../../../inbox/notifications/types.ts";
import type { Platform } from "../../../../cli/runner/helpers/platforms.ts";
import type { NotificationScreen, ScreenContext, ScreenTurn } from "./types.ts";

export const notificationCardCss = `.glassCard{position:relative;display:flex;flex-direction:column;width:380px;box-sizing:border-box;padding:24px 26px;border-radius:28px;color:var(--ink);font-family:"Satoshi",sans-serif;pointer-events:auto}
.glassCard[data-buttons]{padding-bottom:12px}
.glassHead{display:flex;align-items:center;gap:14px;min-height:46px}
.glassHeadWords{flex:1;min-width:0}
.glassFace{position:relative;flex:none;width:var(--face);height:var(--face);border-radius:50%;background:var(--pictureFill) center/cover no-repeat;display:grid;place-items:center;font-size:calc(var(--face)*.4);font-weight:700;color:var(--pictureInk)}
.glassMark{position:relative;flex:none;width:46px;height:46px}
.glassApp{position:relative;flex:none;width:46px;height:46px;border-radius:12px;background:var(--brand)!important;display:grid;place-items:center;box-shadow:0 2px 6px rgba(13,42,76,.22)}
.glassApp svg{width:58%;height:58%;fill:#fff}
.glassMark .glassApp{position:absolute;right:-4px;bottom:-3px;width:20px;height:20px;border-radius:6px}
.glassTitle{font-size:18px;line-height:23px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.glassTitle[data-strong]{font-weight:700;font-size:17px}
.glassSub{font-size:14px;line-height:19px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.glassWhen{align-self:flex-start;flex:none;margin-top:3px;font-size:13px;line-height:18px;font-weight:500}
.glassTick{width:15px;height:15px;margin-left:4px;vertical-align:-2px;fill:#1D9BF0}
.glassFaces{display:flex;margin-top:14px}
.glassFaces .glassFace+.glassFace{margin-left:-7px}
.glassQuote{display:flex;align-items:center;gap:9px;margin-top:16px}
.glassBubble{position:relative;flex:1;min-width:0;padding:11px 15px 12px;border-radius:20px;font-size:14.5px;line-height:20px;font-weight:500;overflow-wrap:anywhere}
.glassClamp{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:var(--lines,5);overflow:hidden}
.glassWell{position:relative;margin-top:14px;padding:14px 15px;border-radius:20px;overflow:hidden}
.glassWell>.xEmbed,.glassBubble .xEmbed,.glassBubble .linkEmbed,.glassSheet .xEmbed,.glassSheet .linkEmbed{margin-top:0}
.glassCard .xPostText{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:6;overflow:hidden;font-size:14.5px;line-height:20px}
.glassCard .xPostFoot:empty{display:none}
.glassRows{display:flex;flex-direction:column;gap:9px;margin-top:16px}
.glassLine{position:relative;min-width:0;padding:11px 15px 12px;border-radius:20px}
.glassLine .glassFactLabel{font-weight:700}
.glassLineText{margin-top:3px;font-size:14.5px;line-height:20px;font-weight:500;overflow-wrap:anywhere}
.glassLineText+.glassLineText{margin-top:7px}
.glassFacts+.glassRows{margin-top:9px}
.glassText{margin-top:14px;font-size:14.5px;line-height:20px;font-weight:500;overflow-wrap:anywhere}
.glassFacts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-top:16px}
.glassFact{position:relative;min-width:0;padding:12px 15px 13px;border-radius:20px}
.glassFactLabel{display:flex;align-items:center;gap:7px;font-size:13.5px;line-height:18px;font-weight:500}
.glassFactLabel .glassApp{width:18px;height:18px;border-radius:5px}
.glassFactValue{margin-top:4px;font-size:16px;line-height:21px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.glassFactValue[data-large]{font-size:20px;line-height:22px}
.glassFactNote{font-size:12.5px;line-height:17px;font-weight:500}
.glassFiles{margin-top:14px}
.glassTurns{display:flex;flex-direction:column;gap:9px;margin-top:16px}
.glassSheet{position:relative;align-self:flex-start;box-sizing:border-box;width:max-content;min-width:46%;max-width:88%;padding:10px 15px 12px;border-radius:20px}
.glassSheet[data-mine]{align-self:flex-end}
.glassWho{display:flex;align-items:center;gap:7px;font-size:13px;line-height:20px;font-weight:500}
.glassSaid{margin-top:2px;font-size:15.5px;line-height:21px;font-weight:500;overflow-wrap:anywhere}
.glassRail{display:flex;flex-direction:column;margin-top:14px}
.glassRailTurn{position:relative;display:grid;grid-template-columns:26px minmax(0,1fr);column-gap:10px;padding-bottom:12px}
.glassRailTurn:last-child{padding-bottom:0}
.glassRailTurn:not(:last-child)::before{content:"";position:absolute;left:12.5px;top:30px;bottom:2px;width:1px;background:var(--wellRing)}
.glassSubject{margin-top:16px;font-size:18px;line-height:23px;font-weight:700;overflow-wrap:anywhere}
.glassButtons{display:flex;gap:10px;margin:18px -15px 0}
.glassButton{position:relative;flex:1;min-width:0;display:grid;place-items:center;height:50px;padding:0 18px;box-sizing:border-box;border-radius:999px;font-size:16px;line-height:20px;font-weight:500;color:var(--ink);text-decoration:none;white-space:nowrap;cursor:pointer}
.glassButton:focus-visible{outline:2px solid #3291FF;outline-offset:3px}`;

const tickPath = "M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81c-.66-1.31-1.91-2.19-3.34-2.19s-2.67.88-3.33 2.19c-1.4-.46-2.91-.2-3.92.81s-1.26 2.52-.8 3.91c-1.31.67-2.2 1.91-2.2 3.34s.89 2.67 2.2 3.34c-.46 1.39-.21 2.9.8 3.91s2.52 1.26 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.68-.88 3.34-2.19c1.39.45 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34zm-11.71 4.2L6.8 12.46l1.41-1.42 2.26 2.26 4.8-5.23 1.47 1.36-6.2 6.77z";
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const countText = (count: number): string => (count < 10_000 ? count.toLocaleString("en") : compact.format(count));
const monthDay = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });
const pendingWords: Readonly<Record<string, string>> = { stored: "Nothing stored yet", dropped: "It arrives, but log doesn't keep it", recordedOnly: "Seen in a recording, not built yet", noEvidence: "Nothing recorded yet" };

export function whenText(at: string | null, now = Date.now()): string {
  if (!at) return "";
  const minutes = Math.floor(Math.max(0, now - Date.parse(at)) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h ago`;
  return monthDay.format(Date.parse(at));
}

function part(className: string, text = "", tag = "div"): HTMLElement {
  return Object.assign(document.createElement(tag), { className, textContent: text });
}

function icon(className: string, viewBox: string, path: string): SVGSVGElement {
  const element = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const shape = document.createElementNS("http://www.w3.org/2000/svg", "path");
  element.setAttribute("viewBox", viewBox);
  element.setAttribute("aria-hidden", "true");
  if (className) element.setAttribute("class", className);
  shape.setAttribute("d", path);
  element.append(shape);
  return element;
}

const brandOf = (platform: string) => PLATFORM_BRANDS.find((one) => one.platform === platform)!;
const nameOf = (person: NotificationPerson | undefined): string => person?.name ?? (person?.handle ? `@${person.handle.replace(/^@/, "")}` : "Someone");
const pictureOf = (person: NotificationPerson | undefined): string | null => (person?.pictureHash ? `/api/avatar/${person.pictureHash}` : (person?.pictureUrl ?? null));
const cardPerson = (person: NotificationPerson): CardPerson => ({ name: person.name, handle: person.handle, pictureUrl: pictureOf(person), verified: person.verified, followers: person.followers, followsYou: person.followsYou });

export function appTile(platform: string): HTMLElement {
  const brand = brandOf(platform);
  const tile = part("glassApp");
  tile.style.setProperty("--brand", brand.background);
  tile.append(icon("", brand.icon.viewBox, brand.icon.path));
  return tile;
}

function face(name: string, url: string | null, size: number): HTMLElement {
  const element = part("glassFace");
  element.style.setProperty("--face", `${size}px`);
  return wearFace(element, name, url);
}

function marked(name: string, url: string | null, platform: string): HTMLElement {
  const mark = part("glassMark");
  mark.append(face(name, url, 46), appTile(platform));
  return mark;
}

interface Head {
  lead: HTMLElement;
  title: (Node | string)[];
  sub: string[];
  strong?: boolean;
  when?: string;
  under?: HTMLElement;
}

function headOf({ lead, title, sub, strong, when, under }: Head): HTMLElement {
  const head = part("glassHead");
  const words = part("glassHeadWords");
  const titleElement = part("glassTitle");
  titleElement.append(...title);
  if (strong) titleElement.dataset.strong = "";
  words.append(titleElement, under ?? part("glassSub", sub.filter(Boolean).join(strong ? " · " : " • ")));
  head.append(lead, words);
  if (when) head.append(part("glassWhen", when));
  return head;
}

let drawing = "";

function clamped(text: string, lines: number): HTMLElement {
  const element = sayWords(part("glassClamp"), text, drawing);
  element.style.setProperty("--lines", String(lines));
  return element;
}

const mediaKinds: Readonly<Record<string, ContentPart["kind"]>> = { image: "picture", photo: "picture", gif: "gif", animated_gif: "gif", video: "video" };

const shown = ({ url }: NotificationMedia): boolean => url.startsWith("https://") || url.startsWith("/api/");
const partOf = ({ type, url }: NotificationMedia): ContentPart => ({ kind: mediaKinds[type] ?? "picture", pictureUrl: url }) as ContentPart;
const sentFrom = (text: string, media: readonly NotificationMedia[] = []): CardSent => ({ ...unsent(text), parts: media.filter(shown).map(partOf) });

function quote(who: { name: string; url: string | null }, sent: CardSent, lines = 5): HTMLElement {
  const row = part("glassQuote");
  const bubble = part("glassBubble");
  bubble.append(sentWith(sent, lines));
  row.append(face(who.name, who.url, 25), bubble);
  return row;
}

const sentWith = (sent: CardSent, lines: number): HTMLElement => drawSent(sent, { words: (text) => clamped(text, lines) });

function postIdOf(thing: LogNotification["said"]): string | null {
  return statusIdOf(thing?.url) ?? /(\d{8,})$/.exec(thing?.ref ?? "")?.[1] ?? null;
}

function postWell(thing: LogNotification["said"]): HTMLElement | null {
  const id = postIdOf(thing);
  const well = part("glassWell");
  const media = (thing?.media ?? []).map(({ type, url, width, height }) => ({ type, url, width, height }));
  const embed = postSoon(id, media, () => (thing?.text ? clamped(thing.text, 5) : null));
  if (!embed) return null;
  well.append(embed);
  return well;
}

export async function gatherScreen(screen: NotificationScreen): Promise<void> {
  const one = screen.example;
  const { platform, context, turns } = screen;
  const said = [one?.said?.text, one?.target?.text, context?.said?.text, ...(context?.facts ?? []).map((fact) => fact.value), ...turns.map((turn) => turn.text), screen.said?.text, screen.target?.text];
  const names = gatherNames(said.map((text) => ({ platform, text })));
  await gatherLinks({
    postIds: one?.platform === "twitter" ? [postIdOf(one.said), postIdOf(one.target)] : [],
    texts: [one?.platform === "gmail" ? null : one?.said?.text, ...(screen.context?.said ? linksOf(screen.context.said) : []), ...(one?.platform === "gmail" ? [] : [...screen.turns, screen.said, screen.target]).flatMap((sent) => (sent ? linksOf(sent) : []))],
  });
  await names;
}

interface CardLine {
  title: string;
  texts: string[];
}

function linesOf(lines: CardLine[]): HTMLElement {
  const list = part("glassRows");
  const joined = new Map<string, string[]>();
  for (const { title, texts } of lines) joined.set(title, [...(joined.get(title) ?? []), ...texts]);
  for (const [title, texts] of joined) {
    const box = part("glassLine");
    box.append(part("glassFactLabel", title));
    for (const text of texts) {
      const words = clamped(text, 2);
      words.classList.add("glassLineText");
      box.append(words);
    }
    list.append(box);
  }
  return list;
}

interface CardButton {
  label: string;
  href: string;
  primary?: boolean;
}

function cardOf(kind: string, platform: string, parts: (HTMLElement | null)[], buttons: CardButton[] = []): HTMLElement {
  const card = part("glassCard", "", "article");
  card.dataset.card = kind;
  card.dataset.platform = platform;
  card.append(...parts.filter((one): one is HTMLElement => Boolean(one)));
  if (buttons.length) {
    card.dataset.buttons = "";
    const row = part("glassButtons");
    for (const { label, href, primary } of buttons) {
      const button = part("glassButton", label, "a") as HTMLAnchorElement;
      Object.assign(button, { href, target: "_blank", rel: "noopener noreferrer", draggable: false });
      if (primary) button.dataset.tone = "primary";
      row.append(button);
    }
    card.append(row);
  }
  return card;
}

const actionWords: Readonly<Record<NotificationAction, string>> = {
  reply: "replied to your",
  quote: "quoted your",
  mention: "mentioned you",
  message: "sent you a message",
  like: "liked your",
  reaction: "reacted to a",
  repost: "reposted your",
  follow: "followed you",
  call: "a call started",
  newPost: "posted",
  addedToList: "added you to a list",
  other: "did something X doesn't name",
};

function said(one: LogNotification): string {
  const words = actionWords[one.action];
  return / (?:your|a)$/.test(words) ? `${words} ${one.platform === "twitter" ? "post" : "message"}` : words;
}

const bareLink = /^https?:\/\/(?:www\.)?([^\s/]+)(\/\S*)?$/;

function bodyText(text: string | null | undefined, platform: string): string {
  const given = (text ?? "").trim();
  if (platform !== "twitter") return given;
  const body = given.replace(/^(?:@\w+\s+)+/, "");
  return body.replace(/\s*https:\/\/t\.co\/\w+$/, "").trim();
}

function shownText(text: string | null | undefined, platform: string): string {
  const given = bodyText(text, platform);
  const link = bareLink.exec(given);
  if (link) return /^(?:x|twitter)\.com$/.test(link[1]!) && link[2]?.includes("/status/") ? (/^\/(?!i\/)(\w+)\//.exec(link[2]) ? `Shared a post by @${link[2].split("/")[1]}` : "Shared a post from X") : `Shared a link to ${link[1]}`;
  return given;
}

function peopleTitle(one: LogNotification): (Node | string)[] {
  const platform = one.platform as Platform;
  const [first, second] = one.people;
  if (!first) return [one.place?.name ?? "A chat"];
  const name = part("", nameOf(first), "span");
  attachMiniProfile(name, cardPerson(first), platform, { underline: true });
  const title: (Node | string)[] = [name];
  if (first.verified) title.push(icon("glassTick", "0 0 24 24", tickPath));
  if (one.people.length === 2) title.push(` and ${nameOf(second)}`);
  if (one.people.length > 2) {
    const more = part("", `${one.people.length - 1} others`, "span");
    attachPeopleList(more, one.people.map(cardPerson), platform, one.id);
    title.push(" and ", more);
  }
  return title;
}

function facesRow(one: LogNotification): HTMLElement | null {
  if (one.people.length < 3) return null;
  const row = part("glassFaces");
  for (const person of one.people.slice(0, 9)) {
    const element = face(nameOf(person), pictureOf(person), 30);
    attachMiniProfile(element, cardPerson(person), one.platform as Platform);
    row.append(element);
  }
  return row;
}

function placeText(one: LogNotification): string {
  if (!one.place || one.place.kind === "dm" || !one.people.length) return "";
  return one.place.name ? `in ${one.place.kind === "channel" ? `#${one.place.name.replace(/^#/, "")}` : one.place.name}` : "in a group";
}

function openButton(screen: NotificationScreen, one: LogNotification, primary = false): CardButton[] {
  if (!screen.link) return [];
  const profile = one.platform === "twitter" && !one.place && !one.said?.url && !one.target?.url;
  return [{ label: one.place ? "Open the chat" : profile ? "Open their profile" : "Open the post", href: screen.link, primary }];
}

function sheet(turn: ScreenTurn): HTMLElement {
  const bubble = part("glassSheet");
  if (turn.mine) bubble.dataset.mine = "";
  const who = part("glassWho");
  who.append(face(turn.who, turn.pictureUrl, 20), turn.who);
  bubble.append(who, sentWith(turn, 4));
  return bubble;
}

function railTurn(turn: ScreenTurn): HTMLElement {
  const row = part("glassRailTurn");
  const words = part("");
  words.append(part("glassSub", turn.who), sentWith(turn, 4));
  row.append(face(turn.who, turn.pictureUrl, 26), words);
  return row;
}

function chatCard(screen: NotificationScreen, one: LogNotification): HTMLElement {
  const label = brandOf(one.platform).label;
  const when = whenText(one.at);
  const { room } = screen;
  if (room) {
    const rail = part("glassRail");
    rail.append(...screen.turns.map(railTurn));
    return cardOf("thread", one.platform, [headOf({ lead: room.kind === "group" ? groupFaces(room, one.platform, 46) : appTile(one.platform), title: [room.name], sub: [], strong: true, under: groupLine(room, room.server ?? ""), when }), rail]);
  }
  const turns = part("glassTurns");
  turns.append(...screen.turns.map(sheet));
  const person = one.people[0];
  return cardOf("conversation", one.platform, [headOf({ lead: marked(nameOf(person), pictureOf(person), one.platform), title: peopleTitle(one), sub: [label, when], strong: true }), turns]);
}

function emailCard(screen: NotificationScreen, one: LogNotification): HTMLElement {
  const person = one.people[0];
  const body = (one.said?.text ?? "").replace(/\s+/g, " ").trim();
  return cardOf("email", one.platform, [
    headOf({ lead: marked(nameOf(person), pictureOf(person), one.platform), title: [nameOf(person)], sub: ["Gmail"], strong: true, when: whenText(one.at) }),
    Object.assign(clamped(one.place?.name ?? "No subject", 3), { className: "glassSubject glassClamp" }),
    body ? Object.assign(clamped(body, 5), { className: "glassText glassClamp" }) : null,
    screen.said?.parts.length ? Object.assign(drawSent({ ...screen.said, text: "" }, { words: (text) => clamped(text, 5) }), { className: "sent glassFiles" }) : null,
  ], openButton(screen, one));
}

export function renderNotification(screen: NotificationScreen, one: LogNotification): HTMLElement {
  drawing = one.platform;
  if (one.platform === "gmail") return emailCard(screen, one);
  if (one.action === "message" && screen.turns.length) return chatCard(screen, one);
  const person = one.people[0];
  const name = nameOf(person);
  const picture = pictureOf(person);
  const lead = person ? marked(name, picture, one.platform) : appTile(one.platform);
  const head = headOf({ lead, title: peopleTitle(one), sub: [brandOf(one.platform).label, said(one), whenText(one.at)] });
  const own = bodyText(one.said?.text, one.platform);
  const target = shownText(one.target?.text, one.platform);
  const onX = one.platform === "twitter";
  const theirPost = onX && !own && one.said ? postWell(one.said) : null;
  const yourPost = onX && !theirPost ? postWell(one.target) : null;
  const main = own || (one.said?.media.length || yourPost ? "" : bodyText(one.target?.text, one.platform));
  const media = one.said ? one.said.media : yourPost ? [] : (one.target?.media ?? []);
  const rang = one.action === "call" && !one.said ? { ...unsent(""), parts: [{ kind: "call", change: "started" } satisfies ContentPart] } : null;
  const sent = (one.said ? screen.said : screen.target) ?? rang ?? (main || media.some(shown) ? sentFrom(main, media) : null);
  const saidPart = !theirPost && sent ? quote({ name, url: picture }, sent) : null;
  const where = screen.room ? roomTitle(screen.room) : placeText(one);
  const rows = own && target && !yourPost ? [{ title: "You", texts: [target.replace(/\s+/g, " ")] }] : [];
  if (where) rows.push({ title: "Where", texts: [where.replace(/^in /, "")] });
  return cardOf(one.action, one.platform, [head, facesRow(one), saidPart, theirPost ?? yourPost, rows.length ? linesOf(rows) : null], one.action === "follow" || one.action === "addedToList" ? [] : openButton(screen, one));
}

function factBox(label: string, value: string, note = "", platform?: string): HTMLElement {
  const box = part("glassFact");
  const heading = part("glassFactLabel");
  if (platform) heading.append(appTile(platform));
  heading.append(label);
  const shown = part("glassFactValue", value);
  if (platform) shown.dataset.large = "";
  box.append(heading, shown);
  if (note) box.append(part("glassFactNote", note));
  return box;
}

export function renderScreenContext(context: ScreenContext, chatLink: string | null): HTMLElement {
  const { person, talked, platform } = context;
  drawing = platform;
  const label = brandOf(platform).label;
  const total = talked ? talked.theirs + talked.ours : 0;
  const name = part("", person.name, "span");
  attachMiniProfile(name, { name: person.name, handle: person.handle, pictureUrl: person.pictureUrl, verified: null, followers: null, followsYou: null }, platform, { underline: true });
  const facts = part("glassFacts");
  if (total) facts.append(factBox("Messages", `${countText(talked!.theirs)} from them`, `${countText(talked!.ours)} from you`));
  if (talked?.lastAt) facts.append(factBox("Last talked", whenText(talked.lastAt), "", platform));
  const rows = context.facts.map((fact) => ({ title: fact.label, texts: [fact.value] }));
  if (/·|follows/.test(context.did)) rows.unshift({ title: "What they did", texts: [context.did] });
  if (context.rooms.length) rows.push({ title: "You are both in", texts: [context.rooms.map((room) => (room.server ? `${room.server} #${room.name}` : room.name)).join(", ")] });
  return cardOf("person", platform, [
    headOf({ lead: marked(person.name, person.pictureUrl, platform), title: person.waitingOnYou ? [name, " is waiting on you"] : [name], sub: [label, total ? `${total.toLocaleString("en")} message${total === 1 ? "" : "s"}` : person.handle ? `@${person.handle.replace(/^@/, "")}` : "no messages yet"] }),
    context.said ? quote({ name: person.name, url: person.pictureUrl }, context.said, 4) : null,
    facts.childElementCount ? facts : null,
    rows.length ? linesOf(rows) : null,
  ], chatLink ? [{ label: "Open the chat", href: chatLink, primary: true }] : platform === "twitter" && person.handle ? [{ label: "Open their profile", href: `https://x.com/${person.handle.replace(/^@/, "")}`, primary: true }] : []);
}

export function renderPending(screen: NotificationScreen): HTMLElement {
  const { kind, platform } = screen;
  return cardOf("pending", platform, [
    headOf({ lead: appTile(platform), title: [kind.label], sub: [brandOf(platform).label] }),
    quote({ name: brandOf(platform).label, url: null }, unsent(kind.about)),
    linesOf([{ title: pendingWords[kind.state], texts: [] }, ...(kind.upstream ? [{ title: "Comes from", texts: [kind.upstream] }] : [])]),
  ]);
}
