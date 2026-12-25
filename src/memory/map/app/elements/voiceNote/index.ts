import type { ContentPartOf } from "../../../../../media/content/types.ts";
import { lengthText } from "../../../../../media/content/words.ts";
import { soundReady } from "../../api.ts";
import { glyph } from "../glyphs.ts";
import { piece, pressed } from "../kit.ts";
import type { RichElement } from "../types.ts";

const bars = 34;

function highOf(seed: string, at: number): number {
  let mixed = at * 2654435761;
  for (const letter of seed) mixed = Math.imul(mixed ^ letter.codePointAt(0)!, 16777619);
  return 22 + ((mixed >>> 7) % 74);
}

function voiceOf(part: ContentPartOf<"voiceNote"> | ContentPartOf<"audio">): HTMLElement {
  const row = piece("div", "sentRow sentVoice");
  const source = part.url;
  const playable = Boolean(source);
  const button = piece(playable ? "button" : "span", "sentIcon");
  button.append(glyph(playable ? "play" : "microphone"));
  const wave = piece("span", "sentWave");
  const seed = `${part.name ?? ""}${part.durationMs ?? ""}${part.text ?? ""}`;
  const lines = Array.from({ length: bars }, (_, at) => {
    const bar = document.createElement("i");
    bar.style.setProperty("--high", `${highOf(seed, at + 1)}%`);
    return bar;
  });
  wave.append(...lines);
  const title = part.kind === "audio" ? [part.title ?? part.name, part.by].filter(Boolean).join(" \u00b7 ") : "";
  const middle = piece("span", "");
  middle.style.minWidth = "0";
  if (title) middle.append(piece("span", "sentTitle", title));
  middle.append(wave);
  const long = piece("span", "sentLong", lengthText(part.durationMs));
  row.append(button, middle, long);
  row.setAttribute("aria-label", part.kind === "audio" ? "Sound" : "Voice note");
  if (part.text) row.append(piece("div", "sentHeard", part.text));
  if (!source) return row;
  let sound: HTMLAudioElement | null = null;
  const show = (playing: boolean): void => {
    button.replaceChildren(glyph(playing ? "pause" : "play"));
    button.setAttribute("aria-label", playing ? "Pause" : "Play");
  };
  show(false);
  pressed(button, () => {
    if (sound) return void (sound.paused ? sound.play() : sound.pause());
    void soundReady(source).then((ready) => {
      if (!ready) return void (long.textContent = "Can't play here");
      sound = new Audio(ready);
      sound.onplay = () => show(true);
      sound.onpause = () => show(false);
      sound.onloadedmetadata = () => void (long.textContent = Number.isFinite(sound!.duration) ? lengthText(sound!.duration * 1000) : long.textContent);
      sound.ontimeupdate = () => lines.forEach((bar, at) => bar.classList.toggle("heard", sound!.currentTime > 0 && at / bars < sound!.currentTime / sound!.duration));
      void sound.play().catch(() => show(false));
    });
  });
  return row;
}

export const voiceNoteElement: RichElement<"voiceNote"> = {
  css: `.sentVoice{grid-template-columns:36px minmax(0,1fr) auto;row-gap:7px}
.sentVoice .sentIcon{border-radius:50%;padding:0;border:0;background:#3291ff;color:#fff}
.sentVoice button.sentIcon{cursor:pointer}
.sentWave{display:flex;align-items:center;gap:2px;height:24px;overflow:hidden}
.sentWave i{flex:1;min-width:2px;max-width:3px;height:var(--high);border-radius:2px;background:currentColor;opacity:.32}
.sentWave i.heard{opacity:1}
.sentHeard{grid-column:1/-1;font-size:13.5px;font-weight:500;line-height:18px;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden}`,
  draw: voiceOf,
  mark: () => ({ glyph: "microphone" }),
};

export const audioElement: RichElement<"audio"> = { draw: voiceOf, mark: () => ({ glyph: "play" }) };
