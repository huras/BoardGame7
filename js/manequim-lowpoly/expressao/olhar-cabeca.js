/**
 * Rotação aditiva de pescoço e cabeça por cima da pose (parada ou animada pelo Mixamo)
 * e conversão de um ponto do mundo em yaw/pitch no espaço da cabeça.
 *
 * Ciclo por quadro: desfazer() → animador → medirAlvo(ponto) → motor do rosto → aplicar(cabeca).
 * desfazer() só restaura o quaternion se ninguém o sobrescreveu desde o último aplicar(),
 * então funciona com e sem animação tocando.
 */
import * as THREE from "three";

/** Centro entre os olhos no espaço local do nó Head. */
const CENTRO_OLHOS = new THREE.Vector3(0, 0.076, 0.097);
const DIVISAO = [
  { nome: "Neck", fracao: 0.4 },
  { nome: "Head", fracao: 0.6 },
];
const LIMITE_YAW = 1.3;
const LIMITE_PITCH = 0.9;

export function criarOlharCabeca(articulacoes) {
  const juntas = DIVISAO.map(({ nome, fracao }) => ({
    no: articulacoes[nome],
    fracao,
    base: new THREE.Quaternion(),
    aplicado: new THREE.Quaternion(),
    ativo: false,
  })).filter((j) => j.no);
  const cabeca = articulacoes.Head;
  const local = new THREE.Vector3();
  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  const extra = new THREE.Quaternion();
  const alvo = { yaw: 0, pitch: 0 };

  function desfazer() {
    for (const j of juntas) {
      if (j.ativo && j.no.quaternion.equals(j.aplicado)) j.no.quaternion.copy(j.base);
      j.ativo = false;
    }
  }

  /** Converte um ponto do mundo em yaw/pitch relativos à cabeça (sem a rotação aditiva). */
  function medirAlvo(pontoMundo) {
    cabeca.updateWorldMatrix(true, false);
    cabeca.worldToLocal(local.copy(pontoMundo)).sub(CENTRO_OLHOS);
    alvo.yaw = THREE.MathUtils.clamp(Math.atan2(local.x, Math.max(1e-4, local.z)), -LIMITE_YAW, LIMITE_YAW);
    alvo.pitch = THREE.MathUtils.clamp(Math.atan2(local.y, Math.hypot(local.x, local.z)), -LIMITE_PITCH, LIMITE_PITCH);
    return alvo;
  }

  /** @param {{ yaw: number, pitch: number, roll: number }} giro radianos; pitch > 0 olha para cima. */
  function aplicar(giro) {
    for (const j of juntas) {
      j.base.copy(j.no.quaternion);
      euler.set(-giro.pitch * j.fracao, giro.yaw * j.fracao, -giro.roll * j.fracao);
      j.no.quaternion.multiply(extra.setFromEuler(euler));
      j.aplicado.copy(j.no.quaternion);
      j.ativo = true;
    }
  }

  return { desfazer, medirAlvo, aplicar };
}
