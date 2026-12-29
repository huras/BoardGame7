/**
 * Campo estelar em camadas (Points + shader), ancorado na câmera.
 * Paralaxe nula no infinito; cintilação por estrela; nebulosas suaves.
 */

import * as THREE from "three";
import { PARAMETROS as P } from "../dados/parametros.js";

const VERTICE = /* glsl */ `
uniform float uPixelRatio;
uniform float uEscala;
attribute float aTamanho;
attribute float aFase;
attribute float aBrilho;
varying float vFase;
varying float vBrilho;
varying vec3 vCor;

void main() {
  vFase = aFase;
  vBrilho = aBrilho;
  vCor = color;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float atenuacao = uEscala / max(1.2, -mv.z);
  gl_PointSize = aTamanho * uPixelRatio * atenuacao;
  gl_PointSize = clamp(gl_PointSize, 1.0, 64.0);
}
`;

const FRAGMENTO = /* glsl */ `
uniform float uTempo;
varying float vFase;
varying float vBrilho;
varying vec3 vCor;

void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(uv, uv);
  if (r2 > 1.0) discard;
  // Núcleo duro + halo suave (AAA point sprite)
  float nucleo = smoothstep(1.0, 0.08, r2);
  float halo = exp(-r2 * 3.2) * 0.55;
  float cintilar = 0.72 + 0.28 * sin(uTempo * (1.1 + vBrilho * 1.7) + vFase);
  float alfa = (nucleo * 0.85 + halo) * vBrilho * cintilar;
  gl_FragColor = vec4(vCor * (0.75 + 0.45 * nucleo), alfa);
}
`;

const NEBULOSA_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const NEBULOSA_FRAG = /* glsl */ `
uniform float uTempo;
uniform vec3 uCorA;
uniform vec3 uCorB;
uniform float uOpacidade;
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float ruido(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * ruido(p);
    p *= 2.05;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = vUv * 2.0 - 1.0;
  float dist = length(uv);
  float mascara = smoothstep(1.05, 0.15, dist);
  float n = fbm(uv * 2.4 + uTempo * 0.012);
  float n2 = fbm(uv * 3.8 - uTempo * 0.008 + 17.0);
  vec3 cor = mix(uCorA, uCorB, n);
  float densidade = smoothstep(0.28, 0.78, n) * smoothstep(0.2, 0.7, n2);
  float alfa = densidade * mascara * uOpacidade;
  gl_FragColor = vec4(cor, alfa);
}
`;

/**
 * @param {number} semente
 */
function rng(semente) {
  let s = (semente >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * @param {{ quantidade: number, raio: number, tamanhoMin: number, tamanhoMax: number, brilhoMin: number, brilhoMax: number, semente: number }} cfg
 */
function criarCamadaEstrelas(cfg) {
  const aleatorio = rng(cfg.semente);
  const pos = new Float32Array(cfg.quantidade * 3);
  const cores = new Float32Array(cfg.quantidade * 3);
  const tamanhos = new Float32Array(cfg.quantidade);
  const fases = new Float32Array(cfg.quantidade);
  const brilhos = new Float32Array(cfg.quantidade);

  const corFria = new THREE.Color(0xb8d4ff);
  const corQuente = new THREE.Color(0xffe6c8);
  const corNeutra = new THREE.Color(0xeef2ff);
  const tmp = new THREE.Color();

  for (let i = 0; i < cfg.quantidade; i += 1) {
    // Distribuição uniforme em esfera
    const u = aleatorio();
    const v = aleatorio();
    const theta = 2 * Math.PI * u;
    const phi = Math.acos(2 * v - 1);
    const r = cfg.raio * (0.82 + aleatorio() * 0.18);
    pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    pos[i * 3 + 2] = r * Math.cos(phi);

    const tipo = aleatorio();
    if (tipo < 0.55) tmp.copy(corNeutra);
    else if (tipo < 0.82) tmp.copy(corFria);
    else tmp.copy(corQuente);
    const sat = 0.85 + aleatorio() * 0.2;
    cores[i * 3] = tmp.r * sat;
    cores[i * 3 + 1] = tmp.g * sat;
    cores[i * 3 + 2] = tmp.b * sat;

    tamanhos[i] =
      cfg.tamanhoMin + aleatorio() * (cfg.tamanhoMax - cfg.tamanhoMin);
    fases[i] = aleatorio() * Math.PI * 2;
    brilhos[i] =
      cfg.brilhoMin + aleatorio() * (cfg.brilhoMax - cfg.brilhoMin);
  }

  const geometria = new THREE.BufferGeometry();
  geometria.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geometria.setAttribute("color", new THREE.BufferAttribute(cores, 3));
  geometria.setAttribute("aTamanho", new THREE.BufferAttribute(tamanhos, 1));
  geometria.setAttribute("aFase", new THREE.BufferAttribute(fases, 1));
  geometria.setAttribute("aBrilho", new THREE.BufferAttribute(brilhos, 1));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTempo: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uEscala: { value: 48 },
    },
    vertexShader: VERTICE,
    fragmentShader: FRAGMENTO,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
  });

  const pontos = new THREE.Points(geometria, material);
  pontos.frustumCulled = false;
  pontos.renderOrder = -20;
  return { pontos, material, geometria };
}

