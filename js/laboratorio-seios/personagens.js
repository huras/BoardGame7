/**
 * Catálogo de personagens do laboratório.
 * Cada perfil define layout, texturas e quais slots existem (parcial OK).
 */

/** @typedef {"girl-1" | "girl-2"} IdPersonagem */

/**
 * @typedef {Object} PerfilPersonagem
 * @property {IdPersonagem} id
 * @property {string} rotulo
 * @property {string} dica
 * @property {boolean} completo
 * @property {string} urlLayout
 * @property {Readonly<Record<string, string>>} caminhosTex
 * @property {readonly string[]} chavesTex
 * @property {readonly string[]} ocultarNos
 * @property {"girl1" | "girl2"} layoutKind
 */

const BASE = "assets/laboratorio-seios/svg";

/** Texturas completas da girl-1. */
export const CAMINHOS_TEX_GIRL1 = Object.freeze({
  torso: `${BASE}/body__torso.svg`,
  torsoBaixo: `${BASE}/bottom-torso.svg`,
  pelvis: `${BASE}/body__pelvis.svg`,
  pernaSupD: `${BASE}/right-upper-leg.svg`,
  pernaInfD: `${BASE}/right-lower-leg.svg`,
  peD: `${BASE}/right-foot.svg`,
  pernaSupE: `${BASE}/left-upper-leg.svg`,
  pernaInfE: `${BASE}/right-lower-leg.svg`,
  peE: `${BASE}/right-foot.svg`,
  bracoSupE: `${BASE}/left-upper-arm.svg`,
  bracoInfE: `${BASE}/left-lower-arm.svg`,
  maoE: `${BASE}/hand-circle.svg`,
  bracoSupD: `${BASE}/upper-right-arm.svg`,
  bracoInfD: `${BASE}/lower-right-arm.svg`,
  maoD: `${BASE}/hand-circle.svg`,
  pescoco: `${BASE}/neck.svg`,
  cabeca: `${BASE}/head.svg`,
  boca: `${BASE}/mouth.svg`,
  nariz: `${BASE}/nose.svg`,
  orelhaE: `${BASE}/left-ear.svg`,
  orelhaD: `${BASE}/left-ear.svg`,
  cabeloTras: `${BASE}/back-hair.svg`,
  mechaTrasBang1: `${BASE}/back-hair-bang-1.svg`,
  mechaTrasBang2: `${BASE}/back-hair-bang-2.svg`,
  mechaTrasBang3: `${BASE}/bakc-hair-bang-3.svg`,
  mechaTrasCentral: `${BASE}/back-hair-bang-central.svg`,
  cabeloFrontal: `${BASE}/hairs__frontal-hair.svg`,
  franjaD: `${BASE}/hairs__hair-mecha-2.svg`,
  franjaE: `${BASE}/hairs__hair-mecha-3.svg`,
  brancoOlhoE: `${BASE}/eye__lft-eye-white-part.svg`,
  mascaraPupilaE: `${BASE}/eye__pupil-mask.svg`,
  irisOlhoE: `${BASE}/eye__lft-eye-iris.svg`,
  pupilaOlhoE: `${BASE}/eye__lft-eye-pupil.svg`,
  reflexoOlhoE: `${BASE}/eye__lft-eye-iris-reflex.svg`,
  palpebraInfE: `${BASE}/eye__lft-eye-bottom-eye-lid.svg`,
  palpebraSupE: `${BASE}/eye__lft-eye-upper-eye-lid.svg`,
  inicioPalpebraSupE: `${BASE}/eye__upper-eye-lid-start.svg`,
  sombrancelhaE: `${BASE}/eye__sombrancelha.svg`,
  seioE: `${BASE}/body__left-boob.svg`,
  seioD: `${BASE}/body__right-boob.svg`,
  mamilo: `${BASE}/body__right-nipple.svg`,
  umbigo: `${BASE}/belly-button.svg`,
});

/**
 * Girl-2 em construção — peças já no FLA (tronco + cabeça + membros parciais).
 */
