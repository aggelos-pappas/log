import { readFile } from "node:fs/promises";
import { answerAsksRead, agentName, askFromCard, seeingFromMap } from "./cards/askServer.ts";
import { aroundChat, aroundPerson } from "./cards/aroundServer.ts";
import { relationCards } from "./cards/relationServer.ts";
import { attachmentPath, avatarBytes, groupChatCards } from "./cards/chatServer.ts";
import { linkPreview } from "./cards/linkServer.ts";
import { personContextCards, personContextFor } from "./cards/personServer.ts";
import { twitterLikeCards } from "./cards/server.ts";
import { attachEmbeds, xPost } from "./cards/xPostServer.ts";
import { connectNeeds, connectView, finishConnect, isPlatform, openConnect } from "./connect/connectServer.ts";
import { CONNECT_CLOSE_PATH, CONNECT_FINISH_PATH, CONNECT_FRAME_PATH, CONNECT_INPUT_PATH, CONNECT_NEEDS_PATH, CONNECT_OPEN_PATH, CONNECT_PATH, CONNECT_STREAM_PATH } from "./connect/types.ts";
import type { ConnectStart } from "./connect/types.ts";
import { relayTicket, viewerFrame, viewerInput, viewerState } from "../../../browser/viewer/index.ts";
import { contentNow, CONTENTS_PATH, picturedParts, SOUND_PATH, soundOf } from "../../../media/content/index.ts";
import { LIVE_FACE_PATH, LIVE_PICTURE_PATH, liveContent, liveFace, livePicture } from "../../../media/livePicture/index.ts";
import { defaultDbPath, openDatabase } from "../../../storage/schema/client";
import { landedSince } from "./live/liveServer.ts";
import { waitingCounts } from "./live/waitingServer.ts";
import { findIds, itemDetail, mapAnswer } from "./mapView/mapServer.ts";
import { notificationScreens } from "./screens/screensServer.ts";
import { namesFor } from "./words/wordsServer.ts";
import type { TwitterLikeCard } from "./cards/types.ts";
import type { Platform } from "../../../cli/runner/helpers/platforms.ts";
import type { ApiReply, ApiRequest } from "./apiTypes.ts";
import type { NameCode } from "./words/types.ts";

const proxiedImageHosts = new Set(["pbs.twimg.com", "abs.twimg.com", "video.twimg.com", "cdn.discordapp.com", "media.discordapp.net"]);
const mostPictures = 24;
const mostInline = 400 * 1024;
const inlineBudget = 600 * 1024;
const relationWaitMs = 650;
const mostSound = 900 * 1024;
const mostContents = 24;

const json = (body: unknown): ApiReply => ({ kind: "json", body });
const refused = (status: number, error: string): ApiReply => ({ kind: "refused", status, error });
const within = (value: string | null, most: number, usual: number): number => Math.max(1, Math.min(most, Number(value) || usual));

function pictureType(bytes: Uint8Array): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return "image/png";
  if (bytes[0] === 0x47 && bytes[1] === 0x49) return "image/gif";
  if (bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return "image/webp";
  return null;
}

function splitId(value: string): [string, string] {
  const at = value.indexOf(":");
  return [value.slice(0, Math.max(0, at)), value.slice(at + 1)];
}

function pictureReply(bytes: Uint8Array | null): ApiReply {
  const type = bytes ? pictureType(bytes) : null;
  return bytes && type ? { kind: "bytes", type, bytes } : refused(404, "no such picture");
}

async function proxied(wanted: string): Promise<ApiReply> {
  let target: URL;
  try {
    target = new URL(wanted);
  } catch {
    return refused(400, "not an address");
  }
  if (target.protocol !== "https:" || !proxiedImageHosts.has(target.hostname)) return refused(403, "only the platforms' own pictures");
  try {
    const answer = await fetch(target);
    if (!answer.ok) return refused(answer.status, "the picture is gone");
    const bytes = new Uint8Array(await answer.arrayBuffer());
    return { kind: "bytes", type: answer.headers.get("content-type") ?? pictureType(bytes) ?? "application/octet-stream", bytes };
  } catch {
    return refused(502, "the picture did not load");
  }
}

async function around(query: URLSearchParams): Promise<ApiReply> {
  const [platform, id] = splitId(query.get("person") ?? query.get("chat") ?? "");
  if (!query.has("person")) return json({ cards: aroundChat({ chatId: query.get("chatId") ?? undefined, platform, conversationId: id }), more: false });
  const cards = aroundPerson(platform as Platform, id);
  if (!cards.length) return json({ cards, more: false });
  const related = await Promise.race([relationCards(platform as Platform, id), new Promise<null>((resolve) => setTimeout(() => resolve(null), relationWaitMs))]);
  return json({ cards: related ? [...cards.slice(0, 2), ...related, ...cards.slice(2)] : cards, more: related === null });
}

