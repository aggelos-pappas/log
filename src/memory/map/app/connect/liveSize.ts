import { roomGrown } from "../hostRoom.ts";

const shortUnder = 360;
const besidePage = 28;
const aroundPage = { short: 78, tall: 116 } as const;
const outside = { short: 24, tall: 52 } as const;
const widest = { chat: 540, grown: 1180 } as const;
const wideShare = { chat: 0.6, grown: 0.88 } as const;
const narrowest = { short: 220, tall: 320 } as const;
const pageShape = 16 / 10;

let fitting: (() => void) | null = null;
window.addEventListener("resize", () => fitting?.());

export function fitLive(card: HTMLElement, fitted: () => void): void {
  fitting = () => {
    const kind = window.innerHeight < shortUnder ? "short" : "tall";
    const at = roomGrown() ? "grown" : "chat";
    const byHeight = (window.innerHeight - outside[kind] * 2 - aroundPage[kind]) * pageShape + besidePage;
    const width = Math.round(Math.max(narrowest[kind], Math.min(widest[at], window.innerWidth * wideShare[at], byHeight)));
    card.style.setProperty("--connectWidth", `${width}px`);
    card.dataset.room = kind;
    fitted();
  };
  fitting();
}
