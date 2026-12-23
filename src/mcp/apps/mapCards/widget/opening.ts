const slowMs = 6000;
const fadeMs = 200;

const cover = document.getElementById("opening")!;
const words = document.getElementById("openingWords")!;
const again = document.getElementById("openingAgain") as HTMLButtonElement;
let slow = 0;

export function opening(): void {
  window.clearTimeout(slow);
  cover.dataset.state = "loading";
  words.textContent = "Opening\u2026";
  again.hidden = true;
  slow = window.setTimeout(() => {
    words.textContent = "Still opening. log is busy right now\u2026";
  }, slowMs);
}

export function waits(said: string | null): boolean {
  if (cover.dataset.state === "loading") {
    window.clearTimeout(slow);
    words.textContent = said ?? "Opening\u2026";
  }
  return cover.dataset.state !== "landed";
}

export function landed(): void {
  window.clearTimeout(slow);
  cover.dataset.state = "landed";
  window.setTimeout(() => cover.remove(), fadeMs);
}

export function failed(said: string, retry: (() => void) | null = null): void {
  window.clearTimeout(slow);
  cover.dataset.state = "failed";
  words.textContent = said;
  again.hidden = !retry;
  again.onclick = () => {
    opening();
    retry?.();
  };
}
