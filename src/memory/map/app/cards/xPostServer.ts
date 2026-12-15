import type { XPost } from "./types.ts";

const syndicationHost = "https://cdn.syndication.twimg.com";
const postId = /^\d{1,25}$/;
const held = new Map<string, { at: number; post: XPost | null }>();
const keepMs = 10 * 60 * 1000;

export function embedToken(id: string): string {
  return ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, "");
}

interface SyndicationUser {
  name?: string;
  screen_name?: string;
  profile_image_url_https?: string;
  is_blue_verified?: boolean;
  verified?: boolean;
}

interface SyndicationMedia {
  type?: string;
  media_url_https?: string;
  original_info?: { width?: number; height?: number };
}

interface SyndicationPost {
  id_str?: string;
  text?: string;
  created_at?: string;
  favorite_count?: number;
  conversation_count?: number;
  user?: SyndicationUser;
  mediaDetails?: SyndicationMedia[];
  photos?: { url: string; width?: number; height?: number }[];
  entities?: { urls?: { url: string; display_url?: string; expanded_url?: string }[]; media?: { url: string }[] };
  display_text_range?: [number, number];
  quoted_tweet?: SyndicationPost;
  __typename?: string;
}

function shownText(post: SyndicationPost): string {
  const chars = [...(post.text ?? "")];
  const [start, end] = post.display_text_range ?? [0, chars.length];
  let text = chars.slice(start, end).join("");
  for (const media of post.entities?.media ?? []) text = text.replace(media.url, "");
  for (const url of post.entities?.urls ?? []) text = text.replace(url.url, url.display_url ?? url.expanded_url ?? url.url);
  return text.trim();
}

function postOf(raw: SyndicationPost): XPost {
  const media = (raw.mediaDetails ?? []).filter((item) => item.media_url_https).map((item) => ({ type: item.type ?? "photo", url: item.media_url_https!, width: item.original_info?.width ?? null, height: item.original_info?.height ?? null }));
  return {
    id: raw.id_str ?? "",
    text: shownText(raw),
    at: raw.created_at ?? null,
    likes: raw.favorite_count ?? null,
    replies: raw.conversation_count ?? null,
    author: {
      name: raw.user?.name ?? null,
      handle: raw.user?.screen_name ?? null,
      pictureUrl: raw.user?.profile_image_url_https?.replace("_normal.", "_bigger.") ?? null,
      verified: raw.user?.is_blue_verified ?? raw.user?.verified ?? null,
    },
    media,
    quoted: raw.quoted_tweet ? postOf(raw.quoted_tweet) : null,
  };
}

const warmConcurrency = 6;
const warming = new Set<string>();

export async function attachEmbeds(cards: { post?: { id?: string | null; isReply?: boolean }; embed?: XPost | null }[]): Promise<void> {
  const wanted = cards.filter((card) => card.post?.id && !card.post.isReply);
  await warmPosts(wanted.map((card) => card.post!.id!));
  for (const card of wanted) card.embed = await xPost(card.post!.id!).catch(() => null);
}

export async function attachThumbnails(cards: { postId?: string | null; thumbnailUrl?: string | null }[]): Promise<void> {
  const wanted = cards.filter((card) => card.postId && !card.thumbnailUrl);
  await warmPosts(wanted.map((card) => card.postId!));
  for (const card of wanted) {
    const post = await xPost(card.postId!).catch(() => null);
    card.thumbnailUrl = post?.media[0]?.url ?? post?.author.pictureUrl ?? null;
  }
}

export async function warmPosts(ids: readonly string[]): Promise<void> {
  const queue = ids.filter((id) => postId.test(id) && !warming.has(id) && !(held.has(id) && Date.now() - held.get(id)!.at < keepMs));
  for (const id of queue) warming.add(id);
  const next = async (): Promise<void> => {
    const id = queue.shift();
    if (!id) return;
    await xPost(id).catch(() => null);
    warming.delete(id);
    return next();
  };
  await Promise.all(Array.from({ length: Math.min(warmConcurrency, queue.length) }, next));
}

const inFlight = new Map<string, Promise<XPost | null>>();

export async function xPost(id: string): Promise<XPost | null> {
  if (!postId.test(id)) throw new Error("not an X post id");
  const kept = held.get(id);
  if (kept && Date.now() - kept.at < keepMs) return kept.post;
  const pending = inFlight.get(id);
  if (pending) return pending;
  const request = fetchPost(id).finally(() => inFlight.delete(id));
  inFlight.set(id, request);
  return request;
}

async function fetchPost(id: string): Promise<XPost | null> {
  const answer = await fetch(`${syndicationHost}/tweet-result?${new URLSearchParams({ id, lang: "en", token: embedToken(id) })}`);
  if (answer.status === 404) {
    held.set(id, { at: Date.now(), post: null });
    return null;
  }
  if (!answer.ok) throw new Error(`X's embed data answered ${answer.status}`);
  const raw = (await answer.json()) as SyndicationPost;
  const post = raw.id_str && raw.__typename !== "TweetTombstone" ? postOf(raw) : null;
  held.set(id, { at: Date.now(), post });
  return post;
}
