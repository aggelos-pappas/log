import { pictureAddress } from "../api.ts";

const proxiedHosts = new Set(["pbs.twimg.com", "abs.twimg.com", "video.twimg.com", "cdn.discordapp.com"]);

export function imageUrl(url: string): string {
  if (url.startsWith("/avatar/")) return pictureAddress(`/api${url}`);
  if (url.startsWith("/api/")) return pictureAddress(url);
  try {
    const parsed = new URL(url, location.href);
    return parsed.protocol === "https:" && proxiedHosts.has(parsed.hostname) ? pictureAddress(`/api/image?url=${encodeURIComponent(parsed.href)}`) : url;
  } catch {
    return url;
  }
}

export function cssUrl(url: string): string {
  return `url("${imageUrl(url).replace(/"/g, "%22")}")`;
}
