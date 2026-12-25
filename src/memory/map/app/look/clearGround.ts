import type * as Three from "three";

const farAway = 9;

export function groundParts(ground: string): readonly [number, number, number] {
  const context = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!;
  context.fillStyle = ground;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
  return [red / 255, green / 255, blue / 255];
}

export function clearPlane(THREE: Pick<typeof Three, "Mesh" | "MeshBasicMaterial" | "PlaneGeometry" | "CustomBlending" | "ZeroFactor" | "OneFactor" | "AddEquation">, scene: Three.Scene): void {
  const material = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.ZeroFactor });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), material);
  plane.position.z = -farAway;
  plane.renderOrder = 10;
  scene.add(plane);
}

const shader = (parts: readonly [number, number, number]): string => `
@group(0) @binding(0) var seen: texture_2d<f32>;
@vertex fn whole(@builtin(vertex_index) index: u32) -> @builtin(position) vec4f {
  return vec4f(f32(index & 1u) * 4.0 - 1.0, f32(index >> 1u) * 4.0 - 1.0, 0.0, 1.0);
}
@fragment fn clear(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let drawn = textureLoad(seen, vec2i(at.xy), 0);
  return vec4f(max(drawn.rgb - vec3f(${parts.map((part) => part.toFixed(6)).join(", ")}) * (1.0 - drawn.a), vec3f(0.0)), drawn.a);
}`;

export function clearedOutput(device: GPUDevice, format: GPUTextureFormat, ground: string) {
  const module = device.createShaderModule({ code: shader(groundParts(ground)) });
  const pipeline = device.createRenderPipeline({ layout: "auto", vertex: { module, entryPoint: "whole" }, fragment: { module, entryPoint: "clear", targets: [{ format }] } });
  let texture: GPUTexture | null = null;
  let group: GPUBindGroup | null = null;

  return {
    target: (width: number, height: number): GPUTexture => {
      if (texture?.width === width && texture.height === height) return texture;
      texture?.destroy();
      texture = device.createTexture({ size: [width, height], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      group = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: texture.createView() }] });
      return texture;
    },
    show: (screen: GPUTexture): void => {
      const encoder = device.createCommandEncoder();
      const pass = encoder.beginRenderPass({ colorAttachments: [{ view: screen.createView(), loadOp: "clear", storeOp: "store", clearValue: [0, 0, 0, 0] }] });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, group);
      pass.draw(3);
      pass.end();
      device.queue.submit([encoder.finish()]);
    },
    destroy: (): void => texture?.destroy(),
  };
}
