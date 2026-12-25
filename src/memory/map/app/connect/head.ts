import type { Platform } from "../../../../cli/runner/helpers/platforms.ts";
import { PLATFORM_BRANDS } from "../platformBrands.ts";

export function part<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, className: string, text = ""): HTMLElementTagNameMap[Tag] {
  return Object.assign(document.createElement(tag), { className, textContent: text });
}

export function button(text: string, press: () => void, tone = ""): HTMLButtonElement {
  const made = Object.assign(part("button", "askButton", text), { type: "button" as const });
  if (tone) made.dataset.tone = tone;
  made.addEventListener("click", (event) => {
    event.stopPropagation();
    press();
  });
  return made;
}

export function platformLogo(platform: Platform): HTMLElement {
  const brand = PLATFORM_BRANDS.find((one) => one.platform === platform)!;
  const logo = part("div", "glassApp");
  logo.style.setProperty("--brand", brand.background);
  logo.innerHTML = `<svg viewBox="${brand.icon.viewBox}" aria-hidden="true"><path d="${brand.icon.path}"/></svg>`;
  return logo;
}

export function connectHead(platform: Platform) {
  const brand = PLATFORM_BRANDS.find((one) => one.platform === platform)!;
  const element = part("header", "glassHead");
  const logo = platformLogo(platform);
  const words = part("div", "glassHeadWords");
  const title = part("div", "glassTitle", brand.label);
  title.dataset.strong = "";
  const sub = part("div", "glassSub connectSub");
  const dot = part("span", "connectDot");
  const line = part("span", "");
  sub.append(dot, line);
  words.append(title, sub);
  element.append(logo, words);
  const say = (text: string, tone: string): void => {
    if (line.textContent !== text) line.textContent = text;
    if (dot.dataset.tone !== tone) dot.dataset.tone = tone;
  };
  return { element, say };
}
