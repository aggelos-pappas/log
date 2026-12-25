import { api } from "../api.ts";
import { sendAsk } from "../asks/store.ts";
import { growRoom, roomCanGrow } from "../hostRoom.ts";
import { button, connectHead, part } from "./head.ts";
import { fitLive } from "./liveSize.ts";
import { layOver } from "./overStage.ts";
import { pageScreen } from "./pageScreen.ts";
import { pageInput } from "./pageInput.ts";
import { pageStream, showJpeg } from "./stream.ts";
import type { PagePicture } from "./stream.ts";
import { CONNECT_CLOSE_PATH, CONNECT_FINISH_PATH, CONNECT_FRAME_PATH, CONNECT_INPUT_PATH, CONNECT_OPEN_PATH, CONNECT_PATH, CONNECT_STREAM_PATH } from "./types.ts";
import type { ConnectBrowser, ConnectEvent, ConnectFrame, ConnectStream, ConnectView } from "./types.ts";
import { browserUse, connectOffer, standingLine, standingTone, whyWords } from "./words.ts";

const lookEveryMs = 1100;
const viewEveryMs = 1000;
const restMs = 250;
const unseenEveryMs = 45_000;
const goneAfterMs = 12_000;
const mostQueued = 100;
const mostTyped = 2048;
const doneWords = { signIn: "I'm signed in", yours: "Close browser", needsYou: "Done, carry on", working: "" } as const;
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function mark(element: HTMLElement, name: string, value: string): void {
  if (element.dataset[name] !== value) element.dataset[name] = value;
}

export interface LiveCardDeps {
  changed: (view: ConnectView) => void;
}

