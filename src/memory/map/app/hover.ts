import { Container, type Group, type Scene } from "@liquid-dom/core";
import { AnimationManager, spring } from "@liquid-dom/layout/animation";

export interface GlassLook {
  thickness: number;
  specularOpacity: number;
  specularStrength: number;
  displacementFactor: number;
  tintAlpha: number;
}

interface HoverState extends GlassLook {
  light: number;
}

const hoverThickness = 1.6;
const hoverSpecularOpacity = 0.4;
const hoverSpecularStrength = 0.8;
const hoverTint = 0.12;
const pressThickness = 0.7;
const pressDisplacement = 1.35;
const lightSwing = 0.6;

const enterTransition = spring({ stiffness: 260, damping: 22 });
const pressTransition = spring({ stiffness: 600, damping: 30 });
const releaseTransition = spring({ stiffness: 320, damping: 14 });
const leaveTransition = spring({ stiffness: 220, damping: 24 });
const lightTransition = spring({ stiffness: 180, damping: 22 });

const manager = new AnimationManager();
const live = new Set<() => void>();

function lookOf(container: Container): GlassLook {
  return {
    thickness: container.thickness,
    specularOpacity: container.specularOpacity,
    specularStrength: container.specularStrength,
    displacementFactor: container.displacementFactor,
    tintAlpha: container.tint.a,
  };
}

function hovered(rest: GlassLook): GlassLook {
  return {
    thickness: rest.thickness * hoverThickness,
    specularOpacity: Math.min(1, rest.specularOpacity + hoverSpecularOpacity),
    specularStrength: rest.specularStrength + hoverSpecularStrength,
    displacementFactor: rest.displacementFactor,
    tintAlpha: rest.tintAlpha + hoverTint,
  };
}

function pressed(rest: GlassLook): GlassLook {
  return { ...hovered(rest), thickness: rest.thickness * pressThickness, displacementFactor: rest.displacementFactor * pressDisplacement };
}

export function makeHoverable(element: HTMLElement, group: Group, scene: Scene, base: Container, options: ConstructorParameters<typeof Container>[0], source: HTMLElement = element, lifted: () => void = () => undefined): () => void {
  let lift: Container | null = null;
  let state: HoverState | null = null;
  let inside = false;
  let holding = false;

  const sync = () => {
    if (!lift || !state) return;
    lift.thickness = state.thickness;
    lift.specularOpacity = state.specularOpacity;
    lift.specularStrength = state.specularStrength;
    lift.displacementFactor = state.displacementFactor;
    lift.lightDirection = state.light;
    lift.tint = { ...lift.tint, a: state.tintAlpha };
  };

  const settleBack = () => {
    if (!lift || !state) return;
    manager.stop(state);
    base.add(group);
    lift.remove();
    live.delete(sync);
    lift = null;
    state = null;
  };

  const raise = () => {
    if (!lift) {
      lift = scene.add(new Container(options));
      state = { ...lookOf(base), light: base.lightDirection };
      sync();
      lift.add(group);
      live.add(sync);
      lifted();
    }
    manager.animate(state!, holding ? pressed(lookOf(base)) : hovered(lookOf(base)), holding ? pressTransition : enterTransition);
  };

  const aim = (event: PointerEvent) => {
    if (!state) return;
    const rect = element.getBoundingClientRect();
    const towardX = event.clientX - (rect.left + rect.width / 2);
    const towardY = event.clientY - (rect.top + rect.height / 2);
    const rest = base.lightDirection;
    const turn = Math.atan2(Math.sin(Math.atan2(towardX, -towardY) - rest), Math.cos(Math.atan2(towardX, -towardY) - rest));
    manager.animate(state, { light: rest + Math.max(-lightSwing, Math.min(lightSwing, turn)) }, lightTransition);
  };

  const enter = (event: PointerEvent) => {
    inside = true;
    raise();
    aim(event);
  };

  const leave = () => {
    inside = false;
    if (holding || !state) return;
    const leaving = state;
    void manager.animate(leaving, { ...lookOf(base), light: base.lightDirection }, leaveTransition).finished.then(() => {
      if (state === leaving && !inside && !holding) settleBack();
    });
  };

  const down = (event: PointerEvent) => {
    if (event.button !== 0) return;
    holding = true;
    raise();
  };

  const up = () => {
    if (!holding) return;
    holding = false;
    if (!state) return;
    if (inside) manager.animate(state, hovered(lookOf(base)), releaseTransition);
    else leave();
  };

  source.addEventListener("pointerenter", enter);
  source.addEventListener("pointermove", aim);
  source.addEventListener("pointerleave", leave);
  source.addEventListener("pointerdown", down);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  return () => {
    source.removeEventListener("pointerenter", enter);
    source.removeEventListener("pointermove", aim);
    source.removeEventListener("pointerleave", leave);
    source.removeEventListener("pointerdown", down);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
    settleBack();
  };
}

export function tickHover(deltaMilliseconds: number): void {
  if (!live.size) return;
  manager.tick(deltaMilliseconds);
  for (const sync of live) sync();
}
