import type { DesktopLook, DesktopPlace, DesktopSettings } from "./types.ts";

const places: readonly [DesktopPlace, string, string][] = [["topLeft", "Top left", "left:6px;top:6px"], ["middle", "Middle", "left:calc(50% - 8px);top:calc(50% - 5px)"], ["topRight", "Top right", "right:6px;top:6px"], ["bottomLeft", "Bottom left", "left:6px;bottom:6px"], ["bottomRight", "Bottom right", "right:6px;bottom:6px"]];
const looks: readonly [DesktopLook, string][] = [["system", "System"], ["light", "Light"], ["dark", "Dark"]];

function part(tag: string, className: string, words = ""): HTMLElement {
  return Object.assign(document.createElement(tag), { className, textContent: words });
}

function section(label: string, ...inside: HTMLElement[]): HTMLElement {
  const box = part("div", "settingsPart");
  const head = part("div", "settingsLabel", label);
  box.append(head, ...inside);
  return box;
}

function choice(label: string, picked: boolean, press: () => void, spot = ""): HTMLElement {
  const button = part("button", "choice");
  button.setAttribute("role", "radio");
  button.setAttribute("aria-checked", String(picked));
  const screen = part("span", "choiceScreen");
  if (spot) {
    const mark = part("span", "choiceSpot");
    mark.style.cssText = spot;
    screen.append(mark);
  }
  button.append(screen, part("span", "", label));
  button.addEventListener("click", press);
  return button;
}

function toggle(label: string, on: boolean, turned: (on: boolean) => void): HTMLElement {
  const button = part("button", "switch");
  button.setAttribute("role", "switch");
  button.setAttribute("aria-label", label);
  button.setAttribute("aria-checked", String(on));
  button.addEventListener("click", () => {
    const next = button.getAttribute("aria-checked") !== "true";
    button.setAttribute("aria-checked", String(next));
    turned(next);
  });
  return button;
}

export interface PaneActions {
  change: (next: Partial<DesktopSettings>) => void;
  hear: () => void;
  stop: () => void;
}

export function settingsPane(settings: DesktopSettings, { change, hear, stop }: PaneActions): HTMLElement {
  const pane = part("section", "settings pane");
  pane.dataset.solid = "";
  pane.setAttribute("aria-label", "Settings");

  const where = part("div", "choices");
  where.setAttribute("role", "radiogroup");
  where.append(...places.map(([place, label, spot]) => choice(label, settings.place === place, () => change({ place }), spot)));

  const look = part("div", "choices");
  look.setAttribute("role", "radiogroup");
  look.append(...looks.map(([id, label]) => {
    const button = choice(label, settings.look === id, () => change({ look: id }));
    button.dataset.look = id;
    return button;
  }));

  const volume = Object.assign(document.createElement("input"), { type: "range", className: "volume", min: "0", max: "100", step: "5", value: String(Math.round(settings.volume * 100)), disabled: !settings.sound });
  volume.setAttribute("aria-label", "Volume");
  volume.addEventListener("change", () => {
    change({ volume: Number(volume.value) / 100 });
    hear();
  });
  const sound = section("Sound", volume);
  sound.firstElementChild!.append(toggle("Sound", settings.sound, (next) => {
    volume.disabled = !next;
    change({ sound: next });
    if (next) hear();
  }));

  const login = section("Open when I sign in");
  login.firstElementChild!.append(toggle("Open when I sign in", settings.atLogin, (atLogin) => change({ atLogin })));

  const off = part("button", "textButton", "Turn log's cards off");
  off.addEventListener("click", stop);
  pane.append(part("div", "settingsTitle", "Settings"), section("Where cards show", where), section("Look", look), sound, login, off);
  return pane;
}
