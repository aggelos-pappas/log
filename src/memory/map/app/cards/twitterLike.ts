import type { CardPerson, TwitterLikeCard } from "./types.ts";
import { xEmbed, xEmbedCss, xEmbedReady } from "./xEmbed.ts";
import { firstLink, linkEmbed } from "./linkEmbed.ts";
import { attachMiniProfile, attachPeopleList } from "./miniProfile.ts";
import { cssUrl } from "./imageUrl.ts";

export const likePink = "#F91880";
const verifiedBlue = "#1D9BF0";
const mutedInk = "#71767B";

const heartPath = "M20.884 13.19c-1.351 2.48-4.001 5.12-8.379 7.67l-.503.3-.504-.3c-4.379-2.55-7.029-5.19-8.382-7.67-1.36-2.5-1.41-4.86-.514-6.67.887-1.79 2.647-2.91 4.601-3.01 1.651-.09 3.368.56 4.798 2.01 1.429-1.45 3.146-2.1 4.796-2.01 1.954.1 3.714 1.22 4.601 3.01.896 1.81.846 4.17-.514 6.67z";
const verifiedPath = "M20.396 11c-.018-.646-.215-1.275-.57-1.816-.354-.54-.852-.972-1.438-1.246.223-.607.27-1.264.14-1.897-.131-.634-.437-1.218-.882-1.687-.47-.445-1.053-.75-1.687-.882-.633-.13-1.29-.083-1.897.14-.273-.587-.704-1.086-1.245-1.44S11.647 1.62 11 1.604c-.646.017-1.273.213-1.813.568s-.969.854-1.24 1.44c-.608-.223-1.267-.272-1.902-.14-.635.13-1.22.436-1.69.882-.445.47-.749 1.055-.878 1.688-.13.633-.08 1.29.144 1.896-.587.274-1.087.705-1.443 1.245-.356.54-.555 1.17-.574 1.817.02.647.218 1.276.574 1.817.356.54.856.972 1.443 1.245-.224.606-.274 1.263-.144 1.896.13.634.433 1.218.877 1.688.47.443 1.054.747 1.687.878.633.132 1.29.084 1.897-.136.274.586.705 1.084 1.246 1.439.54.354 1.17.551 1.816.569.647-.016 1.276-.213 1.817-.567s.972-.854 1.245-1.44c.604.239 1.266.296 1.903.164.636-.132 1.22-.447 1.68-.907.46-.46.776-1.044.908-1.681s.075-1.299-.165-1.903c.586-.274 1.084-.705 1.439-1.246.354-.54.551-1.17.569-1.816zM9.662 14.85l-3.429-3.428 1.293-1.302 2.072 2.072 4.4-4.794 1.347 1.246z";
const playPath = "M8 5v14l11-7z";

export const twitterLikeCss = `.likeCard{position:relative;display:grid;grid-template-columns:40px minmax(0,1fr);column-gap:12px;width:460px;box-sizing:border-box;padding:18px 22px 18px 18px;border-radius:28px;color:#E7E9EA;font-family:"Satoshi",sans-serif;pointer-events:auto}
.likeCard:has(.likeMedia){grid-template-columns:40px minmax(0,1fr) 104px;width:560px}
.likeHeart{grid-row:1;grid-column:1;justify-self:end;width:32px;height:32px;fill:${likePink}}
.likePictures{grid-row:1;grid-column:2;display:flex;gap:6px;min-width:0;overflow:hidden}
.likePicture{position:relative;flex:none;width:32px;height:32px;border-radius:50%;background:rgba(255,255,255,.12) center/cover no-repeat}
.likeLine{grid-row:2;grid-column:2;margin-top:10px;font-size:16px;line-height:21px;font-weight:500;color:${mutedInk};overflow-wrap:anywhere}
.likeName{font-weight:700;color:#E7E9EA;text-decoration:none}
.likeVerified{display:inline-block;width:18px;height:18px;margin:0 2px 0 3px;vertical-align:-3px;fill:${verifiedBlue}}
.likeAction{color:#E7E9EA}
.likePost{grid-row:3;grid-column:2;margin-top:3px;font-size:15px;line-height:20px;font-weight:500;color:${mutedInk};text-decoration:none;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.likeMedia{grid-row:1 / span 3;grid-column:3;align-self:center;justify-self:end;position:relative;width:104px;height:104px;border-radius:14px;overflow:hidden;background:rgba(255,255,255,.08) center/cover no-repeat;box-shadow:inset 0 0 0 .75px rgba(255,255,255,.14)}
.likePlay{position:absolute;inset:0;margin:auto;width:34px;height:34px;border-radius:50%;background:rgba(0,0,0,.55);display:grid;place-items:center}
.likePlay svg{width:18px;height:18px;fill:#fff}
${xEmbedCss}`;

