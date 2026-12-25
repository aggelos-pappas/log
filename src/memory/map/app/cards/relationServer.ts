import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { LOG_MAP_DEPS, relateContextOf } from "../../../../mcp/apps/logMap/client.ts";
import { defaultDbPath, openDatabase } from "../../../../storage/schema/client";
import { aroundTalk } from "./aroundServer.ts";
import { knownPerson, pictureOf, type KnownPerson } from "./personServer.ts";
import type { Platform } from "../../../../cli/runner/helpers/platforms.ts";
import type { CardRow, MapCard, RowsCard } from "./types.ts";

interface Identity {
  platform: string;
  userId: string;
  handle: string | null;
  name: string | null;
}

interface Pair {
  a: Identity;
  b: Identity;
  probability: number;
}

const keptMs = 15 * 60 * 1000;
const linksKeptMs = 60 * 60 * 1000;
const mostKept = 200;
const introducersShown = 5;
const worker = fileURLToPath(new URL("./linksWorker.ts", import.meta.url));
const kept = new Map<string, { at: number; cards: Promise<MapCard[]> }>();
let links: { at: number; pairs: Promise<Pair[]> } | null = null;

function readPairs(): Promise<Pair[]> {
  return new Promise((resolve) => {
    const run = spawn(process.execPath, [worker], { stdio: ["ignore", "pipe", "ignore"], windowsHide: true });
    const parts: Buffer[] = [];
    run.stdout.on("data", (part: Buffer) => parts.push(part));
    run.on("error", () => resolve([]));
    run.on("close", (code) => {
      try {
        resolve(code === 0 ? (JSON.parse(Buffer.concat(parts).toString("utf8")) as Pair[]) : []);
      } catch {
        resolve([]);
      }
    });
  });
}

function likelyPairs(): Promise<Pair[]> {
  if (!links || Date.now() - links.at > linksKeptMs) links = { at: Date.now(), pairs: readPairs() };
  return links.pairs;
}

const surely = (probability: number): string => `${Math.round(probability * 100)}% likely the same person. Not confirmed yet`;

async function likelySame(known: KnownPerson): Promise<{ row: CardRow; identity: Identity; probability: number }[]> {
  const mine = new Set(known.card.identities.map((one) => `${one.platform}:${one.userId}`));
  const has = (one: Identity) => mine.has(`${one.platform}:${one.userId}`);
  return (await likelyPairs())
    .filter(({ a, b }) => has(a) !== has(b))
    .map(({ a, b, probability }) => {
      const identity = has(a) ? b : a;
      return { identity, probability, row: { label: identity.handle ? `@${identity.handle.replace(/^@/, "")}` : (identity.name ?? "Someone"), text: surely(probability), platform: identity.platform as Platform, person: `${identity.platform}:${identity.userId}`, pictureUrl: pictureOf(identity.platform, identity.userId), at: null } };
    });
}

function introducerRow(handle: string, platform: Platform, name: string): CardRow {
  const bare = handle.replace(/^@/, "");
  const found = openDatabase(defaultDbPath()).prepare("SELECT platform, userId FROM identities WHERE lower(handle) IN (lower(?1), lower('@' || ?1)) OR lower(displayName) = lower(?1) ORDER BY platform = ?2 DESC LIMIT 1").get(bare, platform) as { platform: Platform; userId: string } | null;
  return { label: `@${bare}`, text: `Could introduce you to ${name}`, platform: found?.platform ?? platform, person: found ? `${found.platform}:${found.userId}` : null, pictureUrl: found ? pictureOf(found.platform, found.userId) : null, at: null };
}

async function standing(platform: Platform, known: KnownPerson): Promise<RowsCard[]> {
  const { name, handle } = known.context.person;
  const [context] = await relateContextOf([handle ?? name], LOG_MAP_DEPS).catch(() => []);
  const block = context?.block;
  if (!block || block.view !== "person") return [];
  const now = block.states.find((state) => state.current);
  const next = block.transitions.find((move) => move.next);
  const introducers = [...new Set(block.states.flatMap((state) => (state.details ?? []).filter((one) => one.label === "Could introduce").flatMap((one) => one.value.match(/@[\w.-]+/g) ?? [])))].slice(0, introducersShown);
  const words: CardRow[] = [
    ...(now ? [{ label: "Where you are now", text: [now.label, now.note].filter(Boolean).join(". "), platform: (now.platform as Platform) ?? platform, person: null, pictureUrl: null, at: now.at ? new Date(now.at).toISOString() : null }] : []),
    ...(next ? [{ label: "Next step", text: [next.event, next.note].filter(Boolean).join(". "), platform, person: null, pictureUrl: null, at: null }] : []),
  ];
  return [
    ...(words.length ? [{ type: "rows" as const, look: "words" as const, platform, id: `standing:${platform}:${known.userId}`, at: words[0]!.at, title: `Where you are with ${name}`, rows: words }] : []),
    ...(introducers.length ? [{ type: "rows" as const, look: "people" as const, platform, id: `introducers:${platform}:${known.userId}`, at: null, title: `Who could introduce you to ${name}`, rows: introducers.map((one) => introducerRow(one, platform, name)) }] : []),
  ];
}

async function relationsOf(platform: Platform, who: string): Promise<MapCard[]> {
  const known = knownPerson(platform, who);
  if (!known) return [];
  const [same, stand] = await Promise.all([likelySame(known), standing(platform, known)]);
  const cards: MapCard[] = [];
  if (same.length) cards.push({ type: "rows", look: "people", platform, id: `likely:${platform}:${known.userId}`, at: null, title: `${known.context.person.name} on other platforms`, rows: same.map(({ row }) => row) });
  for (const { identity, probability } of same) {
    const other = knownPerson(identity.platform as Platform, identity.userId);
    const talk = other && aroundTalk(other);
    if (talk) cards.push({ ...talk, about: surely(probability) });
  }
  return [...cards, ...stand];
}

export function relationCards(platform: Platform, who: string): Promise<MapCard[]> {
  const key = `${platform}:${who}`;
  const before = kept.get(key);
  if (before && Date.now() - before.at < keptMs) return before.cards;
  const cards = relationsOf(platform, who).catch(() => []);
  kept.delete(key);
  kept.set(key, { at: Date.now(), cards });
  if (kept.size > mostKept) kept.delete(kept.keys().next().value!);
  return cards;
}
