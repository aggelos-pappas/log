import { describe, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startLink, waitForLink } from "./client.ts";
import { runtimeCommand, runtimeDeps } from "../../cli/runtime/index.ts";

function answer(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

describe("linking a computer with one approval", () => {
  test("starting a link sends only the challenge hash and the device name, never the proof", async () => {
    const dir = mkdtempSync(join(tmpdir(), "runtimeLink-"));
    const sent: Record<string, unknown>[] = [];
    const fetcher = (async (url: string, init: RequestInit) => { sent.push({ url, ...JSON.parse(String(init.body)) }); return answer(201, { userCode: "ABCD-2345", verifyUrl: "https://log.example/console/link?code=ABCD-2345", pollToken: "p".repeat(40), intervalSeconds: 3, expiresAt: "2030-01-01T00:00:00Z" }); }) as typeof fetch;
    const started = await startLink("https://log.example", "Sam's laptop", dir, fetcher);
    expect("code" in started).toBe(false);
    expect(sent[0].url).toBe("https://log.example/api/v1/runtime/links");
    expect(Object.keys(sent[0]).sort()).toEqual(["challengeHash", "deviceName", "url"]);
    expect(String(sent[0].challengeHash)).toMatch(/^[0-9a-f]{64}$/);
  });

  test("waiting polls until approved and hands back the one-time pairing token", async () => {
    const states = [answer(200, { status: "pending" }), answer(503, {}), answer(200, { status: "approved", pairingToken: "t".repeat(40) })];
    const slept: number[] = [];
    const got = await waitForLink("https://log.example", { pollToken: "p".repeat(40), intervalSeconds: 2, expiresAt: "2999-01-01T00:00:00Z" }, (async () => states.shift()!) as unknown as typeof fetch, async (ms) => { slept.push(ms); });
    expect(got).toEqual({ pairingToken: "t".repeat(40) });
    expect(slept).toEqual([2000, 2000]);
  });

  test("an expired link is said plainly", async () => {
    let clock = 0;
    const got = await waitForLink("https://log.example", { pollToken: "p".repeat(40), intervalSeconds: 1, expiresAt: new Date(5000).toISOString() }, (async () => answer(200, { status: "pending" })) as unknown as typeof fetch, async () => { clock += 3000; }, () => clock);
    expect(got).toMatchObject({ ok: false, code: "linkExpired" });
  });

  test("log runtime link shows the code, opens the browser and stops on a refusal", async () => {
    const saved = { ...runtimeDeps };
    const lines: string[] = [];
    const opened: string[] = [];
    runtimeDeps.startLink = async () => ({ userCode: "ABCD-2345", verifyUrl: "https://log.example/console/link?code=ABCD-2345", pollToken: "p".repeat(40), intervalSeconds: 1, expiresAt: "2999-01-01T00:00:00Z" });
    runtimeDeps.waitForLink = async () => ({ ok: false, code: "linkExpired", message: "the link code expired" });
    runtimeDeps.openBrowser = (url) => { opened.push(url); return true; };
    try {
      const result = await runtimeCommand.run({ err: (line: string) => lines.push(line) } as never, ["link", "--origin", "https://log.example"]);
      expect(result.code).toBe(1);
      expect(result.error).toBe("runtimeLinkExpired");
      expect(opened).toEqual(["https://log.example/console/link?code=ABCD-2345"]);
      expect(lines.join("\n")).toContain("ABCD-2345");
      const quiet = await runtimeCommand.run({ err: (line: string) => lines.push(line) } as never, ["link", "--noOpen"]);
      expect(quiet.code).toBe(1);
      expect(opened).toHaveLength(1);
      expect(lines.join("\n")).toContain("Open https://log.example/console/link?code=ABCD-2345");
    } finally {
      Object.assign(runtimeDeps, saved);
    }
  });
});
