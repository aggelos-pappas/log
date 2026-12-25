import type { Platform } from "../../../../cli/runner/helpers/platforms.ts";
import { PLATFORM_BRANDS } from "../platformBrands.ts";
import { part, platformLogo } from "./head.ts";
import type { PagePicture } from "./stream.ts";

export function pageScreen(platform: Platform) {
  const element = part("div", "connectOver");
  const canvas = part("canvas", "connectScreen");
  const load = part("div", "connectLoad");
  load.style.setProperty("--connectTint", PLATFORM_BRANDS.find((one) => one.platform === platform)!.glow);
  const words = part("div", "connectWords");
  words.setAttribute("role", "status");
  load.append(platformLogo(platform), words, part("div", "connectBar"));
  element.append(canvas, load);
  element.dataset.shows = "rest";
  const context = canvas.getContext("2d");
  const shows = (what: "rest" | "wait" | "live"): void => {
    if (element.dataset.shows !== what) element.dataset.shows = what;
  };

  return {
    element,
    size: () => ({ width: canvas.width, height: canvas.height }),
    draw: ({ source, left, top, width, height }: PagePicture): void => {
      if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
      context?.drawImage(source, -left, -top);
    },
    wait: (say: string): void => {
      if (words.textContent !== say) words.textContent = say;
      shows("wait");
    },
    live: () => shows("live"),
    rest: () => shows("rest"),
  };
}
