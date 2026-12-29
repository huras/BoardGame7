import * as THREE from "three";
import { suavizarMola } from "../camera-orbital.js";
import { girarNoMundo, resolverDoisOssos } from "../extras/ik-dois-ossos.js";

const CONFIG = {
  /** Divisão da guinada/arfagem da mira pela coluna, de baixo para cima. */
  coluna: [
    { nome: "Spine", fracao: 0.2 },
    { nome: "Spine1", fracao: 0.3 },
    { nome: "Spine2", fracao: 0.5 },
  ],
  /** Torção do tronco que leva o ombro do canhão para a frente (rad). */
  torcao: 0.32,
  /** Quanto da direção do alvo o tronco assume; o braço faz o resto. */
  fracaoGuinada: 0.45,
  fracaoArfagem: 0.6,
  guinadaMax: 1.15,
  arfagemMax: 0.95,
  /** Tempo de assentamento da coluna (s): rápido, mas sem tranco ao virar a câmera. */
  tempo: 0.07,
  /** Braço do canhão quase reto (fração do comprimento total). */
  esticar: 0.975,
  /** O alvo não pode ficar atrás do ombro: frente mínima da direção (cosseno). */
  frenteMinima: 0.2,
  /** Braço livre em guarda, perto do peito. */
  apoio: { frente: 0.12, lado: 0.17, baixo: 0.14, peso: 0.8 },
  /** Divisão do coice: antebraço, braço e coluna (fração do valor da mola). */
  recuo: { antebraco: 0.55, braco: 0.3, coluna: 0.14 },
};

const Y = new THREE.Vector3(0, 1, 0);

/**
 * Aim offset procedural por cima da pose final: a coluna gira e arfa na direção do alvo,
 * o braço do canhão estica por IK de dois ossos e o antebraço é alinhado exatamente com o alvo
 * (o tiro sai para onde a mira aponta). O outro braço fica em guarda. Tudo ponderado por `peso`.
 * @param {Record<string, THREE.Object3D>} articulacoes
 * @param {{ lado?: "Left" | "Right" }} [opcoes] lado do canhão
 */
