import { pictureAddress, pictureReady } from "../api.ts";

const proxiedHosts = new Set(["pbs.twimg.com", "abs.twimg.com", "video.twimg.com", "cdn.discordapp.com", "media.discordapp.net"]);

function readFrom(url: string): string {
  if (url.startsWith("/avatar/")) return `/api${url}`;
  if (url.startsWith("/api/")) return url;
  try {
    const parsed = new URL(url, location.href);
    return parsed.protocol === "https:" && proxiedHosts.has(parsed.hostname) ? `/api/image?url=${encodeURIComponent(parsed.href)}` : url;
  } catch {
    return url;
  }
}

export const imageUrl = (url: string): string => pictureAddress(readFrom(url));

export const pictureHere = (url: string): Promise<string | null> => pictureReady(readFrom(url));
