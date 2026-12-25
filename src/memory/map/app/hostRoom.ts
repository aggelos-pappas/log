import type { Growth, GrowthBody, GrowthPose, GrowthRect, GrowthTarget, Leaving } from "../../../mcp/apps/widgetKit/condensed/types.ts";

export type RoomSize = "short" | "tall" | number;

export interface HostRoom {
  size: (next: RoomSize) => void;
  canGrow: () => boolean;
  grown: () => boolean;
  grow: () => void;
  folded: () => boolean;
  fold: () => void;
  growth: Growth;
}

export interface RoomShown {
  front: () => GrowthRect | null;
  returns: () => void;
  leaves: () => Leaving | null;
}

let room: HostRoom | null = null;
let shown: RoomShown | null = null;

export function useRoom(next: HostRoom): void {
  room = next;
}

export const roomSize = (next: RoomSize): void => room?.size(next);
export const roomGrown = (): boolean => room?.grown() ?? false;
export const roomCanGrow = (): boolean => Boolean(room && room.canGrow() && !room.grown());
export const roomFolded = (): boolean => room?.folded() ?? false;

export const roomOpens = (): boolean => room?.growth.waiting() ?? false;
export const roomPose = (): GrowthPose | null => room?.growth.pose() ?? null;
export const roomGrowsInto = (target: GrowthTarget, body: GrowthBody | null = null): Promise<void> => room?.growth.into(target, body) ?? Promise.resolve();
export const roomHolds = (from: GrowthRect, face: Node): void => room?.growth.hold(from, face);
export const roomHosted = (): boolean => room !== null;
export const roomFront = (): GrowthRect | null => shown?.front() ?? null;
export const roomLeaves = (): Leaving | null => shown?.leaves() ?? null;
export const roomReturns = (): void => shown?.returns();
export const wholeRoom = (): GrowthRect => ({ left: 0, top: 0, width: window.innerWidth, height: window.innerHeight, radius: 0 });

export function showsIn(next: RoomShown): void {
  shown = next;
}

export function growRoom(): void {
  if (roomCanGrow()) room!.grow();
}

export function foldRoom(): boolean {
  if (!room || room.folded()) return false;
  room.fold();
  return true;
}
