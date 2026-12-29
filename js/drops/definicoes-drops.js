/** Tabelas e auras de drop — dados puros. */

/** Raio usado quando a aura não define um próprio. */
export const RAIO_AURA_DROPS = 3;

/** @typedef {{ cartaId: string, chanceEm: number, rotulo?: string, exigeAura?: string }} EntradaDrop */

/** @type {Record<string, EntradaDrop[]>} */
export const TABELAS_DROP = Object.freeze({
  savana: Object.freeze([
    Object.freeze({ cartaId: "gazelles", chanceEm: 100, rotulo: "Gazelles" }),
    Object.freeze({ cartaId: "wild-boar", chanceEm: 100, rotulo: "Wild Boar" }),
    Object.freeze({ cartaId: "lioness", chanceEm: 200, rotulo: "Lioness" }),
    Object.freeze({
      cartaId: "lion",
      chanceEm: 100,
      rotulo: "Lion",
      exigeAura: "lion-pride",
    }),
    Object.freeze({
      cartaId: "gazelle-herd",
      chanceEm: 64,
      rotulo: "Gazelle Herd",
    }),
    Object.freeze({
      cartaId: "lion-pride",
      chanceEm: 128,
      rotulo: "Lion Pride",
    }),
  ]),
});

/**
 * Auras emitidas por cartas locais no board.
 * raio: distância Manhattan alcançada (padrão RAIO_AURA_DROPS).
 * multiplicadores: produto por aura no raio.
 * zerar: cartaIds com peso forçado a 0.
 */
export const AURAS_DROP = Object.freeze({
  "gazelle-herd": Object.freeze({
    raio: 1,
    multiplicadores: Object.freeze({
      gazelles: 5,
      lioness: 2,
      "lion-pride": 2,
    }),
  }),
  "lion-pride": Object.freeze({
    raio: 1,
    multiplicadores: Object.freeze({
      lioness: 3,
      lion: 2,
    }),
    zerar: Object.freeze(["lion-pride"]),
  }),
});

export const IDS_AURA_DROP = Object.freeze(Object.keys(AURAS_DROP));

/** Alcance da aura de uma carta, em distância Manhattan. */
export function raioDaAura(cartaId) {
  const raio = AURAS_DROP[cartaId]?.raio;
  return Number.isFinite(raio) ? Math.max(0, raio) : RAIO_AURA_DROPS;
}

export function obterTabelaDrop(cenario) {
  const id = cenario?.drops?.tabelaId || cenario?.drops?.tabela || null;
  if (id && TABELAS_DROP[id]) return TABELAS_DROP[id];
  if (cenario?.drops?.tabelaId === null) return null;
  // Cenários de savana com wildlife dinâmico
  if (cenario?.id === "twilight-savannah-calm") {
    return TABELAS_DROP.savana;
  }
  return null;
}
