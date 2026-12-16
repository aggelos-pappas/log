import { PLATFORM_BRANDS } from "../platformBrands.ts";
import { loadXPost } from "./xEmbed.ts";
import { firstLink, linkEmbed } from "./linkEmbed.ts";
import { cssUrl, imageUrl } from "./imageUrl.ts";
import { whenWanted } from "./lazy.ts";
import { underlineOnHover } from "./miniProfile.ts";
import type { ChatMessageCard, ChatSent } from "./types.ts";

export const chatMessageCss = `.chatCard{position:relative;display:grid;grid-template-columns:48px minmax(0,1fr) auto;column-gap:14px;align-items:center;width:460px;box-sizing:border-box;padding:14px 18px 14px 16px;border-radius:28px;color:#fff;font-family:"Satoshi",sans-serif;pointer-events:auto}
.chatAvatar{position:relative;width:48px;height:48px}
.chatPicture{position:relative;width:48px;height:48px;border-radius:50%;background:rgba(255,255,255,.14) center/cover no-repeat;display:grid;place-items:center;font-size:19px;font-weight:700;color:rgba(255,255,255,.8)}
.chatBadge{position:absolute!important;right:-4px;bottom:-3px;width:20px;height:20px;border-radius:6px;background:var(--brand)!important;display:grid;place-items:center;box-shadow:0 0 0 2px rgba(18,18,22,.9)}
.chatBadge svg{width:12px;height:12px;fill:#fff}
.chatWords{min-width:0}
.chatTop{display:flex;align-items:baseline;gap:10px}
.chatName{flex:1;min-width:0;font-size:16px;font-weight:700;line-height:21px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.chatAge{flex:none;font-size:14px;font-weight:500;color:rgba(235,235,245,.55)}
.chatWhere{font-size:15px;font-weight:700;line-height:20px;color:rgba(255,255,255,.92);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.chatText{font-size:15px;font-weight:500;line-height:20px;color:rgba(255,255,255,.82);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.chatThumb{position:relative;width:48px;height:48px;border-radius:10px;background:rgba(255,255,255,.08) center/cover no-repeat;box-shadow:inset 0 0 0 .75px rgba(255,255,255,.14)}
.chatThumb[hidden]{display:none}`;

const sentWords: Record<Exclude<ChatSent, "text">, string> = {
  post: "Sent a post",
  picture: "Sent a picture",
  video: "Sent a video",
  gif: "Sent a GIF",
  voiceNote: "Sent a voice note",
  file: "Sent a file",
};

function ageText(at: string | null, now = Date.now()): string {
  if (!at) return "";
  const seconds = Math.max(0, Math.round((now - Date.parse(at)) / 1000));
  if (seconds < 60) return "now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(Date.parse(at));
}

function part(tag: string, className: string, text?: string): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function showImage(target: HTMLElement, url: string): void {
  const probe = new Image();
  probe.onload = () => {
    target.style.backgroundImage = cssUrl(url);
    target.hidden = false;
  };
  probe.src = imageUrl(url);
}

export function renderChatMessage(card: ChatMessageCard): HTMLElement {
  const element = document.createElement("article");
  element.className = "chatCard";
  element.dataset.card = card.type;
  element.dataset.platform = card.platform;

  const avatar = part("div", "chatAvatar");
  const picture = part("div", "chatPicture", card.sender.pictureUrl ? "" : card.sender.name.slice(0, 1).toUpperCase());
  if (card.sender.pictureUrl) {
    const url = card.sender.pictureUrl;
    const probe = new Image();
    probe.onload = () => {
      picture.textContent = "";
      picture.style.backgroundImage = cssUrl(url);
    };
    probe.onerror = () => {
      picture.textContent = card.sender.name.slice(0, 1).toUpperCase();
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
  if (card.where) {
    const whereEl = part("div", "chatWhere", card.where);
    underlineOnHover(whereEl);
    words.append(whereEl);
  }
  words.append(part("div", "chatText", card.sent === "text" ? card.text : sentWords[card.sent]));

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
  if (href) element.append(linkEmbed(href));
  return element;
}