export function renderConnectLive(first: ConnectView, account: string, deps: LiveCardDeps): HTMLElement {
  const asked = { platform: first.platform, account };
  const { label } = first;
  const card = part("article", "glassCard connectLive");
  const head = connectHead(first.platform);
  const done = button(doneWords.signIn, () => void settle(), "primary");
  const bigger = button("Open bigger", growRoom);
  bigger.classList.add("connectBigger");
  head.element.append(bigger, done);
  const stage = part("div", "connectStage");
  const page = part("div", "connectPage");
  page.setAttribute("role", "img");
  page.setAttribute("aria-label", `The live ${label} page`);
  const screen = pageScreen(first.platform);
  const cover = part("div", "connectCover");
  cover.setAttribute("role", "status");
  const foot = part("footer", "connectFoot");
  const address = part("span", "connectAddress");
  const hint = part("span", "", "Click the page, then type");
  foot.append(address, hint);
  card.append(head.element, stage, foot);

  let view: ConnectView = { ...first, account, step: first.browser ? first.step : "opening" };
  let browser: ConnectBrowser | null = first.browser;
  let revision = browser?.revision ?? null;
  let seq = 0;
  let drawn = false;
  let viewedAt = 0;
  let trouble: string | null = null;
  let sending = false;
  let finishing = false;
  let covered = "";
  let queue: ConnectEvent[] = [];
  let run = 0;
  let held: ConnectView["step"] = null;
  let resumed = false;

  const keys = pageInput({ card, stage, page, picture: screen.size, pageSize: () => ({ width: browser?.width || screen.size().width, height: browser?.height || screen.size().height }), send, live: () => live() });
  keys.addEventListener("focus", () => mark(screen.element, "typing", "true"));
  keys.addEventListener("blur", () => mark(screen.element, "typing", "false"));
  const path = (base: string, more: Record<string, string> = {}): string => `${base}?${new URLSearchParams({ ...asked, ...more })}`;
  const live = (): boolean => Boolean(browser?.generation) && view.step === null && !finishing;
  const post = (to: string, body: unknown = asked) => api(to, { method: "POST", body });
  const stream = pageStream({
    ask: () => api<{ stream?: ConnectStream | null }>(path(CONNECT_STREAM_PATH, { generation: browser?.generation ?? "" })),
    show: (picture) => show(picture, stream.source() ?? ""),
    changed: () => paint(),
  });
  const failed = (error: unknown): void => {
    held = null;
    trouble = error instanceof Error ? error.message : String(error);
  };

  function show(picture: PagePicture, source: string): void {
    screen.draw(picture);
    mark(stage, "source", source);
    if (drawn) return;
    drawn = true;
    paint();
  }

  async function start(): Promise<void> {
    trouble = null;
    held = "opening";
    resumed = false;
    view = { ...view, step: "opening", said: null };
    paint();
    await post(CONNECT_OPEN_PATH).catch(failed);
    void follow();
  }

  async function finish(): Promise<void> {
    if (finishing) return;
    finishing = true;
    held = "finishing";
    resumed = false;
    stream.stop();
    queue = [];
    view = { ...view, step: "finishing", said: null };
    paint();
    await post(CONNECT_FINISH_PATH).catch(failed);
    finishing = false;
    void follow();
  }

  async function closeYours(): Promise<void> {
    done.disabled = true;
    stream.stop();
    const answer = (await post(CONNECT_CLOSE_PATH).catch((error: unknown) => failed(error))) as { closed?: boolean } | undefined;
    if (!answer?.closed && !trouble) trouble = `${label}'s browser didn't close. Try again.`;
    done.disabled = false;
    if (!trouble) adopt(null);
    void follow();
  }

  function settle(): Promise<void> {
    const use = browser ? browserUse(browser) : "signIn";
    return use === "yours" ? closeYours() : use === "needsYou" ? carryOn() : finish();
  }

  async function carryOn(): Promise<void> {
    done.disabled = true;
    await sendAsk(connectOffer(view), `I'm done in ${account}'s ${label} browser. Check it with browserView and carry on.`, doneWords.needsYou).catch(failed);
    done.disabled = false;
    paint();
  }

  function fillCover(): void {
    const showing = !live() || !drawn;
    const state = JSON.stringify([showing, view.standing, view.step, view.said, trouble, Boolean(browser?.generation)]);
    if (state === covered) return;
    covered = state;
    const waits = (words: string): void => {
      cover.hidden = true;
      cover.replaceChildren();
      screen.wait(words);
    };
    cover.hidden = !showing;
    page.hidden = showing;
    if (!showing) return screen.live();
    screen.rest();
    if (trouble) return cover.replaceChildren(part("div", "connectWords", trouble), button("Try again", () => {
      trouble = null;
      void follow();
    }, "primary"));
    if (view.step === "opening") return waits(`Opening ${label}'s sign-in page. This can take up to a minute.`);
    if (view.step === "finishing") return waits(`Saving your ${label} sign-in and checking it works…`);
    if (browser?.generation) return waits(`Getting the picture from ${label}'s page…`);
    const again = view.standing === "signedOut" || view.standing === "unknown";
    cover.replaceChildren(part("div", "connectWords", whyWords(view)), ...(again ? [button("Sign in", () => {
      growRoom();
      void start();
    }, "primary")] : []));
  }

  function paint(): void {
    layOver(screen.element, card, stage);
    const on = live();
    head.say(on ? `${account} · Live page` : view.step === "opening" || browser?.generation ? `${account} · Opening` : view.step === "finishing" ? `${account} · Saving` : standingLine(view), on || view.step ? "live" : view.standing ? standingTone[view.standing] : "");
    const use = on && browser ? browserUse(browser) : null;
    done.hidden = !use || use === "working";
    if (use && !done.hidden && done.textContent !== doneWords[use]) done.textContent = doneWords[use];
    mark(page, "takes", String(on && Boolean(browser?.canInteract)));
    if (!on && document.activeElement === keys) keys.blur();
    const at = on ? (browser?.address?.replace(/^https?:\/\//, "") ?? "") : "";
    if (address.textContent !== at) address.textContent = at;
    hint.hidden = !on;
    hint.textContent = browser?.canInteract ? "Click the page, then type" : use === "working" ? "log is using this page" : "";
    fillCover();
  }

  function adopt(next: ConnectBrowser | null): void {
    if (next?.generation !== browser?.generation) {
      seq = 0;
      drawn = false;
      revision = null;
      queue = [];
      stream.reset();
    }
    browser = next;
    if (next?.revision && !sending) revision = next.revision;
    if (next?.signIn === "signedIn") void finish();
  }

  async function look(mine: number): Promise<void> {
    const next = await api<ConnectView>(path(CONNECT_PATH));
    if (mine !== run || finishing) return;
    const before = view.standing;
    view = { ...next, account };
    if (next.step) held = next.step;
    else if (next.browser?.generation || next.said || next.standing === "signedIn") held = null;
    adopt(next.browser);
    if (!held || next.step) paint();
    if (before !== next.standing) deps.changed(view);
  }

  async function draw(mine: number): Promise<void> {
    const withState = performance.now() - viewedAt > viewEveryMs;
    const frame = await api<ConnectFrame>(path(CONNECT_FRAME_PATH, { generation: browser!.generation!, after: String(seq), ...(withState ? { withState: "1" } : {}) }));
    if (mine !== run) return;
    if (!drawn || !frame.seq || frame.seq !== seq) {
      await showJpeg(new Blob([Uint8Array.from(atob(frame.data), (letter) => letter.charCodeAt(0))], { type: "image/jpeg" }), (picture) => show(picture, "pull"));
      if (mine !== run) return;
    }
    seq = frame.seq;
    if (!sending) revision = frame.revision;
    if (withState) viewedAt = performance.now();
    if (frame.view) adopt(frame.view);
    paint();
    if (!frame.seq) await sleep(restMs);
  }

  async function resume(mine: number): Promise<boolean> {
    if (!held) return false;
    await sleep(lookEveryMs);
    if (mine !== run) return false;
    await look(mine);
    const lost = held;
    if (browser?.generation || view.step) return true;
    held = null;
    if (!lost) return false;
    if (resumed) {
      view = { ...view, said: `${lost === "opening" ? `Opening ${label}'s page` : `Saving your ${label} sign-in`} stopped twice before it finished. Sign in to go on.` };
      paint();
      return false;
    }
    resumed = true;
    view = { ...view, step: lost };
    paint();
    await post(lost === "opening" ? CONNECT_OPEN_PATH : CONNECT_FINISH_PATH);
    return true;
  }

  async function follow(): Promise<void> {
    const mine = ++run;
    let seenAt = performance.now();
    while (mine === run) {
      if (card.isConnected) seenAt = performance.now();
      else if (performance.now() - seenAt > goneAfterMs) return stream.stop();
      const watched = card.isConnected && document.visibilityState === "visible" && live();
      if (!watched) stream.stop();
      try {
        if (!card.isConnected) await sleep(restMs);
        else if (document.visibilityState !== "visible" && live()) {
          if (performance.now() - viewedAt > unseenEveryMs) await draw(mine);
          else await sleep(restMs);
        } else if (watched && stream.wanted()) await stream.open();
        else if (watched && stream.source()) {
          await sleep(viewEveryMs);
          if (mine === run && live()) await look(mine);
        } else if (watched) await draw(mine);
        else {
          await look(mine);
          if (!browser?.generation && view.step === null && !(await resume(mine))) return;
          if (!live()) await sleep(lookEveryMs);
        }
      } catch (error) {
        if (mine !== run) return;
        if (!live()) {
          failed(error);
          paint();
          return;
        }
        adopt(null);
        await sleep(restMs);
      }
    }
  }

  async function pump(): Promise<void> {
    if (sending || !live() || !browser?.canInteract) return;
    const event = queue.shift();
    if (!event) return;
    sending = true;
    try {
      const { view: next } = await api<{ view: ConnectBrowser }>(CONNECT_INPUT_PATH, { method: "POST", body: { account, generation: browser.generation, revision, event } });
      sending = false;
      adopt(next);
    } catch {
      queue = [];
      adopt(null);
    } finally {
      sending = false;
      paint();
    }
    void pump();
  }

  function send(event: ConnectEvent): void {
    if (!live() || !browser?.canInteract || queue.length >= mostQueued) return;
    const last = queue.at(-1);
    if (event.type === "text" && last?.type === "text" && last.text.length + event.text.length <= mostTyped) last.text += event.text;
    else if (event.type === "scroll" && last?.type === "scroll") last.deltaY += event.deltaY;
    else queue.push(event);
    void pump();
  }

  stage.append(page, keys, cover);
  fitLive(card, () => {
    bigger.hidden = !roomCanGrow();
  });
  paint();
  if (browser) void follow();
  else void start();
  return card;
}
