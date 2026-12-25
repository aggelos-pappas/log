import type { Tab } from "./render.ts";

const stepMs = 25;
const waitScale = 40;
const steppedClock = `(() => {
  if (window.__step) return;
  const later = window.setTimeout.bind(window);
  let at = performance.now();
  performance.now = () => at;
  Object.defineProperty(document.timeline, "currentTime", { get: () => at });
  window.setTimeout = (act, ms, ...given) => later(act, ms >= 1000 ? ms * ${waitScale} : ms, ...given);
  window.__step = async (ms) => {
    at += ms;
    for (const one of document.getAnimations()) {
      one.pause();
      one.currentTime = Number(one.currentTime ?? 0) + ms;
    }
    for (let frame = 0; frame < 2; frame += 1) await new Promise((done) => requestAnimationFrame(done));
  };
})()`;
const mostHeld = 3;
const mostFrames = 34;
const mostTries = 400;
const frameHeight = 740;

interface Seen {
  stage: string | null;
  box: number[] | null;
}

const look = `(() => { const shell = document.querySelector('.condensedGrow'); const box = shell?.getBoundingClientRect(); return { stage: shell?.dataset.stage || null, box: box ? [box.left, box.top, box.width, box.height].map(Math.round) : null }; })()`;

async function filmed(tab: Tab, file: string, press: string, wanted: string): Promise<string[]> {
  await tab.within(press);
  const seen: Seen[] = [];
  let held = 0;
  let began = false;
  for (let tries = 0; tries < mostTries && seen.length < mostFrames; tries += 1) {
    await tab.within(`window.__step(${stepMs})`);
    const one = await tab.within<Seen>(look);
    if (one.stage === wanted) began = true;
    const waits = !began;
    if (waits && one.stage === "held") held += 1;
    if (waits && (one.stage === null || held > mostHeld)) continue;
    await tab.screenshot(`${file}-${String(seen.length).padStart(2, "0")}.png`, frameHeight);
    seen.push(one);
    if (began && one.stage === null) break;
  }
  console.log(`${file}: ${seen.map(({ stage, box }) => `${stage ?? "rests"} ${box?.join(",") ?? ""}`).join(" | ")}`);
  return began ? [] : [`its small card never morphs (${wanted})`];
}

export async function filmMorph(tab: Tab, file: string): Promise<string[]> {
  await tab.within(steppedClock);
  const said = await filmed(tab, `${file}-morph`, "document.querySelector('.condensedCard').click()", "into");
  const signs = await tab.within<boolean>("[...document.querySelectorAll('.glassCard button')].some((one) => one.textContent === 'Sign in')");
  if (signs) said.push(...(await filmed(tab, `${file}-signIn`, "[...document.querySelectorAll('.glassCard button')].find((one) => one.textContent === 'Sign in').click()", "into")));
  return said.concat(await filmed(tab, `${file}-back`, "document.querySelector('.condensedClose').click()", "back"));
}
