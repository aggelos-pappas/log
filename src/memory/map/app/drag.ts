interface DragState {
  x: number;
  y: number;
  angle: number;
  velocityX: number;
  velocityY: number;
  velocityAngle: number;
  flex: number;
  flexVelocity: number;
}

const states = new WeakMap<HTMLElement, DragState>();
const ignoreFrom = "button, input, textarea, select, .xCarouselTrack, .xCarouselDots";
const maxTilt = 7;
const bandReach = 140;
const spring = { stiffness: 170, damping: 19 };
const flexSpring = { stiffness: 220, damping: 13 };
const flexKick = 2;
const flexMaxSpeed = 190;
const flexToShear = 1 / 55;
const maxShear = 0.16;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

export const dragCss = `body[data-dragging],body[data-dragging] *{user-select:none!important;-webkit-user-select:none!important;cursor:grabbing!important}
[data-draggable]{touch-action:none;will-change:transform}`;

export function dragTilt(element: HTMLElement): number {
  return states.get(element)?.angle ?? 0;
}

function shearOf(state: DragState): number {
  return Math.max(-maxShear, Math.min(maxShear, state.flex * flexToShear));
}

export function dragShear(element: HTMLElement): number {
  const state = states.get(element);
  return state ? shearOf(state) : 0;
}

function band(overshoot: number): number {
  if (overshoot <= 0) return overshoot;
  return (overshoot * bandReach * 0.55) / (overshoot * 0.55 + bandReach);
}

function rubberBand(element: HTMLElement, x: number, y: number): { x: number; y: number } {
  const rect = element.getBoundingClientRect();
  const held = states.get(element);
  const left = rect.left + rect.width / 2 - element.offsetWidth / 2 - (held?.x ?? 0);
  const top = rect.top + rect.height / 2 - element.offsetHeight / 2 - (held?.y ?? 0);
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  const overRight = left + x + width - window.innerWidth;
  const overLeft = -(left + x);
  const overBottom = top + y + height - window.innerHeight;
  const overTop = -(top + y);
  let shiftedX = x;
  let shiftedY = y;
  if (overRight > 0) shiftedX = x - overRight + band(overRight);
  else if (overLeft > 0) shiftedX = x + overLeft - band(overLeft);
  if (overBottom > 0) shiftedY = y - overBottom + band(overBottom);
  else if (overTop > 0) shiftedY = y + overTop - band(overTop);
  return { x: shiftedX, y: shiftedY };
}

function paint(element: HTMLElement, state: DragState): void {
  const shear = shearOf(state);
  const moving = state.x || state.y || state.angle || state.flex;
  element.style.transform = moving ? `translate3d(${state.x + state.flex}px,${state.y}px,0) rotate(${state.angle}deg) skewX(${Math.atan(shear)}rad)` : "";
}

