/** Vertex shader — lâminas de grama (malha segmentada). */
export const VERT_LAMINA = /* glsl */ `
uniform float uTempo;
uniform vec2 uVento;
attribute vec3 instanciaPos;
attribute vec4 instanciaDados; // altura, largura, tom, yaw
varying float vAlt;
varying float vTom;
varying vec3 vWorld;

float hash21(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
  float altura = instanciaDados.x;
  float largura = instanciaDados.y;
  float tom = instanciaDados.z;
  float yaw = instanciaDados.w;
  float t = position.y; // 0..1 ao longo da lâmina
  float side = position.x; // -0.5..0.5

  float c = cos(yaw);
  float s = sin(yaw);
  vec3 local = vec3(side * largura * (1.0 - t * 0.35), t * altura, 0.0);
  local = vec3(c * local.x - s * local.z, local.y, s * local.x + c * local.z);

  float phase = hash21(instanciaPos.xz) * 6.28318;
  float stiff = mix(0.55, 1.0, clamp(altura / 0.18, 0.0, 1.0));
  float gust = sin(uTempo * 1.7 + phase) * 0.55
    + sin(uTempo * 0.63 + phase * 1.7) * 0.35;
  float lean = (uVento.x * 0.35 + gust) * t * t * stiff;
  float leanZ = (uVento.y * 0.35 + sin(uTempo * 1.1 + phase + 1.3) * 0.25) * t * t * stiff;
  local.x += lean * altura;
  local.z += leanZ * altura;

  vec3 world = instanciaPos + local;
  vAlt = t;
  vTom = tom;
  vWorld = world;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

/** Fragment shader — lâminas (gradiente raiz→ponta). */
export const FRAG_LAMINA = /* glsl */ `
varying float vAlt;
varying float vTom;
varying vec3 vWorld;

void main() {
  // Lâminas com vento: mais escuras que o chão texturizado
  vec3 raiz = vec3(0.14, 0.22, 0.08);
  vec3 meio = vec3(0.22, 0.38, 0.12);
  vec3 ponta = vec3(0.36, 0.50, 0.18);
  vec3 col = mix(raiz, meio, smoothstep(0.0, 0.45, vAlt));
  col = mix(col, ponta, smoothstep(0.4, 1.0, vAlt));
  col *= 0.85 + vTom * 0.35;
  // leve variação espacial
  float n = fract(sin(dot(vWorld.xz, vec2(12.9898, 78.233))) * 43758.5453);
  col *= 0.92 + n * 0.12;
  gl_FragColor = vec4(col, 1.0);
}
`;

/** Vertex shader — cards de touceira / folhagem. */
export const VERT_CARD = /* glsl */ `
uniform float uTempo;
uniform vec2 uVento;
uniform vec3 uCameraPos;
attribute vec3 instanciaPos;
attribute vec4 instanciaDados; // escalaY, escalaX, tom, yawBase
attribute vec4 instanciaUv; // u0, v0, u1, v1
varying vec2 vUv;
varying float vTom;

float hash21(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
  float escY = instanciaDados.x;
  float escX = instanciaDados.y;
  float tom = instanciaDados.z;
  float yawBase = instanciaDados.w;

  vec3 toCam = uCameraPos - instanciaPos;
  float yawCam = atan(toCam.x, toCam.z);
  float yaw = mix(yawBase, yawCam, 0.55);

  float c = cos(yaw);
  float s = sin(yaw);
  vec3 local = vec3(position.x * escX, (position.y + 0.5) * escY, 0.0);
  local = vec3(c * local.x - s * local.z, local.y, s * local.x + c * local.z);

  float phase = hash21(instanciaPos.xz) * 6.28318;
  float t = clamp(position.y + 0.5, 0.0, 1.0);
  float sway = sin(uTempo * 1.4 + phase) * 0.04 * t * escY;
  local.x += (uVento.x * 0.08 + sway) * t;
  local.z += (uVento.y * 0.08 + sin(uTempo * 0.9 + phase) * 0.03) * t;

  vec3 world = instanciaPos + local;
  vUv = vec2(
    mix(instanciaUv.x, instanciaUv.z, uv.x),
    mix(instanciaUv.y, instanciaUv.w, uv.y)
  );
  vTom = tom;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

/** Fragment shader — cards com atlas. */
export const FRAG_CARD = /* glsl */ `
uniform sampler2D uAtlas;
varying vec2 vUv;
varying float vTom;

void main() {
  vec4 tex = texture2D(uAtlas, vUv);
  if (tex.a < 0.28) discard;
  vec3 col = tex.rgb * (1.05 + vTom * 0.35);
  gl_FragColor = vec4(col, tex.a);
}
`;
