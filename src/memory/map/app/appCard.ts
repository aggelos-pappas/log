import { glassCss } from "../../../mcp/apps/widgetKit/glass.ts";
import satoshiMedium from "../../../mcp/apps/widgetKit/fonts/satoshiMedium.woff?url";
import satoshiBold from "../../../mcp/apps/widgetKit/fonts/satoshiBold.woff?url";
import satoshiBlack from "../../../mcp/apps/widgetKit/fonts/satoshiBlack.woff?url";
import type { PlatformBrand } from "./platformBrands.ts";

export const badgeRed = "#ED4245";
export const cardRadius = 28;

const satoshiStack = `"Satoshi",sans-serif`;
const satoshiFaces = ([[satoshiMedium, "100 550"], [satoshiBold, "551 750"], [satoshiBlack, "751 1000"]] as const)
  .map(([url, weight]) => `@font-face{font-family:"Satoshi";src:url(${url}) format("woff");font-weight:${weight};font-display:block}`)
  .join("");

const cardCss = `${satoshiFaces}
.appCard{position:relative;display:flex;align-items:center;gap:10px;padding:18px 28px 18px 22px;border-radius:${cardRadius}px;font-family:${satoshiStack};pointer-events:auto;cursor:pointer}
.appLogo{position:relative;flex:none;width:28px;height:28px;border-radius:9px;background:var(--brand)!important;display:grid;place-items:center;box-shadow:0 3px 8px var(--brandGlow)}
.appLogo svg{width:17px;height:17px;fill:#fff}
.appName{font-size:22px;line-height:28px;font-weight:700;letter-spacing:-.01em;color:var(--ink);white-space:nowrap}
.appBadge{position:absolute!important;top:-8px;right:-8px;min-width:24px;height:24px;padding:0 6px;box-sizing:border-box;border-radius:8px;background:${badgeRed};color:#fff;font-size:13px;font-weight:700;line-height:24px;text-align:center;box-shadow:none;text-shadow:none}
.appBadge[hidden]{display:none}`;

export interface AppCard {
  brand: PlatformBrand;
  element: HTMLElement;
  setCount: (count: number) => void;
  setSignedOut: (out: boolean) => void;
}

export function badgeText(count: number): string {
  return count > 99 ? "99+" : String(Math.max(0, Math.floor(count)));
}

export function appCardStyle(): HTMLStyleElement {
  const style = document.createElement("style");
  style.textContent = `${cardCss}\n${glassCss({ avatar: ".appLogo, .appBadge", dark: [`html[data-kit-theme="dark"] body`] })}`;
  document.head.append(style);
  return style;
}

export function mountAppCard(parent: HTMLElement, brand: PlatformBrand, count: number): AppCard {
  const element = document.createElement("div");
  element.className = "appCard";
  element.dataset.platform = brand.platform;
  element.style.setProperty("--brand", brand.background);
  element.style.setProperty("--brandGlow", brand.glow);
  element.innerHTML = `<div class="appLogo"><svg viewBox="${brand.icon.viewBox}" aria-hidden="true"><path d="${brand.icon.path}"/></svg></div><span class="appName"></span><span class="appBadge"></span>`;
  element.querySelector(".appName")!.textContent = brand.label;
  parent.append(element);

  const badge = element.querySelector<HTMLElement>(".appBadge")!;
  let waiting = count;
  let signedOut = false;
  const paint = () => {
    badge.hidden = !signedOut && waiting < 1;
    badge.textContent = signedOut ? "!" : badgeText(waiting);
    badge.title = signedOut ? `${brand.label} is signed out` : "";
  };
  const setCount = (next: number) => {
    waiting = next;
    paint();
  };
  const setSignedOut = (out: boolean) => {
    signedOut = out;
    paint();
  };
  paint();

  return { brand, element, setCount, setSignedOut };
}
