import * as THREE from "three";
import { Container, flattenContainerGlasses, flattenSceneLayers, type Scene } from "../../../../vendor/liquidDom/packages/core/src/scene.ts";
import { getMinimumScale, invertMatrix, multiplyMatrices, scaleOutputMatrix } from "../../../../vendor/liquidDom/packages/core/src/matrix.ts";
import { CIRCULAR_CORNER_EXPONENT, CORNER_SMOOTHING_EXPONENT_DELTA } from "../../../../vendor/liquidDom/packages/core/src/corner-smoothing.ts";
import { resolveSpecularWidthPx } from "../../../../vendor/liquidDom/packages/core/src/renderer/core.ts";

const maxShapes = 32;
const profileIndex = { convex: 0, concave: 1, lip: 2 } as const;

const fragmentHead = "precision highp float;layout(location=0) out vec4 fragColor;\n#define gl_FragColor fragColor\n";
const fullscreenVertex = `out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}`;

const blurFragment = `${fragmentHead}in vec2 vUv;uniform sampler2D source;uniform vec2 texel;uniform vec2 direction;uniform float radius;
void main(){if(radius<0.5){gl_FragColor=texture(source,vUv);return;}
float sigma=max(radius/2.5,0.0001);vec4 sum=vec4(0.0);float total=0.0;
for(int i=-12;i<=12;i++){float offset=float(i)*radius/12.0;float weight=exp(-(offset*offset)/(2.0*sigma*sigma));sum+=texture(source,vUv+direction*texel*offset)*weight;total+=weight;}
gl_FragColor=sum/total;}`;

const copyFragment = `${fragmentHead}in vec2 vUv;uniform sampler2D source;uniform vec3 ground;uniform float clear;void main(){vec4 seen=texture(source,vUv);gl_FragColor=mix(seen,vec4(seen.rgb-ground*(1.0-seen.a),seen.a),clear);}`;

