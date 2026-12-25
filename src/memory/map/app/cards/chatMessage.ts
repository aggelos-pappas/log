import { PLATFORM_BRANDS } from "../platformBrands.ts";
import { loadXPost } from "./xEmbed.ts";
import { firstLink, linkNow } from "./embeds.ts";
import { linkEmbed } from "./linkEmbed.ts";
import { cssUrl, imageUrl } from "./imageUrl.ts";
import { whenWanted } from "./lazy.ts";
import { underlineOnHover } from "./miniProfile.ts";
import { ageText, part } from "./talk.ts";
import { firstLetter } from "../words/codes.ts";
import { sayWords } from "../words/index.ts";
import type { CardServer, ChatMessageCard, ChatSent } from "./types.ts";

export const chatMessageCss = `.chatCard{position:relative;display:grid;grid-template-columns:48px minmax(0,1fr) auto;column-gap:14px;align-items:center;width:460px;box-sizing:border-box;padding:14px 18px 14px 16px;border-radius:28px;color:var(--ink);font-family:"Satoshi",sans-serif;pointer-events:auto}
.chatAvatar{position:relative;width:48px;height:48px}
.chatPicture{position:relative;width:48px;height:48px;border-radius:50%;background:var(--pictureFill) center/cover no-repeat;display:grid;place-items:center;font-size:19px;font-weight:700;color:var(--pictureInk)}
.chatBadge{position:absolute!important;right:-4px;bottom:-3px;width:20px;height:20px;border-radius:6px;background:var(--brand)!important;display:grid;place-items:center;box-shadow:0 2px 6px rgba(13,42,76,.28)}
.chatBadge svg{width:12px;height:12px;fill:#fff}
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
.chatThumb{position:relative;width:48px;height:48px;border-radius:10px;background:var(--well) center/cover no-repeat;box-shadow:inset 0 0 0 .75px var(--wellRing)}
.chatThumb[hidden]{display:none}
.chatCard>.cardAsk{grid-column:1/-1;margin-top:9px}`;

const sentWords: Record<Exclude<ChatSent, "text">, string> = {
  post: "Sent a post",
  picture: "Sent a picture",
  video: "Sent a video",
  gif: "Sent a GIF",
  voiceNote: "Sent a voice note",
  file: "Sent a file",
};

function showImage(target: HTMLElement, url: string): void {
  const probe = new Image();
  probe.onload = () => {
    target.style.backgroundImage = cssUrl(url);
    target.hidden = false;
  };
  probe.src = imageUrl(url);
}

function serverLine(server: CardServer, where: string | null): HTMLElement {
  const line = part("div", "chatServer");
  const icon = part("div", "chatServerIcon", server.iconUrl ? "" : firstLetter(server.name));
  if (server.iconUrl) icon.style.backgroundImage = cssUrl(server.iconUrl);
  line.append(icon, part("span", "chatServerName", server.name));
  if (where) line.append(part("span", "chatChannel", where));
  return line;
}

export function renderChatMessage(card: ChatMessageCard): HTMLElement {
  const element = document.createElement("article");
  element.className = "chatCard";
  element.dataset.card = card.type;
  element.dataset.platform = card.platform;

  const avatar = part("div", "chatAvatar");
  const picture = part("div", "chatPicture", card.sender.pictureUrl ? "" : firstLetter(card.sender.name));
  if (card.sender.pictureUrl) {
    const url = card.sender.pictureUrl;
    const probe = new Image();
    probe.onload = () => {
      picture.textContent = "";
      picture.style.backgroundImage = cssUrl(url);
    };
    probe.onerror = () => {
      picture.textContent = firstLetter(card.sender.name);
    };
    probe.src = imageUrl(url);
  }
  avatar.append(picture);
  const brand = PLATFORM_BRANDS.find((one) => one.platform === card.platform);
  if (brand) {
    const badge = part("div", "chatBadge");
    badge.style.setProperty("--brand", brand.background);
    badge.innerHTML = `<svg viewBox="${brand.icon.viewBox}" aria-hidden="true"><path d="${brand.icon.path}"/></svg>`;
    avatar.append(badge);
  }

  const words = part("div", "chatWords");
  const top = part("div", "chatTop");
  const nameEl = part("span", "chatName", card.sender.name);
  underlineOnHover(nameEl);
  top.append(nameEl, part("span", "chatAge", ageText(card.at)));
  words.append(top);
  if (card.server) words.append(serverLine(card.server, card.where));
  else if (card.where) words.append(part("div", "chatWhere", card.where));
  words.append(card.sent === "text" ? sayWords(part("div", "chatText"), card.text, card.platform) : part("div", "chatText", sentWords[card.sent]));

  const thumb = part("div", "chatThumb");
  thumb.hidden = true;
  if (card.thumbnailUrl) {
    thumb.style.backgroundImage = cssUrl(card.thumbnailUrl);
    thumb.hidden = false;
  }
  whenWanted(thumb, () => {
    if (card.thumbnailUrl) return;
    if (card.postId) {
      loadXPost(card.postId)
        .then((post) => {
          const url = post?.media[0]?.url ?? post?.author.pictureUrl;
          if (url) showImage(thumb, url);
        })
        .catch(() => undefined);
    }
  });

  element.append(avatar, words, thumb);
  const href = card.sent === "text" && !card.postId ? firstLink(card.text) : null;
  const preview = linkNow(href);
  if (preview) element.append(linkEmbed(preview));
  return element;
}
