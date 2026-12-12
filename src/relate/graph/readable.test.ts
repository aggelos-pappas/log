import { afterEach, describe, expect, test } from "bun:test";
import { GraphUnreadable, openReadable, readDeps } from "./index.ts";
import type { GraphStore } from "./types.ts";

const original = { ...readDeps };
afterEach(() => Object.assign(readDeps, original));
const store = (name: string) => ({ name }) as unknown as GraphStore;

describe("reading the graph while its owner is writing it", () => {
  test("a file held for a moment opens on the retry", async () => {
    let tries = 0;
    readDeps.wait = async () => {};
    readDeps.open = (file) => {
      tries++;
      if (tries === 1) throw new Error("internal error");
      return store(file);
    };
    expect(((await openReadable("g/graph-2.rl")) as unknown as { name: string }).name).toBe("g/graph-2.rl");
  });

  test("a file still held falls back to the newest older snapshot", async () => {
    readDeps.wait = async () => {};
    readDeps.older = () => ["g/graph-1.rl", "g/graph-0.rl"];
    readDeps.open = (file) => {
      if (file === "g/graph-2.rl") throw new Error("internal error");
      return store(file);
    };
    expect(((await openReadable("g/graph-2.rl")) as unknown as { name: string }).name).toBe("g/graph-1.rl");
  });

  test("nothing opens: graphUnreadable says so", async () => {
    readDeps.wait = async () => {};
    readDeps.older = () => ["g/graph-1.rl"];
    readDeps.open = () => {
      throw new Error("internal error");
    };
    await expect(openReadable("g/graph-2.rl")).rejects.toBeInstanceOf(GraphUnreadable);
  });
});
