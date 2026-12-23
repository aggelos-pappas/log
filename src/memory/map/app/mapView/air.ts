export const airReach = 0.42;

export const airVertexCode = `#version 300 es
precision highp float;
layout(location = 0) in vec2 corner;
uniform vec2 view;
uniform vec2 sphere;
out vec2 away;
void main() {
  away = corner * 2.0 * (sphere.x + sphere.y);
  gl_Position = vec4(away.x / view.x * 2.0, -away.y / view.y * 2.0, 0.0, 1.0);
}`;

export const airCode = `#version 300 es
precision highp float;
in vec2 away;
uniform vec2 sphere;
uniform vec4 ink;
out vec4 colour;
void main() {
  float reach = length(away);
  float past = (reach - sphere.x) / sphere.y;
  float fade = clamp(1.0 - past, 0.0, 1.0);
  float outside = exp(-past * 5.2) * fade * fade;
  float inside = pow(clamp(reach / sphere.x, 0.0, 1.0), 15.0) * 0.62;
  float edge = fwidth(reach);
  float light = mix(inside, outside, smoothstep(sphere.x - edge, sphere.x + edge, reach));
  float high = 0.78 - 0.34 * away.y / max(reach, 1.0);
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  float alpha = clamp(light * high * ink.a + grain / 255.0, 0.0, 1.0) * step(0.001, light);
  colour = vec4(ink.rgb * alpha, alpha);
}`;
