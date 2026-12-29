/**
 * Mesh do chanfro no canto livre ET ↔ FTOB.
 * Caps: ECA (+z / + lateral) e FBD (−z / − lateral).
 * Face jogável: EABF, normal para fora de CD.
 */

import * as THREE from "three";
import { PARAMETROS as P } from "../dados/parametros.js";
import { cantosChanfro } from "../nucleo/chanfro-geo.js";

const _ab = new THREE.Vector3();
const _ac = new THREE.Vector3();
const _n = new THREE.Vector3();
const _paraFora = new THREE.Vector3();
const _meioCd = new THREE.Vector3();
const _p0 = new THREE.Vector3();
const _p1 = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _eixoU = new THREE.Vector3();
const _eixoV = new THREE.Vector3();
const _eixoN = new THREE.Vector3();
const _mat = new THREE.Matrix4();

/**
 * @param {number[]} pos
 * @param {{ x: number, y: number, z: number }} a
 * @param {{ x: number, y: number, z: number }} b
 * @param {{ x: number, y: number, z: number }} c
 * @param {THREE.Vector3} paraFora
 */
function empilharTri(pos, a, b, c, paraFora) {
  _p0.set(a.x, a.y, a.z);
  _p1.set(b.x, b.y, b.z);
  _p2.set(c.x, c.y, c.z);
  _ab.subVectors(_p1, _p0);
  _ac.subVectors(_p2, _p0);
  _n.crossVectors(_ab, _ac);
  if (_n.dot(paraFora) < 0) {
    pos.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
  } else {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  }
}

/**
 * @param {object} casa
 */
export function criarGeometriaChanfro(casa) {
  const { A, B, C, D, E, F, normalFace } = cantosChanfro(casa);
  const pos = [];
  _meioCd.set((C.x + D.x) * 0.5, (C.y + D.y) * 0.5, (C.z + D.z) * 0.5);

  // Cap ECA — aresta +lateral (A,C,E compartilham o mesmo “lado”)
  _paraFora
    .set((E.x + C.x + A.x) / 3, (E.y + C.y + A.y) / 3, (E.z + C.z + A.z) / 3)
    .sub(_meioCd);
  empilharTri(pos, E, C, A, _paraFora);

  // Cap FBD — aresta −lateral (F,B,D); FBC estava errado (C é do outro lado)
  _paraFora
    .set((F.x + B.x + D.x) / 3, (F.y + B.y + D.y) / 3, (F.z + B.z + D.z) / 3)
    .sub(_meioCd);
  empilharTri(pos, F, B, D, _paraFora);

  // Face jogável EABF
  _paraFora.set(normalFace.x, normalFace.y, normalFace.z);
  empilharTri(pos, E, A, B, _paraFora);
  empilharTri(pos, E, B, F, _paraFora);

  // Fundo CEFD
  empilharTri(pos, C, E, F, _paraFora.set(0, -1, 0));
  empilharTri(pos, C, F, D, _paraFora.set(0, -1, 0));

  const geometria = new THREE.BufferGeometry();
  geometria.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geometria.computeVertexNormals();
  return geometria;
}

/**
 * Plano da arte alinhado a EABF (texto legível, normal para fora).
 * @param {object} casa
 * @param {THREE.Material} material
 */
export function criarMalhaTopoChanfro(casa, material) {
  const { A, B, E, F, mundo, normalFace } = cantosChanfro(casa);
  const largura = Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z);
  const altura = Math.max(
    1e-4,
    Math.hypot(A.x - E.x, A.y - E.y, A.z - E.z),
  );
  const geo = new THREE.PlaneGeometry(
    largura * P.margemImagem,
    altura * P.margemImagem,
  );
  const mesh = new THREE.Mesh(geo, material);
  material.side = THREE.FrontSide;

  // Base: U ao longo de B→A, V ao longo de A→E, N = normalFace
  _eixoU.set(A.x - B.x, A.y - B.y, A.z - B.z).normalize();
  _eixoN.set(normalFace.x, normalFace.y, normalFace.z).normalize();
  _eixoV.crossVectors(_eixoN, _eixoU).normalize();
  // Recalibra U para triedro destro ortonormal
  _eixoU.crossVectors(_eixoV, _eixoN).normalize();

  _mat.makeBasis(_eixoU, _eixoV, _eixoN);
  mesh.quaternion.setFromRotationMatrix(_mat);
  mesh.position.set(
    mundo.x + normalFace.x * 0.005,
    mundo.y + normalFace.y * 0.005,
    mundo.z + normalFace.z * 0.005,
  );

  // PlaneGeometry olha +Z local; triedro já põe +Z = normalFace
  void F;
  return mesh;
}

/**
 * @param {THREE.Object3D} grupo
 */
export function orientarChanfro(grupo) {
  grupo.position.set(0, 0, 0);
  grupo.rotation.set(0, 0, 0);
}

export { cantosChanfro };
