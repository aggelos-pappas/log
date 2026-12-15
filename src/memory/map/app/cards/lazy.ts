const pending = new Map<Element, () => void>();
let lazy = false;

export function setLazyLoading(on: boolean): void {
  lazy = on;
}

export function whenWanted(element: Element, run: () => void): void {
  if (!lazy) {
    run();
    return;
  }
  pending.set(element, run);
}

export function wantInside(root: Element): void {
  for (const [element, run] of pending) {
    if (!root.contains(element)) continue;
    pending.delete(element);
    run();
  }
}

export function forgetInside(root: Element): void {
  for (const element of pending.keys()) if (root.contains(element)) pending.delete(element);
}