const glassFragment = `${fragmentHead}in vec2 vUv;
uniform sampler2D sharpTexture;uniform sampler2D blurredTexture;uniform vec2 canvasSize;uniform int shapeCount;
uniform vec4 inverse0[${maxShapes}];uniform vec4 inverse1[${maxShapes}];uniform vec4 geometry[${maxShapes}];
uniform vec4 shapeParams;uniform vec4 glassParams;uniform vec2 lighting;uniform vec4 specular;uniform vec3 specularSecondary;
uniform vec4 tint;uniform vec4 shadow;uniform vec4 shadowColor;uniform float opacity;
const float SDF_EPSILON=0.0001;const float SPECULAR_DISTANCE_SCALE_FLOOR=0.25;const float SPECULAR_EDGE_FEATHER_PX=1.0;
const float CIRCULAR_CORNER_EXPONENT=${CIRCULAR_CORNER_EXPONENT.toFixed(8)};const float CORNER_SMOOTHING_EXPONENT_DELTA=${CORNER_SMOOTHING_EXPONENT_DELTA.toFixed(8)};
float superellipseLength(vec2 v,float exponent){vec2 a=abs(v);return pow(pow(a.x,exponent)+pow(a.y,exponent),1.0/exponent);}
float sdSmoothRoundRect(vec2 localPos,vec2 halfSize,float radius,float cornerSmoothing){float cornerLimit=min(halfSize.x,halfSize.y);float clampedRadius=min(max(radius,0.0),cornerLimit);
vec2 q=abs(localPos)-halfSize+vec2(clampedRadius);float maxSmoothingThatFits=radius>SDF_EPSILON?max(cornerLimit/max(radius,SDF_EPSILON)-1.0,0.0):0.0;
float effectiveSmoothing=min(clamp(cornerSmoothing,0.0,1.0),maxSmoothingThatFits);float exponent=CIRCULAR_CORNER_EXPONENT+effectiveSmoothing*CORNER_SMOOTHING_EXPONENT_DELTA;
return superellipseLength(max(q,vec2(0.0)),exponent)+min(max(q.x,q.y),0.0)-clampedRadius;}
float shapeDistance(int i,vec2 pos){vec2 local=vec2(dot(inverse0[i].xyz,vec3(pos,1.0)),dot(inverse1[i].xyz,vec3(pos,1.0)));vec2 halfSize=geometry[i].xy;
return sdSmoothRoundRect(local-halfSize,halfSize,inverse1[i].w,geometry[i].z)*inverse0[i].w;}
float smoothMin(float a,float b,float k){if(k<=0.0)return min(a,b);float h=max(k-abs(a-b),0.0)/k;return min(a,b)-h*h*k*0.25;}
float sceneDistance(vec2 pos){float d=1e9;for(int i=0;i<${maxShapes};i++){if(i>=shapeCount)break;float s=shapeDistance(i,pos);d=i==0?s:smoothMin(d,s,shapeParams.x);}return d;}
vec2 sceneGradient(vec2 pos){vec2 g=vec2(sceneDistance(pos+vec2(1.0,0.0))-sceneDistance(pos-vec2(1.0,0.0)),sceneDistance(pos+vec2(0.0,1.0))-sceneDistance(pos-vec2(0.0,1.0)));float m=length(g);return m<SDF_EPSILON?vec2(0.0,-1.0):g/m;}
float smootherstep(float v){float x=clamp(v,0.0,1.0);return x*x*x*(x*(x*6.0-15.0)+10.0);}
float smootherstepDerivative(float v){float x=clamp(v,0.0,1.0);return 30.0*x*x*(x*(x-2.0)+1.0);}
vec2 convexSquircle(float x){float u=1.0-clamp(x,0.0,1.0);float inside=max(1.0-pow(u,4.0),0.0001);return vec2(sqrt(inside),2.0*pow(u,3.0)/sqrt(inside));}
vec2 concaveCircle(float x){vec2 s=convexSquircle(x);return vec2(1.0-s.x,-s.y);}
vec2 heightProfile(float index,float x){if(index<0.5)return convexSquircle(x);if(index<1.5)return concaveCircle(x);
vec2 convex=convexSquircle(x);vec2 concave=concaveCircle(x);float blend=smootherstep(x);
return vec2(mix(convex.x,concave.x,blend),mix(convex.y,concave.y,blend)+(concave.x-convex.x)*smootherstepDerivative(x));}
vec2 toUv(vec2 px){return vec2(px.x,-px.y)/canvasSize;}
vec3 sampleBlurred(vec2 uv){return texture(blurredTexture,uv).rgb;}
vec2 displacementFor(vec3 normal,float iorValue,float height,float fillMask){vec3 ray=refract(vec3(0.0,0.0,-1.0),normal,1.0/max(iorValue,1.0001));
return fillMask<=0.0?vec2(0.0):ray.xy/max(-ray.z,0.0001)*height*glassParams.y;}
void main(){vec2 fragCoord=vec2(vUv.x,1.0-vUv.y)*canvasSize;vec4 behind=texture(sharpTexture,vUv);vec3 background=behind.rgb;float containerOpacity=clamp(opacity,0.0,1.0);
float distance=sceneDistance(fragCoord);float fillMask=1.0-smoothstep(0.0,1.4,distance);vec2 gradient=sceneGradient(fragCoord);float pixelWidth=max(fwidth(distance),0.75);
float shadowDistance=sceneDistance(fragCoord-shadow.xy)-shadow.z;float shadowSoftness=max(shadow.w*0.5,pixelWidth);
float shadowMask=1.0-smoothstep(-shadowSoftness,shadowSoftness,shadowDistance);float shadowOpacity=clamp(shadowMask*shadowColor.a*containerOpacity,0.0,1.0);vec3 shadowed=mix(background,shadowColor.rgb,shadowOpacity);
float unitsPerPx=max(length(vec2(dFdx(distance),dFdy(distance))),SPECULAR_DISTANCE_SCALE_FLOOR);float specularDistancePx=distance/unitsPerPx;
float specularInwardPx=max(-specularDistancePx,0.0);float rimWidthPx=max(specular.y,0.0001);
float rimBandMask=(1.0-smoothstep(0.0,SPECULAR_EDGE_FEATHER_PX,specularDistancePx))*(1.0-smoothstep(rimWidthPx,rimWidthPx+SPECULAR_EDGE_FEATHER_PX,specularInwardPx));
vec2 lightDir=normalize(dot(lighting,lighting)>0.0001?lighting:vec2(1.0,0.0));
float bezelWidth=max(shapeParams.y,pixelWidth*2.0);float inwardDistance=max(-distance,0.0);float bezelProgress=clamp(inwardDistance/bezelWidth,0.0,1.0);
vec2 profile=heightProfile(shapeParams.w,bezelProgress);float flatHeight=heightProfile(shapeParams.w,1.0).x*bezelWidth;
float surfaceHeight=glassParams.x+(inwardDistance>bezelWidth?flatHeight:profile.x*bezelWidth);
float slope=inwardDistance>bezelWidth?0.0:min(profile.y,tan(1.4835298));vec3 surfaceNormal=normalize(vec3(gradient*slope,1.0));
float dispersion=max(glassParams.w,0.0);float baseIor=max(glassParams.z,1.0001);
vec2 shiftRed=displacementFor(surfaceNormal,baseIor+dispersion,surfaceHeight,fillMask);vec2 shiftGreen=displacementFor(surfaceNormal,baseIor,surfaceHeight,fillMask);
vec2 shiftBlue=displacementFor(surfaceNormal,max(baseIor-dispersion,1.0001),surfaceHeight,fillMask);
vec3 refractedColor=vec3(sampleBlurred(vUv+toUv(shiftRed)).r,sampleBlurred(vUv+toUv(shiftGreen)).g,sampleBlurred(vUv+toUv(shiftBlue)).b);
vec3 reflectedColor=sampleBlurred(vUv+toUv(gradient*specularSecondary.z));vec3 glass=mix(refractedColor,tint.rgb,tint.a);
float refractedLuma=dot(refractedColor,vec3(0.2126,0.7152,0.0722));float reflectedLuma=dot(reflectedColor,vec3(0.2126,0.7152,0.0722));
float reflectionBlend=smoothstep(0.2,0.85,reflectedLuma)*(1.0-smoothstep(0.35,0.85,refractedLuma));vec3 edgeSpecularColor=mix(refractedColor,reflectedColor,reflectionBlend);
float bandProgress=clamp(specularInwardPx/max(rimWidthPx,SPECULAR_EDGE_FEATHER_PX),0.0,1.0);
float primaryStrength=specular.x-specularSecondary.y*bandProgress*bandProgress;float oppositeStrength=specularSecondary.x-specularSecondary.y*bandProgress*bandProgress;
float primaryOpacity=clamp(pow(max(dot(gradient,lightDir),0.0),specular.z)*primaryStrength,0.0,1.0);
float oppositeOpacity=clamp(pow(max(dot(gradient,-lightDir),0.0),specular.z)*oppositeStrength,0.0,1.0);
float rimOpacity=clamp((primaryOpacity+oppositeOpacity)*rimBandMask,0.0,1.0);
vec3 color=shadowed;if(fillMask>0.0){color=mix(color,glass,fillMask);color=mix(color,edgeSpecularColor,rimOpacity);color+=vec3(1.0)*rimOpacity*specular.w;}
gl_FragColor=vec4(mix(shadowed,color,containerOpacity),mix(mix(behind.a,1.0,shadowOpacity),1.0,fillMask*containerOpacity));}`;

