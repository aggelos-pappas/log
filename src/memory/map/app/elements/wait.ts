import { lateLinks } from "./gather.ts";

export const CARD_GREW = "cardgrew";
const pieces = 4;

export const waitCss = `.embedWait{display:grid;grid-template-columns:36px minmax(0,1fr);gap:8px 10px;align-items:center;min-width:200px;margin-top:10px!important;padding:12px 14px;border-radius:16px;background:var(--well);box-shadow:inset 0 0 0 .75px var(--wellRing)}
.embedWait i{display:block;height:11px;border-radius:6px}
.embedWait i:first-child{grid-row:span 2;height:36px;border-radius:50%}
.embedWait i:nth-child(3){width:62%}
.embedWait i:last-child{grid-column:1/-1;height:84px;border-radius:12px}
.glassWell>.embedWait{margin:0!important;padding:0;background:none;box-shadow:none}`;

export function waiting(): HTMLElement {
  const wait = document.createElement("div");
  wait.className = "embedWait";
  wait.setAttribute("role", "status");
  wait.setAttribute("aria-label", "Loading");
  wait.append(...Array.from({ length: pieces }, () => {
    const bar = document.createElement("i");
    bar.dataset.loading = "";
    return bar;
  }));
  return wait;
}

export function waitFor(link: string | null, ready: () => HTMLElement | null, otherwise: () => HTMLElement | null = () => null): HTMLElement | null {
  const now = ready();
  const late = now ? null : lateLinks([link]);
  if (!late) return now;
  const wait = waiting();
  void late.then(() => {
    const home = wait.parentElement;
    const made = ready() ?? otherwise();
    if (made) wait.replaceWith(made);
    else wait.remove();
    home?.dispatchEvent(new CustomEvent(CARD_GREW, { bubbles: true }));
  });
  return wait;
}
