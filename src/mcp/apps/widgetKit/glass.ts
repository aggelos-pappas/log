export interface GlassParts {
  surface?: string;
  inner?: string;
  avatar?: string;
  primary?: string;
  text?: string;
  press?: string;
  dark: string[];
  scope?: string;
}

const white = "rgba(255,255,255,.75),rgba(255,255,255,0)";
const cardFill = "linear-gradient(180deg,rgba(255,255,255,.62),rgba(255,255,255,.4))";
const cardFillDark = "linear-gradient(180deg,rgba(40,44,54,.58),rgba(24,27,34,.42))";
const innerFill = "linear-gradient(180deg,rgba(255,255,255,.58),rgba(255,255,255,.34))";
const innerFillDark = "linear-gradient(180deg,rgba(60,66,80,.5),rgba(36,40,50,.34))";
const ink = "#1a1a1a";
const cardShadow = "0 0 0 .75px rgba(13,42,76,.08),0 16.5px 36px rgba(0,0,0,.08),0 26.4px 55.9px rgba(0,0,0,.08)";
const cardShadowDark = "0 0 0 .1px rgba(0,0,0,.17),inset 0 0 0 .95px rgba(255,255,255,.2),0 16.5px 36px rgba(0,0,0,.3),0 26.4px 55.9px rgba(0,0,0,.26)";
const spring = "cubic-bezier(.34,1.56,.64,1)";
const inkDark = "rgba(242,246,252,.94)";

export const solidPiece = { light: { top: "#fff", bottom: "#f7f7f5" }, dark: { top: "#1f2127", bottom: "#151619" }, shade: "0 0 0 .75px rgba(13,42,76,.08),0 4px 12px rgba(0,0,0,.12)" };

export const litEdge = `content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;background:linear-gradient(180deg,${white});-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none;z-index:1`;

function split(selector: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let at = 0; at < selector.length; at++) {
    const char = selector[at];
    if (char === "(" || char === "[") depth++;
    else if (char === ")" || char === "]") depth--;
    else if (char === "," && depth === 0) {
      parts.push(selector.slice(start, at));
      start = at + 1;
    }
  }
  parts.push(selector.slice(start));
  return parts.map((one) => one.trim()).filter(Boolean);
}
const inDark = (dark: string[], selector: string) => dark.flatMap((prefix) => split(selector).map((one) => `${prefix} ${one}`)).join(",");

export function glassCss(given: GlassParts): string {
  const scoped = (selector?: string) => (selector ? split(selector).map((one) => (given.scope ? `${given.scope} ${one}` : one)).join(",") : undefined);
  const parts = { ...given, surface: scoped(given.surface), inner: scoped(given.inner), avatar: scoped(given.avatar), primary: scoped(given.primary), text: scoped(given.text), press: scoped(given.press) };
  const darkOf = (selector?: string) => inDark(given.dark, split(selector ?? "").map((one) => (given.scope && one.startsWith(`${given.scope} `) ? one.slice(given.scope.length + 1) : one)).join(","));
  const after = (selector: string) => split(selector).map((one) => `${one}::after`).join(",");
  const rules: string[] = [];
  if (parts.surface) {
    rules.push(`${parts.surface}{position:relative;background:${cardFill}!important;backdrop-filter:blur(26px) saturate(1.7);-webkit-backdrop-filter:blur(26px) saturate(1.7);box-shadow:${cardShadow}!important}`);
    rules.push(`${darkOf(parts.surface)}{background:${cardFillDark}!important;box-shadow:${cardShadowDark}!important}`);
    rules.push(`${after(parts.surface)}{${litEdge}}`);
  }
  if (parts.inner) {
    rules.push(`${parts.inner}{position:relative;background:${innerFill}!important;background-image:${innerFill}!important;backdrop-filter:blur(18px) saturate(1.6);-webkit-backdrop-filter:blur(18px) saturate(1.6);box-shadow:inset 0 0 0 .75px rgba(13,42,76,.1),0 2px 8px rgba(13,42,76,.07)!important}`);
    rules.push(`${darkOf(parts.inner)}{background:${innerFillDark}!important;background-image:${innerFillDark}!important}`);
    rules.push(`${after(parts.inner)}{${litEdge}}`);
  }
  if (parts.avatar) rules.push(`${parts.avatar}{position:relative}`, `${after(parts.avatar)}{${litEdge}}`);
  if (parts.primary) {
    const label = split(parts.primary).map((one) => `${one},${one} *`).join(",");
    rules.push(`${label}{color:#fff!important}`);
    rules.push(`${parts.primary}{border:1px solid transparent!important;background:linear-gradient(180deg,#2c2c2e,#111113) padding-box,linear-gradient(180deg,${white}) border-box,linear-gradient(#111113,#111113) border-box!important;box-shadow:0 6px 16px rgba(0,0,0,.22)!important}`);
  }
  if (parts.press) {
    const state = (suffix: string) => split(parts.press!).map((one) => `${one}${suffix}`).join(",");
    rules.push(`${parts.press}{cursor:pointer;transition:transform .5s ${spring},filter .2s ease,box-shadow .3s ease!important}`);
    rules.push(`${state(":hover")}{transform:scale(1.04);filter:brightness(1.06)}`);
    rules.push(`${state(":active")}{transform:scale(1.08);transition-duration:.18s!important}`);
    rules.push(`${state(":focus-visible")}{outline:2px solid #3291FF!important;outline-offset:3px}`);
    rules.push(`@media (prefers-reduced-motion:reduce){${state(":hover")},${state(":active")}{transform:none}}`);
  }
  if (parts.text) {
    rules.push(`${parts.text}{color:${ink}!important}`);
    rules.push(`${darkOf(parts.text)}{color:${inkDark}!important}`);
  }
  return rules.join("\n");
}
