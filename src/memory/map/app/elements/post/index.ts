import type { ContentPartOf } from "../../../../../media/content/types.ts";
import { byText, hostOf, partWords } from "../../../../../media/content/words.ts";
import { pictureInto } from "../../cards/pictureSlot.ts";
import { glyph } from "../glyphs.ts";
import { grew, linked, piece, rowOf } from "../kit.ts";
import type { RichElement } from "../types.ts";

const sortNames: Readonly<Record<string, string>> = { reel: "Reel", story: "Story", profile: "Profile", video: "Video", post: "Post", shared: "Shared" };

export function tileOf(part: ContentPartOf<"post"> | ContentPartOf<"link">): HTMLElement {
  const post = part.kind === "post" ? part : null;
  const site = part.site ?? (part.url ? hostOf(part.url) : "");
  const kicker = post ? [sortNames[post.sort ?? "post"] ?? "Post", site].filter(Boolean).join(" \u00b7 ") : site;
  const by = byText(post?.by);
  const title = by || part.title || (post ? "" : "Shared a link");
  const text = by ? [part.title, part.text].filter(Boolean).join("\n") : (part.text ?? "");
  if (!part.pictureUrl && !text && !title) return rowOf("link", partWords(part), site, part.url);
  const tile = linked("sentTile", part.url);
  const moving = post?.sort === "reel" || post?.sort === "video";
  if (part.pictureUrl) {
    const poster = piece("div", "sentPoster");
    if (moving || post?.sort === "story") poster.dataset.tall = "";
    pictureInto(poster, part.pictureUrl, {
      missing: () => {
        poster.hidden = true;
        grew(poster);
      },
      shown: () => {
        const was = poster.hidden;
        poster.hidden = false;
        if (was) grew(poster);
      },
    });
    if (moving) {
      const play = piece("div", "sentPlay");
      play.append(glyph("play"));
      poster.append(play);
    }
    tile.append(poster);
  }
  const words = piece("div", "sentWords");
  if (kicker) words.append(piece("div", "sentKicker", kicker));
  if (title) words.append(piece("div", "sentName", title));
  if (text) words.append(piece("div", "sentText", text));
  tile.append(words);
  return tile;
}

export const postElement: RichElement<"post"> = {
  css: `.sentTile{display:block;width:300px;border-radius:14px;overflow:hidden;background:var(--well);box-shadow:inset 0 0 0 .75px var(--wellRing);color:var(--ink);text-decoration:none;font-family:"Satoshi",sans-serif}
.sentPoster{position:relative;height:150px;background:var(--pictureFill) center/cover no-repeat}
.sentPoster[data-tall]{height:230px}
.sentPoster[hidden]{display:none}
.sentWords{padding:9px 13px 11px}
.sentText{margin-top:2px;font-size:13px;font-weight:500;line-height:17px;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}`,
  draw: tileOf,
  mark: ({ sort }) => ({ glyph: sort === "reel" || sort === "video" ? "play" : "picture" }),
};
