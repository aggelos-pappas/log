import { afterEach, describe, expect, test } from "bun:test";
import { governorCommand, governorDeps } from "./index.ts";
import type { WorkspaceAccount } from "../../platformKit/account/index.ts";

const account = (platform: string, name: string): WorkspaceAccount => ({ id: name, platform, account: name, displayName: null, status: "unknown", sessionState: "loggedIn", browserLocation: null, revision: 1 });
const original = { ...governorDeps };
const resets: { account: string; reason: string }[] = [];
const context = { err: () => {}, out: () => {} } as never;

function stub(): void {
  resets.length = 0;
  governorDeps.accounts = () => [account("discord", "discordOne"), account("twitter", "xOne"), account("discord", "discordTwo")];
  governorDeps.reset = (name, reason) => void resets.push({ account: name, reason });
  governorDeps.launches = () => [];
}

afterEach(() => Object.assign(governorDeps, original));

describe("the owner clears a browser launch budget so the browser opens again now", () => {
  test("one account by name, recorded with who said it and why", async () => {
    stub();
    const result = await governorCommand.run(context, ["resetLaunches", "--account", "discordOne", "--by", "the owner", "--reason", "open discord now"]);
    expect(result.code).toBe(0);
    expect(resets).toEqual([{ account: "discordOne", reason: "the owner: open discord now" }]);
    expect(result.stdout).toContain("can open a browser now");
  });

  test("all on one platform clears only that platform's accounts", async () => {
    stub();
    const result = await governorCommand.run(context, ["resetLaunches", "--account", "all", "--platform", "discord", "--by", "the owner"]);
    expect(result.code).toBe(0);
    expect(resets.map((r) => r.account)).toEqual(["discordOne", "discordTwo"]);
  });

  test("an account log doesn't know is refused and nothing is recorded", async () => {
    stub();
    const result = await governorCommand.run(context, ["resetLaunches", "--account", "nobodyHere", "--by", "the owner"]);
    expect(result.code).toBe(1);
    expect(result.error).toBe("accountNotFound");
    expect(resets).toEqual([]);
  });

  test("who said it is required", async () => {
    stub();
    const result = await governorCommand.run(context, ["resetLaunches", "--account", "discordOne"]);
    expect(result.code).toBe(1);
    expect(resets).toEqual([]);
  });
});
