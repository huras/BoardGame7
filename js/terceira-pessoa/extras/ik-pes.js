import * as THREE from "three";
import { girarNoMundo, resolverDoisOssos } from "./ik-dois-ossos.js";

const CONFIG = {
  /** Raio começa acima da base da cápsula e vai até abaixo dela (metros). */
  alturaRaio: 0.6,
  alcanceRaio: 1.3,
  /** Quanto a pelve pode descer para o pé mais baixo alcançar o chão. */
  descidaMaxima: 0.45,
  subidaMaxima: 0.35,
  /**
   * A pelve só desce se algum pé tem chão até essa distância abaixo da cápsula: com os dois
   * pés sobre um vão (cápsula apoiada na quina) o corpo não afunda, os pés ficam pendurados.
   */
  apoioPerto: 0.1,
  /** Normal mais deitada que isso é parede, não chão. */
  normalMinima: 0.55,
  /** Alinhamento do pé à rampa: limite e altura do pé (acima do chão da animação) em que some. */
  inclinacaoPeMax: THREE.MathUtils.degToRad(30),
  alturaSemAlinhar: [0.04, 0.14],
  suavizar: { pelve: 12, pe: 16, peso: 8 },
};

const Y = new THREE.Vector3(0, 1, 0);
const tmpQ2 = new THREE.Quaternion();

/**
 * Ajuste dos pés ao terreno por cima da pose animada: raio do Rapier sob cada pé,
 * pelve desce até o pé mais baixo, IK de dois ossos e pé alinhado à normal do chão.
 * @param {Record<string, THREE.Object3D>} articulacoes nomes do Mixamo (Hips, LeftUpLeg...)
 * @param {{ lancarRaio: (origem, direcao, alcance: number) => ({ ponto, normal } | null) }} fisica
 */
export function criarIkPes(articulacoes, fisica) {
  const pernas = ["Left", "Right"]
    .map((lado) => ({
      coxa: articulacoes[`${lado}UpLeg`],
      canela: articulacoes[`${lado}Leg`],
      pe: articulacoes[`${lado}Foot`],
      dedo: articulacoes[`${lado}ToeBase`],
      desvio: 0,
      normal: new THREE.Vector3(0, 1, 0),
    }))
    .filter((p) => p.coxa && p.canela && p.pe);
  const quadril = articulacoes.Hips;
  let pelve = 0;
  let peso = 0;
  let ligado = true;
  const origem = new THREE.Vector3();
  const baixo = { x: 0, y: -1, z: 0 };
  const posPe = new THREE.Vector3();
  const alvo = new THREE.Vector3();
  const dica = new THREE.Vector3();
  const giro = new THREE.Quaternion();
  const normalAlvo = new THREE.Vector3();

  /**
   * @param {number} dt
   * @param {{ base: THREE.Vector3, apoiado: boolean, frente: THREE.Vector3 }} estado
   *   base: pés da cápsula no mundo; frente: direção do corpo (dica do joelho)
   */
  function atualizar(dt, estado) {
    const k = (taxa) => 1 - Math.exp(-taxa * dt);
    peso += ((ligado && estado.apoiado ? 1 : 0) - peso) * k(CONFIG.suavizar.peso);
    if (peso < 1e-3 || pernas.length < 2) {
      pelve = 0;
      return;
    }

    let menor = Infinity;
    let maiorApoio = -Infinity;
    for (const perna of pernas) {
      perna.pe.getWorldPosition(posPe);
      origem.set(posPe.x, estado.base.y + CONFIG.alturaRaio, posPe.z);
      const hit = fisica.lancarRaio(origem, baixo, CONFIG.alcanceRaio);
      const altura = hit ? hit.ponto.y - estado.base.y : -Infinity;
      // Degrau maior que a descida máxima é vão (beirada), não chão para o pé.
      const apoiado = hit && hit.normal.y >= CONFIG.normalMinima && altura >= -CONFIG.descidaMaxima;
      let desvio = 0;
      normalAlvo.copy(Y);
      if (apoiado) {
        desvio = Math.min(altura, CONFIG.subidaMaxima);
        normalAlvo.set(hit.normal.x, hit.normal.y, hit.normal.z);
        maiorApoio = Math.max(maiorApoio, desvio);
      }
      perna.desvio += (desvio - perna.desvio) * k(CONFIG.suavizar.pe);
      perna.normal.lerp(normalAlvo, k(CONFIG.suavizar.pe)).normalize();
      perna.alturaAnim = posPe.y - estado.base.y;
      menor = Math.min(menor, perna.desvio);
    }
    const temApoioPerto = maiorApoio >= -CONFIG.apoioPerto;
    pelve += ((temApoioPerto ? Math.min(0, menor) : 0) - pelve) * k(CONFIG.suavizar.pelve);

    // Pelve: desce no mundo (convertido para o espaço do pai do quadril).
    const descer = pelve * peso;
    if (Math.abs(descer) > 1e-5) {
      alvo.set(0, descer, 0);
      quadril.parent.getWorldQuaternion(giro).invert();
      const escalaPai = quadril.parent.getWorldScale(new THREE.Vector3()).y || 1;
      quadril.position.add(alvo.applyQuaternion(giro).divideScalar(escalaPai));
      quadril.updateMatrixWorld(true);
    }

    dica.copy(estado.frente);
    for (const perna of pernas) {
      const subir = (perna.desvio - pelve) * peso;
      if (subir > 1e-4) {
        perna.pe.getWorldPosition(alvo);
        alvo.y += subir;
        resolverDoisOssos(perna.coxa, perna.canela, perna.pe, alvo, dica);
      }
      // Pé apoiado acompanha a rampa; no balanço (pé alto) volta ao da animação.
      const alinhar =
        peso * (1 - THREE.MathUtils.smoothstep(perna.alturaAnim, CONFIG.alturaSemAlinhar[0], CONFIG.alturaSemAlinhar[1]));
      if (alinhar > 1e-3) {
        giro.setFromUnitVectors(Y, perna.normal);
        const angulo = 2 * Math.acos(THREE.MathUtils.clamp(giro.w, -1, 1));
        if (angulo > 1e-4) {
          const fator = (Math.min(angulo, CONFIG.inclinacaoPeMax) / angulo) * alinhar;
          giro.slerp(tmpQ2.identity(), 1 - fator);
          girarNoMundo(perna.pe, giro.clone());
        }
      }
    }
  }

  return {
    atualizar,
    definirLigado(valor) {
      ligado = valor;
    },
    get ligado() {
      return ligado;
    },
    /** Quanto a pelve desceu (m), para o HUD. */
    get pelve() {
      return pelve;
    },
  };
}
