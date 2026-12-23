import { Database } from "bun:sqlite";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { newestIn, repliesFor, repliesIn, saveReplies } from "../../index.ts";

type Chat = "james" | "sam";
type Do = [string, Chat, number];
interface Shot {
  do: Do;
  newest: Record<Chat, number>;
  saved: Record<Chat, { mark: number; for: number }>;
  reads: number;
  card: Record<Chat, number>;
}
interface Waiting {
  turn: number;
  chat: Chat;
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  value: unknown;
}

interface CardOffer {
  about: { card: string; title: string; platform: string; person: null; chatId: string; text: string };
  placeholder: string;
  buttons: [];
  replyIn: string;
}
interface CardStore {
  gatherAsks: (offers: readonly CardOffer[]) => Promise<void>;
  hearAsks: (offer: CardOffer, element: { isConnected: boolean }, hear: (asks: readonly unknown[], replies: readonly string[]) => void) => void;
}

const chats: Chat[] = ["james", "sam"];
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));
Object.assign(globalThis, { window: { setTimeout: () => 1, clearTimeout: () => undefined }, document: { visibilityState: "visible" } });

let answer: (path: string) => Promise<unknown> = async () => ({});
const cardStore = "../../../map/app/asks/store.ts";
const { gatherAsks, hearAsks } = (await import(cardStore)) as CardStore;
globalThis.fetch = (async (path: string) => {
  const body = await answer(path);
  return { ok: true, status: 200, json: async () => body };
}) as unknown as typeof fetch;

