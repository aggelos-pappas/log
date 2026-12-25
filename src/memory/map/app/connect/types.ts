import type { Platform } from "../../../../cli/runner/helpers/platforms.ts";
import type { ViewerStream } from "../../../../browser/viewer/types.ts";

export const CONNECT_PATH = "/api/connect";
export const CONNECT_FRAME_PATH = "/api/connect/frame";
export const CONNECT_STREAM_PATH = "/api/connect/stream";
export const CONNECT_INPUT_PATH = "/api/connect/input";
export const CONNECT_OPEN_PATH = "/api/connect/open";
export const CONNECT_FINISH_PATH = "/api/connect/finish";
export const CONNECT_CLOSE_PATH = "/api/connect/close";
export const CONNECT_NEEDS_PATH = "/api/connect/needs";
export const CONNECT_ACCOUNT = /^[A-Za-z0-9_.@+-]{1,128}$/;

export interface ConnectStart {
  platform: string;
  account?: string | null;
  opening?: number;
}

export type ConnectStanding = "signedIn" | "signedOut" | "stopped" | "unknown";

export interface ConnectAccount {
  account: string;
  standing: ConnectStanding;
}

export interface ConnectNeed extends ConnectAccount {
  platform: Platform;
  label: string;
}

export interface ConnectBrowser {
  phase: string;
  generation: string | null;
  revision: string | null;
  address: string | null;
  width?: number | null;
  height?: number | null;
  canInteract: boolean;
  ownerDriven?: boolean;
  signIn?: "open" | "signedIn" | null;
}

export interface ConnectView {
  platform: Platform;
  label: string;
  account: string | null;
  accounts: ConnectAccount[];
  standing: ConnectStanding | null;
  step: "opening" | "finishing" | null;
  said: string | null;
  browser: ConnectBrowser | null;
}

export type ConnectEvent = { type: "click"; x: number; y: number } | { type: "text"; text: string } | { type: "key"; key: string } | { type: "scroll"; deltaY: number };

export type ConnectStream = ViewerStream | { kind: "cast"; url: string };

export interface ConnectFrame {
  data: string;
  revision: string;
  seq: number;
  view: ConnectBrowser | null;
}