export const CAMINHOS_TEX_GIRL2 = Object.freeze({
  torso: `${BASE}/girl-2__torso-upper.svg`,
  torsoCentro: `${BASE}/girl-2__torso-center.svg`,
  torsoBaixo: `${BASE}/girl-2__bottom-torso.svg`,
  pussy: `${BASE}/girl-2__pussy.svg`,
  umbigo: `${BASE}/girl-2__umbigo.svg`,
  pescoco: `${BASE}/girl-2__neck.svg`,
  cabeca: `${BASE}/girl-2__head.svg`,
  seioD: `${BASE}/girl-2__right-breast.svg`,
  seioE: `${BASE}/girl-2__right-breast.svg`,
  bracoSupE: `${BASE}/girl-2__left-upper-arm.svg`,
  bracoInfE: `${BASE}/girl-2__left-lower-arm.svg`,
  bracoSupD: `${BASE}/girl-2__left-upper-arm.svg`,
  bracoInfD: `${BASE}/girl-2__left-lower-arm.svg`,
  maoE: `${BASE}/hand-circle.svg`,
  maoD: `${BASE}/hand-circle.svg`,
  pernaSupD: `${BASE}/girl-2__right-upper-leg.svg`,
  pernaInfD: `${BASE}/girl-2__left-lower-leg.svg`,
  pernaSupE: `${BASE}/girl-2__right-upper-leg.svg`,
  pernaInfE: `${BASE}/girl-2__left-lower-leg.svg`,
});

/** Ainda sem arte própria na girl-2. */
const OCULTAR_GIRL2 = Object.freeze([
  "pelvis",
  "peD",
  "peE",
  "boca",
  "nariz",
  "orelhaE",
  "orelhaD",
  "cabeloTras",
  "mechaTras1",
  "mechaTras2",
  "mechaTras3",
  "mechaTras4",
  "mechaTras5",
  "mechaTras6",
  "mechaTras7",
  "mechaTras8",
  "cabeloFrontal",
  "franjaD",
  "franjaE",
  "olhoE",
  "olhoD",
  "brancoOlhoE",
  "mascaraPupilaE",
  "irisOlhoE",
  "pupilaOlhoE",
  "reflexoOlhoE",
  "palpebraInfE",
  "palpebraSupE",
  "inicioPalpebraSupE",
  "sombrancelhaE",
  "mamiloE",
  "mamiloD",
  "brancoOlhoD",
  "mascaraPupilaD",
  "irisOlhoD",
  "pupilaOlhoD",
  "reflexoOlhoD",
  "palpebraInfD",
  "palpebraSupD",
  "inicioPalpebraSupD",
  "sombrancelhaD",
]);

/**
 * Zera opacidade dos slots ainda sem arte no perfil.
 * @param {import("./params.js").ParamsLaboratorioSeios} params
 * @param {PerfilPersonagem} perfil
 */
export function ocultarNosPersonagem(params, perfil) {
  if (!perfil.ocultarNos.length) return params;
  /** @type {Record<string, unknown>} */
  const out = { ...params };
  for (const chave of perfil.ocultarNos) {
    const no = out[chave];
    if (no && typeof no === "object") {
      out[chave] = { ...no, opacidade: 0 };
    }
  }
  return /** @type {import("./params.js").ParamsLaboratorioSeios} */ (out);
}

/** @type {readonly PerfilPersonagem[]} */
export const PERSONAGENS = Object.freeze([
  {
    id: "girl-1",
    rotulo: "Girl 1",
    dica: "completa · cutout + IK + física",
    completo: true,
    urlLayout: "assets/laboratorio-seios/layout-fla-girl-1.json",
    caminhosTex: CAMINHOS_TEX_GIRL1,
    chavesTex: Object.freeze(Object.keys(CAMINHOS_TEX_GIRL1)),
    ocultarNos: Object.freeze([]),
    layoutKind: "girl1",
  },
  {
    id: "girl-2",
    rotulo: "Girl 2",
    dica: "em construção · tronco + cabeça + membros",
    completo: false,
    urlLayout: "assets/laboratorio-seios/layout-fla-girl-2.json",
    caminhosTex: CAMINHOS_TEX_GIRL2,
    chavesTex: Object.freeze(Object.keys(CAMINHOS_TEX_GIRL2)),
    ocultarNos: OCULTAR_GIRL2,
    layoutKind: "girl2",
  },
]);

/** @type {ReadonlyMap<IdPersonagem, PerfilPersonagem>} */
export const MAPA_PERSONAGENS = new Map(PERSONAGENS.map((p) => [p.id, p]));

/** @param {string} id @returns {PerfilPersonagem} */
export function obterPersonagem(id) {
  return MAPA_PERSONAGENS.get(/** @type {IdPersonagem} */ (id)) || PERSONAGENS[0];
}

export const PERSONAGEM_PADRAO = /** @type {IdPersonagem} */ ("girl-1");
