import * as THREE from "three";

/**
 * Segmentos físicos do corpo humanoide (nomes do Mixamo): os mesmos 11 servem às hitboxes da
 * inimiga viva e aos corpos do ragdoll. Cada um vai do osso `de` ao osso `ate`; a cabeça não
 * tem filho e é uma bola que continua a direção pescoço → cabeça.
 * zona: multiplicador de dano (cabeça ×2, tronco ×1, membro ×0.7).
 * @typedef {{ nome: string, de: string, ate: string | null, raio: number, zona: "cabeca" | "tronco" | "membro",
 *   pai: string | null, travavel?: boolean, massa: number }} Segmento
 */

/** @type {Segmento[]} */
export const SEGMENTOS = [
  { nome: "quadril", de: "Hips", ate: "Spine1", raio: 0.15, zona: "tronco", pai: null, massa: 12 },
  { nome: "peito", de: "Spine1", ate: "Neck", raio: 0.165, zona: "tronco", pai: "quadril", travavel: true, massa: 14 },
  { nome: "cabeca", de: "Head", ate: null, raio: 0.125, zona: "cabeca", pai: "peito", massa: 5 },
  { nome: "bracoE", de: "LeftArm", ate: "LeftForeArm", raio: 0.06, zona: "membro", pai: "peito", massa: 2.5 },
  { nome: "antebracoE", de: "LeftForeArm", ate: "LeftHand", raio: 0.055, zona: "membro", pai: "bracoE", massa: 1.8 },
  { nome: "bracoD", de: "RightArm", ate: "RightForeArm", raio: 0.06, zona: "membro", pai: "peito", massa: 2.5 },
  { nome: "antebracoD", de: "RightForeArm", ate: "RightHand", raio: 0.065, zona: "membro", pai: "bracoD", massa: 2.4 },
  { nome: "coxaE", de: "LeftUpLeg", ate: "LeftLeg", raio: 0.085, zona: "membro", pai: "quadril", massa: 7 },
  { nome: "canelaE", de: "LeftLeg", ate: "LeftFoot", raio: 0.07, zona: "membro", pai: "coxaE", massa: 4 },
  { nome: "coxaD", de: "RightUpLeg", ate: "RightLeg", raio: 0.085, zona: "membro", pai: "quadril", massa: 7 },
  { nome: "canelaD", de: "RightLeg", ate: "RightFoot", raio: 0.07, zona: "membro", pai: "coxaD", massa: 4 },
];

export const MULTIPLICADOR_ZONA = { cabeca: 2, tronco: 1, membro: 0.7 };

/** Quanto a bola da cabeça avança além do osso Head, na direção pescoço → cabeça (m). */
const AVANCO_CABECA = 0.1;
const Y = new THREE.Vector3(0, 1, 0);
const pa = new THREE.Vector3();
const pb = new THREE.Vector3();
const dir = new THREE.Vector3();

/**
 * Centro e orientação (eixo Y da cápsula ao longo do osso) do segmento na pose atual.
 * As matrizes de mundo dos ossos precisam estar atualizadas.
 * @param {Segmento} s
 * @param {Record<string, THREE.Object3D>} articulacoes
 * @param {THREE.Vector3} centro
 * @param {THREE.Quaternion} rotacao
 * @returns {number} comprimento do segmento
 */
export function medirSegmento(s, articulacoes, centro, rotacao) {
  articulacoes[s.de].getWorldPosition(pa);
  if (s.ate) {
    articulacoes[s.ate].getWorldPosition(pb);
  } else {
    articulacoes.Neck.getWorldPosition(pb);
    dir.subVectors(pa, pb).normalize();
    pb.copy(pa).addScaledVector(dir, AVANCO_CABECA * 2);
  }
  dir.subVectors(pb, pa);
  const comprimento = dir.length();
  centro.addVectors(pa, pb).multiplyScalar(0.5);
  if (comprimento > 1e-6) rotacao.setFromUnitVectors(Y, dir.divideScalar(comprimento));
  else rotacao.identity();
  return comprimento;
}

/** Meia altura do cilindro da cápsula que cobre o segmento inteiro (raio incluído nas pontas). */
export function meiaAlturaCapsula(comprimento, raio) {
  return Math.max(0.01, comprimento / 2 - raio * 0.6);
}
