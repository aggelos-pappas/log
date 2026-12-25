import { PLATFORM_BRANDS } from "../platformBrands.ts";
import { groupFaces, groupLine } from "./groupFace.ts";
import { drawSent } from "../elements/index.ts";
import { underlineOnHover } from "./miniProfile.ts";
import { ageText, part } from "./talk.ts";
import { wearFace } from "./wearFace.ts";
import { sayWords } from "../words/index.ts";
import type { CardServer, ChatMessageCard } from "./types.ts";

export const chatMessageCss = `.chatCard{position:relative;display:grid;grid-template-columns:48px minmax(0,1fr);column-gap:14px;align-items:start;width:460px;box-sizing:border-box;padding:14px 18px 14px 16px;border-radius:28px;color:var(--ink);font-family:"Satoshi",sans-serif;pointer-events:auto}
.chatAvatar{position:relative;width:48px;height:48px}
.chatPicture{position:relative;width:48px;height:48px;border-radius:50%;background:var(--pictureFill) center/cover no-repeat;display:grid;place-items:center;font-size:19px;font-weight:700;color:var(--pictureInk)}
.chatWords{min-width:0}
.chatTop{display:flex;align-items:baseline;gap:10px}
.chatName{flex:1;min-width:0;font-size:16px;font-weight:700;line-height:21px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.chatAge{flex:none;font-size:14px;font-weight:500;color:var(--ink)}
.chatWhere{font-size:15px;font-weight:700;line-height:20px;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.chatServer{display:flex;align-items:center;gap:7px;min-width:0;margin:1px 0 2px;font-size:14px;line-height:20px}
.chatServerIcon{position:relative;flex:none;width:20px;height:20px;border-radius:6px;background:var(--pictureFill) center/cover no-repeat;display:grid;place-items:center;font-size:11px;font-weight:700;color:var(--pictureInk)}
.chatServerName{flex:0 1 auto;min-width:0;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.chatChannel{flex:0 1 auto;min-width:40px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.chatText{font-size:15px;font-weight:500;line-height:20px;color:var(--ink);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.chatCard .sent{margin-top:2px}
.chatFrom{font-size:13px;font-weight:700;line-height:18px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.chatCard>.cardAsk{grid-column:1/-1;margin-top:9px}`;

function serverLine(server: CardServer, where: string | null): HTMLElement {
  const line = part("div", "chatServer");
  const icon = wearFace(part("div", "chatServerIcon"), server.name, server.iconUrl);
  line.append(icon, part("span", "chatServerName", server.name));
  if (where) line.append(part("span", "chatChannel", where));
  return line;
}

function senderFace(card: ChatMessageCard): HTMLElement {
  if (card.room && !card.server) return groupFaces(card.room, card.platform);
  const avatar = part("div", "chatAvatar");
  avatar.append(wearFace(part("div", "chatPicture"), card.sender.name, card.sender.pictureUrl));
  const brand = PLATFORM_BRANDS.find((one) => one.platform === card.platform);
  if (!brand) return avatar;
  const badge = part("div", "chatBadge");
  badge.style.setProperty("--brand", brand.background);
  badge.innerHTML = `<svg viewBox="${brand.icon.viewBox}" aria-hidden="true"><path d="${brand.icon.path}"/></svg>`;
  avatar.append(badge);
  return avatar;
}

export function renderChatMessage(card: ChatMessageCard): HTMLElement {
  const element = document.createElement("article");
  element.className = "chatCard";
  element.dataset.card = card.type;
  element.dataset.platform = card.platform;
  const group = card.server ? null : card.room;
  if (card.room) element.dataset.room = card.room.kind;

  const words = part("div", "chatWords");
  const top = part("div", "chatTop");
  const name = part("span", "chatName", group ? group.name : card.sender.name);
  underlineOnHover(name);
  top.append(name, part("span", "chatAge", ageText(card.at)));
  words.append(top);
  if (card.server) words.append(serverLine(card.server, card.room?.name ?? card.where));
  else if (group) words.append(groupLine(group), part("div", "chatFrom", card.sender.name));
  else if (card.where) words.append(part("div", "chatWhere", card.where));
  words.append(drawSent(card, { words: (text) => sayWords(part("div", "chatText"), text, card.platform) }));

  element.append(senderFace(card), words);
  return element;
}
