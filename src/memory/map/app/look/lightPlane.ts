import type * as Three from "three";
import { lightNow } from "../lightRing.ts";

const farAway = 10;

export function lightPlane(THREE: Pick<typeof Three, "CanvasTexture" | "Mesh" | "MeshBasicMaterial" | "PlaneGeometry">, scene: Three.Scene, colorSpace: Three.ColorSpace) {
  const { canvas } = lightNow();
  const textureOf = () => Object.assign(new THREE.CanvasTexture(canvas), { colorSpace, premultiplyAlpha: true, generateMipmaps: false, minFilter: 1006 as Three.MinificationTextureFilter });
  let texture = textureOf();
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, toneMapped: false });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  plane.position.z = -farAway;
  plane.visible = false;
  scene.add(plane);
  let drawn = lightNow().version;
  let width = canvas.width;
  let height = canvas.height;

  return {
    fit: (camera: Three.PerspectiveCamera) => {
      const tall = 2 * farAway * Math.tan((camera.fov * Math.PI) / 360);
      plane.scale.set(tall * camera.aspect, tall, 1);
    },
    refresh: (): boolean => {
      const light = lightNow();
      if (light.version === drawn) return false;
      drawn = light.version;
      plane.visible = light.lit;
      if (canvas.width !== width || canvas.height !== height) {
        width = canvas.width;
        height = canvas.height;
        texture.dispose();
        texture = textureOf();
        material.map = texture;
      }
      texture.needsUpdate = true;
      return true;
    },
  };
}
