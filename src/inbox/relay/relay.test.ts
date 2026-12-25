import { beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { attachRelay, networkFailure, notThePlatform, openRelay, ownOrAttach, readSession, replaceHungOwners, sessionLive } from "./index.ts";
import { db } from "../store/index.ts";
import { takeAlerts } from "../watch/index.ts";

beforeEach(() => {
  process.env.LOG_INBOX_STATE = mkdtempSync(join(tmpdir(), "relay"));
});

describe("one owner, every subscriber attached (rule 132)", () => {
  test("the owner records its session and every attached subscriber gets each event", async () => {
    const relay = await openRelay("discord", "acct");
    const session = readSession("discord", "acct")!;
    expect(session).toMatchObject({ platform: "discord", account: "acct", pid: process.pid, status: "starting", port: relay.port, subscribers: 0 });
    expect(session.token.length).toBeGreaterThan(20);
    const heard: Record<string, unknown>[] = [];
    const attached = attachRelay(session, (event) => heard.push(event));
    while (relay.subscribers() < 1) await Bun.sleep(10);
    expect(readSession("discord", "acct")!.subscribers).toBe(1);
    relay.setStatus("streaming");
    relay.broadcast({ kind: "message", text: "yo" });
    while (heard.length < 2) await Bun.sleep(10);
    await relay.close();
    const result = await attached;
    expect(heard[0]).toMatchObject({ type: "relayJoined", subscribers: 1 });
    expect(heard[1]).toEqual({ kind: "message", text: "yo" });
    expect(result).toMatchObject({ ok: true, events: 1 });
    expect(readSession("discord", "acct")).toBeNull();
  });

  test("a subscriber without the owner's token gets nothing", async () => {
    const relay = await openRelay("slack", "acct");
    const heard: Record<string, unknown>[] = [];
    const result = await attachRelay({ ...readSession("slack", "acct")!, token: "wrong" }, (event) => heard.push(event), 5);
    relay.broadcast({ text: "secret" });
    await relay.close();
    expect(heard).toEqual([]);
    expect(result.events).toBe(0);
  });

  test("an owner whose heartbeat went quiet is stopped loudly so the next start becomes the one owner", () => {
    const old = new Date(Date.now() - 120_000).toISOString();
    db().prepare("INSERT INTO owners (platform, account, pid, hostname, startedAt, heartbeat, status, port, token, subscribers, pidStartedAt) VALUES ('twitter', 'xAccount', 4242, 'h', ?, ?, 'streaming', 1, 't', 0, ?)").run(old, old, old);
    expect(sessionLive(readSession("twitter", "xAccount"), Date.now(), () => true)).toBe(false);
    const killed: number[] = [];
    const now = Date.now();
    expect(replaceHungOwners("twitter", ["xAccount"], now, (pid) => !killed.includes(pid), (pid) => killed.push(pid), () => old)).toEqual([]);
    expect(replaceHungOwners("twitter", ["xAccount"], now + 5_000, (pid) => !killed.includes(pid), (pid) => killed.push(pid), () => old)).toEqual([]);
    expect(killed).toEqual([]);
    expect(replaceHungOwners("twitter", ["xAccount"], now + 10_000, (pid) => !killed.includes(pid), (pid) => killed.push(pid), () => old)).toEqual(["xAccount"]);
    expect(killed).toEqual([4242]);
    expect(takeAlerts("session").join("\n")).toContain("HUNGOWNER twitter xAccount");
  });

  test("a quiet owner whose pid now belongs to another process is not killed", () => {
    const old = new Date(Date.now() - 120_000).toISOString();
    db().prepare("INSERT INTO owners (platform, account, pid, hostname, startedAt, heartbeat, status, port, token, subscribers, pidStartedAt) VALUES ('slack', 'reused', 4343, 'h', ?, ?, 'streaming', 1, 't', 0, ?)").run(old, old, old);
    const killed: number[] = [];
    const now = Date.now();
    const otherStart = () => new Date(now - 1_000).toISOString();
    replaceHungOwners("slack", ["reused"], now, () => true, (pid) => killed.push(pid), otherStart);
    expect(replaceHungOwners("slack", ["reused"], now + 10_000, () => true, (pid) => killed.push(pid), otherStart)).toEqual(["reused"]);
    expect(killed).toEqual([]);
    expect(takeAlerts("session").join("\n")).toContain("OWNERPIDREUSED slack reused");
  });

  test("the first watch owns the connection, and an inbox watch that loses is refused instead of opening a second", async () => {
    const emitted: string[] = [];
    const owned = await ownOrAttach("instagram", "acct", { inbox: true, onAttached: () => {}, run: async (emit) => (emit({ type: "message" }), emitted.push("ran"), 7) });
    expect(owned).toEqual({ owner: true, result: 7 });
    expect(db().prepare("SELECT status, port FROM owners WHERE platform = 'instagram'").get()).toEqual({ status: "stopped", port: 0 });
    expect(emitted).toEqual(["ran"]);
    const fresh = new Date().toISOString();
    db().prepare("INSERT OR REPLACE INTO owners (platform, account, pid, hostname, startedAt, heartbeat, status) VALUES ('instagram', 'acct', ?, 'h', ?, ?, 'streaming')").run(process.ppid, fresh, fresh);
    const lost = await ownOrAttach("instagram", "acct", { inbox: true, onAttached: () => {}, run: async () => 0 });
    expect("refused" in lost && lost.refused).toContain(`pid ${process.ppid} already owns`);
  });
});

describe("a catch-up's failure", () => {
  test("a network failure is tried again, never a refusal", () => {
    expect(networkFailure("reading the inbox: DNSError: Failed to perform, curl: (6) Could not resolve host: api.x.com. See https://curl.se/libcurl/c/libcurl-errors.html first for more details.")).toBe(true);
    expect(networkFailure("reading the inbox: Timeout: curl private transport failed (Timeout)")).toBe(true);
    expect(networkFailure("reading 123: ConnectionError: Connection reset by peer")).toBe(true);
    expect(networkFailure("CertificateVerifyError: Failed to perform, curl: (60) SSL: certificate subject name 'www.example.com' does not match target hostname 'api.x.com'")).toBe(true);
    expect(networkFailure("xchatReadFailed: X Chat unlocked but its messages didn't open: Failed to perform, curl: (28) Operation timed out after 32090 milliseconds with 0 bytes received")).toBe(true);
  });

  test("the platform refusing stays a refusal", () => {
    expect(networkFailure("reading the inbox: 429: Too Many Requests")).toBe(false);
    expect(networkFailure("reading the inbox: 226: this request looks like it might be automated")).toBe(false);
    expect(networkFailure("reading the inbox: governorBlocked: daily cap reached (500/day)")).toBe(false);
    expect(networkFailure("reading the inbox: 344 timeout after the daily limit")).toBe(false);
  });
});

describe("who stopped a catch-up", () => {
  test("a network failure or our own crash isn't the platform refusing", () => {
    expect(notThePlatform("DNSError: Failed to perform, curl: (6) Could not resolve host: api.x.com.")).toBe(true);
    expect(notThePlatform("xSessionHostError: name 'XCHAT_MEDIA_PART_BYTES' is not defined")).toBe(true);
    expect(notThePlatform("reading 1573640392803492002: platformError: channel 1573640392803492002 messages: the network dropped, Discord didn't answer")).toBe(true);
    expect(notThePlatform("CertificateVerifyError: Failed to perform, curl: (60) SSL: certificate subject name 'www.example.com' does not match target hostname 'api.x.com'")).toBe(true);
  });

  test("log's own read cap is retried once its window opens, never parked as the platform refusing", () => {
    expect(notThePlatform("reading 1156984415931600977: governorBlocked: hourly cap reached (120/h) — resume next hour")).toBe(true);
    expect(notThePlatform("governorBlocked: daily cap reached (500/day) — resume tomorrow")).toBe(true);
    expect(notThePlatform("governorBlocked: paused after 429: Too Many Requests")).toBe(false);
  });

  test("a Python import that fails on this machine is our own error, not the platform", () => {
    expect(notThePlatform("reading 1156984415931600977: ImportError: DLL load failed while importing win32clipboard: The specified module could not be found.")).toBe(true);
    expect(notThePlatform("reading the inbox: ImportError: cannot import name 'ArgsKwargs' from 'pydantic_core._pydantic_core' (unknown location)")).toBe(true);
    expect(notThePlatform("ModuleNotFoundError: No module named 'curl_cffi'")).toBe(true);
    expect(notThePlatform("reading the inbox: secretStoreNoCipher: no AES-GCM library is installed in C:/somewhere/python.exe (cryptography or pycryptodome), so sealed secrets cannot be opened from Python")).toBe(true);
    expect(notThePlatform("secretStoreNoCipher after 429: Too Many Requests")).toBe(false);
  });

  test("X Chat unlocking and then timing out is a network failure, not a locked account", () => {
    expect(notThePlatform("xchatReadFailed: X Chat unlocked but its messages didn't open: Failed to perform, curl: (28) Operation timed out after 32090 milliseconds with 0 bytes received.")).toBe(true);
    expect(notThePlatform("xchatLocked: X Chat didn't unlock with the saved PIN")).toBe(false);
    expect(notThePlatform("this account is locked")).toBe(false);
  });

  test("the platform's own refusal stays a refusal", () => {
    expect(notThePlatform("429: Too Many Requests")).toBe(false);
    expect(notThePlatform("226: this request looks like it might be automated")).toBe(false);
    expect(notThePlatform("your account is locked")).toBe(false);
    expect(notThePlatform("account suspended")).toBe(false);
    expect(notThePlatform(null)).toBe(false);
  });
});
