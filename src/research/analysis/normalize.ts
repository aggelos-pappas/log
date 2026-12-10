import type { Coverage, CoverageState, Evidence, ExportEvidence, Kind, Platform, Provenance } from "./types.ts";

type Row = Record<string, unknown>;

const row = (value: unknown): Row => value && typeof value === "object" && !Array.isArray(value) ? value as Row : {};
const rows = (value: unknown): Row[] => Array.isArray(value) ? value.map(row) : [];
const str = (value: unknown) => typeof value === "string" && value.trim() ? value : undefined;
const list = (value: unknown) => Array.isArray(value) ? value.flatMap(v => str(v) ?? []) : [];
const nativeId = (value: unknown) => str(value) ?? (typeof value === "number" && Number.isSafeInteger(value) ? String(value) : undefined);

function date(value: unknown): string | undefined {
  const ms = typeof value === "number" && value > 0 ? value * 1000 : Date.parse(str(value) ?? "");
  return Number.isFinite(ms) && Math.abs(ms) <= 8.64e15 ? new Date(ms).toISOString() : undefined;
}

function numbers(data: Row): Record<string, number> {
  return Object.fromEntries(Object.entries(data).filter((entry): entry is [string, number] => typeof entry[1] === "number" && Number.isFinite(entry[1])));
}

export function tiktokId(link: string): string | undefined {
  return link.match(/^https?:\/\/(?:[\w-]+\.)*tiktok\.com\/(?:@[^/]+\/)?(?:video|photo)\/(\d+)(?=\b)/i)?.[1];
}

const redditPostId = (value: string) => `reddit:post:${value.replace(/^t3_/, "")}`;
const redditCommentId = (value: string) => `reddit:comment:${value.replace(/^t1_/, "")}`;
const tiktokVideoId = (value: string) => `tiktok:video:${value}`;
const tiktokCommentId = (value: string) => `tiktok:comment:${value}`;

function makeExport(input: string, platform: Platform) {
  const evidence: Evidence[] = [];
  const coverage: Coverage[] = [];
  return {
    evidence, coverage,
    record(level: Coverage["level"], count: number, state: CoverageState, reason: string, scopeId?: string) {
      coverage.push({ input, platform, level, scopeId, count, state, reason });
    },
    add(item: Omit<Evidence, "platform" | "provenance" | "entities" | "links"> & Partial<Pick<Evidence, "entities" | "links">>, provenance: Omit<Provenance, "input">) {
      const links = [...new Set([...(item.links ?? []), ...(item.text.match(/https?:\/\/[^\s<>()\]]+/g) ?? [])])];
      evidence.push({ ...item, platform, links, entities: item.entities ?? [], provenance: [{ input, ...provenance }] });
    },
  };
}

const observed = (count: number): CoverageState => count ? "observed" : "observedEmpty";

function reddit(data: Row, input: string): ExportEvidence {
  const out = makeExport(input, "reddit");
  const thread = Boolean(nativeId(row(data.post).id));
  const posts = thread ? [row(data.post)] : rows(data.posts);
  const provenance = {
    query: str(data.query), community: str(data.subreddit), linksTo: str(data.linksTo),
    discovery: thread ? "thread" : data.subreddit ? "community" : "feed",
  };
  out.record("items", posts.length, data.ok === false ? (posts.length ? "partial" : "unavailable") : data.complete === false ? "partial" : observed(posts.length),
    data.complete === false || data.ok === false ? "Collector stopped before completing the requested scope" : "Saved thread or bounded listing");
  for (const post of posts) {
    const id = nativeId(post.id);
    if (!id) throw Error("Reddit post is missing its native ID");
    const citationId = redditPostId(id);
    const community = str(post.subreddit);
    out.add({
      citationId, nativeId: id, rootId: citationId, kind: "post", url: str(post.permalink),
      title: str(post.title), text: str(post.text) ?? "", date: date(post.created), author: str(post.author), community,
      engagement: numbers({ score: post.score, comments: post.comments, upvoteRatio: post.upvoteRatio }),
      links: [...list(post.links), ...list(post.matched), ...(str(post.url) ? [String(post.url)] : [])],
    }, provenance);
    const comments = thread ? rows(data.comments) : [];
    const replies = comments.filter(c => isRedditReply(c));
    const total = new Set(comments.map(c => nativeId(c.id))).size;
    const complete = Array.isArray(data.comments) && typeof post.comments === "number" && total >= post.comments && data.ok !== false;
    for (const [level, count] of [["comments", comments.length - replies.length], ["replies", replies.length]] as const) {
      const state = complete ? observed(count) : thread && Array.isArray(data.comments) ? "partial" : "unknown";
      out.record(level, count, state, complete ? "Saved thread reaches the reported total" : thread ? "Thread read is bounded and completeness is unverified" : "Listing has no thread payload", citationId);
    }
    for (const comment of comments) {
      const commentId = nativeId(comment.id);
      if (!commentId) throw Error("Reddit comment is missing its native ID");
      const parent = nativeId(comment.parentId);
      const reply = isRedditReply(comment);
      out.add({
        citationId: redditCommentId(commentId), nativeId: commentId, rootId: citationId,
        parentId: reply ? (parent ? redditCommentId(parent) : undefined) : citationId,
        kind: reply ? "reply" : "comment", url: str(comment.permalink), date: date(comment.created),
        text: str(comment.text) ?? "", author: str(comment.author), community, engagement: numbers({ score: comment.score }),
      }, provenance);
    }
  }
  return out;
}

