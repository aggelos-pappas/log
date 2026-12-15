const proxiedHosts = new Set(["pbs.twimg.com", "abs.twimg.com", "video.twimg.com"]);

export function imageUrl(url: string): string {
  try {
    const parsed = new URL(url, location.href);
    return parsed.protocol === "https:" && proxiedHosts.has(parsed.hostname) ? `/api/image?url=${encodeURIComponent(parsed.href)}` : url;
  } catch {
    return url;
  }
}

export function cssUrl(url: string): string {
  return `url("${imageUrl(url).replace(/"/g, "%22")}")`;
}
