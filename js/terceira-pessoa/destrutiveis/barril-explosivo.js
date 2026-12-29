import * as THREE from "three";

/** Atraso extra aleatório na cadeia (s): explosões vizinhas não saem no mesmo quadro. */
const ESPALHAR_CADEIA = 0.12;

/**
 * @typedef {{ estado: "inerte" | "aceso" | "explodido", restante: number, total: number, furo: THREE.Vector3, normal: THREE.Vector3 }} EstadoExplosivo
 */

/**
 * Tambores explosivos: furado (vida no zero) acende com jato de chama saindo do furo e chiado,
 * e explode no fim do pavio. Golpe forte ou explosão por perto encurta o pavio (cadeia com
 * atraso, sem recursão: a explosão só acende os vizinhos; quem explode é sempre este laço).
 * @param {{
 *   fogo: ReturnType<typeof import("./fogo.js").criarFogo>,
 *   aoExplodir: (prop: object) => void,
 * }} opcoes
 */
export function criarBarrisExplosivos({ fogo, aoExplodir }) {
  /** @type {object[]} */
  const acesos = [];
  const prontos = [];
  const centro = new THREE.Vector3();
  const rot = new THREE.Quaternion();
  const lixo = new THREE.Vector3();
  const boca = new THREE.Vector3();
  const direcao = new THREE.Vector3();

  /** @returns {EstadoExplosivo} */
  function criarEstado() {
    return { estado: "inerte", restante: 0, total: 0, furo: new THREE.Vector3(0, 0.3, 0.29), normal: new THREE.Vector3(0, 0, 1) };
  }

  /**
   * Acende (ou encurta o pavio de quem já está aceso).
   * @param {{ pose: THREE.Matrix4, explosivo: EstadoExplosivo }} prop
   * @param {number} pavio segundos até explodir
   * @param {THREE.Vector3 | null} ponto furo por onde sai a chama (no mundo)
   * @param {THREE.Vector3 | null} normal
   * @param {boolean} cadeia veio de outra explosão (espalha um pouco o tempo)
   * @returns {boolean} acendeu agora (não estava aceso)
   */
  function acender(prop, pavio, ponto = null, normal = null, cadeia = false) {
    const e = prop.explosivo;
    if (e.estado === "explodido") return false;
    const tempo = pavio + (cadeia ? Math.random() * ESPALHAR_CADEIA : 0);
    if (e.estado === "aceso") {
      e.restante = Math.min(e.restante, tempo);
      return false;
    }
    if (ponto && normal) {
      prop.pose.decompose(centro, rot, lixo);
      rot.invert();
      e.furo.subVectors(ponto, centro).applyQuaternion(rot);
      e.normal.copy(normal).applyQuaternion(rot).normalize();
    }
    e.estado = "aceso";
    e.restante = tempo;
    e.total = tempo;
    acesos.push(prop);
    return true;
  }

  function atualizar(dt) {
    prontos.length = 0;
    let k = 0;
    for (const prop of acesos) {
      const e = prop.explosivo;
      if (e.estado !== "aceso" || !prop.ativo) continue;
      e.restante -= dt;
      if (e.restante <= 0) {
        prontos.push(prop);
        continue;
      }
      acesos[k++] = prop;
      prop.pose.decompose(centro, rot, lixo);
      boca.copy(e.furo).applyQuaternion(rot).add(centro);
      direcao.copy(e.normal).applyQuaternion(rot);
      // A chama engrossa no fim do pavio (aviso visual de que vai estourar).
      const perto = 1 - e.restante / Math.max(0.01, e.total);
      fogo.jato(boca, direcao, Math.min(1, 0.2 + perto * perto), dt);
    }
    acesos.length = k;
    for (const prop of prontos) {
      prop.explosivo.estado = "explodido";
      aoExplodir(prop);
    }
  }

  return {
    criarEstado,
    acender,
    atualizar,
    /** Quantos estão acesos (som do chiado). */
    get acesos() {
      return acesos.length;
    },
    /** Lista viva dos acesos (posição do chiado mais próximo). */
    lista: acesos,
    limpar() {
      acesos.length = 0;
      prontos.length = 0;
    },
  };
}
