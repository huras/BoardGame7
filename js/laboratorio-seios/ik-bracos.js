import {
  resolverIkDoisOssos,
} from "../minigame-penetracao/motor-ik.js";
import {
  anguloEntrePontosGraus,
  diffAnguloGraus,
  distancia,
  radianosParaGraus,
} from "../minigame-penetracao/utilitarios.js";
import { matAplicar, matInversa } from "./matriz.js";
import { resolverNo } from "./resolver-no.js";

/**
 * @typedef {Object} BindBraco
 * @property {{ x: number, y: number }} ombro
 * @property {{ x: number, y: number }} cotovelo
 * @property {{ x: number, y: number }} mao
 * @property {{ x: number, y: number }} polo
 * @property {number} lenSup
 * @property {number} lenInf
 * @property {number} angSupLocal
 * @property {number} angInfLocal
 */

/**
 * @typedef {Object} BindIkBracos
 * @property {BindBraco} d
 * @property {BindBraco} e
 */

/**
 * @typedef {Object} ExtrasIkBraco
 * @property {{ rotExtraDeg?: number, escalaX?: number, escalaY?: number }} [sup]
 * @property {{ rotExtraDeg?: number }} [inf]
 * @property {{ ox?: number, oy?: number }} [mao]
 */

/** Distância do polo além do cotovelo bind (px). */
const DIST_POLO = 100;

/**
 * @param {{ rotRad: number }} pai
 * @param {{ x: number, y: number }} de
 * @param {{ x: number, y: number }} para
 */
function direcaoLocalGraus(pai, de, para) {
  const angMundo = anguloEntrePontosGraus(de.x, de.y, para.x, para.y);
  return diffAnguloGraus(angMundo, radianosParaGraus(pai.rotRad));
}

/**
 * Polo do cotovelo: lado de fora (personagem de frente).
 * D → −X; E → +X.
 * @param {{ x: number, y: number }} cotovelo
 * @param {number} lado  -1 = direita dela, +1 = esquerda dela
 */
function poloFora(cotovelo, lado) {
  return {
    x: cotovelo.x + lado * DIST_POLO,
    y: cotovelo.y,
  };
}

/**
 * @param {import("./hierarquia.js").TransformMundo} torso
 * @param {import("./hierarquia.js").TransformMundo} ombro
 * @param {import("./hierarquia.js").TransformMundo} cotovelo
 * @param {import("./hierarquia.js").TransformMundo} mao
 * @param {number} ladoPolo
 * @returns {BindBraco}
 */
function extrairBindBraco(torso, ombro, cotovelo, mao, ladoPolo) {
  const c = { x: cotovelo.x, y: cotovelo.y };
  return {
    ombro: { x: ombro.x, y: ombro.y },
    cotovelo: c,
    mao: { x: mao.x, y: mao.y },
    polo: poloFora(c, ladoPolo),
    lenSup: Math.max(8, distancia(ombro.x, ombro.y, cotovelo.x, cotovelo.y)),
    lenInf: Math.max(8, distancia(cotovelo.x, cotovelo.y, mao.x, mao.y)),
    angSupLocal: direcaoLocalGraus(torso, ombro, cotovelo),
    angInfLocal: direcaoLocalGraus(ombro, cotovelo, mao),
  };
}

/**
 * @param {import("./hierarquia.js").PoseResolvida} pose
 * @returns {BindIkBracos}
 */
export function criarBindIkBracos(pose) {
  return {
    d: extrairBindBraco(
      pose.torso,
      pose.bracoSupD,
      pose.bracoInfD,
      pose.maoD,
      -1,
    ),
    e: extrairBindBraco(
      pose.torso,
      pose.bracoSupE,
      pose.bracoInfE,
      pose.maoE,
      1,
    ),
  };
}

/**
 * @param {BindIkBracos} bind
 * @param {"d" | "e"} lado
 * @param {number} dx
 * @param {number} dy
 */
export function deslocarAlvoMaoIk(bind, lado, dx, dy) {
  const b = bind[lado];
  b.mao = { x: b.mao.x + dx, y: b.mao.y + dy };
  b.polo = { x: b.polo.x + dx, y: b.polo.y + dy };
  return bind;
}

/**
 * @param {BindIkBracos} bind
 * @param {"d" | "e"} lado
 * @param {number} dx
 * @param {number} dy
 */
export function deslocarPoloBracoIk(bind, lado, dx, dy) {
  const b = bind[lado];
  b.polo = { x: b.polo.x + dx, y: b.polo.y + dy };
  return bind;
}

/**
 * @param {import("./hierarquia.js").PoseResolvida} pose
 * @param {BindIkBracos} bindAntigo
 */
export function recriarBindPreservandoMaos(pose, bindAntigo) {
  const novo = criarBindIkBracos(pose);
  novo.d.mao = { ...bindAntigo.d.mao };
  novo.e.mao = { ...bindAntigo.e.mao };
  novo.d.polo = { ...bindAntigo.d.polo };
  novo.e.polo = { ...bindAntigo.e.polo };
  return novo;
}

/**
 * IK ombro fixo → mão alvo (2 ossos).
 * @param {import("./hierarquia.js").TransformMundo} torso
 * @param {{ bracoSup: import("./params.js").NoPeca, bracoInf: import("./params.js").NoPeca, mao: import("./params.js").NoPeca }} nos
 * @param {BindBraco} bind
 * @param {{ escalaX?: number, escalaY?: number }} [antiResp]
 * @returns {ExtrasIkBraco}
 */
export function calcularExtrasIkBraco(torso, nos, bind, antiResp = {}) {
  const { bracoSup, bracoInf, mao } = nos;
  const ombro = resolverNo(torso, bracoSup, antiResp);

  const polo = {
    x: bind.polo.x + (ombro.x - bind.ombro.x) * 0.35,
    y: bind.polo.y + (ombro.y - bind.ombro.y) * 0.35,
  };

  const cotoveloIk = resolverIkDoisOssos(
    ombro,
    bind.mao,
    bind.lenSup,
    bind.lenInf,
    polo,
  );

  const angSup = direcaoLocalGraus(torso, ombro, cotoveloIk);
  /** @type {ExtrasIkBraco["sup"]} */
  const extrasSup = {
    rotExtraDeg: diffAnguloGraus(angSup, bind.angSupLocal),
    escalaX: antiResp.escalaX,
    escalaY: antiResp.escalaY,
  };

  const bracoSupRes = resolverNo(torso, bracoSup, extrasSup);
  const cotoveloFk = resolverNo(bracoSupRes, bracoInf);
  const angInf = direcaoLocalGraus(bracoSupRes, cotoveloFk, bind.mao);
  const extrasInf = {
    rotExtraDeg: diffAnguloGraus(angInf, bind.angInfLocal),
  };

  const bracoInfRes = resolverNo(bracoSupRes, bracoInf, extrasInf);
  const maoRes = resolverNo(bracoInfRes, mao);
  const dx = bind.mao.x - maoRes.x;
  const dy = bind.mao.y - maoRes.y;
  /** @type {ExtrasIkBraco["mao"]} */
  let extrasMao = {};
  if (Math.hypot(dx, dy) > 0.75) {
    const inv = matInversa({
      a: bracoInfRes.a,
      b: bracoInfRes.b,
      c: bracoInfRes.c,
      d: bracoInfRes.d,
    });
    if (inv) {
      const loc = matAplicar(inv, dx, dy);
      extrasMao = { ox: loc.x, oy: loc.y };
    }
  }

  return {
    sup: extrasSup,
    inf: extrasInf,
    mao: extrasMao,
  };
}
