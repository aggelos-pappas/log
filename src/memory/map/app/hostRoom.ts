export type RoomSize = "short" | "tall" | number;

export interface HostRoom {
  size: (next: RoomSize) => void;
  canGrow: () => boolean;
  grown: () => boolean;
  grow: () => void;
  folded: () => boolean;
  fold: () => void;
}

let room: HostRoom | null = null;

export function useRoom(next: HostRoom): void {
  room = next;
}

export const roomSize = (next: RoomSize): void => room?.size(next);
export const roomGrown = (): boolean => room?.grown() ?? false;
export const roomCanGrow = (): boolean => Boolean(room && room.canGrow() && !room.grown());
export const roomFolded = (): boolean => room?.folded() ?? false;

export function growRoom(): void {
  if (roomCanGrow()) room!.grow();
}

export function foldRoom(): boolean {
  if (!room || room.folded()) return false;
  room.fold();
  return true;
}
