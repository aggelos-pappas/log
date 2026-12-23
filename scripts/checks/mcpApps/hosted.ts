import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { freePort } from "./render.ts";

const root = join(import.meta.dir, "..", "..", "..");

interface Team {
  teamId: string;
  accessToken: string;
  session: string;
  csrf: string;
}

export interface Hosted {
  origin: string;
  lines: string[];
  connect: (name: string, capabilities: Record<string, unknown>) => Promise<Client>;
  team: (method: string, path: string, body?: unknown) => Promise<{ status: number; body: unknown }>;
  stop: () => Promise<void>;
}

async function firstLine(stream: ReadableStream<Uint8Array>): Promise<string> {
  let text = "";
  for await (const chunk of stream) {
    text += new TextDecoder().decode(chunk);
    if (text.includes("\n")) break;
  }
  return text.split("\n", 1)[0] ?? "";
}

async function until<T>(what: string, look: () => T | null | undefined | Promise<T | null | undefined>, lines: string[], ms = 25_000): Promise<T> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const found = await look();
    if (found) return found;
    await Bun.sleep(100);
  }
  throw new Error(`mcpApps: ${what} took over ${ms / 1000} s:\n${lines.slice(-20).join("\n")}`);
}

export async function startHosted(folder: string, env: Record<string, string>): Promise<Hosted> {
  const running: ReturnType<typeof Bun.spawn>[] = [];
  const stop = async (): Promise<void> => {
    for (const child of running) child.kill();
    await Promise.all(running.map((child) => child.exited));
  };
  try {
    return await linkedMachine(folder, env, running, stop);
  } catch (error) {
    await stop();
    throw error;
  }
}

async function linkedMachine(folder: string, env: Record<string, string>, running: ReturnType<typeof Bun.spawn>[], stop: () => Promise<void>): Promise<Hosted> {
  const port = freePort();
  const origin = `http://127.0.0.1:${port}`;
  const lines: string[] = [];
  const keep = async (stream: ReadableStream<Uint8Array>): Promise<void> => {
    for await (const chunk of stream) lines.push(...new TextDecoder().decode(chunk).split(/\r?\n/).filter(Boolean));
  };
  const service = Bun.spawn([process.env.LOG_SERVICE_PYTHON ?? process.env.LOG_PYTHON ?? "python", join(import.meta.dir, "hostedService.py"), join(folder, "service.db"), String(port)], {
    cwd: folder,
    env: { ...env, PYTHONPATH: join(root, "python"), PYTHONDONTWRITEBYTECODE: "1" },
    stdout: "pipe",
    stderr: "pipe",
    windowsHide: true,
  });
  running.push(service);
  void keep(service.stderr);
  const said = await firstLine(service.stdout);
  if (!said) throw new Error(`mcpApps: the hosted service did not start:\n${lines.join("\n")}`);
  const seeded = JSON.parse(said) as Team;
  const team: Hosted["team"] = async (method, path, body) => {
    const answer = await fetch(`${origin}/api/v1/teams/${seeded.teamId}/${path}`, {
      method,
      headers: { cookie: `logSession=${seeded.session}`, "x-csrf-token": seeded.csrf, "content-type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: answer.status, body: await answer.json().catch(() => null) };
  };
  await until("the hosted service", () => fetch(`${origin}/.well-known/oauth-protected-resource`).then((answer) => answer.ok, () => false), lines);
  const machine = Bun.spawn([process.execPath, join(root, "bin", "log.ts"), "runtime", "link", "--origin", origin, "--noOpen"], { cwd: root, env: { ...env, TZ: "UTC" }, stdout: "pipe", stderr: "pipe", windowsHide: true });
  running.push(machine);
  void keep(machine.stdout);
  void keep(machine.stderr);
  const code = await until("the machine's link code", () => lines.map((line) => /Code: (\S+)/.exec(line)?.[1]).find(Boolean), lines);
  const approved = await team("POST", `links/${code}/approve`);
  if (approved.status !== 200) throw new Error(`mcpApps: linking the machine answered ${approved.status}: ${JSON.stringify(approved.body)}`);
  await until("the machine's bridge", () => lines.some((line) => line.includes("lease held")), lines);
  return {
    origin,
    lines,
    team,
    async connect(name, capabilities) {
      const client = new Client({ name, version: "0.0.0" }, { capabilities: capabilities as never });
      await client.connect(new StreamableHTTPClientTransport(new URL(`${origin}/mcp`), { requestInit: { headers: { authorization: `Bearer ${seeded.accessToken}` } } }) as never);
      return client;
    },
    stop,
  };
}