async function picturesInline(body: unknown): Promise<ApiReply> {
  const asked = (body as { paths?: unknown } | null)?.paths;
  const paths = (Array.isArray(asked) ? asked : []).filter((path): path is string => typeof path === "string").slice(0, mostPictures);
  const found = await Promise.all(
    paths.map(async (path) => {
      const url = new URL(path, "http://map");
      const wanted = new URL(url.searchParams.get("url") ?? "http://none");
      if (wanted.hostname === "pbs.twimg.com" && wanted.pathname.startsWith("/media/")) {
        wanted.searchParams.set("name", "small");
        url.searchParams.set("url", wanted.href);
      }
      const reply = await pictureAt(url.pathname, url.searchParams).catch(() => null);
      return [path, reply?.kind === "bytes" && reply.type.startsWith("image/") && reply.bytes.length <= mostInline ? `data:${reply.type};base64,${Buffer.from(reply.bytes).toString("base64")}` : null] as const;
    }),
  );
  let used = 0;
  const fitting = found.filter(([, url], index) => {
    used += url?.length ?? 0;
    return !index || !url || used <= inlineBudget;
  });
  return json({ pictures: Object.fromEntries(fitting) });
}

async function sentPictureAt(key: string, n: number): Promise<ApiReply> {
  const bytes = await livePicture(key, n);
  const part = bytes ? undefined : picturedParts(contentNow(openDatabase(defaultDbPath()), key)?.parts ?? [])[n];
  const address = part && "pictureUrl" in part ? part.pictureUrl : undefined;
  return address?.startsWith("https://") ? proxied(address) : pictureReply(bytes);
}

async function pictureAt(path: string, query: URLSearchParams): Promise<ApiReply | null> {
  if (path.startsWith("/api/avatar/")) return pictureReply(await avatarBytes(path.slice("/api/avatar/".length)));
  if (path === "/api/image") return proxied(query.get("url") ?? "");
  if (path === LIVE_FACE_PATH) return pictureReply(await liveFace(query.get("platform") ?? "", query.get("user") ?? ""));
  if (path === LIVE_PICTURE_PATH) return sentPictureAt(query.get("key") ?? "", turnOf(query));
  if (path !== "/api/attachment") return null;
  const file = attachmentPath(query.get("key") ?? "", Number(query.get("n")) || 0);
  return pictureReply(file ? await readFile(file).catch(() => null) : null);
}

const turnOf = (query: URLSearchParams): number => Math.max(0, Math.floor(Number(query.get("n")) || 0));

const heard = (query: URLSearchParams) => soundOf(openDatabase(defaultDbPath()), query.get("key") ?? "", turnOf(query));

function soundInline(path: unknown): ApiReply {
  const found = heard(new URL(String(path), "http://map").searchParams);
  return json({ sound: found && found.bytes.length <= mostSound ? `data:${found.type};base64,${Buffer.from(found.bytes).toString("base64")}` : null });
}

async function contentsFor(body: unknown): Promise<ApiReply> {
  const asked = (body as { keys?: unknown } | null)?.keys;
  const keys = [...new Set((Array.isArray(asked) ? asked : []).filter((key): key is string => typeof key === "string"))].slice(0, mostContents);
  await Promise.all(keys.map((key) => liveContent(key).catch(() => undefined)));
  const handle = openDatabase(defaultDbPath());
  return json({ contents: Object.fromEntries(keys.map((key) => [key, contentNow(handle, key)])) });
}

type Route = (request: ApiRequest) => Promise<ApiReply> | ApiReply;

