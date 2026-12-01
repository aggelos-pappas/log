import { describe, expect, test } from "bun:test";
import { mapKey, withShortKeys } from "./index.ts";
import { MAP_LIMITS } from "./types.ts";
import type { NetworkMapBlock } from "./types.ts";

const longRoom = "twitter:anAccountNameThatIsFortyCharactersLongXX:1974596626342686720-1569636990562074645";
const longNode = "discord:anAccountNameThatIsFortyCharactersLongXX:1572551302163075152";

describe("map keys fit the networkMap block", () => {
  test("a key over the limit becomes a short stable key, a short one stays as it is", () => {
    expect(mapKey("discord:42")).toBe("discord:42");
    expect(mapKey(longRoom).length).toBeLessThanOrEqual(MAP_LIMITS.id);
    expect(mapKey(longRoom)).toBe(mapKey(longRoom));
    expect(mapKey(longRoom)).not.toBe(mapKey(longNode));
  });

  test("every place a key is used gets the same short key", () => {
    const room = { key: longRoom, name: "a chat", server: null, kind: "dm", platform: "twitter", meaning: "A direct chat", at: null, members: [] };
    const block = {
      type: "networkMap", title: "t", summary: "s", view: "overview", platform: "all", cursor: 0, nextCursor: null, total: 1,
      rings: [{ id: 1, label: "Close", tone: "ok", count: 1, nodes: [longNode] }],
      nodes: [{ key: longNode, handle: "@x", initials: "X", platform: "discord", platforms: ["discord"], ring: 1, tone: "ok", why: "", rooms: [room], facts: [], lanes: [], quiet: false, talk: false, at: null }],
      edges: [{ a: "owner", b: longNode, kind: "direct", room: "a chat", at: null }],
      rooms: [room],
      path: [{ key: "owner", handle: "You" }, { key: longNode, handle: "@x" }],
      target: longNode,
    } as unknown as NetworkMapBlock;
    const short = withShortKeys(block);
    const node = mapKey(longNode);
    expect(short.nodes[0].key).toBe(node);
    expect(short.rings[0].nodes).toEqual([node]);
    expect(short.edges[0].b).toBe(node);
    expect(short.path[1].key).toBe(node);
    expect(short.target).toBe(node);
    expect(short.nodes[0].rooms[0].key).toBe(short.rooms[0].key);
    expect(short.rooms[0].key.length).toBeLessThanOrEqual(MAP_LIMITS.id);
  });
});