function random(seed: number): () => number {
  let at = seed >>> 0;
  return () => {
    at = (at + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(at ^ (at >>> 15), at | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

async function recorded(name: string, steps: readonly Do[]): Promise<Shot[]> {
  const handle = new Database(":memory:");
  handle.exec("CREATE TABLE state (scope TEXT NOT NULL, key TEXT NOT NULL, body TEXT NOT NULL, updatedAt INTEGER NOT NULL, PRIMARY KEY (scope, key)); CREATE TABLE messages (messageKey TEXT, chatId TEXT, sentAt TEXT, sentAtMs INTEGER, seq INTEGER)");
  const idOf = (chat: Chat) => `${name}:${chat}`;
  const land = (chat: Chat, number: number) => handle.prepare("INSERT INTO messages VALUES (?, ?, ?, ?, ?)").run(`${idOf(chat)}:${number}`, idOf(chat), new Date(number).toISOString(), number, number);
  const newest: Record<Chat, number> = { james: 1, sam: 1 };
  const marks = new Map<string, string>();
  const waiting: Waiting[] = [];
  const offerFor = (chat: Chat): CardOffer => ({ about: { card: `${name}:${chat}`, title: chat, platform: "x", person: null, chatId: idOf(chat), text: "" }, placeholder: "", buttons: [], replyIn: idOf(chat) });
  const shown = (chat: Chat): number => {
    let at = 0;
    hearAsks(offerFor(chat), { isConnected: false }, (_, replies) => {
      at = replies.length ? Number(replies[0]!.split(" ").pop()) : 0;
    });
    return at;
  };
  const savedIn = (chat: Chat) => {
    const row = handle.prepare("SELECT body FROM state WHERE scope = 'cardReplies' AND key = ?").get(idOf(chat)) as { body: string } | null;
    const body = row ? (JSON.parse(row.body) as { options: string[]; newest: string }) : null;
    return { mark: body ? Number(body.newest.split(":").pop()) : 0, for: body ? Number(body.options[0]!.split(" ").pop()) : 0 };
  };
  let reads = 0;
  const shot = (step: Do): Shot => ({ do: step, newest: { ...newest }, saved: { james: savedIn("james"), sam: savedIn("sam") }, reads, card: { james: shown("james"), sam: shown("sam") } });
  for (const chat of chats) land(chat, 1);
  const shots = [shot(["start", "james", 0])];
  for (const step of steps) {
    const [verb, chat, number] = step;
    let taken: Do | null = step;
    if (verb === "land") land(chat, ++newest[chat]);
    if (verb === "tell") marks.set(`${chat}:${newest[chat]}`, newestIn(idOf(chat), handle)!.mark);
    if (verb === "save") {
      const before = JSON.stringify(savedIn(chat));
      const after = marks.get(`${chat}:${number}`) ?? "neverTold";
      const { shown: put } = saveReplies(repliesIn([{ chat: idOf(chat), after, options: [`written for ${number}`] }]), 1e12, handle);
      if (!put.length) {
        if (JSON.stringify(savedIn(chat)) !== before) throw new Error("a refused save changed what is kept");
        taken = null;
      }
    }
    if (verb === "read") {
      const turn = ++reads;
      answer = (path) => {
        const asked = new URL(path, "http://log").searchParams.getAll("chat");
        const value = { asks: [], replies: repliesFor(asked, handle) };
        return new Promise((resolve, reject) => waiting.push({ turn, chat, resolve, reject, value }));
      };
      void gatherAsks([offerFor(chat)]);
    }
    if (verb === "arrive" || verb === "lose") {
      const one = waiting.splice(waiting.findIndex(({ turn }) => turn === number), 1)[0]!;
      if (verb === "arrive") one.resolve(one.value);
      else one.reject(new Error("lost on the way"));
      await settled();
      taken = [verb, one.chat, number];
    }
    if (taken) shots.push(shot(taken));
  }
  handle.close();
  return shots;
}

function wander(next: () => number): Do[] {
  const pick = <Item>(items: readonly Item[]): Item => items[Math.floor(next() * items.length)]!;
  const steps: Do[] = [];
  const newest: Record<Chat, number> = { james: 1, sam: 1 };
  const told: [Chat, number][] = [];
  const out: number[] = [];
  let turn = 0;
  while (steps.length < 24) {
    const verb = pick(["land", "tell", "tell", "save", "save", "save", "read", "read", "read", "arrive", "arrive", "arrive", "lose"]);
    const chat = pick(chats);
    if (verb === "land" && newest[chat] < 5) steps.push([verb, chat, ++newest[chat]]);
    if (verb === "tell") {
      told.push([chat, newest[chat]]);
      steps.push([verb, chat, newest[chat]]);
    }
    if (verb === "save" && told.length) steps.push([verb, ...pick(told)]);
    if (verb === "read") {
      out.push(++turn);
      steps.push([verb, chat, turn]);
    }
    if ((verb === "arrive" || verb === "lose") && out.length) steps.push([verb, chat, out.splice(Math.floor(next() * out.length), 1)[0]!]);
  }
  return steps;
}

const edges: Do[][] = [
  [["tell", "james", 1], ["land", "james", 2], ["save", "james", 1], ["read", "james", 1], ["arrive", "james", 1]],
  [["tell", "james", 1], ["save", "james", 1], ["read", "james", 1], ["land", "james", 2], ["read", "james", 2], ["arrive", "james", 2], ["arrive", "james", 1]],
  [["tell", "sam", 1], ["save", "sam", 1], ["read", "sam", 1], ["lose", "sam", 1], ["read", "sam", 2], ["arrive", "sam", 2]],
  [["save", "james", 1], ["read", "james", 1], ["arrive", "james", 1]],
  [["tell", "james", 1], ["save", "james", 1], ["read", "sam", 1], ["read", "james", 2], ["arrive", "sam", 1], ["arrive", "james", 2]],
];

function said(value: unknown): string {
  if (Array.isArray(value)) return `<<${value.map(said).join(", ")}>>`;
  if (value && typeof value === "object") return `[${Object.entries(value).map(([key, one]) => `${key} |-> ${said(one)}`).join(", ")}]`;
  return JSON.stringify(value);
}

async function accepted(runs: readonly Shot[][]): Promise<{ all: boolean; judged: boolean; tail: string }> {
  const folder = mkdtempSync(join(tmpdir(), "cardRepliesReplay"));
  const jar = join(homedir(), ".pdd-kit", "tools", "tla2tools", "1.7.4", "tla2tools.jar");
  const java = [...new Bun.Glob("temurin*/**/bin/java{,.exe}").scanSync({ cwd: join(homedir(), ".pdd-kit", "tools"), absolute: true })][0]!;
  copyFileSync(join(import.meta.dir, "..", "CardReplies.tla"), join(folder, "CardReplies.tla"));
  copyFileSync(join(import.meta.dir, "CardRepliesTraces.tla"), join(folder, "CardRepliesTraces.tla"));
  writeFileSync(join(folder, "CardRepliesRuns.tla"), `---- MODULE CardRepliesRuns ----\nEXTENDS Sequences\nRuns == ${said(runs)}\n====\n`);
  writeFileSync(join(folder, "CardRepliesTraces.cfg"), 'SPECIFICATION TraceSpec\nCONSTANTS\n  Chats = {"james", "sam"}\n  MaxMessages = 99\n  MaxReads = 99\n  ChecksMark = TRUE\n  OrdersReads = TRUE\nINVARIANT RunsLeft\nCHECK_DEADLOCK FALSE\n');
  const scratch = join(folder, "states");
  mkdirSync(scratch);
  const tlc = Bun.spawn([java, "-Xmx512m", `-Djava.io.tmpdir=${scratch}`, "-cp", jar, "tlc2.TLC", "-workers", "1", "-metadir", scratch, "CardRepliesTraces.tla"], { cwd: folder, stdout: "pipe", stderr: "ignore", windowsHide: true });
  const text = await new Response(tlc.stdout).text();
  await tlc.exited;
  rmSync(folder, { recursive: true, force: true });
  const all = text.includes("Invariant RunsLeft is violated");
  return { all, judged: all || text.includes("No error has been found"), tail: text.slice(-600) };
}

const wrong = (runs: readonly Shot[][]): Shot[][] => runs.map((run, at) => (at === 1 ? run.map((shot, step) => (step === run.length - 1 ? { ...shot, card: { ...shot.card, james: 1 } } : shot)) : run));

const cases = Number(process.env.PDD_CASES ?? 60);
const next = random(Number(process.env.PDD_SEED ?? 1));
const runs: Shot[][] = [];
for (const [at, steps] of [...edges, ...Array.from({ length: cases }, () => wander(next))].entries()) runs.push(await recorded(`run${at}`, steps));
const [real, broken] = await Promise.all([accepted(runs), accepted(wrong(runs.slice(0, edges.length)))]);
if (!broken.judged || broken.all) throw new Error(`the replay took a run the model can't make: ${broken.tail}`);
if (!real.judged) throw new Error(real.tail);
let disagreements = 0;
if (!real.all) for (const run of runs) if (!(await accepted([run])).all) disagreements += 1;
console.log(JSON.stringify({ cases, edge_cases: edges.length, disagreements, replayed: runs.length, examples: [] }));
process.exit(disagreements ? 1 : 0);
