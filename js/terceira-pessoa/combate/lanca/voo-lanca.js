import * as THREE from "three";
import { MEDIDAS_LANCA } from "../../../manequim-lowpoly/lanca.js";
import { COM_ALVOS } from "../../fisica-personagem.js";

export const VOO = {
  velocidade: 34,
  gravidade: 9.8,
  tempoMaximo: 3,
  /** Quanto a ponta entra na superfície (m). */
  cravar: 0.14,
  /** Tempo cravada até voltar sozinha (s). */
  espera: 3,
  /** Distância em que ela recolhe a lança ao passar perto (m). */
  recolher: 1.4,
  velocidadeVolta: 30,
  voltaMinima: 0.18,
  voltaMaxima: 0.7,
  raio: 0.08,
};

/**
 * Velocidade inicial que leva a lança de `origem` a `destino` sob a gravidade.
 * @param {THREE.Vector3} origem
 * @param {THREE.Vector3} destino
 * @param {THREE.Vector3} saida
 */
export function velocidadeDeLancamento(origem, destino, saida = new THREE.Vector3()) {
  saida.subVectors(destino, origem);
  const t = Math.max(0.06, saida.length() / VOO.velocidade);
  saida.divideScalar(t);
  saida.y += 0.5 * VOO.gravidade * t;
  return saida;
}

/**
 * Lança fora da mão: voa em arco, crava onde bate e volta para a mão.
 * `posicao` é o ponto de pega no mundo.
 * @param {{ lancarRaio: Function }} fisica
 * @param {(hit: object, direcao: THREE.Vector3) => any} aoImpactar devolve a parte atingida, se houver
 * @param {() => void} aoPerder voou sem bater em nada
 */
