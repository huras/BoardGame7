import { CAPACIDADE_TILE, custoEspacoDoCatalogo } from "../dados-cartas.js";
import { distanciaManhattan } from "../peca-jogador.js";
import {
  AURAS_DROP,
  IDS_AURA_DROP,
  obterTabelaDrop,
  raioDaAura,
} from "./definicoes-drops.js";

/**
 * @typedef {{ espacoId: string, cartaId: string }} AuraNoBoard
 * @typedef {{
 *   cartaId: string,
 *   rotulo: string,
 *   chanceEm: number,
 *   peso: number,
 *   chance: number,
 * }} ChanceDrop
 */

/**
 * Cada aura usa o próprio raio; `raio` força um alcance único para todas.
 * @param {string} tileId
 * @param {AuraNoBoard[]} auras
 * @param {number} [raio]
 */
export function aurasNoRaio(tileId, auras, raio) {
  return (auras || []).filter((a) => {
    if (!a?.espacoId) return false;
    const alcance = Number.isFinite(raio) ? raio : raioDaAura(a.cartaId);
    return distanciaManhattan(tileId, a.espacoId) <= alcance;
  });
}

/**
 * @param {string} tileId
 * @param {{
 *   cenario: object,
 *   auras: AuraNoBoard[],
 *   espacoLivre?: number,
 * }} ctx
 * @returns {ChanceDrop[]}
 */
export function chancesNoTile(tileId, ctx) {
  const tabela = obterTabelaDrop(ctx?.cenario);
  if (!tabela?.length) return [];

  const espacoLivre = Number.isFinite(ctx?.espacoLivre)
    ? Number(ctx.espacoLivre)
    : CAPACIDADE_TILE;
  if (espacoLivre <= 0) return [];

  const proximas = aurasNoRaio(tileId, ctx.auras || []);
  /** @type {Record<string, number>} */
  const mult = {};
  /** @type {Set<string>} */
  const zerados = new Set();

  for (const entrada of tabela) {
    mult[entrada.cartaId] = 1;
  }

  for (const aura of proximas) {
    const def = AURAS_DROP[aura.cartaId];
    if (!def) continue;
    for (const [cartaId, fator] of Object.entries(def.multiplicadores || {})) {
      if (mult[cartaId] == null) mult[cartaId] = 1;
      mult[cartaId] *= Number(fator) || 1;
    }
    for (const id of def.zerar || []) {
      zerados.add(id);
    }
  }

  /** @type {ChanceDrop[]} */
  const pesos = [];
  let somaPesos = 0;

  for (const entrada of tabela) {
    const naoCabe = custoEspacoDoCatalogo(entrada.cartaId) > espacoLivre;
    const exigeAura = entrada.exigeAura;
    const semAuraExigida =
      Boolean(exigeAura) &&
      !proximas.some((aura) => aura.cartaId === exigeAura);
    if (naoCabe || zerados.has(entrada.cartaId) || semAuraExigida) {
      pesos.push({
        cartaId: entrada.cartaId,
        rotulo: entrada.rotulo || entrada.cartaId,
        chanceEm: entrada.chanceEm,
        peso: 0,
        chance: 0,
      });
      continue;
    }
    const chanceEm = Math.max(1, Number(entrada.chanceEm) || 1);
    const peso = (1 / chanceEm) * (mult[entrada.cartaId] ?? 1);
    somaPesos += peso;
    pesos.push({
      cartaId: entrada.cartaId,
      rotulo: entrada.rotulo || entrada.cartaId,
      chanceEm,
      peso,
      chance: 0,
    });
  }

  // Sem peso de "nada": tile vazio sempre sorteia uma carta da tabela.
  const denominador = somaPesos > 0 ? somaPesos : 1;
  for (const item of pesos) {
    item.chance = item.peso / denominador;
  }

  return pesos;
}

/**
 * Sempre retorna uma carta enquanto houver espaço livre e tabela ativa.
 * @param {string} tileId
 * @param {{
 *   cenario: object,
 *   auras: AuraNoBoard[],
 *   espacoLivre?: number,
 *   rng?: () => number,
 * }} ctx
 * @returns {string | null} cartaId ou null (sem espaço / sem tabela)
 */
export function rolarDrop(tileId, ctx) {
  const chances = chancesNoTile(tileId, ctx);
  const elegiveis = chances.filter((item) => item.peso > 0);
  if (!elegiveis.length) return null;

  const rng = typeof ctx?.rng === "function" ? ctx.rng : Math.random;
  const roll = Math.max(0, Math.min(0.999999999, Number(rng()) || 0));
  let acumulado = 0;

  for (const item of elegiveis) {
    acumulado += item.chance;
    if (roll < acumulado) return item.cartaId;
  }

  return elegiveis[elegiveis.length - 1].cartaId;
}

/**
 * @param {Array<{ espacoId: string, carta: { cartaId?: string, id?: string } | null }>} cartasNoBoard
 * @returns {AuraNoBoard[]}
 */
export function coletarAurasDoBoard(cartasNoBoard) {
  const auras = [];
  for (const entrada of cartasNoBoard || []) {
    const cartaId = String(
      entrada?.carta?.cartaId || entrada?.carta?.id || ""
    );
    if (!IDS_AURA_DROP.includes(cartaId)) continue;
    if (!entrada.espacoId) continue;
    auras.push({ espacoId: entrada.espacoId, cartaId });
  }
  return auras;
}

export function formatarChancePct(chance) {
  const pct = Math.max(0, Number(chance) || 0) * 100;
  if (pct <= 0) return "0%";
  if (pct < 0.1) return `${pct.toFixed(2)}%`;
  if (pct < 10) return `${pct.toFixed(1)}%`;
  return `${pct.toFixed(1)}%`;
}
