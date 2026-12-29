/** Vertex — tile de alcance (InstancedMesh). */
export const VERT_TILE = /* glsl */ `
attribute float aPeso;
attribute float aModo;
varying vec2 vUv;
varying float vPeso;
varying float vModo;
varying vec2 vWorldXZ;

void main() {
  vUv = uv;
  vPeso = aPeso;
  vModo = aModo;
  vec4 mundo = instanceMatrix * vec4(position, 1.0);
  vWorldXZ = mundo.xz;
  gl_Position = projectionMatrix * modelViewMatrix * mundo;
}
`;

/**
 * Fragment — preenchimento FE:
 * modo 0 move (azul suave), 1 ataque (mosqueado), 2 perigo (carmesim + hachura), 3 separar.
 */
export const FRAG_TILE = /* glsl */ `
uniform vec3 uCor;
uniform float uOpacidade;
uniform float uTempo;
varying vec2 vUv;
varying float vPeso;
varying float vModo;
varying vec2 vWorldXZ;

float hash21(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float ruido(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

void main() {
  // Queda suave nas bordas do tile (look “lavado” FE)
  vec2 d = abs(vUv - 0.5) * 2.0;
  float borda = 1.0 - smoothstep(0.72, 1.0, max(d.x, d.y));
  float canto = 1.0 - smoothstep(0.85, 1.15, length(d));
  float mascara = borda * mix(0.85, 1.0, canto);

  float peso = clamp(vPeso, 1.0, 4.0);
  float alpha = uOpacidade * mascara;
  alpha = min(0.55, alpha + (peso - 1.0) * 0.07);

  vec3 cor = uCor;
  float modo = vModo;

  if (modo > 0.5) {
    // Mosqueado espacial (ataque / perigo)
    float n = ruido(vWorldXZ * 3.4);
    float n2 = ruido(vWorldXZ * 7.1 + 19.0);
    float mott = mix(0.78, 1.12, n * 0.65 + n2 * 0.35);
    cor *= mott;
    alpha *= mix(0.88, 1.08, n);
  }

  if (modo > 1.5 && modo < 2.5) {
    // Hachura diagonal sutil no perigo inimigo
    float hach = abs(fract((vWorldXZ.x + vWorldXZ.y) * 2.6) - 0.5);
    float faixa = smoothstep(0.22, 0.08, hach);
    cor = mix(cor, cor * 1.25 + vec3(0.12, 0.02, 0.06), faixa * 0.45);
    alpha = min(0.58, alpha + faixa * 0.06 * peso);
  }

  // Micro pulso só no perigo (modo 2)
  if (modo > 1.5 && modo < 2.5) {
    float pulso = 0.97 + 0.03 * sin(uTempo * 2.4 + vWorldXZ.x * 1.7);
    alpha *= pulso;
  }

  if (mascara < 0.02) discard;
  gl_FragColor = vec4(cor, alpha);
}
`;

/** Vertex — faixa de perímetro. */
export const VERT_PERIMETRO = /* glsl */ `
attribute float aLargura;
varying float vU;
varying float vLargura;

void main() {
  vU = uv.x;
  vLargura = aLargura;
  vec4 mundo = instanceMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * modelViewMatrix * mundo;
}
`;

/** Fragment — brilho rosa/vermelho na borda externa. */
export const FRAG_PERIMETRO = /* glsl */ `
uniform vec3 uCor;
uniform float uOpacidade;
uniform float uTempo;
varying float vU;
varying float vLargura;

void main() {
  // Núcleo sólido + halo suave (simula glow sem bloom)
  float nucleo = 1.0 - smoothstep(0.15, 0.55, abs(vU - 0.5) * 2.0);
  float halo = 1.0 - smoothstep(0.0, 1.0, abs(vU - 0.5) * 2.0);
  float pulso = 0.92 + 0.08 * sin(uTempo * 3.1);
  float alpha = uOpacidade * (nucleo * 0.85 + halo * 0.55) * pulso;
  vec3 cor = mix(uCor, vec3(1.0, 0.75, 0.85), nucleo * 0.35);
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(cor, alpha);
}
`;

/** Vertex / fragment — cantos L de seleção. */
export const VERT_CANTO = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 mundo = instanceMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * modelViewMatrix * mundo;
}
`;

export const FRAG_CANTO = /* glsl */ `
uniform vec3 uCor;
uniform float uOpacidade;
varying vec2 vUv;

void main() {
  // L: braço horizontal (uv.y baixo) + vertical (uv.x baixo)
  float h = 1.0 - smoothstep(0.28, 0.42, vUv.y);
  float v = 1.0 - smoothstep(0.28, 0.42, vUv.x);
  float L = max(h * step(vUv.x, 0.92), v * step(vUv.y, 0.92));
  float borda = smoothstep(0.0, 0.08, L) * (1.0 - smoothstep(0.85, 1.0, L));
  float alpha = uOpacidade * max(L * 0.95, borda);
  if (alpha < 0.04) discard;
  gl_FragColor = vec4(uCor, alpha);
}
`;
