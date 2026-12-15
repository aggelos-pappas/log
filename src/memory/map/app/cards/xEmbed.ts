import type { CardMedia, XPost } from "./types.ts";
import { cssUrl } from "./imageUrl.ts";
import { whenWanted } from "./lazy.ts";

const verifiedPath = "M20.396 11c-.018-.646-.215-1.275-.57-1.816-.354-.54-.852-.972-1.438-1.246.223-.607.27-1.264.14-1.897-.131-.634-.437-1.218-.882-1.687-.47-.445-1.053-.75-1.687-.882-.633-.13-1.29-.083-1.897.14-.273-.587-.704-1.086-1.245-1.44S11.647 1.62 11 1.604c-.646.017-1.273.213-1.813.568s-.969.854-1.24 1.44c-.608-.223-1.267-.272-1.902-.14-.635.13-1.22.436-1.69.882-.445.47-.749 1.055-.878 1.688-.13.633-.08 1.29.144 1.896-.587.274-1.087.705-1.443 1.245-.356.54-.555 1.17-.574 1.817.02.647.218 1.276.574 1.817.356.54.856.972 1.443 1.245-.224.606-.274 1.263-.144 1.896.13.634.433 1.218.877 1.688.47.443 1.054.747 1.687.878.633.132 1.29.084 1.897-.136.274.586.705 1.084 1.246 1.439.54.354 1.17.551 1.816.569.647-.016 1.276-.213 1.817-.567s.972-.854 1.245-1.44c.604.239 1.266.296 1.903.164.636-.132 1.22-.447 1.68-.907.46-.46.776-1.044.908-1.681s.075-1.299-.165-1.903c.586-.274 1.084-.705 1.439-1.246.354-.54.551-1.17.569-1.816zM9.662 14.85l-3.429-3.428 1.293-1.302 2.072 2.072 4.4-4.794 1.347 1.246z";
const heartPath = "M16.697 5.5c-1.222-.06-2.679.51-3.89 2.16l-.805 1.09-.806-1.09C9.984 6.01 8.526 5.44 7.304 5.5c-1.243.07-2.349.78-2.91 1.91-.552 1.12-.633 2.78.479 4.82 1.074 1.97 3.257 4.27 7.129 6.61 3.87-2.34 6.052-4.64 7.126-6.61 1.111-2.04 1.03-3.7.477-4.82-.561-1.13-1.666-1.84-2.908-1.91zm4.187 7.69c-1.351 2.48-4.001 5.12-8.379 7.67l-.503.3-.504-.3c-4.379-2.55-7.029-5.19-8.382-7.67-1.36-2.5-1.41-4.86-.514-6.67.887-1.79 2.647-2.91 4.601-3.01 1.651-.09 3.368.56 4.798 2.01 1.429-1.45 3.146-2.1 4.796-2.01 1.954.1 3.714 1.22 4.601 3.01.896 1.81.846 4.17-.514 6.67z";
const replyPath = "M1.751 10c0-4.42 3.584-8 8.005-8h4.366c4.49 0 8.129 3.64 8.129 8.13 0 2.96-1.607 5.68-4.196 7.11l-8.054 4.46v-3.69h-.067c-4.49.1-8.183-3.51-8.183-8.01zm8.005-6c-3.317 0-6.005 2.69-6.005 6 0 3.37 2.77 6.08 6.138 6.01l.351-.01h1.761v2.3l5.087-2.81c1.951-1.08 3.163-3.13 3.163-5.36 0-3.39-2.744-6.13-6.129-6.13H9.756z";
const playPath = "M8 5v14l11-7z";