const monthDay = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });

function whenText(at: string | null, now = Date.now()): string {
  if (!at) return "";
  const time = Date.parse(at);
  const seconds = Math.max(0, Math.round((now - time) / 1000));
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  return monthDay.format(time);
}

function shownText(text: string, isReply: boolean): string {
  return (isReply ? text.replace(/^(?:@\w+\s+)+/, "") : text).trim();
}

function svg(className: string, path: string): SVGSVGElement {
  const element = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  element.setAttribute("viewBox", "0 0 24 24");
  element.setAttribute("class", className);
  element.setAttribute("aria-hidden", "true");
  const shape = document.createElementNS("http://www.w3.org/2000/svg", "path");
  shape.setAttribute("d", path);
  element.append(shape);
  return element;
}

function span(className: string, text: string): HTMLSpanElement {
  const element = document.createElement("span");
  element.className = className;
  element.textContent = text;
  return element;
}

function link(element: HTMLElement, href: string | null): void {
  if (!(element instanceof HTMLAnchorElement) || !href) return;
  element.href = href;
  element.target = "_blank";
  element.rel = "noreferrer";
}

const shownPictures = 8;

function pictureOf(person: CardPerson): HTMLElement {
  const picture = document.createElement(person.handle ? "a" : "div") as HTMLElement;
  picture.className = "likePicture";
  picture.title = person.name ?? person.handle ?? "";
  if (person.pictureUrl) picture.style.backgroundImage = cssUrl(person.pictureUrl);
  link(picture, person.handle ? `https://x.com/${encodeURIComponent(person.handle)}` : null);
  attachMiniProfile(picture, person, "twitter");
  return picture;
}

function nameOf(person: CardPerson): HTMLElement[] {
  const name = document.createElement(person.handle ? "a" : "span") as HTMLElement;
  name.className = "likeName";
  name.textContent = person.name ?? person.handle ?? "Someone";
  link(name, person.handle ? `https://x.com/${encodeURIComponent(person.handle)}` : null);
  attachMiniProfile(name, person, "twitter", { underline: true });
  return person.verified ? [name, svg("likeVerified", verifiedPath) as unknown as HTMLElement] : [name];
}

function whoLine(people: CardPerson[], key: string): Node[] {
  if (people.length === 1) return nameOf(people[0]);
  if (people.length === 2) return [...nameOf(people[0]), document.createTextNode(" and "), ...nameOf(people[1])];
  const others = people.length - 1;
  const more = span("likeAction likeMore", `${others} others`);
  attachPeopleList(more, people, "twitter", key);
  return [...nameOf(people[0]), document.createTextNode(" and "), more];
}

export function renderTwitterLike(card: TwitterLikeCard): HTMLElement {
  const element = document.createElement("article");
  element.className = "likeCard";
  element.dataset.card = card.type;

  const pictures = document.createElement("div");
  pictures.className = "likePictures";
  pictures.append(...card.people.slice(0, shownPictures).map(pictureOf));

  const line = document.createElement("div");
  line.className = "likeLine";
  line.append(...whoLine(card.people, card.id), span("likeAction", ` liked your ${card.post.isReply ? "reply" : "post"}`));
  const when = whenText(card.at);
  if (when) line.append(document.createTextNode(` · ${when}`));

  element.append(svg("likeHeart", heartPath), pictures, line);

  const embedded = !card.post.isReply && Boolean(card.post.id);
  const text = card.post.text ? shownText(card.post.text, card.post.isReply) : "";
  let post: HTMLElement | null = null;
  if (text) {
    post = document.createElement(card.post.url ? "a" : "div") as HTMLElement;
    post.className = "likePost";
    post.textContent = text;
    link(post, card.post.url);
    element.append(post);
  }
  if (embedded && card.embed) {
    element.dataset.embed = "x";
    post?.remove();
    element.append(xEmbedReady(card.embed));
  } else if (embedded && card.embed === undefined) {
    element.dataset.embed = "x";
    element.append(xEmbed(card.post.id!, post, { text, media: card.post.media }));
  }

  const media = card.post.media[0];
  if (media && !embedded) {
    const thumb = document.createElement(card.post.url ? "a" : "div") as HTMLElement;
    thumb.className = "likeMedia";
    thumb.style.backgroundImage = cssUrl(media.url);
    link(thumb, card.post.url);
    if (media.type === "video" || media.type === "animated_gif") {
      const play = document.createElement("div");
      play.className = "likePlay";
      play.append(svg("", playPath));
      thumb.append(play);
    }
    element.append(thumb);
  }
  const href = embedded ? null : firstLink(text);
  if (href) element.append(linkEmbed(href));
  return element;
}
