import gotoHar from "./membersPageGoto.json";
import { MEMBERS_REFETCH_QUERY } from "../index.ts";
import type { MembersStepReply } from "../index.ts";

export const MEMBERS_URL = "https://www.facebook.com/groups/junkremovalwinners/members";

export const membersGoto = (): MembersStepReply => ({ ok: true, url: MEMBERS_URL, har: gotoHar });
export const membersScroll = (har: MembersStepReply["har"]): MembersStepReply => ({ ok: true, url: MEMBERS_URL, har });

export const listEnd = (): MembersStepReply => {
  const text = JSON.stringify({ data: { node: { __typename: "Group", id: "3549906855288164", new_members: { edges: [{ node: { __typename: "User", id: "77", name: "Last One", url: "https://www.facebook.com/last" } }], page_info: { has_next_page: false, end_cursor: null } } } } });
  return membersScroll({ log: { entries: [{ request: { postData: { params: [{ name: "fb_api_req_friendly_name", value: MEMBERS_REFETCH_QUERY }] } }, response: { content: { text } } }] } });
};