export function makeDraggable(element: HTMLElement, moved: () => void, handle: HTMLElement = element): () => void {
  const state: DragState = { x: 0, y: 0, angle: 0, velocityX: 0, velocityY: 0, velocityAngle: 0, flex: 0, flexVelocity: 0 };
  states.set(element, state);
  element.dataset.draggable = "";
  handle.dataset.draggable = "";
  let pointer: { id: number; startX: number; startY: number; baseX: number; baseY: number; lastX: number; lastAt: number } | null = null;
  let dragged = false;
  let frame = 0;
  let flexFrame = 0;

  const flexStep = (last: number) => (now: number) => {
    const seconds = Math.min(0.032, (now - last) / 1000);
    state.flexVelocity += (-flexSpring.stiffness * state.flex - flexSpring.damping * state.flexVelocity) * seconds;
    state.flex += state.flexVelocity * seconds;
    const resting = Math.abs(state.flex) < 0.05 && Math.abs(state.flexVelocity) < 0.5;
    if (resting) Object.assign(state, { flex: 0, flexVelocity: 0 });
    paint(element, state);
    moved();
    flexFrame = resting ? 0 : requestAnimationFrame(flexStep(now));
  };

  const kickFlex = (shiftX: number) => {
    if (reducedMotion.matches) return;
    state.flexVelocity = Math.max(-flexMaxSpeed, Math.min(flexMaxSpeed, state.flexVelocity - shiftX * flexKick));
    if (!flexFrame) flexFrame = requestAnimationFrame(flexStep(performance.now()));
  };

  const settle = () => {
    cancelAnimationFrame(frame);
    let last = performance.now();
    const step = (now: number) => {
      const seconds = Math.min(0.032, (now - last) / 1000);
      last = now;
      state.velocityX += (-spring.stiffness * state.x - spring.damping * state.velocityX) * seconds;
      state.velocityY += (-spring.stiffness * state.y - spring.damping * state.velocityY) * seconds;
      state.velocityAngle += (-spring.stiffness * state.angle - spring.damping * state.velocityAngle) * seconds;
      state.x += state.velocityX * seconds;
      state.y += state.velocityY * seconds;
      state.angle += state.velocityAngle * seconds;
      const resting = Math.abs(state.x) < 0.2 && Math.abs(state.y) < 0.2 && Math.abs(state.angle) < 0.05 && Math.hypot(state.velocityX, state.velocityY) < 2;
      if (resting) Object.assign(state, { x: 0, y: 0, angle: 0, velocityX: 0, velocityY: 0, velocityAngle: 0 });
      paint(element, state);
      moved();
      if (!resting) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };

  const down = (event: PointerEvent) => {
    if (event.button !== 0 || (event.target as Element).closest(ignoreFrom)) return;
    cancelAnimationFrame(frame);
    pointer = { id: event.pointerId, startX: event.clientX, startY: event.clientY, baseX: state.x, baseY: state.y, lastX: event.clientX, lastAt: event.timeStamp };
    dragged = false;
    try {
      handle.setPointerCapture(event.pointerId);
    } catch {
      pointer.id = event.pointerId;
    }
  };

  const move = (event: PointerEvent) => {
    if (!pointer || event.pointerId !== pointer.id) return;
    const shiftX = event.clientX - pointer.startX;
    const shiftY = event.clientY - pointer.startY;
    if (!dragged) {
      if (Math.hypot(shiftX, shiftY) < 5) return;
      dragged = true;
      document.body.dataset.dragging = "";
      window.getSelection()?.removeAllRanges();
      if (!handle.hasPointerCapture?.(pointer.id)) {
        try {
          handle.setPointerCapture(pointer.id);
        } catch {
          pointer.id = event.pointerId;
        }
      }
    }
    const elapsed = Math.max(1, event.timeStamp - pointer.lastAt);
    kickFlex(event.clientX - pointer.lastX);
    const speedX = ((event.clientX - pointer.lastX) / elapsed) * 1000;
    pointer.lastX = event.clientX;
    pointer.lastAt = event.timeStamp;
    const placed = rubberBand(element, pointer.baseX + shiftX, pointer.baseY + shiftY);
    state.x = placed.x;
    state.y = placed.y;
    const tilt = Math.max(-maxTilt, Math.min(maxTilt, speedX * 0.012));
    state.angle += (tilt - state.angle) * 0.25;
    state.velocityX = speedX;
    state.velocityY = 0;
    state.velocityAngle = 0;
    paint(element, state);
    moved();
  };

  const up = (event: PointerEvent) => {
    if (!pointer || event.pointerId !== pointer.id) return;
    pointer = null;
    if (handle.hasPointerCapture?.(event.pointerId)) handle.releasePointerCapture(event.pointerId);
    if (!dragged) return;
    delete document.body.dataset.dragging;
    state.velocityX *= 0.15;
    settle();
  };

  const click = (event: MouseEvent) => {
    if (!dragged) return;
    event.preventDefault();
    event.stopPropagation();
    dragged = false;
  };
  const noNativeDrag = (event: DragEvent) => event.preventDefault();

  handle.addEventListener("pointerdown", down);
  handle.addEventListener("pointermove", move);
  handle.addEventListener("pointerup", up);
  handle.addEventListener("pointercancel", up);
  handle.addEventListener("click", click, true);
  handle.addEventListener("dragstart", noNativeDrag);
  return () => {
    cancelAnimationFrame(frame);
    cancelAnimationFrame(flexFrame);
    handle.removeEventListener("pointerdown", down);
    handle.removeEventListener("pointermove", move);
    handle.removeEventListener("pointerup", up);
    handle.removeEventListener("pointercancel", up);
    handle.removeEventListener("click", click, true);
    handle.removeEventListener("dragstart", noNativeDrag);
    states.delete(element);
  };
}
