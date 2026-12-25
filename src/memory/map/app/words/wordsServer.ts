import { defaultDbPath, openDatabase } from "../../../../storage/schema/client";
import { placeOf } from "../../../../storage/platform/helpers/places";
import type { KnownName, NameBook, NameCode } from "./types.ts";

const pictureHash = /^[0-9a-f]{16,128}$/;
const mostNames = 2000;

const database = () => openDatabase(defaultDbPath());

function accountsOn(platform: string): { account: string; userId: string | null }[] {
  return database().prepare("SELECT account, userId FROM accounts WHERE platform = ?").all(platform) as { account: string; userId: string | null }[];
}

function personNamed(platform: string, id: string, owned: ReadonlySet<string | null>): KnownName | null {
  const row = database()
    .prepare("SELECT nullif(i.displayName, '') AS name, nullif(i.handle, '') AS handle, f.avatarHash FROM (SELECT ? AS platform, ? AS userId) w LEFT JOIN identities i ON i.platform = w.platform AND i.userId = w.userId LEFT JOIN identityProfiles f ON f.platform = w.platform AND f.userId = w.userId")
    .get(platform, id) as { name: string | null; handle: string | null; avatarHash: string | null };
  const mine = owned.has(id);
  const label = mine ? "You" : (row.name ?? row.handle);
  if (!label) return null;
  return { label, handle: row.handle?.replace(/^@/, "") ?? null, pictureUrl: row.avatarHash && pictureHash.test(row.avatarHash) ? `/api/avatar/${row.avatarHash}` : null, mine, server: null };
}

function channelNamed(platform: string, id: string, accounts: readonly { account: string }[]): KnownName | null {
  const handle = database();
  const place = accounts.map(({ account }) => placeOf(handle, platform, account, id)).find((one) => one?.name);
  const name = place?.name ?? (handle.prepare("SELECT name FROM chats WHERE platform = ? AND conversationId = ? AND name IS NOT NULL AND name != '' LIMIT 1").get(platform, id) as { name: string } | null)?.name;
  return name ? { label: name.replace(/^#/, ""), handle: null, pictureUrl: null, mine: false, server: place?.server ?? null } : null;
}

export function namesFor(platform: string, codes: readonly NameCode[]): NameBook {
  const accounts = accountsOn(platform);
  const owned = new Set(accounts.map((one) => one.userId));
  return Object.fromEntries(codes.slice(0, mostNames).map(({ kind, id }) => [id, kind === "person" ? personNamed(platform, id, owned) : kind === "channel" ? channelNamed(platform, id, accounts) : null]));
}
