import * as THREE from "three";
import { clone as clonarEsqueleto } from "three/examples/jsm/utils/SkeletonUtils.js";
import {
  PREFIXO_MIXAMO,
  criarRetargetMixamo,
  definirQuatNaRaiz,
  lerFonteMixamo,
  quatNaRaiz,
} from "../../manequim-lowpoly/retarget-mixamo.js";

const DEDOS = ["Thumb", "Index", "Middle", "Ring", "Pinky"];

/**
 * Máscara por osso da camada de cima: coluna entra aos poucos, braço do canhão inteiro,
 * braço livre pela metade, quadril e pernas ficam com a locomoção.
 */
function montarMascara() {
  const mascara = { Spine: 0.3, Spine1: 0.6, Spine2: 1, Neck: 0.5, Head: 0.5 };
  for (const [lado, peso] of [["Right", 1], ["Left", 0.6]]) {
    for (const osso of ["Shoulder", "Arm", "ForeArm", "Hand"]) mascara[`${lado}${osso}`] = peso;
    for (const dedo of DEDOS) {
      for (let i = 1; i <= 3; i += 1) mascara[`${lado}Hand${dedo}${i}`] = peso;
    }
  }
  return mascara;
}
export const MASCARA_SUPERIOR = montarMascara();

/**
 * Como cada slot toca. `trecho`: fração do clipe usada (início e fim), para aproveitar
 * só o golpe de uma animação mais longa. `velocidade`: multiplicador do tempo.
 */
const SLOTS = {
  "mira-parada": { laco: true },
  carregando: { laco: true, reserva: "mira-parada" },
  transformar: { laco: false, trecho: [0, 0.45], velocidade: 1.4 },
  disparo: { laco: false, trecho: [0, 0.6], velocidade: 1.6 },
  "disparo-carregado": { laco: false, trecho: [0, 0.7], velocidade: 1.2, reserva: "disparo" },
};
/** Tempo de entrada/saída das transições (s). */
const TRANSICAO = { laco: 0.18, umaVez: 0.06, saida: 0.16 };

/** Troca o prefixo dos ossos nas trilhas pelo do esqueleto que vai tocar, e deixa só as rotações mascaradas. */
function adaptarClipe(clipe, prefixo) {
  const adaptado = clipe.clone();
  adaptado.tracks = adaptado.tracks.filter((trilha) => {
    const [no, propriedade] = trilha.name.split(".");
    const osso = no.replace(PREFIXO_MIXAMO, "");
    if (propriedade !== "quaternion" || !(osso in MASCARA_SUPERIOR)) return false;
    trilha.name = `${prefixo}${osso}.${propriedade}`;
    return true;
  });
  return adaptado;
}

/**
 * Toca os clipes de combate num esqueleto Mixamo próprio (clone do da locomoção), independente
 * do grafo: um laço de base (mira/carga) e golpes de uma vez (transformar, disparos) por cima.
 * Criado uma vez por jogo, antes de qualquer animação tocar no esqueleto original.
 * @param {THREE.Object3D} raizLocomocao raiz do FBX da locomoção (ainda na pose de repouso)
 * @param {Map<string, THREE.AnimationClip>} clipes slot → clipe
 */
