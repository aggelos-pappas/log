export type RoomSize = "short" | "tall";

export interface HostRoom {
  size: (next: RoomSize) => void;
  canGrow: () => boolean;
  grown: () => boolean;
  grow: () => void;
}

let room: HostRoom | null = null;

export function useRoom(next: HostRoom): void {
  room = next;
}

export const roomSize = (next: RoomSize): void => room?.size(next);
export const roomGrown = (): boolean => room?.grown() ?? false;
export const roomCanGrow = (): boolean => Boolean(room && room.canGrow() && !room.grown());

export function growRoom(): void {
  if (roomCanGrow()) room!.grow();
}
