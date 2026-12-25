import type { Platform } from "../../../../cli/runner/helpers/platforms.ts";
import { api } from "../api.ts";
import { CONNECT_PATH } from "./types.ts";
import type { ConnectView } from "./types.ts";

export { renderConnectAsk } from "./askCard.ts";
export { renderConnectLive } from "./liveCard.ts";
export { watchNeeds } from "./needs.ts";
export { tickOver } from "./overStage.ts";
export { connectCss } from "./style.ts";
export { connectOffer, liveTitle } from "./words.ts";
export type { ConnectNeed, ConnectStart, ConnectView } from "./types.ts";

export const readConnect = (platform: string, account?: string | null): Promise<ConnectView> => api<ConnectView>(`${CONNECT_PATH}?${new URLSearchParams({ platform, ...(account ? { account } : {}) })}`);

export const needsSignIn = ({ account, standing }: ConnectView): boolean => !account || standing === "signedOut" || standing === "stopped";

export const viewOfNeed = ({ platform, label, account, standing }: { platform: Platform; label: string; account: string; standing: ConnectView["standing"] }): ConnectView => ({ platform, label, account, accounts: [], standing, step: null, said: null, browser: null });
