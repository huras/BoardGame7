import { CLASSES } from "../dados/unidades.js";
import { testarChance } from "../rng.js";

/** @typedef {{ fixo: number, chance: number }} TaxaCrescimento */

export const ATRIBUTOS_CRESCIMENTO = Object.freeze([
  "hpMax",
  "atk",
  "def",
  "spd",
]);

const CRESCIMENTOS_PADRAO = Object.freeze({
  hpMax: { fixo: 1, chance: 40 },
  atk: { fixo: 0, chance: 45 },
  def: { fixo: 0, chance: 25 },
  spd: { fixo: 0, chance: 25 },
});

/**
 * Aceita formato novo `{ fixo, chance }` ou legado `number` (sempre +N).
 * @param {TaxaCrescimento | number | undefined} bruto
 * @param {TaxaCrescimento} padrao
 * @returns {TaxaCrescimento}
 */
export function normalizarTaxa(bruto, padrao) {
  if (bruto && typeof bruto === "object") {
    return {
      fixo: Math.max(0, bruto.fixo | 0),
      chance: Math.min(100, Math.max(0, bruto.chance | 0)),
    };
  }
  if (typeof bruto === "number") {
    // Legado: inteiro virava ganho fixo
    return { fixo: Math.max(0, bruto | 0), chance: 0 };
  }
  return { fixo: padrao.fixo, chance: padrao.chance };
}

/**
 * @param {object} unidade
 * @returns {Record<string, TaxaCrescimento>}
 */
export function obterTaxasCrescimento(unidade) {
  const daClasse = CLASSES[unidade?.classe]?.crescimentos || {};
  /** @type {Record<string, TaxaCrescimento>} */
  const taxas = {};
  for (const atr of ATRIBUTOS_CRESCIMENTO) {
    taxas[atr] = normalizarTaxa(daClasse[atr], CRESCIMENTOS_PADRAO[atr]);
  }
  return taxas;
}

/**
 * Só o piso (sem rolls) — debug / simulação.
 * @param {object} unidade
 * @returns {{ hpMax: number, atk: number, def: number, spd: number }}
 */
export function ganhosPiso(unidade) {
  const taxas = obterTaxasCrescimento(unidade);
  return {
    hpMax: taxas.hpMax.fixo,
    atk: taxas.atk.fixo,
    def: taxas.def.fixo,
    spd: taxas.spd.fixo,
  };
}

/**
 * @param {object} unidade
 * @param {() => number} rng
 * @returns {{
 *   ganhos: { hpMax: number, atk: number, def: number, spd: number },
 *   detalhe: Record<string, { fixo: number, bonus: number, total: number, chance: number }>,
 * }}
 */
export function rolarGanhosNivel(unidade, rng) {
  const taxas = obterTaxasCrescimento(unidade);
  /** @type {Record<string, { fixo: number, bonus: number, total: number, chance: number }>} */
  const detalhe = {};
  /** @type {{ hpMax: number, atk: number, def: number, spd: number }} */
  const ganhos = { hpMax: 0, atk: 0, def: 0, spd: 0 };

  for (const atr of ATRIBUTOS_CRESCIMENTO) {
    const taxa = taxas[atr];
    const bonus = taxa.chance > 0 && testarChance(rng, taxa.chance) ? 1 : 0;
    const total = taxa.fixo + bonus;
    detalhe[atr] = {
      fixo: taxa.fixo,
      bonus,
      total,
      chance: taxa.chance,
    };
    ganhos[atr] = total;
  }

  return { ganhos, detalhe };
}