interface PackedShapes {
  count: number;
  inverse0: THREE.Vector4[];
  inverse1: THREE.Vector4[];
  geometry: THREE.Vector4[];
}

function emptyVectors(): THREE.Vector4[] {
  return Array.from({ length: maxShapes }, () => new THREE.Vector4());
}

function packShapes(container: Container, containerTransform: Parameters<typeof multiplyMatrices>[0], dpr: number, into: PackedShapes): void {
  let count = 0;
  for (const layer of flattenContainerGlasses(container)) {
    const glass = layer.glass;
    if (count >= maxShapes || glass.width <= 0 || glass.height <= 0) continue;
    const worldDevice = scaleOutputMatrix(multiplyMatrices(containerTransform, layer.transform), dpr);
    const inverse = invertMatrix(worldDevice);
    if (!inverse) continue;
    into.inverse0[count].set(inverse.a, inverse.c, inverse.e, getMinimumScale(worldDevice));
    into.inverse1[count].set(inverse.b, inverse.d, inverse.f, glass.cornerRadius);
    into.geometry[count].set(glass.width * 0.5, glass.height * 0.5, glass.cornerSmoothing, 0);
    count++;
  }
  into.count = count;
}

function pass(fragmentShader: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: fullscreenVertex, fragmentShader, uniforms, depthTest: false, depthWrite: false });
}

function target(): THREE.WebGLRenderTarget {
  return new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
}

