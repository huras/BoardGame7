import * as THREE from "three";
import { clone as clonarEsqueleto } from "three/examples/jsm/utils/SkeletonUtils.js";
import {
  PREFIXO_MIXAMO,
  capturarPose,
  criarRetargetMixamo,
  definirQuatNaRaiz,
  lerFonteMixamo,
  posNaRaiz,
  quatNaRaiz,
} from "../../../manequim-lowpoly/retarget-mixamo.js";

/** Tempos do clipe de arremesso (s do arquivo) e ritmo de reprodução. */
export const ARREMESSO = {
  inicio: 0.12,
  soltura: 0.92,
  fim: 1.9,
  ritmo: 1.45,
  ritmoVolta: 1.9,
  entrada: 0.12,
  saida: 0.28,
};
/** Instante do arremesso em que a lança deixa a mão (s desde o começo). */
export const INSTANTE_SOLTURA = (ARREMESSO.soltura - ARREMESSO.inicio) / ARREMESSO.ritmo;
export const DURACAO_ARREMESSO = INSTANTE_SOLTURA + (ARREMESSO.fim - ARREMESSO.soltura) / ARREMESSO.ritmoVolta;

/** Tempo do clipe para um instante do arremesso. */
export function tempoDoClipe(t) {
  if (t < INSTANTE_SOLTURA) return ARREMESSO.inicio + Math.max(0, t) * ARREMESSO.ritmo;
  return Math.min(ARREMESSO.fim, ARREMESSO.soltura + (t - INSTANTE_SOLTURA) * ARREMESSO.ritmoVolta);
}

/** Peso do arremesso sobre a locomoção. */
export function pesoDoArremesso(t) {
  if (t < 0 || t >= DURACAO_ARREMESSO) return 0;
  const { smoothstep } = THREE.MathUtils;
  return smoothstep(t, 0, ARREMESSO.entrada) * (1 - smoothstep(t, DURACAO_ARREMESSO - ARREMESSO.saida, DURACAO_ARREMESSO));
}

/** Fração do passo à frente do clipe que fica no corpo. */
const PASSO = 0.45;
const PERNAS = /^(Hips|(Left|Right)(UpLeg|Leg|Foot|ToeBase|Toe_End))$/;
const Y = new THREE.Vector3(0, 1, 0);

/**
 * Esqueleto próprio que toca o clipe de arremesso. Criado uma vez, com o esqueleto em repouso.
 * @param {THREE.Object3D} raizLocomocao
 * @param {THREE.AnimationClip} clipe
 */
export function criarReprodutorArremesso(raizLocomocao, clipe) {
  const raiz = clonarEsqueleto(raizLocomocao);
  const fonte = lerFonteMixamo(raiz);
  const prefixo = fonte.ossos.get("Hips").name.match(PREFIXO_MIXAMO)?.[0] ?? "";
  const adaptado = clipe.clone();
  for (const trilha of adaptado.tracks) trilha.name = trilha.name.replace(PREFIXO_MIXAMO, prefixo);
  const mixer = new THREE.AnimationMixer(raiz);
  const acao = mixer.clipAction(adaptado);
  acao.setLoop(THREE.LoopOnce, 1);
  acao.clampWhenFinished = true;
  acao.play();
  acao.paused = true;
  return {
    fonte,
    posar(t) {
      acao.time = THREE.MathUtils.clamp(t, 0, adaptado.duration - 1e-4);
      mixer.update(0);
      raiz.updateMatrixWorld(true);
    },
    liberar() {
      mixer.stopAllAction();
      mixer.uncacheRoot(raiz);
    },
  };
}

/**
 * Camada do arremesso num corpo. As rotações entram no espaço da raiz, para o giro do quadril
 * do clipe chegar ao tronco mesmo quando as pernas seguem a locomoção.
 * @param {ReturnType<typeof criarReprodutorArremesso>} reprodutor
 * @param {{ grupo: THREE.Object3D, articulacoes: Record<string, THREE.Object3D> }} personagem
 * @param {Parameters<typeof criarRetargetMixamo>[2]} opcoesRetarget
 */
export function criarCamadaArremesso(reprodutor, personagem, opcoesRetarget = {}) {
  const { grupo, articulacoes } = personagem;
  const repouso = opcoesRetarget.poseRepouso ?? capturarPose(articulacoes);
  const retarget = criarRetargetMixamo(personagem, reprodutor.fonte, { ...opcoesRetarget, poseRepouso: repouso });
  const nomePorNo = new Map(Object.entries(articulacoes).map(([nome, no]) => [no, nome]));
  const ossos = [];
  grupo.traverse((obj) => {
    const nome = nomePorNo.get(obj);
    if (nome && reprodutor.fonte.ossos.has(nome)) ossos.push({ nome, no: obj, perna: PERNAS.test(nome) });
  });
  const nomes = ossos.map((o) => o.nome);
  const buffer = new Map();
  const invRaiz = new THREE.Quaternion();
  const atual = new THREE.Quaternion();
  const alvo = new THREE.Quaternion();
  const giro = new THREE.Quaternion();
  const desloc = new THREE.Vector3();
  const quadril = articulacoes.Hips;
  const { fonte } = reprodutor;

  return {
    /**
     * @param {number} t instante do arremesso
     * @param {number} peso 0..1
     * @param {number} corpoInteiro 0..1: quanto o quadril e as pernas também seguem o clipe
     * @param {number} [guinada] giro extra (rad) para encarar o destino
     */
    aplicar(t, peso, corpoInteiro, guinada = 0) {
      if (peso < 1e-3) return;
      reprodutor.posar(tempoDoClipe(t));
      retarget.amostrar(buffer, nomes);
      grupo.getWorldQuaternion(invRaiz).invert();
      giro.setFromAxisAngle(Y, guinada);
      for (const { nome, no, perna } of ossos) {
        const doClipe = buffer.get(nome);
        if (!doClipe) continue;
        let w = peso * (perna ? corpoInteiro : 1);
        if (nome === "Spine") w *= 0.55 + 0.45 * corpoInteiro;
        if (w < 1e-3) continue;
        alvo.copy(doClipe).premultiply(giro);
        quatNaRaiz(no, invRaiz, atual).slerp(alvo, w);
        definirQuatNaRaiz(no, atual, invRaiz);
      }
      const w = peso * corpoInteiro;
      if (w > 1e-3) {
        posNaRaiz(fonte.ossos.get("Hips"), fonte.invMatriz, desloc).sub(fonte.repouso.get("Hips").p).multiplyScalar(retarget.escala);
        desloc.x *= PASSO;
        desloc.z *= PASSO;
        desloc.applyQuaternion(giro).applyQuaternion(quatNaRaiz(quadril.parent, invRaiz, atual).invert());
        desloc.add(repouso.get("Hips").p);
        quadril.position.lerp(desloc, w);
      }
      grupo.updateMatrixWorld(true);
    },
  };
}
