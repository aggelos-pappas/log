import { spawn } from "node:child_process";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { getState, putState } from "../../storage/state/index.ts";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { appendLiveLine, liveLogDir } from "../../observability/liveLog/index.ts";
import { codeStampWatcher } from "../freshness/index.ts";
import { recordMcpProcess } from "../processes/index.ts";
import { isModernMessage } from "../stateless/index.ts";
import { rootFollower } from "../../release/installed/index.ts";
import { listJobs, statusOf } from "../jobs/index.ts";
import { callName, cancelledId, discoverProbe, idKey, initialized, isRequest, isResponse, parseMessage, replayedInitialize, restartedMidCall, toolsChanged } from "./helpers/index.ts";
import { recordShapedError } from "./helpers/selfHeal.ts";
import { CHECK_EVERY_MS, CRASH_WINDOW_MS, HELD_CALL_MAX_MS, INIT_TIMEOUT_MS, MAX_CRASHES, RELOAD_WAIT_MS } from "./types.ts";
import type { ChildEvents, ReloadChild, ReloadDeps, ReloadState, RpcId, RpcMessage } from "./types.ts";
import { logHome } from "../../config/logHome/index.ts";

interface Slot {
  child: ReloadChild;
  generation: number;
  stamp: number;
  root: string;
}

interface PendingCall {
  id: RpcId;
  what: string;
  since: number;
  generation: number;
}

interface Swap {
  slot: Slot;
  replayId: string;
  timer: ReturnType<typeof setTimeout> | null;
  reason: string;
  legacy: boolean;
}

export class ReloadProxy {
  private current: Slot | null = null;
  private swap: Swap | null = null;
  private generation = 0;
  private initialize: RpcMessage | null = null;
  private modern = false;
  private pending = new Map<string, PendingCall>();
  private queue: string[] = [];
  private crashes: number[] = [];
  private killed = new Set<number>();
  private retired: Slot[] = [];
  private failedCode: string | null = null;
  private state: ReloadState;

  constructor(private deps: ReloadDeps) {
    this.state = { proxyPid: process.pid, childPid: 0, childStamp: 0, childRoot: "", startedAt: new Date(deps.now()).toISOString(), reloads: 0, lastReloadAt: null, waitingOn: null, lastError: null };
  }

  start(): void {
    this.current = this.launch();
    this.save();
  }

  private launch(): Slot {
    const generation = ++this.generation;
    const root = this.root();
    const stamp = this.deps.stamp();
    const child = this.deps.startChild(this.events(generation), root);
    return { child, generation, stamp, root };
  }

  private root(): string {
    return this.deps.root?.() ?? "";
  }

  private code(): string {
    return `${this.root()}|${this.deps.stamp()}`;
  }

  private events(generation: number): ChildEvents {
    return { onLine: (line) => this.fromChild(generation, line), onExit: (code) => this.childExit(generation, code) };
  }

  private save(): void {
    this.state = { ...this.state, childPid: this.current?.child.pid ?? 0, childStamp: this.current?.stamp ?? 0, childRoot: this.current?.root ?? "" };
    this.deps.record(this.state);
  }

  fromClient(line: string): void {
    const message = parseMessage(line);
    if (message?.method === "initialize" && isRequest(message)) this.initialize = message;
    else if (isModernMessage(message)) this.modern = true;
    if (!this.swap && !this.current) {
      if (message && isRequest(message)) this.deps.toClient(restartedMidCall(message.id, this.state.lastError ?? "the server isn't running"));
      return;
    }
    if (this.swap || !this.current) {
      this.queue.push(line);
      return;
    }
    if (message && isRequest(message) && message.method !== "initialize" && this.reloadDue()) {
      this.queue.push(line);
      this.reload("the code changed");
      return;
    }
    if (message && isRequest(message)) this.pending.set(idKey(message.id), { id: message.id, what: callName(message), since: this.deps.now(), generation: this.current.generation });
    const cancelled = message ? cancelledId(message) : null;
    const dropped = cancelled === null ? undefined : this.pending.get(idKey(cancelled));
    if (cancelled !== null && dropped) {
      this.pending.delete(idKey(cancelled));
      this.deps.log(`✕ the client cancelled ${dropped.what} after ${Math.round((this.deps.now() - dropped.since) / 1000)} s: the server runs it to its end and keeps its answer as a job, and no reload waits on it`);
    }
    const holder = dropped ? this.retired.find((slot) => slot.generation === dropped.generation) : undefined;
    (holder ?? this.current).child.write(line);
  }

