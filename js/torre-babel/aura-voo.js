import * as THREE from "three";
import { ARTICULACAO } from "./pessoas/rig-pessoa.js";

/** Tamanho da aura em volta de uma pessoa de escala 1 (meia largura, meia altura). */
const RAIO_AURA = 0.75;
const MEIA_ALTURA_AURA = 1.25;
/** Centro da aura acima dos pés, no corpo em pé. */
const CENTRO_AURA = 0.95;
const ACENDER_POR_SEGUNDO = 4;

const VERTICE = /* glsl */ `
uniform float uTempo;
uniform float uRapidez;
varying vec3 vLocal;
varying vec3 vNormalVista;
varying vec3 vVista;
void main() {
  vLocal = position;
  vec3 p = position;
  float chama = sin(atan(p.x, p.z) * 7.0 + uTempo * 9.0) * 0.5 + 0.5;
  float topo = smoothstep(0.1, 1.0, p.y);
  p.y += topo * (0.25 + 0.35 * chama) * (1.0 + uRapidez);
  p.xz *= 1.0 + 0.06 * sin(uTempo * 23.0 + p.y * 9.0);
  vec4 vista = modelViewMatrix * vec4(p, 1.0);
  vVista = -vista.xyz;
  vNormalVista = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * vista;
}
`;

const FRAGMENTO = /* glsl */ `
uniform float uTempo;
uniform float uIntensidade;
varying vec3 vLocal;
varying vec3 vNormalVista;
varying vec3 vVista;
void main() {
  float borda = 1.0 - abs(dot(normalize(vNormalVista), normalize(vVista)));
  float giro = atan(vLocal.x, vLocal.z);
  float labaredas = sin(giro * 11.0 - uTempo * 3.0 + vLocal.y * 2.0) * sin(vLocal.y * 7.0 - uTempo * 14.0 + giro * 3.0);
  float chama = 0.55 + 0.45 * labaredas;
  float base = smoothstep(-1.0, -0.6, vLocal.y);
  float alfa = pow(borda, 1.6) * chama * base * uIntensidade;
  vec3 cor = mix(vec3(1.0, 0.62, 0.08), vec3(1.0, 0.95, 0.55), borda * chama);
  gl_FragColor = vec4(cor * alfa * 1.6, alfa);
}
`;

/**
 * Aura dourada de quem voa: um elipsoide aditivo com labaredas subindo, que
 * acompanha o corpo e inclina junto quando ele deita no ar. Acende e apaga
 * aos poucos.
 */
export function criarAuraVoo(grupo, disposaveis) {
  const geo = new THREE.SphereGeometry(1, 28, 18);
  const uniforms = {
    uTempo: { value: 0 },
    uIntensidade: { value: 0 },
    uRapidez: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTICE,
    fragmentShader: FRAGMENTO,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const malha = new THREE.Mesh(geo, material);
  malha.frustumCulled = false;
  malha.visible = false;
  malha.renderOrder = 10;
  grupo.add(malha);
  disposaveis.push(geo, material);
  const eixoX = new THREE.Vector3(1, 0, 0);
  const eixoY = new THREE.Vector3(0, 1, 0);
  const giro = new THREE.Quaternion();
  const inclinacao = new THREE.Quaternion();
  const centro = new THREE.Vector3();
  let intensidade = 0;
  let tempo = 0;

  /**
   * Um quadro. `corpo` = { x, y, z, guinada } (pés), `escala` = altura da
   * pessoa, `deitar` = inclinação para a frente (radianos) e `rapidez` de 0 a 1.
   */
  function atualizar(dt, ativa, corpo, escala, deitar, rapidez) {
    tempo += dt;
    const alvo = ativa ? 1 : 0;
    intensidade += Math.sign(alvo - intensidade) * Math.min(Math.abs(alvo - intensidade), dt * ACENDER_POR_SEGUNDO);
    malha.visible = intensidade > 0.01 && !!corpo;
    if (!malha.visible) return;
    uniforms.uTempo.value = tempo;
    uniforms.uIntensidade.value = intensidade * (0.85 + 0.15 * Math.sin(tempo * 17));
    uniforms.uRapidez.value = rapidez;
    giro.setFromAxisAngle(eixoY, corpo.guinada);
    inclinacao.setFromAxisAngle(eixoX, deitar);
    malha.quaternion.multiplyQuaternions(giro, inclinacao);
    const quadril = ARTICULACAO.quadril * escala;
    centro.set(0, (CENTRO_AURA - ARTICULACAO.quadril) * escala, 0).applyQuaternion(malha.quaternion);
    malha.position.set(corpo.x + centro.x, corpo.y + quadril + centro.y, corpo.z + centro.z);
    malha.scale.set(RAIO_AURA * escala, MEIA_ALTURA_AURA * escala * (1 + 0.3 * rapidez), RAIO_AURA * escala);
  }

  return { atualizar };
}
