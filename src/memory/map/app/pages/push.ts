import type { PushDeps } from "./types.ts";

const give = 140;
const crossAt = 90;
const mostPush = 420;
const restMs = 150;
const againMs = 700;
const freshShare = 1.6;
const freshPush = 24;
const followRate = 16;
const notch = 120;
const ownScroll = ".screenBar, .pageDots, input, textarea, select";

export function mountPush({ active, turn, keeps }: PushDeps) {
  let pushed = 0;
  let lean = 0;
  let crossed = false;
  let crossedAt = 0;
  let lastAt = 0;
  let lastSize = 0;
  let resting = 0;

  const isNotch = (event: WheelEvent): boolean => {
    const steps = (event as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY ?? 0;
    return event.deltaMode !== 0 || (steps !== 0 && steps % notch === 0);
  };

  const cross = (by: 1 | -1): boolean => {
    if (!turn(by)) return false;
    crossed = true;
    crossedAt = performance.now();
    pushed = 0;
    return true;
  };

  const wheel = (event: WheelEvent): void => {
    if (!active() || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    if (event.target instanceof Element && event.target.closest(ownScroll)) return;
    const now = performance.now();
    const by = event.deltaY * (event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? window.innerHeight : 1);
    const size = Math.abs(by);
    if (!size) return;
    if (keeps?.(by > 0 ? 1 : -1) || (keeps && crossed && now - lastAt <= restMs)) event.preventDefault();
    const rested = now - lastAt > restMs;
    const again = now - crossedAt > againMs && (isNotch(event) || (size > freshPush && size > lastSize * freshShare));
    lastAt = now;
    lastSize = size;
    if (crossed && !rested && !again) return;
    crossed = false;
    pushed = Math.sign(pushed) === Math.sign(by) ? pushed + by : by;
    pushed = Math.max(-mostPush, Math.min(mostPush, pushed));
    window.clearTimeout(resting);
    if (Math.abs(pushed) >= crossAt && cross(pushed > 0 ? 1 : -1)) return;
    resting = window.setTimeout(() => {
      pushed = 0;
    }, restMs);
  };
  window.addEventListener("wheel", wheel, { passive: !keeps });

  return {
    lean: () => lean,
    tick: (deltaMilliseconds: number): boolean => {
      const target = -Math.sign(pushed) * give * (1 - Math.exp(-Math.abs(pushed) / give));
      if (lean === target) return false;
      lean += (target - lean) * (1 - Math.exp((-deltaMilliseconds / 1000) * followRate));
      if (Math.abs(target - lean) < 0.05) lean = target;
      return true;
    },
    remove: () => {
      window.clearTimeout(resting);
      window.removeEventListener("wheel", wheel);
    },
  };
}