export function criarVooLanca(fisica, aoImpactar, aoPerder = () => {}) {
  const posicao = new THREE.Vector3();
  const direcao = new THREE.Vector3(0, 0, 1);
  const vel = new THREE.Vector3();
  const pontaAntes = new THREE.Vector3();
  const pontaDepois = new THREE.Vector3();
  const proxima = new THREE.Vector3();
  const trecho = new THREE.Vector3();
  const lado = new THREE.Vector3();
  const cima = new THREE.Vector3();
  const inicio = new THREE.Vector3();
  const local = new THREE.Vector3();
  const dirLocal = new THREE.Vector3();
  const partida = new THREE.Vector3();
  const dirPartida = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const DESVIOS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
  let estado = "mao";
  let tempo = 0;
  let duracaoVolta = 0;
  let ancora = null;
  let danifica = true;

  function lancar(origem, destino) {
    posicao.copy(origem);
    velocidadeDeLancamento(origem, destino, vel);
    direcao.copy(vel).normalize();
    estado = "voando";
    tempo = 0;
    ancora = null;
    danifica = true;
  }

  function varrer(de, ate) {
    trecho.subVectors(ate, de);
    const d = trecho.length();
    if (d < 1e-6) return null;
    trecho.divideScalar(d);
    lado.crossVectors(trecho, THREE.Object3D.DEFAULT_UP);
    if (lado.lengthSq() < 1e-6) lado.set(1, 0, 0);
    lado.normalize();
    cima.crossVectors(lado, trecho);
    let melhor = null;
    for (const [x, y] of DESVIOS) {
      inicio.copy(de).addScaledVector(lado, x * VOO.raio).addScaledVector(cima, y * VOO.raio);
      const hit = fisica.lancarRaio(inicio, trecho, d, COM_ALVOS);
      if (hit && hit.distancia <= d && (!melhor || hit.distancia < melhor.distancia)) melhor = hit;
      /* O raio central basta quando já bateu. */
      if (melhor && x === 0 && y === 0) break;
    }
    return melhor;
  }

  function cravar(hit) {
    direcao.copy(vel).normalize();
    posicao.set(hit.ponto.x, hit.ponto.y, hit.ponto.z).addScaledVector(direcao, VOO.cravar - MEDIDAS_LANCA.ponta);
    estado = "cravada";
    tempo = 0;
    const parte = danifica ? aoImpactar(hit, direcao) : null;
    danifica = false;
    ancora = parte?.objeto?.isObject3D ? parte : null;
    if (ancora) {
      ancora.objeto.updateWorldMatrix(true, false);
      ancora.objeto.worldToLocal(local.copy(posicao));
      ancora.objeto.getWorldQuaternion(q).invert();
      dirLocal.copy(direcao).applyQuaternion(q);
    }
  }

  function chamar() {
    if (estado !== "voando" && estado !== "cravada") return;
    partida.copy(posicao);
    dirPartida.copy(direcao);
    estado = "voltando";
    tempo = 0;
    duracaoVolta = 0;
    ancora = null;
  }

  /**
   * @param {number} dt
   * @param {THREE.Vector3} mao ponto de pega da mão
   * @param {THREE.Vector3} dirMao direção da lança ao chegar
   * @returns {boolean} true no quadro em que a lança chega à mão
   */
  function atualizar(dt, mao, dirMao) {
    if (estado === "mao") return false;
    tempo += dt;
    if (estado === "voando") {
      pontaAntes.copy(posicao).addScaledVector(direcao, MEDIDAS_LANCA.ponta);
      proxima.copy(posicao).addScaledVector(vel, dt);
      proxima.y -= 0.5 * VOO.gravidade * dt * dt;
      vel.y -= VOO.gravidade * dt;
      if (danifica) direcao.copy(vel).normalize();
      else direcao.lerp(trecho.copy(vel).normalize(), Math.min(1, dt * 4)).normalize();
      pontaDepois.copy(proxima).addScaledVector(direcao, MEDIDAS_LANCA.ponta);
      const hit = varrer(pontaAntes, pontaDepois);
      if (hit) cravar(hit);
      else {
        posicao.copy(proxima);
        if (tempo > VOO.tempoMaximo) {
          if (danifica) aoPerder();
          chamar();
        }
      }
    } else if (estado === "cravada") {
      if (ancora) {
        if (ancora.atingivel === false) {
          /* O alvo sumiu: a lança cai até o chão. */
          ancora = null;
          vel.set(0, -0.5, 0);
          estado = "voando";
          tempo = 0;
          return false;
        }
        ancora.objeto.updateWorldMatrix(true, false);
        ancora.objeto.localToWorld(posicao.copy(local));
        direcao.copy(dirLocal).applyQuaternion(ancora.objeto.getWorldQuaternion(q)).normalize();
      }
      const perto = tempo > 0.4 && Math.hypot(posicao.x - mao.x, posicao.z - mao.z) < VOO.recolher && Math.abs(posicao.y - mao.y) < 1.8;
      if (perto || tempo > VOO.espera) chamar();
    } else if (estado === "voltando") {
      if (!duracaoVolta) duracaoVolta = THREE.MathUtils.clamp(partida.distanceTo(mao) / VOO.velocidadeVolta, VOO.voltaMinima, VOO.voltaMaxima);
      const u = Math.min(1, tempo / duracaoVolta);
      const s = u * u * (3 - 2 * u);
      posicao.lerpVectors(partida, mao, s);
      posicao.y += Math.sin(u * Math.PI) * Math.min(0.8, partida.distanceTo(mao) * 0.06);
      /* Volta girando até alinhar com a mão. */
      direcao.lerpVectors(dirPartida, dirMao, s);
      if (direcao.lengthSq() < 1e-4) direcao.copy(dirMao);
      direcao.normalize();
      if (u >= 1) {
        estado = "mao";
        return true;
      }
    }
    return false;
  }

  /** Confere o caminho do corpo até a ponta no instante da soltura. */
  function conferirSaida(corpo) {
    pontaDepois.copy(posicao).addScaledVector(direcao, MEDIDAS_LANCA.ponta);
    const hit = varrer(corpo, pontaDepois);
    if (hit) cravar(hit);
  }

  return {
    posicao,
    direcao,
    lancar,
    conferirSaida,
    chamar,
    atualizar,
    get estado() {
      return estado;
    },
    zerar() {
      estado = "mao";
      ancora = null;
      tempo = 0;
    },
  };
}