function isRedditReply(comment: Row): boolean {
  return Number(comment.depth) > 0 || /^t1_/.test(str(comment.parentId) ?? "");
}

function tiktok(data: Row, input: string): ExportEvidence {
  const out = makeExport(input, "tiktok");
  const mode = str(data.mode);
  const search = row(data.search);
  const query = str(data.query) ?? str(search.query);
  const requestedUrl = str(data.requestedUrl);
  const videos = rows(data.videos);
  const pending = list(data.pending);
  const failures = rows(data.failures);
  const failedIds = new Set(failures.map(f => tiktokId(str(f.link) ?? "")));
  const incomplete = data.complete === false || pending.length > 0 || failures.length > 0;
  const count = new Set(videos.flatMap(v => nativeId(v.id) ?? [])).size;
  const discovery = query ? "query" : requestedUrl ? "requestedUrl" : "unknown";
  const provenance = { mode, query, queryType: str(data.queryType) ?? str(search.queryType), discovery };
  const missing = failures.filter(f => !videos.some(v => nativeId(v.id) === tiktokId(str(f.link) ?? "")));
  out.record("items", count, incomplete ? (!count && !pending.length && missing.length ? "unavailable" : "partial")
    : data.complete === true ? observed(count) : "unknown", incomplete ? "Discovery or extraction stopped within the requested scope" : "Saved discovery and extraction status");
  for (const failure of missing) {
    const id = tiktokId(str(failure.link) ?? "");
    if (id) out.record("items", 0, "unavailable", str(failure.error) ?? "Video extraction failed", tiktokVideoId(id));
  }
  for (const link of pending) {
    const id = tiktokId(link);
    if (id && !failedIds.has(id)) out.record("items", 0, "partial", "Video remains pending", tiktokVideoId(id));
  }
  for (const video of videos) {
    const id = addVideo(video, provenance);
    const citationId = tiktokVideoId(id);
    const failed = failedIds.has(id) || pending.some(link => tiktokId(link) === id);
    const comments = rows(video.comments);
    const hasComments = Array.isArray(video.comments);
    const hasReplies = comments.some(c => Array.isArray(c.replies));
    const complete = (data.extractionComplete === true || Array.isArray(data.failures) && Array.isArray(data.pending)) && !failed;
    const commentsState = hasComments ? (complete || hasReplies ? observed(comments.length) : "partial")
      : mode === "profiles" || failed ? "unavailable" : "unknown";
    out.record("comments", new Set(comments.map(c => nativeId(c.id))).size, commentsState,
      hasComments ? (commentsState === "partial" ? "Comment extraction did not establish completeness" : "Comment phase was observed") : "Export contains no comment payload", citationId);
    let replyCount = 0;
    for (const comment of comments) {
      const parent = addReaction(comment, citationId, str(video.link), citationId, "comment");
      const replies = rows(comment.replies);
      replyCount += replies.length;
      for (const reply of replies) addReaction(reply, citationId, str(video.link), parent, "reply");
    }
    const repliesState = mode === "competitor" && hasComments
      ? (complete && comments.every(c => Array.isArray(c.replies)) ? observed(replyCount) : "partial")
      : hasReplies ? "partial" : mode ? "unavailable" : "unknown";
    out.record("replies", replyCount, repliesState, mode === "competitor" ? "Replies depend on reaching the end of competitor extraction" : "Export does not establish full reply coverage", citationId);
    if (Array.isArray(video.recentVideos)) {
      const recent = rows(video.recentVideos);
      out.record("items", recent.length, video.creatorPostsStatus || failed ? "partial" : observed(recent.length),
        str(video.creatorPostsStatus) ?? "Bounded creator profile expansion", citationId);
      for (const other of recent) {
        const profileId = addVideo(other, { ...provenance, discovery: "creatorProfile", seedId: citationId });
        for (const level of ["comments", "replies"] as const) out.record(level, 0, "unavailable", "Creator profile expansion saves videos only", tiktokVideoId(profileId));
      }
    }
  }
  return out;

  function addVideo(video: Row, source: Omit<Provenance, "input">): string {
    const id = nativeId(video.id);
    if (!id) throw Error("TikTok video is missing its native string ID");
    const citationId = tiktokVideoId(id);
    const author = row(video.author);
    const stats = row(video.stats);
    out.add({
      citationId, nativeId: id, rootId: citationId, kind: "video", url: str(video.link) ?? str(video.url),
      text: str(video.description) ?? str(video.caption) ?? "", title: str(video.title), date: date(video.created_at),
      author: str(author.username) ?? str(video.authorHandle) ?? str(video.author), authorId: nativeId(author.id),
      engagement: numbers({ views: stats.play_count, likes: stats.like_count, comments: stats.comment_count, shares: stats.share_count, saves: stats.save_count }),
      entities: [...list(video.hashtags), ...rows(video.hashtags).flatMap(tag => str(tag.name) ?? []), ...rows(video.mentions).flatMap(user => str(user.username) ?? [])],
    }, source);
    return id;
  }

  function addReaction(comment: Row, rootId: string, videoUrl: string | undefined, parentId: string, kind: Kind): string {
    const id = nativeId(comment.id);
    if (!id) throw Error("TikTok reaction is missing its native string ID");
    const citationId = tiktokCommentId(id);
    const user = row(comment.user);
    const repliedTo = nativeId(comment.replied_to_comment_id);
    const nativeParent = nativeId(comment.parent_comment_id);
    out.add({
      citationId, nativeId: id, rootId, parentId: nativeParent ? tiktokCommentId(nativeParent) : parentId,
      replyToId: repliedTo ? tiktokCommentId(repliedTo) : undefined, kind, text: str(comment.text) ?? "",
      url: str(comment.link) ?? (videoUrl ? `${videoUrl}?comment_id=${encodeURIComponent(id)}` : undefined),
      date: date(comment.created_at), author: str(user.username), authorId: nativeId(user.id),
      engagement: numbers({ likes: comment.like_count, replies: comment.reply_count }),
    }, provenance);
    return citationId;
  }
}

