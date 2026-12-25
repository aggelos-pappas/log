import { hostOf } from "../../../../../media/content/words.ts";
import { linkNow, postNow } from "../gather.ts";
import { rowOf } from "../kit.ts";
import { pageCss, pageOf } from "../page/index.ts";
import { statusIdOf } from "../plan.ts";
import { tileOf } from "../post/index.ts";
import { waitFor } from "../wait.ts";
import { xPostCss, xPostOf } from "../xPost/index.ts";
import type { CardMedia } from "../../cards/types.ts";
import type { ElementMark, RichElement } from "../types.ts";

const shortOf = (href: string): string => href.replace(/^https?:\/\/(?:www\.)?/, "");

export function linkReady(href: string | null): HTMLElement | null {
  const post = postNow(statusIdOf(href));
  if (post) return xPostOf(post);
  const page = linkNow(href);
  return page && pageOf(page);
}

export function linkOf(href: string): HTMLElement {
  const plain = (): HTMLElement => rowOf("link", statusIdOf(href) ? "A post on X" : hostOf(href), shortOf(href), href);
  return waitFor(href, () => linkReady(href), plain) ?? plain();
}

export function postSoon(id: string | null, media: readonly CardMedia[], otherwise: () => HTMLElement | null): HTMLElement | null {
  const drawn = (): HTMLElement | null => {
    const post = postNow(id);
    return post && xPostOf(post.media.length || !media.length ? post : { ...post, media: [...media] });
  };
  return waitFor(id, drawn, otherwise);
}

export function linkWords(href: string): string {
  const post = postNow(statusIdOf(href));
  if (post) return [`Post by ${post.author.name ?? post.author.handle ?? "someone"}`, post.text?.replace(/\s+/g, " ").trim()].filter(Boolean).join(": ");
  return linkNow(href)?.title ?? (statusIdOf(href) ? "A post on X" : hostOf(href));
}

export const linkMark: ElementMark = { glyph: "link" };

export const linkElement: RichElement<"link"> = {
  css: `${pageCss}
${xPostCss}`,
  draw: tileOf,
  mark: () => linkMark,
};
