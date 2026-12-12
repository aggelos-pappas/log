import { describe, expect, test } from "bun:test";
import { LOG_MAP_URI } from "../types.ts";
import { buildIdOf, logMapBuildId, logMapUri } from "./buildId.ts";

describe("the log map build id", () => {
  test("changes when one part changes and stays the same otherwise", () => {
    expect(buildIdOf(["a:1:2", "b:3:4"])).toBe(buildIdOf(["a:1:2", "b:3:4"]));
    expect(buildIdOf(["a:1:2", "b:3:4"])).not.toBe(buildIdOf(["a:1:2", "b:3:5"]));
  });

  test("the resource uri carries it, so a host caching by uri re-reads a new build", () => {
    expect(logMapBuildId()).toMatch(/^[0-9a-z]+$/);
    expect(logMapUri()).toBe(`${LOG_MAP_URI}/${logMapBuildId()}`);
  });
});
