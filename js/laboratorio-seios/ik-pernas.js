import {
  resolverIkDoisOssos,
  medirOssosPerna,
} from "../minigame-penetracao/motor-ik.js";
import {
  anguloEntrePontosGraus,
  diffAnguloGraus,
  radianosParaGraus,
} from "../minigame-penetracao/utilitarios.js";
import { matAplicar, matInversa } from "./matriz.js";
import { resolverNo } from "./resolver-no.js";

/**
 * @typedef {Object} BindPerna
 * @property {{ x: number, y: number }} quadril
 * @property {{ x: number, y: number }} joelho
 * @property {{ x: number, y: number }} pe
 * @property {{ x: number, y: number }} polo  preferência do joelho (lado de fora)
 * @property {number} lenCanela
 * @property {number} lenCoxa
 * @property {number} angSupLocal
 * @property {number} angInfLocal
 * @property {number} solaOffY
 */

/**
 * @typedef {Object} BindIkPernas
 * @property {number} chaoY
 * @property {BindPerna} d
 * @property {BindPerna} e
 */

/**
 * @typedef {Object} ExtrasIkPerna
 * @property {{ rotExtraDeg?: number }} [sup]
 * @property {{ rotExtraDeg?: number }} [inf]
 * @property {{ ox?: number, oy?: number, rotExtraDeg?: number }} [pe]
 */

/** Distância do polo além do joelho bind (px). */
const DIST_POLO = 120;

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
 * @param {import("./resolver-no.js").TransformMundo} pe
 * @param {{ largura: number, altura: number } | null} tex
 */
function estimarSolaOffY(pe, tex) {
  const w = tex?.largura ?? 86.5;
  const h = tex?.altura ?? 178;
  const lx = (0.5 - pe.pivoX) * w;
  const ly = (1 - pe.pivoY) * h;
  return matAplicar({ a: pe.a, b: pe.b, c: pe.c, d: pe.d }, lx, ly).y;
}

/**
 * Polo do joelho: lado de fora da personagem (de frente).
 * D (direita dela) → −X na tela; E (esquerda dela) → +X.
 * @param {{ x: number, y: number }} joelho
 * @param {number} lado  -1 = direita dela, +1 = esquerda dela
 */
function poloFora(joelho, lado) {
  return {
    x: joelho.x + lado * DIST_POLO,
    y: joelho.y,
  };
}

/**
 * @param {import("./hierarquia.js").TransformMundo} pelvis
 * @param {import("./hierarquia.js").TransformMundo} quadril
 * @param {import("./hierarquia.js").TransformMundo} joelho
 * @param {import("./hierarquia.js").TransformMundo} pe
 * @param {number} ladoPolo  -1 direita dela / +1 esquerda dela
 * @param {{ largura: number, altura: number } | null} [texPe]
 * @returns {BindPerna}
 */
function extrairBindPerna(pelvis, quadril, joelho, pe, ladoPolo, texPe = null) {
  const lens = medirOssosPerna(pe, joelho, quadril);
  const j = { x: joelho.x, y: joelho.y };
  return {
    quadril: { x: quadril.x, y: quadril.y },
    joelho: j,
    pe: { x: pe.x, y: pe.y },
    polo: poloFora(j, ladoPolo),
    lenCanela: lens.canela,
    lenCoxa: lens.coxa,
    angSupLocal: direcaoLocalGraus(pelvis, quadril, joelho),
    angInfLocal: direcaoLocalGraus(quadril, joelho, pe),
    solaOffY: estimarSolaOffY(pe, texPe),
  };
}

/**
 * @param {import("./hierarquia.js").PoseResolvida} pose
 * @param {{ peD?: { largura: number, altura: number }, peE?: { largura: number, altura: number } } | null} [tex]
 * @returns {BindIkPernas}
 */
export function criarBindIkPernas(pose, tex = null) {
  // Personagem de frente: D = direita dela (−X), E = esquerda dela (+X)
  const d = extrairBindPerna(
    pose.pelvis,
    pose.pernaSupD,
    pose.pernaInfD,
    pose.peD,
    -1,
    tex?.peD ?? null,
  );
  const e = extrairBindPerna(
    pose.pelvis,
    pose.pernaSupE,
    pose.pernaInfE,
    pose.peE,
    1,
    tex?.peE ?? null,
  );
  const chaoY = Math.max(d.pe.y + d.solaOffY, e.pe.y + e.solaOffY);
  return { chaoY, d, e };
}

