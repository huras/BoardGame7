import { BLOCOS } from "./layout-prisao.js";

/** Estado compartilhado dos aparelhos de contenção. */
export function criarAparelhosPrisao() {
  const estado = Object.fromEntries(BLOCOS.map((b) => [b.id, "integro"]));
  const ouvintes = [];
  return {
    estado,
    de(bloco) {
      return estado[bloco] ?? "integro";
    },
    sabotado(bloco) {
      return estado[bloco] === "sabotado";
    },
    sabotar(bloco) {
      if (!estado[bloco] || estado[bloco] === "sabotado") return false;
      estado[bloco] = "sabotado";
      for (const f of ouvintes) f(bloco);
      return true;
    },
    ouvir(f) {
      ouvintes.push(f);
    },
  };
}

export const LEITURAS = {
  fogo: { integro: "O₂ 12% · GÁS ARMADO", sabotado: "O₂ 21% · RESFRIAMENTO OFF" },
  eletricidade: { integro: "FARADAY ATERRADA", sabotado: "GAIOLA ISOLADA" },
  forca: { integro: "ESCORAS 400 BAR", sabotado: "PRESSÃO 0 BAR" },
  teleporte: { integro: "CAMPO SINCRONIZADO", sabotado: "CAMPO DESSINCRONIZADO" },
};
