import { waits } from "./opening.ts";
import { waitingOn } from "./logTrouble.ts";
import type { LogTrouble } from "./logTrouble.ts";

const showAfterMs = 900;
const active = new Map<symbol, LogTrouble>();
let note: HTMLElement | null = null;
let timer = 0;

function draw(): void {
  timer = 0;
  const trouble = [...active.values()].at(-1);
  if (waits(trouble ? waitingOn(trouble) : null)) return;
  if (!trouble) {
    note?.remove();
    note = null;
    return;
  }
  if (!note) {
    note = document.createElement("div");
    note.className = "waitNote";
    note.setAttribute("role", "status");
    document.body.append(note);
  }
  const words = waitingOn(trouble);
  if (note.textContent !== words) note.textContent = words;
}

export function waitNote() {
  const key = Symbol("read");
  return {
    say(trouble: LogTrouble): void {
      active.delete(key);
      active.set(key, trouble);
      if (note) draw();
      else timer ||= window.setTimeout(draw, showAfterMs);
    },
    done(): void {
      if (!active.delete(key)) return;
      if (active.size) return;
      window.clearTimeout(timer);
      draw();
    },
  };
}
