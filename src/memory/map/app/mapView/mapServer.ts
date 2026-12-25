import { PLATFORMS } from "../../../../cli/runner/helpers/platforms.ts";
import { defaultDbPath, openDatabase } from "../../../../storage/schema/client";
import { logMapOf, matchesQuery } from "../../index.ts";
import { KIT_TOPIC_GROUPS } from "../../helpers/kitShape.ts";
import type { LogMap, LogMapItem } from "../../types.ts";
import type { MapAnswer, MapGroup, MapItem, MapItemDetail } from "./types.ts";

const keepMs = 20_000;
const restTitle = "Everything else";
const pictureHash = /^[0-9a-f]{16,128}$/;
const platformNames = new Set<string>(PLATFORMS);

let held: { at: number; map: LogMap } | null = null;

function currentMap(): LogMap {
  if (!held || Date.now() - held.at > keepMs) held = { at: Date.now(), map: logMapOf(openDatabase(defaultDbPath())) };
  return held.map;
}

function platformOf(app: string): string | null {
  const name = app.toLowerCase();
  const platform = name === "x" ? "twitter" : name;
  return platformNames.has(platform) ? platform : null;
}

function mapItemOf(item: LogMapItem): MapItem {
  return {
    id: item.id,
    kind: item.kind,
    title: item.kind === "media" ? item.preview || item.title : item.title,
    about: item.kind === "media" ? item.title : item.preview === item.title ? item.topic : item.preview,
    at: item.at,
    topic: item.topic,
    app: item.app,
    platform: platformOf(item.app),
    person: item.person,
    pictureUrl: item.avatar && pictureHash.test(item.avatar) ? `/api/avatar/${item.avatar}` : null,
  };
}

function groupsOf(map: LogMap): MapGroup[] {
  const left = new Set(map.items.map((item) => item.topic));
  const groups: MapGroup[] = [];
  for (const group of [...(map.groups ?? []), ...KIT_TOPIC_GROUPS]) {
    const topics = group.topics.filter((topic) => left.delete(topic));
    if (topics.length) groups.push({ title: group.title, topics });
  }
  if (left.size) groups.push({ title: restTitle, topics: [...left] });
  return groups;
}

export function mapAnswer(): MapAnswer {
  const map = currentMap();
  return { items: map.items.map(mapItemOf), groups: groupsOf(map), rev: map.rev };
}

export function findIds(words: string): string[] {
  return words.trim() ? currentMap().items.filter((item) => matchesQuery(item, words)).map((item) => item.id) : [];
}

export function itemDetail(id: string): MapItemDetail | null {
  const item = currentMap().items.find((one) => one.id === id);
  if (!item) return null;
  return { id, body: item.body, place: item.source, lines: item.lines.map(({ who, mine, text, at }) => ({ who, mine, text, at })) };
}