const reads: Readonly<Record<string, Route>> = {
  "/api/map": () => json(mapAnswer()),
  "/api/map/find": ({ query }) => json({ ids: findIds(query.get("words") ?? "") }),
  "/api/map/item": ({ query }) => json({ detail: itemDetail(query.get("id") ?? "") }),
  "/api/notifications/screens": ({ query }) => json({ screens: notificationScreens(query.get("platform") as Platform) }),
  "/api/cards/people": ({ query }) => json({ cards: personContextCards(query.get("platform") as Platform, within(query.get("limit"), 24, 12)) }),
  "/api/cards/person": ({ query }) => json({ card: personContextFor((query.get("platform") ?? "twitter") as Platform, query.get("handle") ?? "") }),
  "/api/cards/around": ({ query }) => around(query),
  "/api/cards/relation": async ({ query }) => {
    const [platform, id] = splitId(query.get("person") ?? "");
    return json({ cards: await relationCards(platform as Platform, id) });
  },
  "/api/cards/chats": ({ query }) => json({ cards: groupChatCards(query.get("platform") as Platform, within(query.get("limit"), 50, 24)) }),
  "/api/cards/twitter": async ({ query }) => {
    const answer = twitterLikeCards(within(query.get("limit"), 50, 1));
    await attachEmbeds(answer.cards as TwitterLikeCard[]);
    return json(answer);
  },
  "/api/x/post": async ({ query }) => json({ post: await xPost(query.get("id") ?? "") }),
  "/api/x/link": async ({ query }) => json({ preview: await linkPreview(query.get("href") ?? "") }),
  [SOUND_PATH]: ({ query }) => {
    const found = heard(query);
    return found ? { kind: "bytes", ...found } : refused(404, "no such sound");
  },
  "/api/asks": ({ query }) => json(answerAsksRead(query.getAll("card"), query.getAll("chat"))),
  "/api/agent": () => json({ agent: agentName() }),
  "/api/waiting": async () => json({ counts: await waitingCounts() }),
  "/api/live": ({ query }) => json(landedSince(query.get("since"))),
  [CONNECT_NEEDS_PATH]: () => json({ needs: connectNeeds() }),
  [CONNECT_PATH]: async ({ query }) => {
    const platform = query.get("platform");
    return isPlatform(platform) ? json(await connectView(platform, query.get("account"))) : refused(400, "log doesn't know that app");
  },
  [CONNECT_STREAM_PATH]: async ({ query }) => {
    const cast = await relayTicket(query.get("account") ?? "", query.get("generation"));
    return json({ stream: cast ? { kind: "cast", url: cast.url } : null });
  },
  [CONNECT_FRAME_PATH]: async ({ query }) => {
    const account = query.get("account") ?? "";
    const frame = await viewerFrame(account, query.get("generation"), Number(query.get("after")) || 0);
    return json({ ...frame, view: query.has("withState") ? await viewerState(account) : null });
  },
};

const writes: Readonly<Record<string, Route>> = {
  "/api/names": ({ body }) => {
    const { platform, codes } = body as { platform: string; codes: NameCode[] };
    return json({ names: namesFor(platform, codes) });
  },
  "/api/pictures": ({ body }) => picturesInline(body),
  [SOUND_PATH]: ({ body }) => soundInline((body as { path?: unknown } | null)?.path),
  [CONTENTS_PATH]: ({ body }) => contentsFor(body),
  "/api/asks": ({ body }) => {
    const answer = askFromCard(body);
    return answer ? json(answer) : refused(400, "an ask needs a card and some words");
  },
  [CONNECT_OPEN_PATH]: ({ body }) => {
    const { platform, account } = (body ?? {}) as Partial<ConnectStart>;
    return isPlatform(platform) && openConnect(platform, account ?? "") ? json({ going: true }) : refused(400, "that isn't an account name log can open");
  },
  [CONNECT_FINISH_PATH]: ({ body }) => {
    const { platform, account } = (body ?? {}) as Partial<ConnectStart>;
    return isPlatform(platform) && finishConnect(platform, account ?? "") ? json({ going: true }) : refused(404, "log has no such account");
  },
  [CONNECT_CLOSE_PATH]: async ({ body }) => {
    const { runAppTool } = await import("../../../mcp/apps/browserView/index.ts");
    const answer = await runAppTool("browserViewDone", { account: (body as Partial<ConnectStart> | null)?.account, close: true }, true);
    return answer.isError ? refused(409, "Only a browser you opened yourself can be closed here.") : json(answer.structuredContent);
  },
  [CONNECT_INPUT_PATH]: async ({ body }) => {
    const { account, generation, revision, event } = (body ?? {}) as Record<string, unknown>;
    return json({ view: await viewerInput(String(account ?? ""), { generation, revision, event }) });
  },
  "/api/seeing": ({ body }) => {
    seeingFromMap(body);
    return json({ noted: true });
  },
};

export async function answerApi(request: ApiRequest): Promise<ApiReply> {
  const path = request.path.length > 1 ? request.path.replace(/\/$/, "") : request.path;
  try {
    const route = (request.method === "POST" ? writes : reads)[path];
    if (route) return await route(request);
    return (request.method === "GET" ? await pictureAt(path, request.query) : null) ?? refused(404, "log's map has no such page");
  } catch (error) {
    return refused(500, error instanceof Error ? error.message : String(error));
  }
}
