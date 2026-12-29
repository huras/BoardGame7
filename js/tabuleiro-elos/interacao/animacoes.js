import { PARAMETROS as P } from "../dados/parametros.js";
import { suavizar } from "../../vitrine-tabuleiro/nucleo/animador.js";

function atrasoEscalonado(atrasoPadrao, totalMs, quantidade) {
  return Math.min(atrasoPadrao, totalMs / Math.max(1, quantidade));
}

/**
 * Entrada: anéis caem do centro para fora; pontes por último.
 * @param {*} tabuleiro
 * @param {*} animador
 */
export function animarEntrada(tabuleiro, animador) {
  const ordenadas = [...tabuleiro.pecas.values()].sort((a, b) => {
    if (a.ordemEntrada !== b.ordemEntrada) return a.ordemEntrada - b.ordemEntrada;
    return a.id - b.id;
  });
  const atraso = atrasoEscalonado(P.entradaAtrasoMs, P.entradaTotalMs, ordenadas.length);

  const animacoes = ordenadas.map((peca, ordem) => {
    peca.grupo.visible = false;
    peca.pos.y = P.entradaAlturaInicial;
    const sinal = ordem % 2 === 0 ? 1 : -1;

    return animador.iniciar({
      duracao: P.entradaDuracaoMs,
      atraso: ordem * atraso,
      easing: suavizar.saidaComVolta,
      aoInicio: () => {
        peca.grupo.visible = true;
      },
      aoQuadro: (e, t) => {
        peca.pos.y = P.entradaAlturaInicial * (1 - e);
        peca.pos.giro = sinal * 0.28 * (1 - t) ** 2;
      },
    });
  });
  return Promise.all(animacoes);
}
