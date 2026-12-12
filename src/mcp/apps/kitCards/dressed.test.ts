import { describe, expect, test } from "bun:test";
import { dressedCards } from "./client.ts";
import type { KitCardsDeps } from "./client.ts";
import type { KitCard } from "./types.ts";

const HASH = "a".repeat(32);

function deps(face: KitCardsDeps["face"], thread: KitCardsDeps["thread"] = () => null): KitCardsDeps {
  return {
    kit: () => null,
    serve: () => "http://127.0.0.1:1",
    thread,
    face,
    avatar: () => null,
    recipes: { thread: () => null, chat: () => null, promises: () => [], find: () => [], relate: async () => [], room: () => null, notice: () => null, now: () => 0 },
  };
}

const card = (): KitCard => ({
  id: "one",
  family: "note",
  head: { title: "Friend", subtitle: [], lead: { kind: "person", name: "friend", platform: "discord" } },
  parts: [{ kind: "text", markdown: "hello", lead: { kind: "person", name: "friend", platform: "discord" } }],
  buttons: [],
});

describe("card faces", () => {
  test("draws the saved photo and keeps the platform logo separate", () => {
    const [drawn] = dressedCards([card()], deps(() => HASH));
    const lead = drawn.head.lead;
    expect(lead?.kind).toBe("person");
    if (lead?.kind !== "person") throw new Error("expected a person lead");
    expect(lead.picture).toBe(`/avatar/${HASH}`);
    expect(lead.icon).toStartWith("data:image/svg+xml");
    expect(lead.icon).not.toBe(lead.picture);
  });

  test("falls back to initials when no saved photo resolves", () => {
    const [drawn] = dressedCards([card()], deps(() => null));
    const lead = drawn.head.lead;
    if (lead?.kind !== "person") throw new Error("expected a person lead");
    expect(lead.picture).toStartWith("data:image/svg+xml");
    expect(lead.icon).toStartWith("data:image/svg+xml");
  });

  test("prefers the stored chat face over the saved profile face", () => {
    const [drawn] = dressedCards([card()], deps(() => "b".repeat(32), () => ({ avatar: HASH }) as never));
    const lead = drawn.head.lead;
    if (lead?.kind !== "person") throw new Error("expected a person lead");
    expect(lead.picture).toBe(`/avatar/${HASH}`);
  });
});
