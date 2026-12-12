import type { Database } from "bun:sqlite";

export const WAITING_FINGERPRINT = "SELECT (SELECT MAX(seq) FROM messages) || ':' || (SELECT COUNT(*) FROM chats) || ':' || (SELECT COUNT(*) FROM hatedPeople) || ':' || (SELECT COUNT(*) FROM identityLinks WHERE revokedAt IS NULL) AS f";

export const PEOPLE_FINGERPRINT = "SELECT (SELECT MAX(seq) FROM messages) || ':' || (SELECT COUNT(*) FROM identities) || ':' || (SELECT MAX(fetchedAt) FROM identityProfiles) || ':' || (SELECT COUNT(*) FROM identityLinks WHERE revokedAt IS NULL) AS f";

export const MEMORY_FINGERPRINT = "SELECT (SELECT COUNT(*) FROM kbArticles) || ':' || (SELECT MAX(syncedAt) FROM kbArticles) || ':' || (SELECT COUNT(*) FROM kbChunks) AS f";

export function fingerprintOf(handle: Database, sql: string): string {
  try {
    return String((handle.prepare(sql).get() as { f: unknown } | null)?.f ?? "");
  } catch {
    return `uncached:${Date.now()}:${Math.random()}`;
  }
}

export function keptUntilChange<T>(sql: string): (handle: Database, key: string, read: () => T) => T {
  let kept: { handle: Database; version: string; key: string; value: T } | null = null;
  return (handle, key, read) => {
    const version = fingerprintOf(handle, sql);
    if (kept && kept.handle === handle && kept.version === version && kept.key === key) return kept.value;
    const value = read();
    kept = { handle, version, key, value };
    return value;
  };
}
