import type { Database } from "bun:sqlite";
import { putBlob } from "../../storage/platform/index.ts";
import { roomCatalog } from "../../storage/platform/helpers/places.ts";
import { fetchAvatarBytes, type AvatarFetch } from "./avatars.ts";

const iconHashPattern = /^(a_)?[0-9a-f]{32}$/;

export interface ServerIconReport {
  seen: number;
  saved: number;
  failed: number;
}

export function serverIconUrl(platform: string, serverId: string, icon: string | null): string | null {
  if (platform !== "discord" || !icon || !iconHashPattern.test(icon) || !/^\d+$/.test(serverId)) return null;
  return `https://cdn.discordapp.com/icons/${serverId}/${icon}.png?size=128`;
}

const keptIconsStore = "discordServerIcons";

export interface KeptServer {
  name: string | null;
  iconHash: string | null;
}

export function keptServer(handle: Database, platform: string, serverId: string): KeptServer {
  const profile = handle.prepare("SELECT name, iconHash FROM serverProfiles WHERE platform = ? AND serverId = ?").get(platform, serverId) as KeptServer | null;
  if (profile?.iconHash) return profile;
  const kept = handle
    .prepare("SELECT json_extract(e.body, '$.name') AS name, b.hash AS iconHash FROM engineState e LEFT JOIN blobs b ON b.hash = json_extract(e.body, '$.iconHash') WHERE e.platform = ? AND e.store = ? AND e.part = ? LIMIT 1")
    .get(platform, keptIconsStore, `icons:${serverId}`) as KeptServer | null;
  return { name: profile?.name ?? kept?.name ?? null, iconHash: kept?.iconHash ?? null };
}

export interface ServerSighting {
  id: string;
  name: string | null;
  icon: string | null;
}

export async function keepServerIcons(handle: Database, now: Date = new Date(), fetcher: AvatarFetch = fetch): Promise<ServerIconReport> {
  const servers = new Map<string, ServerSighting & { platform: string }>();
  for (const entry of roomCatalog(handle).values()) {
    if (entry.serverId && entry.serverIcon) servers.set(`${entry.platform}:${entry.serverId}`, { platform: entry.platform, id: entry.serverId, name: entry.server, icon: entry.serverIcon });
  }
  const report: ServerIconReport = { seen: 0, saved: 0, failed: 0 };
  for (const platform of new Set([...servers.values()].map((server) => server.platform))) {
    const one = await keepServerList(handle, platform, [...servers.values()].filter((server) => server.platform === platform), now, fetcher);
    report.seen += one.seen;
    report.saved += one.saved;
    report.failed += one.failed;
  }
  return report;
}

export async function keepServerList(handle: Database, platform: string, sightings: readonly ServerSighting[], now: Date = new Date(), fetcher: AvatarFetch = fetch): Promise<ServerIconReport> {
  const report: ServerIconReport = { seen: 0, saved: 0, failed: 0 };
  const servers = sightings.flatMap((sighting) => {
    const url = serverIconUrl(platform, sighting.id, sighting.icon);
    return url ? [{ platform, serverId: sighting.id, name: sighting.name, url }] : [];
  });
  const stored = handle.prepare("SELECT iconUrl, iconHash FROM serverProfiles WHERE platform = ? AND serverId = ?");
  const save = handle.prepare("INSERT INTO serverProfiles (platform, serverId, name, iconUrl, iconHash, fetchedAt) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (platform, serverId) DO UPDATE SET name = excluded.name, iconUrl = excluded.iconUrl, iconHash = excluded.iconHash, fetchedAt = excluded.fetchedAt");
  for (const server of servers.values()) {
    const kept = stored.get(server.platform, server.serverId) as { iconUrl: string | null; iconHash: string | null } | null;
    if (kept?.iconHash && kept.iconUrl === server.url) continue;
    report.seen++;
    try {
      const bytes = await fetchAvatarBytes(server.url, fetcher);
      if (!bytes) {
        report.failed++;
        continue;
      }
      save.run(server.platform, server.serverId, server.name, server.url, putBlob(handle, "avatar", bytes, now), now.toISOString());
      report.saved++;
    } catch {
      report.failed++;
    }
  }
  return report;
}
