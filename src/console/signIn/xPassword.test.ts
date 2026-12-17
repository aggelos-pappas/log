import { describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { signInConsoleAccount } from "./client.ts";
import { challengeRoot, cookieText, holdChallenge, takeChallenge, type XLoginAnswer } from "./helpers/xPassword.ts";

function env() {
  return { LOG_HOME: mkdtempSync(join(tmpdir(), "xPassword-")) };
}

describe("an X account signs in with its password", () => {
  test("X asking for a code holds the sign-in privately and hands back only a challenge id", async () => {
    const home = env();
    const asked: Record<string, unknown>[] = [];
    const xLogin = async (spec: Record<string, unknown>): Promise<XLoginAnswer> => { asked.push(spec); return { ok: true, done: false, challenge: "code", prompt: "Check your email", state: { flowToken: "heldFlowToken" } }; };
    const answer = await signInConsoleAccount({ platform: "x", method: "password", account: "@sam", username: "sam", password: "pw" }, home, { xLogin });
    expect(asked[0]).toEqual({ step: "begin", username: "sam", password: "pw" });
    expect(answer.signedIn).toBe(false);
    expect(answer.next).toBe("code");
    expect(answer.challenge?.prompt).toBe("Check your email");
    expect(answer.challenge?.id).toMatch(/^[0-9a-f]{32}$/);
    expect(JSON.stringify(answer)).not.toContain("heldFlowToken");
    expect(readdirSync(challengeRoot(home))).toHaveLength(1);
  });

  test("the code continues the held sign-in once, and a second use is refused", async () => {
    const home = env();
    const id = holdChallenge({ account: "sam", platform: "twitter", state: { flowToken: "heldFlowToken" }, kind: "code" }, Date.now(), home);
    const asked: Record<string, unknown>[] = [];
    const xLogin = async (spec: Record<string, unknown>): Promise<XLoginAnswer> => { asked.push(spec); return { ok: false, code: "signInRefused", detail: "wrong code" }; };
    const first = await signInConsoleAccount({ platform: "x", method: "code", account: "sam", challengeId: id, answer: "123456" }, home, { xLogin });
    expect(asked[0]).toEqual({ step: "continue", state: { flowToken: "heldFlowToken" }, answer: "123456" });
    expect(first.detail).toBe("wrong code");
    const again = await signInConsoleAccount({ platform: "x", method: "code", account: "sam", challengeId: id, answer: "123456" }, home, { xLogin });
    expect(again.detail).toContain("expired");
    expect(asked).toHaveLength(1);
  });

  test("a held sign-in is refused to another account and after 15 minutes", () => {
    const home = env();
    const id = holdChallenge({ account: "sam", platform: "twitter", state: {}, kind: "code" }, 0, home);
    expect(takeChallenge(id, 16 * 60 * 1000, home)).toBeNull();
    expect(takeChallenge("../../etc/passwd", 0, home)).toBeNull();
  });

  test("a password on a platform with no password sign-in is still refused", async () => {
    await expect(signInConsoleAccount({ platform: "discord", method: "password", account: "sam", username: "sam", password: "pw" }, env())).rejects.toThrow("passwordSignInUnavailable");
    await expect(signInConsoleAccount({ platform: "discord", method: "code", account: "sam", challengeId: "a".repeat(32), answer: "1" }, env())).rejects.toThrow("passwordSignInUnavailable");
  });

  test("X's cookies are handed on in the shape the cookie sign-in reads", () => {
    expect(JSON.parse(cookieText({ auth_token: "a", ct0: "c" }))).toEqual([{ name: "auth_token", value: "a", domain: ".x.com", path: "/" }, { name: "ct0", value: "c", domain: ".x.com", path: "/" }]);
  });
});