export function normalizeExport(value: unknown, input: string): ExportEvidence {
  const envelope = row(value);
  const data = Object.keys(row(envelope.answer)).length ? row(envelope.answer) : envelope;
  if (data.platform === "reddit" || data.post || Array.isArray(data.posts)) return reddit(data, input);
  if (Array.isArray(data.videos)) return tiktok(data, input);
  if (data.platform === "appStore" || data.platform === "googlePlay") {
    const appId = nativeId(data.appId);
    if (!appId || !Array.isArray(data.reviews)) throw Error("Store evidence requires an app ID and review rows");
    const out = makeExport(input, data.platform);
    const reviews = rows(data.reviews);
    out.record("items", reviews.length, data.complete === true ? observed(reviews.length) : reviews.length ? "partial" : "unavailable",
      str(data.stopReason) ?? "Store collection completeness is unknown");
    for (const review of reviews) {
      const id = nativeId(review.id);
      const text = str(review.text);
      if (!id || !text) continue;
      const citationId = `${data.platform}:review:${appId}:${id}`;
      out.add({
        citationId, nativeId: id, rootId: citationId, kind: "review", text, title: str(review.title),
        date: date(review.date), url: str(review.url) ?? str(data.listingUrl),
        rating: typeof review.score === "number" && review.score >= 1 && review.score <= 5 ? review.score : undefined,
        engagement: {},
      }, { discovery: "verifiedAppListing", query: str(data.appName) });
    }
    return out;
  }
  throw Error("Expected Reddit, TikTok, App Store or Google Play evidence");
}