export const xEmbedCss = `.xEmbed{grid-column:2 / -1;margin-top:12px;min-width:0}
.xEmbed[data-state="failed"]{display:none}
.xSkeletonBar{display:block;height:12px;border-radius:6px;background:rgba(255,255,255,.08)}
.xSkeletonPicture{flex:none;width:36px;height:36px;border-radius:50%;background:rgba(255,255,255,.08)}
.xSkeletonWho{display:flex;flex-direction:column;gap:7px}
.xSkeletonMedia{height:160px;margin-top:12px;border-radius:16px;background:rgba(255,255,255,.06)}
.xSkeletonRow{display:flex;gap:8px;margin-top:12px;overflow:hidden}
.xSkeletonRow .xSkeletonMedia{flex:none;margin-top:0;border-radius:12px}
.xPost{position:relative;display:block;padding:0;border-radius:0;background:none;box-shadow:none;color:#E7E9EA;text-decoration:none;font-family:"Satoshi",sans-serif}
.xPost .xPost{margin-top:12px;padding:12px 14px;border-radius:16px;background:rgba(255,255,255,.04);box-shadow:inset 0 0 0 .75px rgba(255,255,255,.12)}
.xPostHead{display:flex;align-items:center;gap:10px;min-width:0}
.xPostPicture{position:relative;flex:none;width:36px;height:36px;border-radius:50%;background:rgba(255,255,255,.12) center/cover no-repeat}
.xPost .xPost .xPostPicture{width:22px;height:22px}
.xPostWho{min-width:0;display:flex;flex-direction:column;line-height:19px}
.xPost .xPost .xPostWho{flex-direction:row;gap:5px;align-items:center}
.xPostName{font-size:15px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.xPostVerified{width:16px;height:16px;margin-left:3px;vertical-align:-3px;fill:#1D9BF0}
.xPostHandle{font-size:14px;font-weight:500;color:#71767B;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.xPostText{margin-top:10px;font-size:15px;font-weight:500;line-height:21px;white-space:pre-wrap;overflow-wrap:anywhere}
.xPostMedia{display:grid;margin-top:12px;border-radius:16px;overflow:hidden;box-shadow:inset 0 0 0 .75px rgba(255,255,255,.12)}
.xPostMedium{position:relative;height:160px;background:rgba(255,255,255,.06) center/cover no-repeat}
.xCarousel{margin-top:12px}
.xCarouselTrack{position:relative;display:flex;gap:8px;margin-right:-22px;padding-right:22px;scroll-padding-left:40px;scroll-padding-right:22px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;cursor:grab;touch-action:pan-x pan-y pinch-zoom;user-select:none}
.xCarouselTrack::-webkit-scrollbar{display:none}
.xCarouselTrack{--fade:0px;-webkit-mask-image:linear-gradient(to right,transparent 0,#000 var(--fade));mask-image:linear-gradient(to right,transparent 0,#000 var(--fade))}
.xCarouselTrack[data-dragging]{cursor:grabbing}
.xCarouselTrack[data-dragging],.xCarouselTrack[data-gliding]{scroll-snap-type:none}
.xCarouselTrack .xPostMedium{flex:none;scroll-snap-align:start;border-radius:12px;box-shadow:inset 0 0 0 .75px rgba(255,255,255,.12);pointer-events:none}
.xCarouselDots{display:flex;justify-content:center;align-items:center;gap:6px;margin-top:10px;height:8px}
.xCarouselDot{width:8px;height:8px;padding:0;border:0;border-radius:4px;background:rgba(255,255,255,.28);cursor:pointer;transition:width .35s cubic-bezier(.34,1.56,.64,1),background .2s ease}
.xCarouselDot[aria-current="true"]{width:22px;background:#E7E9EA}
.xPostPlay{position:absolute;inset:0;margin:auto;width:36px;height:36px;border-radius:50%;background:rgba(0,0,0,.55);display:grid;place-items:center}
.xPostPlay svg{width:20px;height:20px;fill:#fff}
.xPostFoot{display:flex;align-items:center;gap:18px;margin-top:12px;font-size:13px;font-weight:500;color:#71767B}
.xPostFoot span{display:inline-flex;align-items:center;gap:6px}
.xPostFoot svg{width:17px;height:17px;fill:currentColor}`;

const monthDayYear = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" });
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

function icon(className: string, path: string): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  if (className) svg.setAttribute("class", className);
  const shape = document.createElementNS("http://www.w3.org/2000/svg", "path");
  shape.setAttribute("d", path);
  svg.append(shape);
  return svg;
}

function part(tag: string, className: string, text?: string): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function mediumOf(item: CardMedia): HTMLElement {
  const medium = part("div", "xPostMedium");
  medium.style.backgroundImage = cssUrl(item.url);
  if (item.type === "video" || item.type === "animated_gif") {
    const play = part("div", "xPostPlay");
    play.append(icon("", playPath));
    medium.append(play);
  }
  return medium;
}

const carouselInset = 40;
const glideSpring = { stiffness: 260, damping: 30 };


