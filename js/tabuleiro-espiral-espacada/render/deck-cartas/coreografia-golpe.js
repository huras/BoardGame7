/**
 * Utilitários compartilhados das cinemáticas de golpe (derrota e vitória).
 */

import * as THREE from "three";
import {
  CARTA_ALTURA,
  CARTA_ESPESSURA,
  CARTA_LARGURA,
} from "./constantes.js";

export const SUAVIZAR = Object.freeze({
  /** @param {number} t */
  cubica: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  /** Arranque explosivo no fim (investida). @param {number} t */
  entradaCubica: (t) => t * t * t,
  /** Sai rápido e assenta (arremesso, recuperação). @param {number} t */
  saidaCubica: (t) => 1 - (1 - t) ** 3,
  /** @param {number} t */
  linear: (t) => t,
});

/** Folga acima do topo do tile (espaço local da raiz). */
export const FOLGA_TILE = 0.02;

const _mundo = new THREE.Vector3();
const _qRaiz = new THREE.Quaternion();
const _qGiro = new THREE.Quaternion();
const _mLook = new THREE.Matrix4();
const _cima = new THREE.Vector3(0, 1, 0);
const _eixoZ = new THREE.Vector3(0, 0, 1);
const _canto = new THREE.Vector3();

/**
 * @param {number} ms
 * @param {(e: number) => void} aoQuadro
 * @param {() => void} pedirQuadro
 * @param {{ reduzirMovimento?: boolean, suavizar?: (t: number) => number }} [opcoes]
 */
export function animar(ms, aoQuadro, pedirQuadro, opcoes = {}) {
  const { reduzirMovimento = false, suavizar = SUAVIZAR.cubica } = opcoes;
  if (reduzirMovimento || ms <= 0) {
    aoQuadro(1);
    pedirQuadro();
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const t0 = performance.now();
    const passo = (agora) => {
      const t = Math.min(1, (agora - t0) / ms);
      aoQuadro(suavizar(t));
      pedirQuadro();
      if (t < 1) requestAnimationFrame(passo);
      else resolve();
    };
    requestAnimationFrame(passo);
  });
}

/**
 * Congela a pose por alguns quadros: vende o peso do impacto.
 * @param {number} ms
 */
export function pausaImpacto(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Empurra a carta pra cima se algum canto furar o plano do tile (y=0 local).
 * @param {THREE.Object3D} g
 */
export function manterAcimaDoTile(g) {
  const s = g.scale.x;
  const hx = CARTA_LARGURA * 0.5 * s;
  const hy = CARTA_ALTURA * 0.5 * s;
  const hz = CARTA_ESPESSURA * 0.5 * s;
  let minY = Infinity;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        _canto.set(sx * hx, sy * hy, sz * hz).applyQuaternion(g.quaternion);
        minY = Math.min(minY, g.position.y + _canto.y);
      }
    }
  }
  if (minY < FOLGA_TILE) g.position.y += FOLGA_TILE - minY;
}

/**
 * Quaternion local da carta com a FACE (+Z) voltada para a câmera.
 * @param {THREE.Object3D} raiz
 * @param {THREE.Vector3} posLocal
 * @param {THREE.Camera} camera
 * @param {THREE.Quaternion} out
 * @param {number} [inclinacaoZ]
 */
export function quaternionFaceCamera(raiz, posLocal, camera, out, inclinacaoZ = 0) {
  raiz.localToWorld(_mundo.copy(posLocal));
  _mLook.lookAt(_mundo, camera.position, _cima);
  out.setFromRotationMatrix(_mLook);
  out.multiply(_qGiro.setFromAxisAngle(_cima, Math.PI));
  if (inclinacaoZ !== 0) out.multiply(_qGiro.setFromAxisAngle(_eixoZ, inclinacaoZ));
  raiz.getWorldQuaternion(_qRaiz);
  out.premultiply(_qRaiz.invert());
}

/**
 * Eixo lateral (direita da câmera no plano XZ) e direção peão→câmera no plano.
 * @param {THREE.Camera} camera
 * @param {THREE.Vector3} peaoMundo
 */
export function eixosVisao(camera, peaoMundo) {
  const camDir = new THREE.Vector3().subVectors(camera.position, peaoMundo);
  camDir.y = 0;
  if (camDir.lengthSq() < 1e-6) camDir.set(0, 0, 1);
  else camDir.normalize();
  const lateral = new THREE.Vector3().crossVectors(_cima, camDir);
  if (lateral.lengthSq() < 1e-6) lateral.set(1, 0, 0);
  else lateral.normalize();
  return { camDir, lateral };
}

/**
 * Medidas da peça do jogador usadas pelos golpes.
 * @param {{ obterEscala?: () => number, obterAlturaContato?: () => number }} peao
 * @param {number} escalaPadrao
 */
export function medidasPeao(peao, escalaPadrao) {
  const escala =
    typeof peao.obterEscala === "function" ? peao.obterEscala() : escalaPadrao;
  const alturaContato =
    typeof peao.obterAlturaContato === "function" ? peao.obterAlturaContato() : 0.28;
  return { escala, raio: 0.17 * escala, alturaContato };
}