/**
 * Move alvo do pé no bind (controle IK estilo Blender).
 * @param {BindIkPernas} bind
 * @param {"d" | "e"} lado
 * @param {number} dx
 * @param {number} dy
 */
export function deslocarAlvoPeIk(bind, lado, dx, dy) {
  const b = bind[lado];
  b.pe = { x: b.pe.x + dx, y: b.pe.y + dy };
  b.polo = { x: b.polo.x + dx, y: b.polo.y + dy };
  return bind;
}

/**
 * Move o polo do joelho (preferência do bend).
 * @param {BindIkPernas} bind
 * @param {"d" | "e"} lado
 * @param {number} dx
 * @param {number} dy
 */
export function deslocarPoloIk(bind, lado, dx, dy) {
  const b = bind[lado];
  b.polo = { x: b.polo.x + dx, y: b.polo.y + dy };
  return bind;
}

/**
 * Recria bind mantendo alvos dos pés / polos atuais.
 * @param {import("./hierarquia.js").PoseResolvida} pose
 * @param {BindIkPernas} bindAntigo
 * @param {{ peD?: { largura: number, altura: number }, peE?: { largura: number, altura: number } } | null} [tex]
 */
export function recriarBindPreservandoPes(pose, bindAntigo, tex = null) {
  const novo = criarBindIkPernas(pose, tex);
  novo.d.pe = { ...bindAntigo.d.pe };
  novo.e.pe = { ...bindAntigo.e.pe };
  novo.d.polo = { ...bindAntigo.d.polo };
  novo.e.polo = { ...bindAntigo.e.polo };
  novo.chaoY = Math.max(
    novo.d.pe.y + novo.d.solaOffY,
    novo.e.pe.y + novo.e.solaOffY,
  );
  return novo;
}

/**
 * Planta cada pé na pose bind (não nivela os dois no mesmo Y).
 * chaoY só desloca os dois juntos se o slider mudar.
 * @param {import("./hierarquia.js").TransformMundo} pelvis
 * @param {{ pernaSup: import("./params.js").NoPeca, pernaInf: import("./params.js").NoPeca, pe: import("./params.js").NoPeca }} nos
 * @param {BindPerna} bind
 * @param {number} chaoY
 * @param {number} [chaoYBind]
 * @returns {ExtrasIkPerna}
 */
export function calcularExtrasIkPerna(
  pelvis,
  nos,
  bind,
  chaoY,
  chaoYBind = chaoY,
) {
  const { pernaSup, pernaInf, pe } = nos;
  const quadril = resolverNo(pelvis, pernaSup);

  const dyChao = chaoY - chaoYBind;
  const peAlvo = {
    x: bind.pe.x,
    y: bind.pe.y + dyChao,
  };

  // Polo acompanha o quadril no Y pra não inverter quando o corpo sobe/desce
  const polo = {
    x: bind.polo.x,
    y: bind.polo.y + (quadril.y - bind.quadril.y) * 0.5,
  };

  const joelhoIk = resolverIkDoisOssos(
    peAlvo,
    quadril,
    bind.lenCanela,
    bind.lenCoxa,
    polo,
  );

  const angSup = direcaoLocalGraus(pelvis, quadril, joelhoIk);
  const extrasSup = {
    rotExtraDeg: diffAnguloGraus(angSup, bind.angSupLocal),
  };

  const pernaSupRes = resolverNo(pelvis, pernaSup, extrasSup);
  const joelhoFk = resolverNo(pernaSupRes, pernaInf);
  const angInf = direcaoLocalGraus(pernaSupRes, joelhoFk, peAlvo);
  const extrasInf = {
    rotExtraDeg: diffAnguloGraus(angInf, bind.angInfLocal),
  };

  const pernaInfRes = resolverNo(pernaSupRes, pernaInf, extrasInf);
  const peRes = resolverNo(pernaInfRes, pe);
  const dx = peAlvo.x - peRes.x;
  const dy = peAlvo.y - peRes.y;
  /** @type {ExtrasIkPerna["pe"]} */
  let extrasPe = {};
  if (Math.hypot(dx, dy) > 0.75) {
    const inv = matInversa({
      a: pernaInfRes.a,
      b: pernaInfRes.b,
      c: pernaInfRes.c,
      d: pernaInfRes.d,
    });
    if (inv) {
      const loc = matAplicar(inv, dx, dy);
      extrasPe = { ox: loc.x, oy: loc.y };
    }
  }

  return {
    sup: extrasSup,
    inf: extrasInf,
    pe: extrasPe,
  };
}
