import { globeShape } from "./globe.ts";
import type { GlobeCamera } from "./globe.ts";
import { airCode, airReach, airVertexCode } from "./air.ts";

const spreadSeconds = 0.38;
const glsl = (value: number): string => value.toFixed(6);

const vertexCode = `#version 300 es
precision highp float;
layout(location = 0) in vec2 corner;
layout(location = 1) in vec2 fromPlace;
layout(location = 2) in vec2 toPlace;
layout(location = 3) in vec2 order;
layout(location = 4) in vec2 light;
uniform vec2 view;
uniform vec3 camera;
uniform float sphere;
uniform float moving;
uniform vec3 size;
uniform vec2 fade;
uniform float halo;
out vec2 local;
out float strength;

vec4 onGlobe(vec2 place) {
  vec2 plane = (place - camera.xy) * camera.z;
  float away = length(plane);
  float around = away / sphere;
  float turn = min(1.5707963, around);
  vec2 at = away > 0.0 ? plane / away * sphere * sin(turn) : vec2(0.0);
  float rim = smoothstep(${glsl(globeShape.rimFade)}, 1.0, turn / 1.5707963);
  return vec4(view * 0.5 + at, cos(turn), around >= 1.5707963 ? 0.0 : 1.0 - rim);
}

void main() {
  float along = clamp(moving * ${glsl(1 + spreadSeconds)} - order.y * ${glsl(spreadSeconds)}, 0.0, 1.0);
  float eased = along * along * (3.0 - 2.0 * along);
  vec2 path = toPlace - fromPlace;
  vec2 place = mix(fromPlace, toPlace, eased) + vec2(-path.y, path.x) * sin(eased * 3.14159265) * (order.y - 0.5) * 0.35;
  vec4 seen = onGlobe(place);
  float share = size.z * pow(max(seen.z, 0.001), ${glsl(globeShape.rimThin)});
  float drawn = clamp((share - order.x) / max(0.0001, share * 0.08), 0.0, 1.0);
  float nearer = ${glsl(1 - globeShape.bulge)} / (1.0 - ${glsl(globeShape.bulge)} * seen.z);
  float wide = min(size.x * nearer, size.y * max(seen.z, 0.12)) * (0.35 + 0.65 * drawn) * (1.0 + 0.28 * light.y);
  strength = seen.w * drawn * light.x * fade.x;
  if (halo > 0.0) {
    wide = size.y * 5.4 * nearer;
    strength = light.y * seen.w * drawn * halo * fade.x;
  }
  local = corner * 2.0;
  vec2 pixel = seen.xy + (seen.xy - view * 0.5) * fade.y + corner * (wide + (halo > 0.0 ? 0.0 : 1.5));
  local *= halo > 0.0 ? 1.0 : (wide + 1.5) / max(wide, 0.01);
  gl_Position = strength < 0.003 ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(pixel.x / view.x * 2.0 - 1.0, 1.0 - pixel.y / view.y * 2.0, 0.0, 1.0);
}`;

const fragmentCode = `#version 300 es
precision highp float;
in vec2 local;
in float strength;
uniform vec4 ink;
uniform float halo;
out vec4 colour;
void main() {
  float reach = length(local);
  float edge = max(fwidth(reach), 0.0001);
  float cover = halo > 0.0 ? pow(max(0.0, 1.0 - reach), 2.0) : 1.0 - smoothstep(1.0 - edge, 1.0 + edge, reach);
  float alpha = cover * strength * ink.a;
  colour = vec4(ink.rgb * alpha, alpha);
}`;

export interface DotsAsk {
  camera: GlobeCamera;
  sphere: number;
  moving: number;
  spacing: number;
  shown: number;
  spread: number;
  density: number;
}

function compiled(gl: WebGL2RenderingContext, kind: number, code: string): WebGLShader {
  const shader = gl.createShader(kind)!;
  gl.shaderSource(shader, code);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`The map's sphere shader did not compile: ${gl.getShaderInfoLog(shader)}`);
  return shader;
}

function linked(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram {
  const program = gl.createProgram()!;
  gl.attachShader(program, compiled(gl, gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, compiled(gl, gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);
  return program;
}

const placesIn = (gl: WebGL2RenderingContext, program: WebGLProgram, names: readonly string[]): Record<string, WebGLUniformLocation | null> => Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)]));

