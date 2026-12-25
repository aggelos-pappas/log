import { LIVE_FACE_PATH, LIVE_PICTURE_PATH } from "../../../../media/livePicture/helpers.ts";
import { pictureHere } from "./imageUrl.ts";

const againMs: readonly [path: string, waits: readonly number[]][] = [[LIVE_FACE_PATH, [6_000, 20_000]], [LIVE_PICTURE_PATH, [5_000, 10_000, 20_000, 40_000, 65_000, 65_000, 65_000]]];

export interface PictureTurns {
  shown?: (ready: string) => void;
  missing?: () => void;
}

export const paint = (element: HTMLElement, ready: string): void => void (element.style.backgroundImage = `url("${ready.replace(/"/g, "%22")}")`);

export function pictureInto(element: HTMLElement, url: string, turns: PictureTurns = {}, tries = 0): void {
  if (!tries) element.dataset.loading = "";
  void pictureHere(tries ? `${url}&again=${tries}` : url).then((ready) => {
    delete element.dataset.loading;
    if (ready) {
      paint(element, ready);
      return turns.shown?.(ready);
    }
    if (!tries) turns.missing?.();
    const wait = againMs.find(([path]) => url.startsWith(path))?.[1][tries];
    if (wait) setTimeout(() => element.isConnected && pictureInto(element, url, turns, tries + 1), wait);
  });
}
