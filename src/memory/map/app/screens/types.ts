import type { LogNotification, NotificationKindDoc } from "../../../../inbox/notifications/types.ts";
import type { Platform } from "../../../../cli/runner/helpers/platforms.ts";
import type { PersonContextCard } from "../cards/types.ts";

export interface ScreenTurn {
  mine: boolean;
  who: string;
  pictureUrl: string | null;
  text: string;
  at: string | null;
}

export interface ScreenContext extends PersonContextCard {
  did: string;
}

export interface NotificationScreen {
  platform: Platform;
  kind: NotificationKindDoc;
  count: number;
  example: LogNotification | null;
  context: ScreenContext | null;
  turns: ScreenTurn[];
  link: string | null;
}
