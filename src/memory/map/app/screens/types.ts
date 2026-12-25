import type { LogNotification, NotificationKindDoc } from "../../../../inbox/notifications/types.ts";
import type { Platform } from "../../../../cli/runner/helpers/platforms.ts";
import type { CardRoom, CardSent } from "../cards/sentTypes.ts";
import type { PersonContextCard } from "../cards/types.ts";

export interface ScreenTurn extends CardSent {
  mine: boolean;
  who: string;
  pictureUrl: string | null;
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
  room: CardRoom | null;
  said: CardSent | null;
  target: CardSent | null;
  link: string | null;
  appLink: string | null;
}