/**
 * @param {THREE.Color} corA
 * @param {THREE.Color} corB
 * @param {number} opacidade
 * @param {number} escala
 * @param {{ x: number, y: number, z: number }} rot
 */
function criarNebulosa(corA, corB, opacidade, escala, rot) {
  const geometria = new THREE.PlaneGeometry(1, 1, 1, 1);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTempo: { value: 0 },
      uCorA: { value: corA.clone() },
      uCorB: { value: corB.clone() },
      uOpacidade: { value: opacidade },
    },
    vertexShader: NEBULOSA_VERT,
    fragmentShader: NEBULOSA_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geometria, material);
  mesh.scale.setScalar(escala);
  mesh.rotation.set(rot.x, rot.y, rot.z);
  mesh.position.set(
    Math.sin(rot.y) * 18,
    Math.cos(rot.x) * 6,
    -Math.cos(rot.y) * 22,
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -30;
  return { mesh, material, geometria };
}

/**
 * @param {THREE.Scene} cena
 * @param {THREE.Camera} camera
 * @param {{ semente?: number }} [opcoes]
 */
export function criarCeuEstrelado(cena, camera, opcoes = {}) {
  const semente = opcoes.semente ?? 0x5e1a11;
  const raiz = new THREE.Group();
  raiz.name = "ceu-estrelado";
  cena.add(raiz);

  const camadas = [
    criarCamadaEstrelas({
      quantidade: P.estrelasCamadaLonge,
      raio: 90,
      tamanhoMin: 0.6,
      tamanhoMax: 1.4,
      brilhoMin: 0.25,
      brilhoMax: 0.55,
      semente: semente + 11,
    }),
    criarCamadaEstrelas({
      quantidade: P.estrelasCamadaMedia,
      raio: 70,
      tamanhoMin: 1.1,
      tamanhoMax: 2.4,
      brilhoMin: 0.45,
      brilhoMax: 0.85,
      semente: semente + 29,
    }),
    criarCamadaEstrelas({
      quantidade: P.estrelasCamadaPerto,
      raio: 55,
      tamanhoMin: 1.8,
      tamanhoMax: 4.2,
      brilhoMin: 0.7,
      brilhoMax: 1,
      semente: semente + 47,
    }),
  ];

  for (const c of camadas) raiz.add(c.pontos);

  const nebulosas = [
    criarNebulosa(
      new THREE.Color(0x1a1040),
      new THREE.Color(0x4a2088),
      0.14,
      55,
      { x: 0.4, y: -0.8, z: 0.1 },
    ),
    criarNebulosa(
      new THREE.Color(0x061828),
      new THREE.Color(0x1a5a78),
      0.1,
      48,
      { x: -0.5, y: 1.2, z: -0.2 },
    ),
    criarNebulosa(
      new THREE.Color(0x200818),
      new THREE.Color(0x681848),
      0.08,
      42,
      { x: 0.9, y: 0.3, z: 0.4 },
    ),
  ];
  for (const n of nebulosas) raiz.add(n.mesh);

  let tempo = 0;

  function atualizar(dt, renderer) {
    tempo += dt;
    const pr = renderer
      ? Math.min(renderer.getPixelRatio(), 2)
      : Math.min(window.devicePixelRatio || 1, 2);
    for (const c of camadas) {
      c.material.uniforms.uTempo.value = tempo;
      c.material.uniforms.uPixelRatio.value = pr;
    }
    for (const n of nebulosas) {
      n.material.uniforms.uTempo.value = tempo;
    }
    // Skybox: segue a câmera (estrelas no infinito)
    raiz.position.copy(camera.position);
    return true;
  }

  function destruir() {
    cena.remove(raiz);
    for (const c of camadas) {
      c.geometria.dispose();
      c.material.dispose();
    }
    for (const n of nebulosas) {
      n.geometria.dispose();
      n.material.dispose();
    }
  }

  return { raiz, atualizar, destruir };
}