export function criarMiraProcedural(articulacoes, { lado = "Right" } = {}) {
  const outro = lado === "Right" ? "Left" : "Right";
  const coluna = CONFIG.coluna.map((c) => ({ ...c, no: articulacoes[c.nome] })).filter((c) => c.no);
  const peito = articulacoes.Spine2;
  const canhao = { braco: articulacoes[`${lado}Arm`], antebraco: articulacoes[`${lado}ForeArm`], mao: articulacoes[`${lado}Hand`] };
  const livre = { braco: articulacoes[`${outro}Arm`], antebraco: articulacoes[`${outro}ForeArm`], mao: articulacoes[`${outro}Hand`] };
  /** O canhão está à direita: torcer o tronco para a esquerda leva esse ombro à frente. */
  const sinalTorcao = lado === "Right" ? 1 : -1;

  const estado = { guinada: 0, arfagem: 0, vg: { v: 0 }, va: { v: 0 }, alinhamento: 0 };
  const frente = new THREE.Vector3();
  const lateral = new THREE.Vector3();
  const d = new THREE.Vector3();
  const pPeito = new THREE.Vector3();
  const pOmbro = new THREE.Vector3();
  const pCotovelo = new THREE.Vector3();
  const pMao = new THREE.Vector3();
  const alvoMao = new THREE.Vector3();
  const dica = new THREE.Vector3();
  const dirAntebraco = new THREE.Vector3();
  const dirAlvo = new THREE.Vector3();
  const dirReal = new THREE.Vector3();
  const eixoRecuo = new THREE.Vector3();
  const giro = new THREE.Quaternion();
  const q1 = new THREE.Quaternion();
  const identidade = new THREE.Quaternion();

  function ajustarColuna(recuo) {
    for (const j of coluna) {
      giro.setFromAxisAngle(Y, estado.guinada * j.fracao);
      q1.setFromAxisAngle(lateral, (-estado.arfagem - recuo * CONFIG.recuo.coluna) * j.fracao);
      girarNoMundo(j.no, giro.multiply(q1));
    }
  }

  function esticarCanhao(alvo, peso, recuo) {
    canhao.braco.getWorldPosition(pOmbro);
    canhao.antebraco.getWorldPosition(pCotovelo);
    canhao.mao.getWorldPosition(pMao);
    const comprimento = pOmbro.distanceTo(pCotovelo) + pCotovelo.distanceTo(pMao);

    dirAlvo.subVectors(alvo, pOmbro).normalize();
    const naFrente = dirAlvo.dot(frente);
    if (naFrente < CONFIG.frenteMinima) dirAlvo.addScaledVector(frente, CONFIG.frenteMinima - naFrente).normalize();
    alvoMao.copy(pOmbro).addScaledVector(dirAlvo, comprimento * CONFIG.esticar);
    alvoMao.lerpVectors(pMao, alvoMao, peso);
    dica.copy(Y).negate().addScaledVector(frente, -0.25).normalize();
    resolverDoisOssos(canhao.braco, canhao.antebraco, canhao.mao, alvoMao, dica);

    // Antebraço exatamente no alvo (o cano é o eixo cotovelo → mão), sem nunca apontar para trás:
    // com o alvo às costas o braço para no limite e o alinhamento fica baixo até o corpo virar.
    canhao.antebraco.getWorldPosition(pCotovelo);
    canhao.mao.getWorldPosition(pMao);
    dirAntebraco.subVectors(pMao, pCotovelo).normalize();
    dirReal.subVectors(alvo, pCotovelo).normalize();
    dirAlvo.copy(dirReal);
    const frenteCano = dirAlvo.dot(frente);
    if (frenteCano < CONFIG.frenteMinima) dirAlvo.addScaledVector(frente, CONFIG.frenteMinima - frenteCano).normalize();
    giro.setFromUnitVectors(dirAntebraco, dirAlvo).slerp(identidade, 1 - peso);
    girarNoMundo(canhao.antebraco, giro);

    canhao.mao.getWorldPosition(pMao);
    dirAntebraco.subVectors(pMao, pCotovelo).normalize();
    estado.alinhamento = dirAntebraco.dot(dirReal);

    if (Math.abs(recuo) > 1e-5) {
      eixoRecuo.crossVectors(dirAlvo, Y);
      if (eixoRecuo.lengthSq() < 1e-8) return;
      eixoRecuo.normalize();
      girarNoMundo(canhao.braco, giro.setFromAxisAngle(eixoRecuo, recuo * CONFIG.recuo.braco));
      girarNoMundo(canhao.antebraco, giro.setFromAxisAngle(eixoRecuo, recuo * CONFIG.recuo.antebraco));
    }
  }

  function guardaBracoLivre(peso) {
    const { frente: f, lado: l, baixo, peso: pesoApoio } = CONFIG.apoio;
    const w = peso * pesoApoio;
    if (w < 1e-3) return;
    const sinalLado = lado === "Right" ? 1 : -1;
    alvoMao.copy(pPeito).addScaledVector(frente, f).addScaledVector(lateral, l * sinalLado);
    alvoMao.y -= baixo;
    livre.mao.getWorldPosition(pMao);
    alvoMao.lerpVectors(pMao, alvoMao, w);
    dica.copy(lateral).multiplyScalar(0.6 * sinalLado).addScaledVector(Y, -0.6).addScaledVector(frente, -0.3).normalize();
    resolverDoisOssos(livre.braco, livre.antebraco, livre.mao, alvoMao, dica);
  }

  /**
   * @param {number} dt
   * @param {{ alvo: THREE.Vector3, peso: number, rumo: number, recuo: number }} e
   *   alvo: ponto mirado (mundo); peso: 0..1 da camada; rumo: para onde o corpo olha; recuo: valor da mola
   */
  function atualizar(dt, e) {
    const sr = Math.sin(e.rumo);
    const cr = Math.cos(e.rumo);
    frente.set(sr, 0, cr);
    lateral.set(cr, 0, -sr);

    let alvoGuinada = 0;
    let alvoArfagem = 0;
    if (e.peso > 1e-3 && peito) {
      peito.getWorldPosition(pPeito);
      d.subVectors(e.alvo, pPeito);
      const guinada = Math.atan2(d.dot(lateral), d.dot(frente));
      const arfagem = Math.atan2(d.y, Math.hypot(d.x, d.z));
      const lim = (v, m) => THREE.MathUtils.clamp(v, -m, m);
      alvoGuinada = lim(guinada * CONFIG.fracaoGuinada + CONFIG.torcao * sinalTorcao, CONFIG.guinadaMax) * e.peso;
      alvoArfagem = lim(arfagem * CONFIG.fracaoArfagem, CONFIG.arfagemMax) * e.peso;
    }
    estado.guinada = suavizarMola(estado.guinada, alvoGuinada, estado.vg, CONFIG.tempo, dt);
    estado.arfagem = suavizarMola(estado.arfagem, alvoArfagem, estado.va, CONFIG.tempo, dt);
    if (e.peso < 1e-3 && Math.abs(estado.guinada) + Math.abs(estado.arfagem) < 1e-4) {
      estado.alinhamento = 0;
      return;
    }

    ajustarColuna(e.recuo * e.peso);
    if (peito) peito.getWorldPosition(pPeito);
    if (e.peso > 1e-3 && canhao.braco && canhao.antebraco && canhao.mao) esticarCanhao(e.alvo, e.peso, e.recuo * e.peso);
    if (livre.braco && livre.antebraco && livre.mao) guardaBracoLivre(e.peso);
  }

  return {
    atualizar,
    /** Cosseno entre o cano e a direção do alvo (1 = no alvo). */
    get alinhamento() {
      return estado.alinhamento;
    },
    zerar() {
      estado.guinada = 0;
      estado.arfagem = 0;
      estado.vg.v = 0;
      estado.va.v = 0;
      estado.alinhamento = 0;
    },
  };
}
