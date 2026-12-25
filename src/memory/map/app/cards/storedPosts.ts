import { defaultDbPath, openDatabase } from "../../../../storage/schema/client";
import type { CardMedia, XPost, XPostAuthor } from "./types.ts";

interface FeedRow {
  kind: string;
  at: string | null;
  handle: string | null;
  name: string | null;
  pictureUrl?: string | null;
  verified?: boolean | null;
  message?: string | null;
  text?: string | null;
  tweetId?: string | null;
  postId?: string | null;
  postText?: string | null;
  postMedia?: CardMedia[] | null;
  postAt?: string | null;
  postUserId?: string | null;
}

interface ThreadPost {
  id: string;
  userId: string;
  handle: string | null;
  text: string | null;
  at: string | null;
}

const keepMs = 60_000;
const yourPost = /\byour (?:\w+ )?(?:post|repl|photo|video|quote)|of your (?:post|repl)/i;
const theirPost = new Set(["mention", "newPost", "device_follow_tweet_notification_entry"]);
let held: { at: number; posts: Map<string, XPost> } | null = null;

const plain = (text: string | null | undefined): string => (text ?? "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s*https:\/\/t\.co\/\w+$/, "").replace(/\n{2,}/g, "\n").trim();

function readPosts(): Map<string, XPost> {
  const db = openDatabase(defaultDbPath());
  const profile = db.prepare("SELECT i.handle, i.displayName AS name, p.avatarHash AS hash, p.verified FROM identities i LEFT JOIN identityProfiles p ON p.platform = i.platform AND p.userId = i.userId WHERE i.platform = 'twitter' AND i.userId = ?");
  const authorOf = (userId: string): XPostAuthor | null => {
    const found = profile.get(userId) as { handle: string | null; name: string | null; hash: string | null; verified: number | null } | null;
    if (!found?.handle) return null;
    return { name: found.name || found.handle, handle: found.handle.replace(/^@/, ""), pictureUrl: found.hash ? `/api/avatar/${found.hash}` : null, verified: found.verified === null ? null : Boolean(found.verified) };
  };
  const posts = new Map<string, XPost>();
  const keep = (id: string | null | undefined, author: XPostAuthor | null, text: string, at: string | null, media: CardMedia[]) => {
    if (!id || !author || !(text || media.length)) return;
    const known = posts.get(id);
    if (known && (known.media.length || !media.length)) return;
    posts.set(id, { id, text, at, likes: null, replies: null, author, media, quoted: null });
  };
  const owners = new Map((db.prepare("SELECT account, userId FROM accounts WHERE platform = 'twitter'").all() as { account: string; userId: string | null }[]).map((row) => [row.account, row.userId]));
  const rows = db.prepare("SELECT account, body FROM engineState WHERE platform = 'twitter' AND store = 'xNotifications' AND part LIKE 'rows:%'").all() as { account: string; body: string }[];
  for (const { account, body } of rows) {
    const row = JSON.parse(body) as FeedRow;
    const person: XPostAuthor | null = row.handle ? { name: row.name ?? row.handle, handle: row.handle.replace(/^@/, ""), pictureUrl: row.pictureUrl ?? null, verified: row.verified ?? null } : null;
    keep(row.tweetId, person, plain(row.text), row.at, []);
    const ownerId = owners.get(account);
    const yours = !theirPost.has(row.kind) && (!row.message || yourPost.test(row.message));
    const author = row.postUserId ? authorOf(row.postUserId) : theirPost.has(row.kind) ? person : yours && ownerId ? authorOf(ownerId) : null;
    if (row.postId !== row.tweetId) keep(row.postId, author, plain(row.postText), row.postAt ?? null, row.postMedia ?? []);
  }
  for (const { body } of db.prepare("SELECT body FROM engineState WHERE platform = 'twitter' AND store = 'xThreads' AND part LIKE 'posts:%'").all() as { body: string }[]) {
    const post = JSON.parse(body) as ThreadPost;
    keep(post.id, authorOf(post.userId) ?? (post.handle ? { name: post.handle, handle: post.handle.replace(/^@/, ""), pictureUrl: null, verified: null } : null), plain(post.text), post.at, []);
  }
  return posts;
}

export function storedAuthor(handle: string): XPostAuthor | null {
  const found = openDatabase(defaultDbPath()).prepare("SELECT i.displayName AS name, p.avatarHash AS hash, p.verified FROM identities i LEFT JOIN identityProfiles p ON p.platform = i.platform AND p.userId = i.userId WHERE i.platform = 'twitter' AND lower(i.handle) = lower(?) LIMIT 1").get(handle) as { name: string | null; hash: string | null; verified: number | null } | null;
  return found && { name: found.name, handle, pictureUrl: found.hash ? `/api/avatar/${found.hash}` : null, verified: found.verified === null ? null : Boolean(found.verified) };
}

export function storedPost(id: string): XPost | null {
  if (!held || Date.now() - held.at > keepMs) held = { at: Date.now(), posts: readPosts() };
  return held.posts.get(id) ?? null;
}
