import * as THREE from "three";

const qPai = new THREE.Quaternion();
const qNo = new THREE.Quaternion();
const giro = new THREE.Quaternion();
const a = new THREE.Vector3();
const b = new THREE.Vector3();
const c = new THREE.Vector3();
const ab = new THREE.Vector3();
const bc = new THREE.Vector3();
const eixo = new THREE.Vector3();
const de = new THREE.Vector3();
const para = new THREE.Vector3();

/** Gira um osso por uma rotação dada no espaço do mundo, mantendo a hierarquia correta. */
export function girarNoMundo(no, giroMundo) {
  no.parent.getWorldQuaternion(qPai);
  no.getWorldQuaternion(qNo);
  qNo.premultiply(giroMundo);
  no.quaternion.copy(qPai.invert().multiply(qNo));
  no.updateMatrixWorld(true);
}

/**
 * IK analítico de dois ossos: dobra a junta do meio para a distância raiz→alvo e aponta a raiz ao alvo.
 * A dobra usa o plano atual da cadeia (mantém a direção do joelho/cotovelo da animação);
 * com a cadeia reta, o plano sai de `dica`.
 * @param {THREE.Object3D} raiz coxa ou braço
 * @param {THREE.Object3D} meio canela ou antebraço
 * @param {THREE.Object3D} ponta pé ou mão
 * @param {THREE.Vector3} alvo posição desejada da ponta (mundo)
 * @param {THREE.Vector3} dica direção para onde a junta do meio deve dobrar (mundo)
 */
export function resolverDoisOssos(raiz, meio, ponta, alvo, dica) {
  raiz.getWorldPosition(a);
  meio.getWorldPosition(b);
  ponta.getWorldPosition(c);
  const l1 = a.distanceTo(b);
  const l2 = b.distanceTo(c);
  const alcance = THREE.MathUtils.clamp(a.distanceTo(alvo), Math.abs(l1 - l2) + 1e-4, l1 + l2 - 1e-4);

  ab.subVectors(b, a);
  bc.subVectors(c, b);
  eixo.crossVectors(ab, bc);
  if (eixo.lengthSq() < 1e-10) eixo.crossVectors(ab, dica);
  if (eixo.lengthSq() < 1e-10) return;
  eixo.normalize();

  // Ângulo interno da junta do meio, atual e desejado (lei dos cossenos).
  const internoAtual = Math.PI - ab.angleTo(bc);
  const cosDesejado = (l1 * l1 + l2 * l2 - alcance * alcance) / (2 * l1 * l2);
  const internoDesejado = Math.acos(THREE.MathUtils.clamp(cosDesejado, -1, 1));
  girarNoMundo(meio, giro.setFromAxisAngle(eixo, internoAtual - internoDesejado));

  ponta.getWorldPosition(c);
  de.subVectors(c, a).normalize();
  para.subVectors(alvo, a).normalize();
  girarNoMundo(raiz, giro.setFromUnitVectors(de, para));
}