  private callsOf(generation: number): PendingCall[] {
    return [...this.pending.values()].filter((call) => call.generation === generation);
  }

  private answerLost(generation: number, why: string): void {
    for (const { id } of this.callsOf(generation)) {
      this.deps.toClient(restartedMidCall(id, why));
      this.pending.delete(idKey(id));
    }
  }

  private fromRetired(generation: number, line: string): void {
    const message = parseMessage(line);
    if (message?.method === "notifications/progress" && this.callsOf(generation).length) this.deps.toClient(line);
    if (!message || !isResponse(message) || this.pending.get(idKey(message.id))?.generation !== generation) return;
    this.pending.delete(idKey(message.id));
    this.deps.toClient(line);
  }

  private fromChild(generation: number, line: string): void {
    if (this.swap && generation === this.swap.slot.generation) {
      const message = parseMessage(line);
      if (message && isResponse(message) && message.id === this.swap.replayId) this.finishSwap(message);
      return;
    }
    if (this.retired.some((slot) => slot.generation === generation)) {
      this.fromRetired(generation, line);
      return;
    }
    if (!this.current || generation !== this.current.generation) return;
    const message = parseMessage(line);
    if (message && isResponse(message)) this.pending.delete(idKey(message.id));
    this.deps.toClient(line);
  }

  private childExit(generation: number, code: number | null): void {
    if (this.killed.delete(generation)) return;
    if (this.retired.some((slot) => slot.generation === generation)) {
      this.retired = this.retired.filter((slot) => slot.generation !== generation);
      this.answerLost(generation, `it exited with ${code}`);
      return;
    }
    if (this.swap && generation === this.swap.slot.generation) {
      this.failSwap(`the new server exited with ${code} before it answered`);
      return;
    }
    if (!this.current || generation !== this.current.generation) return;
    const why = `it exited with ${code}`;
    this.answerLost(generation, why);
    const now = this.deps.now();
    this.crashes = [...this.crashes.filter((at) => now - at < CRASH_WINDOW_MS), now];
    this.current = null;
    if (this.swap) {
      this.deps.log(`log MCP server ${why} while the new one was starting; the new one takes over`);
      this.save();
      return;
    }
    if (this.crashes.length > MAX_CRASHES) {
      this.state.lastError = `the log MCP server crashed ${this.crashes.length} times in a minute (last: ${why}); the proxy stays up and starts it again on the next code change`;
      recordShapedError({ code: "mcpServerCrashed", message: this.state.lastError, at: new Date(now).toISOString() });
      this.deps.log(this.state.lastError);
      this.failedCode = this.code();
      this.save();
      return;
    }
    this.deps.log(`log MCP server ${why}; starting it again`);
    this.reload(why);
  }

  reloadDue(): boolean {
    if (!this.current || this.swap || !(this.initialize || this.modern)) return false;
    const moved = this.root() !== this.current.root;
    if ((!moved && this.deps.stamp() <= this.current.stamp) || this.code() === this.failedCode) return false;
    const now = this.deps.now();
    const calls = this.callsOf(this.current.generation).filter((p) => now - p.since < RELOAD_WAIT_MS).map((p) => `${p.what} for ${Math.round((now - p.since) / 1000)} s`);
    const busy = calls.length ? [`${calls.length} call(s) in flight: ${calls.join(", ")}`] : [];
    this.state.waitingOn = busy.length ? busy.join(", ") : null;
    if (busy.length) this.save();
    return busy.length === 0;
  }