function carousel(media: CardMedia[]): HTMLElement {
  const root = part("div", "xCarousel");
  const track = part("div", "xCarouselTrack");
  const slides = media.map((item) => {
    const medium = mediumOf(item);
    const ratio = item.width && item.height ? Math.min(1.8, Math.max(0.6, item.width / item.height)) : 1;
    medium.style.width = `${Math.round(160 * ratio)}px`;
    return medium;
  });
  track.append(...slides);
  const dots = part("div", "xCarouselDots");
  const buttons = media.map((_, at) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "xCarouselDot";
    dot.setAttribute("aria-label", `Show item ${at + 1} of ${media.length}`);
    dot.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      show(at);
    });
    return dot;
  });
  dots.append(...buttons);
  root.append(track, dots);

  const current = () => {
    if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 2) return slides.length - 1;
    let nearest = 0;
    slides.forEach((slide, at) => {
      if (Math.abs(slide.offsetLeft - carouselInset - track.scrollLeft) < Math.abs(slides[nearest].offsetLeft - carouselInset - track.scrollLeft)) nearest = at;
    });
    return nearest;
  };
  const mark = () => {
    const at = current();
    buttons.forEach((dot, index) => dot.setAttribute("aria-current", String(index === at)));
    track.style.setProperty("--fade", `${Math.min(carouselInset, Math.max(0, track.scrollLeft))}px`);
  };
  const maxLeft = () => Math.max(0, track.scrollWidth - track.clientWidth);
  const leftOf = (at: number) => Math.min(maxLeft(), Math.max(0, slides[Math.max(0, Math.min(slides.length - 1, at))].offsetLeft - carouselInset));
  const nearestTo = (left: number) => {
    let nearest = 0;
    slides.forEach((_, at) => {
      if (Math.abs(leftOf(at) - left) < Math.abs(leftOf(nearest) - left)) nearest = at;
    });
    return nearest;
  };
  let glide = 0;
  let position = 0;
  let speed = 0;
  const stopGlide = () => {
    cancelAnimationFrame(glide);
    glide = 0;
    delete track.dataset.gliding;
  };
  const glideTo = (target: number, startSpeed: number) => {
    stopGlide();
    position = track.scrollLeft;
    speed = startSpeed;
    track.dataset.gliding = "";
    let last = performance.now();
    const step = (now: number) => {
      const seconds = Math.min(0.032, (now - last) / 1000);
      last = now;
      speed += (-glideSpring.stiffness * (position - target) - glideSpring.damping * speed) * seconds;
      position += speed * seconds;
      track.scrollLeft = position;
      if (Math.abs(position - target) < 0.5 && Math.abs(speed) < 8) {
        track.scrollLeft = target;
        stopGlide();
        return;
      }
      glide = requestAnimationFrame(step);
    };
    glide = requestAnimationFrame(step);
  };
  const show = (at: number) => glideTo(leftOf(at), 0);
  track.addEventListener("scroll", mark, { passive: true });
  mark();

  let start: { x: number; left: number; id: number; lastX: number; lastAt: number; velocity: number } | null = null;
  let moved = false;
  track.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse") return;
    stopGlide();
    start = { x: event.clientX, left: track.scrollLeft, id: event.pointerId, lastX: event.clientX, lastAt: event.timeStamp, velocity: 0 };
    moved = false;
  });
  track.addEventListener("pointermove", (event) => {
    if (!start || event.pointerId !== start.id) return;
    const shift = event.clientX - start.x;
    if (!moved && Math.abs(shift) > 4) {
      moved = true;
      track.dataset.dragging = "";
      try {
        track.setPointerCapture(start.id);
      } catch {
        start.id = event.pointerId;
      }
    }
    if (!moved) return;
    const elapsed = Math.max(1, event.timeStamp - start.lastAt);
    start.velocity = start.velocity * 0.6 + (-(event.clientX - start.lastX) / elapsed) * 1000 * 0.4;
    start.lastX = event.clientX;
    start.lastAt = event.timeStamp;
    track.scrollLeft = start.left - shift;
  });
  const finish = (event: PointerEvent) => {
    if (!start || event.pointerId !== start.id) return;
    const velocity = event.timeStamp - start.lastAt > 80 ? 0 : start.velocity;
    start = null;
    if (!moved) return;
    delete track.dataset.dragging;
    const thrown = nearestTo(track.scrollLeft + velocity * 0.18);
    const from = nearestTo(track.scrollLeft);
    glideTo(leftOf(Math.max(from - 1, Math.min(from + 1, thrown))), velocity);
  };
  track.addEventListener("dragstart", (event) => event.preventDefault());
  track.addEventListener("pointerup", finish);
  track.addEventListener("pointercancel", finish);
  track.addEventListener("click", (event) => {
    if (moved) {
      event.preventDefault();
      event.stopPropagation();
      moved = false;
    }
  }, true);
  return root;
}

function mediaBlock(media: CardMedia[]): HTMLElement {
  if (media.length > 1) return carousel(media);
  const single = part("div", "xPostMedia");
  single.append(mediumOf(media[0]));
  return single;
}