function colourOf(element: HTMLElement, name: string): [number, number, number, number] {
  const parts = getComputedStyle(element).getPropertyValue(name).match(/[\d.]+/g)?.map(Number) ?? [];
  return [(parts[0] ?? 26) / 255, (parts[1] ?? 26) / 255, (parts[2] ?? 26) / 255, parts[3] ?? 1];
}

export class DotField {
  private readonly gl: WebGL2RenderingContext;
  private readonly program: WebGLProgram;
  private readonly at: Record<string, WebGLUniformLocation | null>;
  private readonly air: WebGLProgram;
  private readonly airAt: Record<string, WebGLUniformLocation | null>;
  private readonly buffers: Record<"corner" | "fromPlace" | "toPlace" | "order" | "light", WebGLBuffer>;
  private count = 0;
  private readonly inks: { dot: [number, number, number, number]; halo: [number, number, number, number]; air: [number, number, number, number] };

  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) throw new Error("This window cannot draw the map: WebGL is off.");
    this.gl = gl;
    this.program = linked(gl, vertexCode, fragmentCode);
    this.at = placesIn(gl, this.program, ["view", "camera", "sphere", "moving", "size", "fade", "halo", "ink"]);
    this.air = linked(gl, airVertexCode, airCode);
    this.airAt = placesIn(gl, this.air, ["view", "sphere", "ink"]);
    const made = (["corner", "fromPlace", "toPlace", "order", "light"] as const).map((name, location) => {
      const buffer = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
      if (location) gl.vertexAttribDivisor(location, 1);
      return [name, buffer] as const;
    });
    this.buffers = Object.fromEntries(made) as DotField["buffers"];
    this.write("corner", new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.inks = { dot: colourOf(canvas, "--mapDot"), halo: colourOf(canvas, "--mapGlow"), air: colourOf(canvas, "--mapAir") };
  }

  private write(name: keyof DotField["buffers"], values: Float32Array): void {
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.buffers[name]);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, values, this.gl.DYNAMIC_DRAW);
  }

  setPlaces(from: Float32Array, to: Float32Array, order: Float32Array): void {
    this.count = to.length / 2;
    this.write("fromPlace", from);
    this.write("toPlace", to);
    this.write("order", order);
  }

  setLight(light: Float32Array): void {
    this.write("light", light);
  }

  private drawAir({ sphere, shown }: DotsAsk): void {
    const { gl, airAt } = this;
    if (sphere * (Math.SQRT1_2 * 0.98) > Math.max(innerWidth, innerHeight)) return;
    const [red, green, blue, strength] = this.inks.air;
    gl.useProgram(this.air);
    gl.uniform2f(airAt.view, innerWidth, innerHeight);
    gl.uniform2f(airAt.sphere, sphere, sphere * airReach);
    gl.uniform4f(airAt.ink, red, green, blue, strength * shown);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  draw(ask: DotsAsk): void {
    const { gl, at } = this;
    const { density } = ask;
    const width = Math.round(innerWidth * density);
    const height = Math.round(innerHeight * density);
    if (this.canvas.width !== width || this.canvas.height !== height) Object.assign(this.canvas, { width, height });
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!this.count || ask.shown <= 0) return;
    this.drawAir(ask);
    gl.useProgram(this.program);
    const apart = ask.spacing * ask.camera.scale;
    const wide = Math.max(1.7, Math.min(11, apart * 0.4));
    gl.uniform2f(at.view, innerWidth, innerHeight);
    gl.uniform3f(at.camera, ask.camera.x, ask.camera.y, ask.camera.scale);
    gl.uniform1f(at.sphere, ask.sphere);
    gl.uniform1f(at.moving, ask.moving);
    gl.uniform3f(at.size, wide, apart * 0.7, Math.min(1.08, Math.max(0.05, (apart / 4.2) ** 2)));
    gl.uniform2f(at.fade, ask.shown, ask.spread);
    for (const [ink, halo] of [[this.inks.halo, 1], [this.inks.dot, 0]] as const) {
      gl.uniform4f(at.ink, ...ink);
      gl.uniform1f(at.halo, halo);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count);
    }
  }

  remove(): void {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