  tick(): void {
    this.sweepRetired();
    if (!this.current && !this.swap && this.code() !== this.failedCode) {
      this.reload("a crash, now the code changed");
      return;
    }
    if (this.reloadDue()) this.reload("the code changed");
  }

  private reload(reason: string): void {
    const slot = this.launch();
    if (!this.initialize && !this.modern) {
      this.adopt(slot, reason, false);
      return;
    }
    const replayId = `logMcpReload-${slot.generation}`;
    const timer = setTimeout(() => this.failSwap(`the new server didn't answer in ${INIT_TIMEOUT_MS / 1000} s`), INIT_TIMEOUT_MS);
    this.swap = { slot, replayId, timer, reason, legacy: this.initialize !== null };
    slot.child.write(this.initialize ? replayedInitialize(this.initialize, replayId) : discoverProbe(replayId));
  }

  private finishSwap(answer: RpcMessage): void {
    const swap = this.swap!;
    if (swap.timer) clearTimeout(swap.timer);
    if (answer.error) {
      this.failSwap(`the new server refused its first message: ${JSON.stringify(answer.error).slice(0, 200)}`);
      return;
    }
    if (swap.legacy) swap.slot.child.write(initialized());
    this.swap = null;
    this.adopt(swap.slot, swap.reason, swap.legacy);
  }

  private adopt(slot: Slot, reason: string, legacy: boolean): void {
    const old = this.current;
    if (old) {
      const kept = [...this.deps.jobsRunning(old.child.pid), ...this.callsOf(old.generation).map((call) => call.what)];
      if (kept.length) {
        this.retired.push(old);
        this.deps.log(`the old server (pid ${old.child.pid}) keeps running ${kept.join(", ")} until it ends; every new call goes to the new code`);
      } else {
        this.killed.add(old.generation);
        old.child.kill();
      }
    }
    this.current = slot;
    const reloaded = old !== null || reason !== "start";
    if (reloaded) {
      this.state.reloads += 1;
      this.state.lastReloadAt = new Date(this.deps.now()).toISOString();
      this.state.waitingOn = null;
      this.state.lastError = null;
      this.deps.log(`log MCP server reloaded (${reason}): pid ${slot.child.pid} runs the code from ${new Date(slot.stamp).toISOString()}`);
      if (legacy) this.deps.toClient(toolsChanged());
      this.recordReload(reason, old?.child.pid ?? 0, slot.child.pid);
    }
    this.save();
    this.flush();
  }

  private failSwap(why: string): void {
    const swap = this.swap;
    if (!swap) return;
    if (swap.timer) clearTimeout(swap.timer);
    this.swap = null;
    this.killed.add(swap.slot.generation);
    swap.slot.child.kill();
    this.failedCode = `${swap.slot.root}|${swap.slot.stamp}`;
    this.state.lastError = `the new code didn't start (${why}), so the server stays on the code it had; it tries again on the next change`;
    recordShapedError({ code: "mcpReloadFailed", message: why, at: new Date(this.deps.now()).toISOString() });
    this.deps.log(this.state.lastError);
    this.save();
    if (!this.current) {
      for (const line of this.queue.splice(0)) {
        const message = parseMessage(line);
        if (message && isRequest(message)) this.deps.toClient(restartedMidCall(message.id, why));
      }
      return;
    }
    this.flush();
  }

