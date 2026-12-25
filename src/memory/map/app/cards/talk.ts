import { PLATFORM_BRANDS } from "../platformBrands.ts";
import { sayWords } from "../words/index.ts";
import { wearFace } from "./wearFace.ts";
import { groupFaces, groupLine } from "./groupFace.ts";
import { drawSent } from "../elements/index.ts";
import type { CardRow, RowsCard, TalkCard, TalkLine } from "./types.ts";

export const talkCss = `.talkCard,.rowsCard{position:relative;display:flex;flex-direction:column;gap:12px;width:460px;box-sizing:border-box;padding:16px 18px 18px 16px;border-radius:28px;color:var(--ink);font-family:"Satoshi",sans-serif;pointer-events:auto}
.talkCard .chatPicture[data-server]{border-radius:14px}
.talkServer{font-size:13px;font-weight:700;line-height:17px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.talkLines{display:flex;flex-direction:column;gap:7px}
.talkLine{display:grid;grid-template-columns:28px minmax(0,1fr);column-gap:9px;align-items:start;max-width:92%;align-self:flex-start}
.talkLine[data-mine]{grid-template-columns:minmax(0,1fr);align-self:flex-end}
.talkLine[data-more] .personSpeakerPicture{visibility:hidden}
.talkBubble{min-width:0;padding:8px 13px 9px;border-radius:17px 17px 17px 6px;background:var(--well);box-shadow:inset 0 0 0 .75px var(--wellRing)}
.talkLine[data-mine] .talkBubble{border-radius:17px 17px 6px 17px}
.talkWho{display:block;font-size:12px;font-weight:700;line-height:16px}
.talkWords{font-size:14.5px;font-weight:500;line-height:20px;white-space:pre-wrap;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden}
.rowsTitle{padding:0 3px;font-size:16px;font-weight:700;line-height:21px}
.rowsList{display:flex;flex-direction:column;gap:8px}
.rowsRow{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:10px;align-items:center;padding:9px 13px 10px;border-radius:14px;background:var(--well);box-shadow:inset 0 0 0 .75px var(--wellRing)}
.rowsRow[data-pictured]{grid-template-columns:40px minmax(0,1fr) auto}
.rowsRow[data-person]{cursor:pointer}
.rowsRow .chatAvatar,.rowsRow .chatPicture{width:36px;height:36px}
.rowsRow .chatPicture{font-size:15px}
.rowsRow .chatBadge{width:16px;height:16px;border-radius:5px}
.rowsRow .chatBadge svg{width:10px;height:10px}
.rowsLabel{display:block;font-size:12px;font-weight:700;line-height:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rowsRow[data-pictured] .rowsLabel{font-size:14.5px;line-height:19px}
.rowsText{font-size:14px;font-weight:500;line-height:19px;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.rowsRow[data-pictured] .rowsText{font-size:12.5px;line-height:16px;-webkit-line-clamp:1}
.rowsWhen{align-self:start;font-size:12px;font-weight:500;line-height:16px}`;

const sameTalkMs = 7 * 60 * 1000;

export function part(tag: string, className: string, text?: string): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

export function ageText(at: string | null, now = Date.now()): string {
  if (!at) return "";
  const seconds = Math.max(0, Math.round((now - Date.parse(at)) / 1000));
  if (seconds < 60) return "now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(Date.parse(at));
}

export function badgedPicture(platform: string, url: string | null, name: string, server = false): HTMLElement {
  const avatar = part("div", "chatAvatar");
  const picture = wearFace(part("div", "chatPicture"), name, url);
  if (server) picture.dataset.server = "";
  avatar.append(picture);
  const brand = PLATFORM_BRANDS.find((one) => one.platform === platform);
  if (!brand) return avatar;
  const badge = part("div", "chatBadge");
  badge.style.setProperty("--brand", brand.background);
  badge.innerHTML = `<svg viewBox="${brand.icon.viewBox}" aria-hidden="true"><path d="${brand.icon.path}"/></svg>`;
  avatar.append(badge);
  return avatar;
}

function lineOf(line: TalkLine, before: TalkLine | undefined, platform: string): HTMLElement {
  const follows = before !== undefined && before.who === line.who && before.mine === line.mine && Date.parse(line.at ?? "") - Date.parse(before.at ?? "") < sameTalkMs;
  const row = part("div", "talkLine");
  const bubble = part("div", "talkBubble");
  if (line.mine) row.dataset.mine = "";
  else {
    const picture = wearFace(part("div", "personSpeakerPicture"), line.who, line.pictureUrl);
    if (line.person) picture.dataset.person = line.person;
    row.append(picture);
    if (follows) row.dataset.more = "";
    else {
      const who = part("span", "talkWho", line.who);
      if (line.person) who.dataset.person = line.person;
      bubble.append(who);
    }
  }
  bubble.append(drawSent(line, { words: (text) => sayWords(part("div", "talkWords"), text, platform) }));
  row.append(bubble);
  return row;
}

export function renderTalk(card: TalkCard): HTMLElement {
  const element = part("article", "talkCard");
  element.dataset.card = card.type;
  element.dataset.platform = card.platform;
  if (card.room) element.dataset.room = card.room.kind;
  const head = part("div", "personHead");
  const words = part("div", "");
  if (card.server) words.append(part("div", "talkServer", card.server.name));
  words.append(part("div", "personName", card.title));
  if (card.room) words.append(groupLine(card.room, card.about ?? ""));
  else if (card.about) words.append(part("div", "personHow", card.about));
  head.append(card.room && !card.server ? groupFaces(card.room, card.platform) : badgedPicture(card.platform, card.server ? card.server.iconUrl : card.pictureUrl, card.server?.name ?? card.title.replace(/^You(?: and|,) /, ""), Boolean(card.server)), words, part("span", "chatAge", ageText(card.at)));
  const lines = part("div", "talkLines");
  lines.append(...card.lines.map((line, index) => lineOf(line, card.lines[index - 1], card.platform)));
  element.append(head, lines);
  return element;
}

function rowOf(row: CardRow, look: RowsCard["look"]): HTMLElement {
  const element = part("div", "rowsRow");
  const words = part("div", "");
  words.append(part("span", "rowsLabel", row.label));
  if (row.text) words.append(sayWords(part("div", "rowsText"), row.text, row.platform));
  if (look === "people") {
    element.dataset.pictured = "";
    element.append(badgedPicture(row.platform, row.pictureUrl, row.label.replace(/^@/, "")));
  }
  element.append(words);
  if (row.person) element.dataset.person = row.person;
  if (row.at) element.append(part("span", "rowsWhen", ageText(row.at)));
  return element;
}

export function renderRows(card: RowsCard): HTMLElement {
  const element = part("article", "rowsCard");
  element.dataset.card = card.type;
  element.dataset.platform = card.platform;
  const list = part("div", "rowsList");
  list.append(...card.rows.map((row) => rowOf(row, card.look)));
  element.append(part("div", "rowsTitle", card.title), list);
  return element;
}
