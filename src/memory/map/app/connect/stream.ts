import { readCast } from "../../../../mcp/apps/browserView/widget/cast.ts";
import { connectVoxl, voxlSupported } from "../../../../mcp/apps/browserView/widget/voxl.ts";
import type { VoxlStream } from "../../../../mcp/apps/browserView/widget/voxl.ts";
import type { ConnectStream } from "./types.ts";

const firstPictureMs = 5000;
const againAfterMs = 1000;

export interface PagePicture {
  source: CanvasImageSource;
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PageStreamDeps {
  ask: () => Promise<{ stream?: ConnectStream | null }>;
  show: (picture: PagePicture) => void;
  changed: () => void;
}

export interface PageStream {
  source: () => "voxl" | "cast" | null;
  wanted: () => boolean;
  open: () => Promise<void>;
  stop: () => void;
  reset: () => void;
}

export async function showJpeg(blob: Blob, show: (picture: PagePicture) => void): Promise<void> {
  const source = await createImageBitmap(blob);
  show({ source, left: 0, top: 0, width: source.width, height: source.height });
  source.close();
}

function watchVoxl(stream: VoxlStream, signal: AbortSignal, show: (picture: PagePicture) => void): Promise<void> {
  return new Promise((resolve) => {
    const source = document.createElement("canvas");
    let asked = 0;
    const draw = (): void => {
      asked = 0;
      if (!signal.aborted) show({ source, ...stream.window });
    };
    const link = connectVoxl(stream, source, () => (asked ||= requestAnimationFrame(draw)), () => {
      cancelAnimationFrame(asked);
      resolve();
    });
    signal.addEventListener("abort", () => link.close(), { once: true });
  });
}

export function pageStream({ ask, show, changed }: PageStreamDeps): PageStream {
  let current: { kind: "voxl" | "cast"; control: AbortController } | null = null;
  let tried = false;

  const stop = (): void => {
    current?.control.abort();
    current = null;
  };

  function begin(stream: ConnectStream): void {
    const mine = { kind: stream.kind, control: new AbortController() };
    const { signal } = mine.control;
    let shown = 0;
    let taken = false;
    current = mine;
    const late = setTimeout(() => {
      if (!shown) mine.control.abort();
    }, firstPictureMs);
    const drawn = (picture: PagePicture): void => {
      if (signal.aborted) return;
      show(picture);
      shown += 1;
    };
    const watching = stream.kind === "voxl" ? watchVoxl(stream, signal, drawn) : readCast(stream.url, signal, (blob) => showJpeg(blob, drawn));
    void Promise.resolve(watching)
      .catch((error: unknown) => {
        taken = error instanceof Error && error.message === "browserStreamReplaced";
      })
      .finally(() => {
        clearTimeout(late);
        if (current !== mine) return;
        current = null;
        if (shown && !taken) setTimeout(() => (tried = false), againAfterMs);
        changed();
      });
  }

  return {
    source: () => current?.kind ?? null,
    wanted: () => !current && !tried,
    async open() {
      tried = true;
      const { stream } = await ask().catch(() => ({ stream: null }));
      if (stream?.kind === "cast" || (stream?.kind === "voxl" && voxlSupported())) begin(stream);
    },
    stop() {
      if (current) tried = false;
      stop();
    },
    reset() {
      stop();
      tried = false;
    },
  };
}
