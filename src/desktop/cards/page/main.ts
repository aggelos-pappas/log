import { chime } from "./chime.ts";
import { ask, reportSolid, reportTrouble } from "./host.ts";
import { settingsPane } from "./settingsPane.ts";
import { CardStack } from "./stack.ts";
import { desktopCss } from "./style.ts";
import type { DesktopCard, DesktopSettings } from "./types.ts";

const cog = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="9.1" stroke-width="2.4" stroke-dasharray="2.6 4.547"/><circle cx="12" cy="12" r="2"/><path d="M12 10V5.2M13.7 13l4.2 2.4M10.3 13l-4.2 2.4"/></svg>`;
const again = 0.5;
const settingsOutMs = 170;

document.head.append(Object.assign(document.createElement("style"), { textContent: desktopCss }));

reportTrouble();
let settings = await ask<DesktopSettings>("/settings");
const darkNow = matchMedia("(prefers-color-scheme: dark)");
const stage = Object.assign(document.createElement("main"), { className: "stage" });
const pill = Object.assign(document.createElement("nav"), { className: "pill pane" });
pill.dataset.solid = "";
const stack = new CardStack((step, shownBefore) => {
  if (settings.sound) void chime(step, settings.volume * (shownBefore ? again : 1)).catch(() => null);
});

function applyLook(): void {
  const dark = settings.look === "dark" || (settings.look === "system" && darkNow.matches);
  document.documentElement.dataset.kitTheme = dark ? "dark" : "light";
  stage.dataset.place = settings.place;
  stage.style.setProperty("--from", `${settings.place.startsWith("bottom") ? "bottom" : "top"} ${settings.place.endsWith("Left") ? "left" : "right"}`);
}

let saving: Promise<unknown> = Promise.resolve();

function change(next: Partial<DesktopSettings>): void {
  settings = { ...settings, ...next };
  applyLook();
  if (next.place || next.look) redraw();
  saving = saving.then(() => ask("/settings", next)).catch(() => null);
}

let pane: HTMLElement | null = null;
const makePane = (): HTMLElement => settingsPane(settings, { change, hear: () => void chime(0, settings.volume), stop: () => void ask("/stop", {}) });

function redraw(): void {
  if (!pane) return;
  const next = makePane();
  next.style.animation = "none";
  pane.replaceWith(next);
  pane = next;
}

function pillButton(className: string, label: string, inside: string, press: () => void): HTMLButtonElement {
  const button = Object.assign(document.createElement("button"), { className: `pillButton ${className}`, innerHTML: inside, title: label });
  button.setAttribute("aria-label", label);
  button.addEventListener("click", press);
  return button;
}

const cogButton = pillButton("pillCog", "Settings", cog, () => {
  const leaving = pane;
  cogButton.setAttribute("aria-expanded", String(!leaving));
  if (leaving) {
    pane = null;
    leaving.dataset.leaving = "";
    setTimeout(() => leaving.remove(), settingsOutMs);
    return;
  }
  pane = makePane();
  pill.after(pane);
});
cogButton.setAttribute("aria-expanded", "false");
const logoButton = pillButton("pillLogo", "Show the last cards", document.querySelector<HTMLTemplateElement>("#logMark")!.innerHTML, () => void ask<DesktopCard[]>("/recent").then((cards) => stack.show(cards)));

pill.append(logoButton, cogButton);
stage.append(pill, stack.element);
document.body.append(stage);
applyLook();
darkNow.addEventListener("change", applyLook);
document.addEventListener("contextmenu", (event) => event.preventDefault());
reportSolid();

const feed = new EventSource("/feed");
feed.onmessage = (event) => void stack.show(JSON.parse(event.data as string) as DesktopCard[]);