export function criarReprodutorCombate(raizLocomocao, clipes) {
  const raiz = clonarEsqueleto(raizLocomocao);
  const fonte = lerFonteMixamo(raiz);
  const prefixo = fonte.ossos.get("Hips").name.match(PREFIXO_MIXAMO)?.[0] ?? "";
  const mixer = new THREE.AnimationMixer(raiz);
  const acoes = new Map();
  for (const [slot, clipe] of clipes) {
    const cfg = SLOTS[slot];
    if (!cfg) continue;
    const acao = mixer.clipAction(adaptarClipe(clipe, prefixo));
    acao.setLoop(cfg.laco ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    acao.clampWhenFinished = true;
    acao.timeScale = cfg.velocidade ?? 1;
    acao.setEffectiveWeight(0);
    acao.play();
    acoes.set(slot, { acao, cfg, peso: 0 });
  }

  const resolver = (slot) => {
    for (let s = slot; s; s = SLOTS[s]?.reserva) if (acoes.has(s)) return s;
    return null;
  };
  let laco = null;
  let umaVez = null;
  let cobertura = 0;

  function tocarLaco(slot) {
    laco = slot ? resolver(slot) : null;
  }

  function tocarUmaVez(slot) {
    const s = resolver(slot);
    if (!s) return;
    const item = acoes.get(s);
    const [inicio] = item.cfg.trecho ?? [0, 1];
    item.acao.reset();
    item.acao.time = inicio * item.acao.getClip().duration;
    item.acao.timeScale = item.cfg.velocidade ?? 1;
    item.acao.play();
    umaVez = s;
  }

  function atualizar(dt) {
    if (acoes.size === 0) return;
    if (umaVez) {
      const { acao, cfg } = acoes.get(umaVez);
      const [, fim] = cfg.trecho ?? [0, 1];
      if (acao.time >= fim * acao.getClip().duration - TRANSICAO.saida) umaVez = null;
    }
    let total = 0;
    for (const [slot, item] of acoes) {
      const alvo = slot === umaVez ? 1 : slot === laco && !umaVez ? 1 : 0;
      const tempo = slot === umaVez ? TRANSICAO.umaVez : item.cfg.laco ? TRANSICAO.laco : TRANSICAO.saida;
      item.peso += (alvo - item.peso) * (1 - Math.exp(-dt / tempo));
      if (item.peso < 1e-3 && alvo === 0) item.peso = 0;
      total += item.peso;
    }
    // Pesos normalizados no mixer (sem misturar com o repouso do clone); a falta vira peso da camada.
    cobertura = Math.min(1, total);
    for (const item of acoes.values()) item.acao.setEffectiveWeight(total > 1e-4 ? item.peso / total : 0);
    mixer.update(dt);
    raiz.updateMatrixWorld(true);
  }

  return {
    fonte,
    tocarLaco,
    tocarUmaVez,
    atualizar,
    tem: (slot) => resolver(slot) !== null,
    get vazio() {
      return acoes.size === 0;
    },
    /** 0..1: quanto da camada tem clipe tocando agora. */
    get cobertura() {
      return cobertura;
    },
    get slots() {
      return [...acoes.keys()];
    },
    liberar() {
      mixer.stopAllAction();
      mixer.uncacheRoot(raiz);
    },
  };
}

/**
 * Camada de cima para um corpo: lê a pose do reprodutor pelo retarget (sem tocar no corpo) e mescla
 * osso a osso com os pesos da máscara, em relação ao pai (layered blend per bone): o tronco do clipe
 * gira sobre o quadril da locomoção, então clipes com o tronco virado não desalinham o corpo.
 * A pontaria exata fica com a mira procedural, aplicada depois.
 * @param {ReturnType<typeof criarReprodutorCombate>} reprodutor
 * @param {{ grupo: THREE.Object3D, articulacoes: Record<string, THREE.Object3D> }} personagem
 * @param {Parameters<typeof criarRetargetMixamo>[2]} opcoesRetarget
 */
export function criarCamadaSuperior(reprodutor, personagem, opcoesRetarget) {
  const retarget = criarRetargetMixamo(personagem, reprodutor.fonte, opcoesRetarget);
  const { grupo, articulacoes } = personagem;
  const nomePorNo = new Map(Object.entries(articulacoes).map(([nome, no]) => [no, nome]));
  const articulacaoAcima = (no) => {
    for (let o = no.parent; o; o = o.parent) if (nomePorNo.has(o)) return nomePorNo.get(o);
    return null;
  };
  /** Ossos mascarados em ordem de hierarquia (pai antes do filho), com a articulação pai. */
  const ossos = [];
  grupo.traverse((obj) => {
    const nome = nomePorNo.get(obj);
    const pai = nome && nome in MASCARA_SUPERIOR ? articulacaoAcima(obj) : null;
    if (pai) ossos.push({ nome, no: obj, pai, noPai: articulacoes[pai], peso: MASCARA_SUPERIOR[nome] });
  });
  const nomes = [...new Set(ossos.flatMap((o) => [o.nome, o.pai]))];
  const buffer = new Map();
  const invRaiz = new THREE.Quaternion();
  const atual = new THREE.Quaternion();
  const local = new THREE.Quaternion();
  const alvo = new THREE.Quaternion();

  return {
    /** @param {number} peso 0..1 da camada (já multiplicado pela cobertura do reprodutor) */
    mesclar(peso) {
      if (peso < 1e-3 || reprodutor.vazio) return;
      retarget.amostrar(buffer, nomes);
      grupo.getWorldQuaternion(invRaiz).invert();
      for (const { nome, no, pai, noPai, peso: pesoOsso } of ossos) {
        const doClipe = buffer.get(nome);
        const paiNoClipe = buffer.get(pai);
        if (!doClipe || !paiNoClipe) continue;
        // Rotação do osso relativa ao pai no clipe, posta sobre o pai como ele está agora.
        local.copy(paiNoClipe).invert().multiply(doClipe);
        quatNaRaiz(noPai, invRaiz, alvo).multiply(local);
        quatNaRaiz(no, invRaiz, atual).slerp(alvo, peso * pesoOsso);
        definirQuatNaRaiz(no, atual, invRaiz);
      }
      grupo.updateMatrixWorld(true);
    },
  };
}
