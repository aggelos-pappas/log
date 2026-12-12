import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { fingerprintOf, keptUntilChange } from "./index.ts";

const SQL = "SELECT (SELECT MAX(seq) FROM messages) AS f";

function world(): Database {
  const handle = new Database(":memory:");
  handle.run("CREATE TABLE messages (seq INTEGER PRIMARY KEY, text TEXT)");
  handle.run("INSERT INTO messages (text) VALUES ('hi')");
  return handle;
}

test("a kept answer is reused until a new message lands, then read again", () => {
  const handle = world();
  const kept = keptUntilChange<number>(SQL);
  let reads = 0;
  const read = () => (reads += 1);
  expect(kept(handle, "all", read)).toBe(kept(handle, "all", read));
  expect(reads).toBe(1);
  handle.run("INSERT INTO messages (text) VALUES ('new')");
  kept(handle, "all", read);
  expect(reads).toBe(2);
});

test("a different key is read again even when nothing changed", () => {
  const handle = world();
  const kept = keptUntilChange<string>(SQL);
  expect(kept(handle, "one", () => "one")).not.toBe(kept(handle, "two", () => "two"));
});

test("a fingerprint that can't be read never matches, so nothing stale is served", () => {
  const handle = new Database(":memory:");
  expect(fingerprintOf(handle, SQL)).not.toBe(fingerprintOf(handle, SQL));
});