function renderPost(post: XPost, nested: boolean): HTMLElement {
  const root = document.createElement(nested ? "div" : "a");
  root.className = "xPost";
  if (root instanceof HTMLAnchorElement) {
    root.href = `https://x.com/${encodeURIComponent(post.author.handle ?? "i")}/status/${post.id}`;
    root.target = "_blank";
    root.rel = "noreferrer";
  }

  const head = part("div", "xPostHead");
  const picture = part("div", "xPostPicture");
  if (post.author.pictureUrl) picture.style.backgroundImage = cssUrl(post.author.pictureUrl);
  const who = part("div", "xPostWho");
  const name = part("span", "xPostName", post.author.name ?? post.author.handle ?? "");
  if (post.author.verified) name.append(icon("xPostVerified", verifiedPath));
  who.append(name);
  if (post.author.handle) who.append(part("span", "xPostHandle", `@${post.author.handle}`));
  head.append(picture, who);
  root.append(head);

  if (post.text) root.append(part("div", "xPostText", post.text));
  if (post.media.length) root.append(mediaBlock(post.media));
  if (post.quoted) root.append(renderPost(post.quoted, true));

  if (!nested) {
    const foot = part("div", "xPostFoot");
    if (post.likes !== null) {
      const likes = part("span", "");
      likes.append(icon("", heartPath), document.createTextNode(compact.format(post.likes)));
      foot.append(likes);
    }
    if (post.replies !== null) {
      const replies = part("span", "");
      replies.append(icon("", replyPath), document.createTextNode(compact.format(post.replies)));
      foot.append(replies);
    }
    if (post.at) foot.append(part("span", "", monthDayYear.format(Date.parse(post.at))));
    root.append(foot);
  }
  return root;
}

export async function loadXPost(postId: string): Promise<XPost | null> {
  const answer = await fetch(`/api/x/post?id=${encodeURIComponent(postId)}`);
  const body = (await answer.json()) as { post?: XPost | null; error?: string };
  if (!answer.ok) throw new Error(body.error ?? `post failed (${answer.status})`);
  return body.post ?? null;
}

export interface EmbedHint {
  text: string | null;
  media: CardMedia[];
}

function bar(width: number): HTMLElement {
  const element = part("span", "xSkeletonBar");
  element.style.width = `${width}px`;
  return element;
}

function skeletonOf(hint: EmbedHint | undefined): HTMLElement {
  const root = part("div", "xPost");
  const head = part("div", "xPostHead");
  const who = part("div", "xSkeletonWho");
  who.append(bar(110), bar(76));
  head.append(part("div", "xSkeletonPicture"), who);
  root.append(head);
  if (hint?.text) root.append(part("div", "xPostText", hint.text));
  else {
    const lines = part("div", "xPostText");
    lines.append(bar(300), document.createElement("br"), bar(220));
    root.append(lines);
  }
  const media = hint?.media ?? [];
  if (media.length === 1) root.append(part("div", "xSkeletonMedia"));
  else if (media.length > 1) {
    const row = part("div", "xSkeletonRow");
    for (const item of media) {
      const block = part("div", "xSkeletonMedia");
      const ratio = item.width && item.height ? Math.min(1.8, Math.max(0.6, item.width / item.height)) : 1;
      block.style.width = `${Math.round(160 * ratio)}px`;
      row.append(block);
    }
    root.append(row);
  }
  const foot = part("div", "xPostFoot");
  foot.append(bar(140));
  root.append(foot);
  return root;
}

export function xEmbedReady(post: XPost): HTMLElement {
  const holder = part("div", "xEmbed");
  holder.dataset.state = "shown";
  holder.append(renderPost(post, false));
  return holder;
}

export function xEmbed(postId: string, fallback: HTMLElement | null, hint?: EmbedHint): HTMLElement {
  const holder = part("div", "xEmbed");
  holder.dataset.state = "loading";
  holder.append(skeletonOf(hint));
  if (fallback) fallback.style.display = "none";
  whenWanted(holder, () => {
    loadXPost(postId)
      .then((post) => {
        if (!post) {
          holder.dataset.state = "failed";
          if (fallback) fallback.style.display = "";
          return;
        }
        holder.replaceChildren(renderPost(post, false));
        holder.dataset.state = "shown";
        fallback?.remove();
      })
      .catch(() => {
        holder.dataset.state = "failed";
        if (fallback) fallback.style.display = "";
      });
  });
  return holder;
}