  private sweepRetired(): void {
    const now = this.deps.now();
    this.retired = this.retired.filter((slot) => {
      const calls = this.callsOf(slot.generation);
      if (calls.some((call) => now - call.since < HELD_CALL_MAX_MS) || this.deps.jobsRunning(slot.child.pid).length) return true;
      this.answerLost(slot.generation, `it ran for over ${HELD_CALL_MAX_MS / 60_000} minutes on the old code`);
      this.killed.add(slot.generation);
      slot.child.kill();
      this.deps.log(`the old server (pid ${slot.child.pid}) finished what it was running and stopped`);
      return false;
    });
  }

  private flush(): void {
    for (const line of this.queue.splice(0)) this.fromClient(line);
  }

  private recordReload(reason: string, fromPid: number, toPid: number): void {
    try {
      const dir = join(logHome(), "mcp");
      mkdirSync(dir, { recursive: true });
      appendFileSync(join(dir, "reloads.jsonl"), `${JSON.stringify({ at: new Date(this.deps.now()).toISOString(), reason, fromPid, toPid, reloads: this.state.reloads })}\n`);
    } catch {
    }
  }

  close(): void {
    for (const slot of [this.current, this.swap?.slot, ...this.retired]) {
      if (!slot) continue;
      this.killed.add(slot.generation);
      slot.child.kill();
    }
  }
}

export function reloadStateFile(): string {
  return process.env.LOG_MCP_RELOAD_FILE || join(logHome(), "mcp", "reload.json");
}

export function readReloadState(file = reloadStateFile()): ReloadState | null {
  return getState<ReloadState>("mcpReload", file, { legacyFile: file })?.body ?? null;
}

function spawnServerChild(root: string, events: ChildEvents): ReloadChild {
  const child = spawn(process.execPath, [join(root, "bin", "logMcp.ts"), "--child"], { cwd: root, stdio: ["pipe", "pipe", "inherit"], windowsHide: true, env: process.env });
  createInterface({ input: child.stdout! }).on("line", events.onLine);
  child.on("exit", (code) => events.onExit(code));
  return {
    pid: child.pid ?? 0,
    write: (line) => {
      if (!child.stdin!.destroyed) child.stdin!.write(`${line}\n`);
    },
    kill: () => {
      try {
        child.kill();
      } catch {
      }
    },
  };
}

export function runReloadProxy(root: string): void {
  const dir = liveLogDir();
  const file = reloadStateFile();
  const follower = rootFollower(root);
  let stamps = codeStampWatcher(root);
  let recorded = root;
  const startedAt = new Date().toISOString();
  const proxy = new ReloadProxy({
    startChild: (events, from) => spawnServerChild(from, events),
    root: () => follower.current(),
    stamp: () => stamps.current(),
    jobsRunning: (pid) => listJobs().filter((job) => job.pid === pid && statusOf(job) === "running").map((job) => `job ${job.id} (${job.tool})`),
    toClient: (line) => process.stdout.write(`${line}\n`),
    log: (line) => {
      process.stderr.write(`${line}\n`);
      appendLiveLine(dir, "mcp", "err", line);
    },
    record: (state) => {
      if (state.childRoot && state.childRoot !== recorded) {
        recorded = state.childRoot;
        recordMcpProcess({ pid: process.pid, parentPid: process.ppid ?? null, role: "proxy", root: recorded, startedAt });
      }
      try {
        putState("mcpReload", file, state);
      } catch {
      }
      try {
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, JSON.stringify(state));
      } catch {
      }
    },
    now: () => Date.now(),
  });
  proxy.start();
  let checking = false;
  const timer = setInterval(() => {
    if (checking) return;
    checking = true;
    if (follower.refresh()) {
      stamps.close();
      stamps = codeStampWatcher(follower.current());
    }
    void stamps.refreshAsync().finally(() => {
      checking = false;
      proxy.tick();
    });
  }, CHECK_EVERY_MS);
  const input = createInterface({ input: process.stdin });
  input.on("line", (line) => proxy.fromClient(line));
  input.on("close", () => {
    clearInterval(timer);
    stamps.close();
    proxy.close();
    process.exit(0);
  });
}