export class WebglGlassRenderer {
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private readonly quadScene = new THREE.Scene();
  private readonly quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly ping = target();
  private readonly pong = target();
  private readonly blurA = target();
  private readonly blurB = target();
  private readonly shapes: PackedShapes = { count: 0, inverse0: emptyVectors(), inverse1: emptyVectors(), geometry: emptyVectors() };
  private readonly blurMaterial = pass(blurFragment, { source: { value: null }, texel: { value: new THREE.Vector2() }, direction: { value: new THREE.Vector2() }, radius: { value: 0 } });
  private readonly copyMaterial = pass(copyFragment, { source: { value: null }, ground: { value: new THREE.Vector3() }, clear: { value: 0 } });
  private readonly glassMaterial = pass(glassFragment, {
    sharpTexture: { value: null },
    blurredTexture: { value: null },
    canvasSize: { value: new THREE.Vector2() },
    shapeCount: { value: 0 },
    inverse0: { value: this.shapes.inverse0 },
    inverse1: { value: this.shapes.inverse1 },
    geometry: { value: this.shapes.geometry },
    shapeParams: { value: new THREE.Vector4() },
    glassParams: { value: new THREE.Vector4() },
    lighting: { value: new THREE.Vector2() },
    specular: { value: new THREE.Vector4() },
    specularSecondary: { value: new THREE.Vector3() },
    tint: { value: new THREE.Vector4() },
    shadow: { value: new THREE.Vector4() },
    shadowColor: { value: new THREE.Vector4() },
    opacity: { value: 1 },
  });

  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly scene: Scene) {
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
  }

  clearOver([red, green, blue]: readonly [number, number, number]): void {
    this.copyMaterial.uniforms.ground.value.set(red, green, blue);
    this.copyMaterial.uniforms.clear.value = 1;
  }

  render(backdrop: THREE.WebGLRenderTarget, width: number, height: number, dpr: number, draws: (container: Container) => boolean = () => true): void {
    this.ping.setSize(width, height);
    this.pong.setSize(width, height);
    const halfWidth = Math.max(1, Math.ceil(width / 2));
    const halfHeight = Math.max(1, Math.ceil(height / 2));
    this.blurA.setSize(halfWidth, halfHeight);
    this.blurB.setSize(halfWidth, halfHeight);
    const containers = flattenSceneLayers(this.scene).filter((layer) => layer.child instanceof Container && draws(layer.child));
    let current: THREE.WebGLRenderTarget = backdrop;
    for (const layer of containers) {
      const container = layer.child as Container;
      packShapes(container, layer.transform, dpr, this.shapes);
      if (this.shapes.count === 0) continue;
      this.blur(current.texture, container.blur * dpr * 0.5, halfWidth, halfHeight);
      const output = current === this.ping ? this.pong : this.ping;
      this.drawGlass(container, current.texture, width, height, dpr);
      this.draw(this.glassMaterial, output);
      current = output;
    }
    this.copyMaterial.uniforms.source.value = current.texture;
    this.draw(this.copyMaterial, null);
  }

  private blur(source: THREE.Texture, radius: number, width: number, height: number): void {
    const uniforms = this.blurMaterial.uniforms;
    uniforms.texel.value.set(1 / width, 1 / height);
    uniforms.radius.value = radius;
    uniforms.source.value = source;
    uniforms.direction.value.set(1, 0);
    this.draw(this.blurMaterial, this.blurA);
    uniforms.source.value = this.blurA.texture;
    uniforms.direction.value.set(0, 1);
    this.draw(this.blurMaterial, this.blurB);
  }

  private drawGlass(container: Container, sharp: THREE.Texture, width: number, height: number, dpr: number): void {
    const uniforms = this.glassMaterial.uniforms;
    uniforms.sharpTexture.value = sharp;
    uniforms.blurredTexture.value = this.blurB.texture;
    uniforms.canvasSize.value.set(width, height);
    uniforms.shapeCount.value = this.shapes.count;
    uniforms.shapeParams.value.set(container.spacing * dpr, container.bezelWidth * dpr, this.shapes.count, profileIndex[container.surfaceProfile]);
    uniforms.glassParams.value.set(container.thickness * dpr, container.displacementFactor, container.ior, container.dispersion);
    uniforms.lighting.value.set(Math.sin(container.lightDirection), -Math.cos(container.lightDirection));
    uniforms.specular.value.set(container.specularStrength, resolveSpecularWidthPx(container.specularWidth, dpr), container.specularSharpness, container.specularOpacity);
    uniforms.specularSecondary.value.set(container.oppositeSpecularStrength, container.specularFalloff, container.reflectionOffset * dpr);
    uniforms.tint.value.set(container.tint.r, container.tint.g, container.tint.b, container.tint.a);
    uniforms.shadow.value.set(container.shadowOffsetX * dpr, container.shadowOffsetY * dpr, container.shadowSpread * dpr, container.shadowBlur * dpr);
    uniforms.shadowColor.value.set(container.shadowColor.r, container.shadowColor.g, container.shadowColor.b, container.shadowColor.a);
    uniforms.opacity.value = container.opacity;
  }

  private draw(material: THREE.ShaderMaterial, output: THREE.WebGLRenderTarget | null): void {
    this.quad.material = material;
    this.renderer.setRenderTarget(output);
    this.renderer.render(this.quadScene, this.quadCamera);
  }

  dispose(): void {
    for (const one of [this.ping, this.pong, this.blurA, this.blurB]) one.dispose();
    for (const one of [this.blurMaterial, this.copyMaterial, this.glassMaterial]) one.dispose();
    this.quad.geometry.dispose();
  }
}
