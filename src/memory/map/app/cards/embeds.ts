import { api } from "../api.ts";
import { firstLink, statusIdOf } from "./links.ts";
import type { LinkPreview, XPost } from "./types.ts";

export { firstLink, linkedTexts, statusIdOf } from "./links.ts";

const waitMs = 1500;
const asking = new Map<string, Promise<void>>();
const posts = new Map<string, XPost | null>();
const links = new Map<string, LinkPreview | null>();

export const postNow = (id: string | null): XPost | null => (id ? (posts.get(id) ?? null) : null);
export const linkNow = (href: string | null): LinkPreview | null => (href ? (links.get(href) ?? null) : null);

function askOnce(key: string, read: () => Promise<void>): Promise<void> {
  const asked = asking.get(key) ?? read().catch(() => undefined).finally(() => asking.delete(key));
  asking.set(key, asked);
  return asked;
}

const keyOf = (href: string): string => statusIdOf(href) ?? href;

export function lateEmbeds(hrefs: readonly (string | null)[]): Promise<unknown> | null {
  const late = hrefs.flatMap((href) => (href ? (asking.get(keyOf(href)) ?? []) : []));
  return late.length ? Promise.all(late) : null;
}

export async function gatherEmbeds(ask: { postIds?: (string | null)[]; texts?: (string | null | undefined)[]; most?: number }): Promise<void> {
  const hrefs = (ask.texts ?? []).map(firstLink).filter((href): href is string => Boolean(href));
  const postIds = new Set([...(ask.postIds ?? []), ...hrefs.map(statusIdOf)].filter((id): id is string => Boolean(id) && !posts.has(id!)));
  const pages = new Set(hrefs.filter((href) => !statusIdOf(href) && !links.has(href)));
  const asked = [
    ...[...postIds].map((id) => askOnce(id, async () => void posts.set(id, (await api<{ post: XPost | null }>(`/api/x/post?id=${encodeURIComponent(id)}`)).post))),
    ...[...pages].map((href) => askOnce(href, async () => void links.set(href, (await api<{ preview: LinkPreview | null }>(`/api/x/link?href=${encodeURIComponent(href)}`)).preview))),
  ];
  await Promise.race([Promise.all(asked), new Promise((resolve) => setTimeout(resolve, ask.most ?? waitMs))]);
}
