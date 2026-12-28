import { COMMENT_QUERIES, FEED_QUERY } from "../index.ts";

export const GROUP = "4191018610937243";

export function unit(postId: string, created: number, comments: number | null = 0) {
  return {
    __typename: "Story",
    post_id: postId,
    creation_time: created,
    comet_sections: {
      content: {
        story: {
          post_id: postId,
          actors: [{ id: `u${postId}`, name: `Author ${postId}`, url: `https://www.facebook.com/u${postId}` }],
          target_group: { id: GROUP },
          message: { text: `Post ${postId}` },
          wwwURL: `https://www.facebook.com/groups/${GROUP}/posts/${postId}/`,
          feedback: { id: `fb${postId}` },
        },
      },
      ...(comments === null ? {} : { feedback: { story: { story_ufi_container: { story: { feedback_context: { feedback_target_with_context: { comment_rendering_instance: { comments: { total_count: comments } } } } } } } } }),
    },
  };
}

export function comment(postId: string, commentId: string, created: number) {
  return {
    __typename: "Comment",
    legacy_fbid: commentId,
    id: Buffer.from(`comment:${postId}_${commentId}`).toString("base64"),
    created_time: created,
    depth: 0,
    author: { id: `c${commentId}`, name: `Commenter ${commentId}`, url: "" },
    body: { text: `Comment ${commentId}` },
    group_comment_info: { group: { id: GROUP }, is_author_anonymous: false },
    feedback: { id: `cfb${commentId}`, url: `https://www.facebook.com/groups/${GROUP}/posts/${postId}/?comment_id=${commentId}`, replies_fields: { total_count: 0 } },
  };
}

const html = (data: unknown) => `<html><script type="application/json">${JSON.stringify({ require: [[{ __bbox: { result: { data } } }]] })}</script></html>`;
const documentEntry = (text: string) => ({ request: { method: "GET", url: "https://www.facebook.com/" }, response: { content: { mimeType: "text/html; charset=utf-8", text } } });
const queryEntry = (name: string, text: string) => ({ request: { postData: { params: [{ name: "fb_api_req_friendly_name", value: name }] } }, response: { content: { text } } });

export const groupPage = (units: unknown[]) => ({ ok: true, url: `https://www.facebook.com/groups/${GROUP}/`, har: { log: { entries: [documentEntry(html({ group: { id: GROUP, group_feed: { edges: units.map((node) => ({ node })) } } }))] } } });
export const feedScroll = (units: unknown[], hasNextPage: boolean) => ({
  ok: true,
  url: `https://www.facebook.com/groups/${GROUP}/`,
  har: { log: { entries: [queryEntry(FEED_QUERY, [JSON.stringify({ data: { node: { group_feed: { edges: units.map((node) => ({ node })) } } } }), JSON.stringify({ data: { page_info: { end_cursor: "C", has_next_page: hasNextPage } } })].join("\n"))] } },
});
export const postPage = (nodes: unknown[]) => ({ ok: true, url: `https://www.facebook.com/groups/${GROUP}/permalink/x/`, har: { log: { entries: [documentEntry(html({ node: { comments: { edges: nodes.map((node) => ({ node })), page_info: { has_next_page: true } } } }))] } } });
export const commentAnswer = (nodes: unknown[], hasNextPage: boolean) => ({ ok: true, url: `https://www.facebook.com/groups/${GROUP}/permalink/x/`, har: { log: { entries: [queryEntry(COMMENT_QUERIES[2], JSON.stringify({ data: { node: { comments: { edges: nodes.map((node) => ({ node })), page_info: { has_next_page: hasNextPage } } } } }))] } } });
