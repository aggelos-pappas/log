import { describe, expect, test } from "bun:test";
import { notificationCard, recipeCards, recipeOf } from "./client.ts";
import type { KitNotice, KitRecipeDeps } from "./types.ts";

const now = Date.parse("2026-12-07T12:00:00Z");

type Part = { kind: string; files?: { name: string; picture?: string; detail?: string }[]; rows?: { title: string; detail: string }[]; markdown?: string; text?: string; name?: string; platform?: string };
const partsOf = (card: Record<string, unknown>): Part[] => card.parts as Part[];

const notice = (over: Partial<KitNotice> = {}): KitNotice => ({
  eventId: "evt1",
  platform: "twitter",
  account: "someone",
  kind: "like",
  at: "2026-12-07T11:00:00Z",
  actor: { name: "Ada Lovelace", handle: "ada", userId: "42" },
  target: "9001",
  post: { text: "a post about engines", url: "https://x.com/ada/status/9001" },
  thread: [],
  attachments: [],
  ...over,
});

const deps = (over: Partial<KitRecipeDeps> = {}): KitRecipeDeps => ({
  thread: () => null,
  chat: () => null,
  promises: () => [],
  find: () => [],
  relate: async () => [],
  room: () => null,
  notice: () => null,
  now: () => now,
  ...over,
});

describe("notification recipe", () => {
  test("needs the exact stored event id", () => {
    expect(recipeOf({ kind: "notification", event: "evt1" })).toEqual({ kind: "notification", name: "", event: "evt1" });
    expect(recipeOf({ kind: "notification" })).toContain("event");
  });

  test("keeps the actor and the referenced post", () => {
    const card = notificationCard({ kind: "notification", name: "", event: "evt1" }, notice(), now);
    expect(card.head).toMatchObject({ title: "@ada", lead: { kind: "person", name: "ada", platform: "twitter" } });
    expect((card.head as { subtitle: string[] }).subtitle).toEqual(["X", "liked your post", "1 h ago"]);
    expect(partsOf(card)[0]).toMatchObject({ kind: "quote", text: "a post about engines", name: "@ada", platform: "twitter" });
  });

  test("labels a target it cannot show instead of inventing one", () => {
    const noText = notificationCard({ kind: "notification", name: "", event: "evt1" }, notice({ post: { url: "https://x.com/ada/status/9001" } }), now);
    expect(partsOf(noText)[0]).toMatchObject({ kind: "text" });
    expect(partsOf(noText)[0]?.markdown).toContain("isn't available here");
    const noPost = notificationCard({ kind: "notification", name: "", event: "evt1" }, notice({ post: null }), now);
    expect(partsOf(noPost)[0]?.markdown).toContain("9001");
  });

  test("keeps every attachment in source order, with a preview only where one is stored", () => {
    const card = notificationCard({ kind: "notification", name: "", event: "evt1" }, notice({
      attachments: [
        { name: "first.png", type: "image/png", picture: "data:image/png;base64,AA==" },
        { name: "second.mp4", type: "video/mp4", detail: "a clip" },
        { name: "third.jpg", type: "image/jpeg", picture: "data:image/jpeg;base64,BB==" },
      ],
    }), now);
    const files = partsOf(card).find((part) => part.kind === "files");
    expect(files?.files?.map((file) => file.name)).toEqual(["first.png", "second.mp4", "third.jpg"]);
    expect(files?.files?.map((file) => file.picture)).toEqual(["data:image/png;base64,AA==", undefined, "data:image/jpeg;base64,BB=="]);
    expect(files?.files?.[1]?.detail).toBe("a clip");
    expect(partsOf(card).some((part) => part.markdown?.includes("no preview here"))).toBe(true);
  });

  test("keeps the thread turns in order", () => {
    const card = notificationCard({ kind: "notification", name: "", event: "evt1" }, notice({
      thread: [
        { who: "ada", text: "first", mine: false },
        { who: "owner", text: "second", mine: true },
      ],
    }), now);
    const rows = partsOf(card).find((part) => part.kind === "rows");
    expect(rows?.rows).toEqual([{ title: "@ada", detail: "first" }, { title: "You", detail: "second" }]);
  });
});

describe("notification cards from stored events", () => {
  const recipe = { kind: "notification" as const, name: "", event: "evt1" };

  test("checks the actor and target ids against the stored event", async () => {
    const built = await recipeCards([recipe, { ...recipe, actor: "99" }, { ...recipe, target: "1" }], deps({ notice: () => notice() }));
    expect(built.cards).toHaveLength(1);
    expect(built.dropped.map((each) => each.why)).toEqual([
      "event evt1 was not done by actor 99",
      "event evt1 does not point at post 1",
    ]);
  });

  test("drops an event log does not hold", async () => {
    const built = await recipeCards([recipe], deps());
    expect(built.cards).toHaveLength(0);
    expect(built.dropped[0]?.why).toContain("no notification event evt1");
  });
});
