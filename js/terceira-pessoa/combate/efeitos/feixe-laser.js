import { criarFitasHolograficas } from "./energia-holografica.js";

const CONFIG = {
  capacidade: 3,
  /** Vida do feixe (s): violento e breve. */
  vida: 0.16,
  /** Largura da fita (m): mais larga que o traçador, o bloom faz o halo. */
  largura: 0.16,
  /** Começo estourado: os primeiros instantes engrossam este tanto. */
  estouro: { duracao: 0.035, escala: 2.2 },
};

/**
 * Feixes do laser do braço e da carga da cauda: a mesma fita holográfica dos traçadores,
 * mais larga e com um estouro curto no disparo.
 * @param {import("three").Scene} cena
 */
export function criarFeixesLaser(cena) {
  return criarFitasHolograficas(cena, {
    nome: "feixes-laser",
    capacidade: CONFIG.capacidade,
    vida: CONFIG.vida,
    largura: CONFIG.largura,
    estouro: CONFIG.estouro,
    renderOrder: 4,
  });
}
