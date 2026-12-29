import { criarFitasHolograficas } from "./energia-holografica.js";

const CONFIG = {
  capacidade: 48,
  /** Tempo de vida do feixe (s): curto, só o rastro do disparo. */
  vida: 0.11,
  /** Largura da fita (m). O miolo fica fino; o bloom abre o halo, como no anel do totem. */
  largura: 0.085,
  /** O feixe encolhe da boca para o alvo enquanto some (fração do comprimento). */
  recolher: 0.85,
};

/**
 * Feixes instantâneos da metralhadora, da rajada da cauda e do drone: fitas holográficas
 * aditivas, na mesma natureza de luz do anel das estações da caverna.
 * @param {import("three").Scene} cena
 */
export function criarTracadores(cena) {
  return criarFitasHolograficas(cena, {
    nome: "tracadores",
    capacidade: CONFIG.capacidade,
    vida: CONFIG.vida,
    largura: CONFIG.largura,
    recolher: CONFIG.recolher,
    renderOrder: 3,
  });
}
