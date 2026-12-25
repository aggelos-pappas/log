const vertexWords = `attribute vec2 spot;void main(){gl_Position=vec4(spot,0.0,1.0);}`;
const fragmentWords = `precision highp float;
uniform vec2 size;uniform vec2 finger;uniform vec2 pull;uniform float time;uniform float shown;uniform float dark;uniform float density;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float folds(vec2 p){float v=0.0,a=0.55;for(int i=0;i<4;i++){v+=a*noise(p);p=mat2(0.8,-0.6,0.6,0.8)*p*2.03;a*=0.5;}return v;}
vec3 tones(float t){float at=fract(t)*3.0;vec3 cyan=vec3(0.24,0.80,1.0),pink=vec3(1.0,0.36,0.72),amber=vec3(1.0,0.68,0.30);float s=smoothstep(0.0,1.0,fract(at));return at<1.0?mix(cyan,pink,s):at<2.0?mix(pink,amber,s):mix(amber,cyan,s);}
float edge(vec2 p,vec2 half_,float r){vec2 q=abs(p)-half_+r;return length(max(q,0.0))+min(max(q.x,q.y),0.0)-r;}
void main(){
  vec2 at=vec2(gl_FragCoord.x,size.y*density-gl_FragCoord.y)/density;
  vec2 p=at/size.x*3.0;vec2 lean=pull*0.012;
  vec2 warp=vec2(folds(p+time*0.16+lean),folds(p+vec2(5.2,1.3)-time*0.13-lean));
  float flow=folds(p+warp*2.1+lean);
  float away=distance(at,finger);float near=exp(-away*away/(2.0*110.0*110.0));
  float rim=-edge(at-size*0.5,size*0.5,18.0);
  float line=exp(-rim*0.42)*step(0.0,rim);float halo=exp(-rim*0.075)*step(0.0,rim);
  vec3 tone=tones(flow*0.7+time*0.07+at.x/size.x*0.3-at.y/size.y*0.2);
  float ribbon=smoothstep(0.42,0.95,flow+near*0.45);
  float light=ribbon*mix(0.13,0.2,dark)*(0.4+near)+halo*0.24+line*0.8+near*0.1;
  light=clamp(light*shown,0.0,1.0);
  gl_FragColor=vec4(tone*light,light*0.85);
}`;

const inMs = 220;
const outMs = 420;
const names = ["size", "finger", "pull", "time", "shown", "dark", "density"] as const;

interface Drawn {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  at: Record<(typeof names)[number], WebGLUniformLocation | null>;
}

let drawn: Drawn | null | undefined;
let card: HTMLElement | null = null;
let holding = false;
let shown = 0;
let last = 0;
let finger = { x: 0, y: 0 };
let pull = { x: 0, y: 0 };

function prepare(): Drawn | null {
  const canvas = Object.assign(document.createElement("canvas"), { className: "heldLight" });
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [kind, words] of [[gl.VERTEX_SHADER, vertexWords], [gl.FRAGMENT_SHADER, fragmentWords]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, words);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`heldLightFailed ${gl.getShaderInfoLog(shader)}`);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const spot = gl.getAttribLocation(program, "spot");
  gl.enableVertexAttribArray(spot);
  gl.vertexAttribPointer(spot, 2, gl.FLOAT, false, 0, 0);
  return { canvas, gl, at: Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)])) as Drawn["at"] };
}

export function holdLight(on: HTMLElement, x: number, y: number): void {
  drawn ??= prepare();
  if (!drawn) return;
  if (card !== on) shown = 0;
  card = on;
  holding = true;
  finger = { x, y };
  on.append(drawn.canvas);
}

export function moveLight(x: number, y: number): void {
  pull = { x, y };
}

export function dropLight(): void {
  holding = false;
}

export function tickHeldLight(now: number): void {
  const passed = Math.min(64, now - last);
  last = now;
  if (!drawn || !card) return;
  shown = Math.max(0, Math.min(1, shown + (holding ? passed / inMs : -passed / outMs)));
  if ((!shown && !holding) || !card.isConnected) {
    drawn.canvas.remove();
    card = null;
    return;
  }
  const { canvas, gl, at } = drawn;
  const density = Math.min(2, devicePixelRatio);
  const [wide, tall] = [card.offsetWidth, card.offsetHeight];
  const [across, down] = [Math.round(wide * density), Math.round(tall * density)];
  if (canvas.width !== across || canvas.height !== down) Object.assign(canvas, { width: across, height: down });
  gl.viewport(0, 0, across, down);
  gl.uniform2f(at.size, wide, tall);
  gl.uniform2f(at.finger, finger.x, finger.y);
  gl.uniform2f(at.pull, pull.x, pull.y);
  gl.uniform1f(at.time, now / 1000);
  gl.uniform1f(at.shown, shown * shown * (3 - 2 * shown));
  gl.uniform1f(at.dark, document.documentElement.dataset.kitTheme === "dark" ? 1 : 0);
  gl.uniform1f(at.density, density);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
