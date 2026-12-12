import { glassCss } from "../../widgetKit/glass.ts";
import { satoshiFaces, satoshiStack } from "../../widgetKit/satoshi.ts";

const reportParts = {
  surface: ".sb-card, .sb-stat, .sb-modal",
  inner: ".sb-quote, .sb-btn:not(.primary), .sb-input, .sb-tabs button.on",
  avatar: ".sb-avatar",
  primary: ".sb-btn.primary",
  scope: "html body",
};

const blocksParts = {
  surface: ".hb-card, .hb-flip-front",
  inner: ".hb-chip-plain, .hb-pill:not(.hb-pill-solid), .hb-section .hb-card, .hb-callout",
  primary: ".hb-pill-solid",
  scope: "html body",
};

const reportTokens = `:root,:root [data-sb-theme],[data-sb-theme]{--sb-muted:var(--sb-text)!important;--sb-faint:var(--sb-text)!important;--sb-font:${satoshiStack}!important}`;
const blocksTokens = `.hb-blocks{--hb-muted:var(--hb-ink)!important;--hb-ink-2:var(--hb-ink)!important;--hb-font:${satoshiStack}!important}html,body{font-family:${satoshiStack}}`;

export function reportGlassCss(): string {
  return `${satoshiFaces()}${reportTokens}
${glassCss({ ...reportParts, dark: [":root[data-theme='dark'] body"] })}
@media (prefers-color-scheme:dark){${glassCss({ ...reportParts, dark: [":root:not([data-theme='light']) body"] })}}`;
}

export function blocksGlassCss(): string {
  return `${satoshiFaces()}${blocksTokens}
${glassCss({ ...blocksParts, dark: [".dark body", "html.dark body"] })}`;
}
