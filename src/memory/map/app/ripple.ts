import { Container, type Group, type Scene } from "@liquid-dom/core";
import { AnimationManager, spring } from "@liquid-dom/layout/animation";

interface RippleLook {
  thickness: number;
  displacementFactor: number;
  specularOpacity: number;
  specularStrength: number;
  tintAlpha: number;
}

const flashThickness = 2.2;
const flashDisplacement = 1.9;
const flashSpecularOpacity = 1;
const flashSpecularStrength = 2.2;
const flashTint = 0.22;

const swellTransition = spring({ stiffness: 900, damping: 40 });
const settleTransition = spring({ stiffness: 110, damping: 17 });

const manager = new AnimationManager();
const live = new Set<() => void>();

function restOf(base: Container): RippleLook {
  return {
    thickness: base.thickness,
    displacementFactor: base.displacementFactor,
    specularOpacity: base.specularOpacity,
    specularStrength: base.specularStrength,
    tintAlpha: base.tint.a,
  };
}

function flashOf(rest: RippleLook): RippleLook {
  return {
    thickness: rest.thickness * flashThickness,
    displacementFactor: rest.displacementFactor * flashDisplacement,
    specularOpacity: flashSpecularOpacity,
    specularStrength: rest.specularStrength + flashSpecularStrength,
    tintAlpha: rest.tintAlpha + flashTint,
  };
}

export function ripple(group: Group, scene: Scene, base: Container, options: ConstructorParameters<typeof Container>[0], lifted: () => void = () => undefined): void {
  if ((group as Group & { _parent: unknown })._parent !== base) return;
  const rest = restOf(base);
  const look: RippleLook = { ...rest };
  const layer = scene.add(new Container(options));
  const sync = () => {
    layer.thickness = look.thickness;
    layer.displacementFactor = look.displacementFactor;
    layer.specularOpacity = look.specularOpacity;
    layer.specularStrength = look.specularStrength;
    layer.lightDirection = base.lightDirection;
    layer.tint = { ...layer.tint, a: look.tintAlpha };
  };
  sync();
  layer.add(group);
  live.add(sync);
  lifted();
  void manager.animate(look, flashOf(rest), swellTransition).finished
    .then(() => manager.animate(look, rest, settleTransition).finished)
    .then(() => {
      live.delete(sync);
      if ((group as Group & { _parent: unknown })._parent === layer) base.add(group);
      layer.remove();
    });
}

export function tickRipple(deltaMilliseconds: number): void {
  if (!live.size) return;
  manager.tick(deltaMilliseconds);
  for (const sync of live) sync();
}
