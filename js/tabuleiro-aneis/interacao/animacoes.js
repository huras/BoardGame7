import { PARAMETROS as P } from "../dados/parametros.js";
import { suavizar } from "../../vitrine-tabuleiro/nucleo/animador.js";
import { posicaoMundoDaCasa } from "../nucleo/grade.js";

/** Atraso entre peças que cabe no tempo total, sem passar do atraso padrão. */
function atrasoEscalonado(atrasoPadrao, totalMs, quantidade) {
  return Math.min(atrasoPadrao, totalMs / Math.max(1, quantidade));
}

/**
 * Entrada: as peças caem do alto em sequência, do anel externo para o central,
 * e assentam com leve retorno. Cada peça fica invisível até a própria animação.
 */
export function animarEntrada(tabuleiro, animador) {
  const ordenadas = [...tabuleiro.pecas.values()].sort((a, b) => a.anel - b.anel);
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
        peca.pos.giro = sinal * 0.35 * (1 - t) ** 2;
      },
    });
  });
  return Promise.all(animacoes);
}

/**
 * Embaralhar: cada peça voa em arco da casa antiga até a nova (sempre dentro
 * do próprio anel), inclinando levemente durante o trajeto.
 */
export function animarEmbaralhamento(tabuleiro, animador, estado) {
  const moveis = [...tabuleiro.pecas.values()]
    .map((peca) => ({
      peca,
      origem: { x: peca.pos.x, z: peca.pos.z },
      destino: posicaoMundoDaCasa(estado.casas[peca.id], estado.tamanho),
    }))
    .filter(({ origem, destino }) => origem.x !== destino.x || origem.z !== destino.z);
  const atraso = atrasoEscalonado(P.embaralharAtrasoMs, P.embaralharTotalMs, moveis.length);

  const animacoes = moveis.map(({ peca, origem, destino }, ordem) => {
    const sinal = ordem % 2 === 0 ? 1 : -1;
    return animador
      .iniciar({
        duracao: P.embaralharDuracaoMs,
        atraso: ordem * atraso,
        easing: suavizar.entradaSaidaCubica,
        aoQuadro: (e, t) => {
          const arco = Math.sin(Math.PI * t);
          peca.pos.x = origem.x + (destino.x - origem.x) * e;
          peca.pos.z = origem.z + (destino.z - origem.z) * e;
          peca.pos.y = arco * P.embaralharArco;
          peca.pos.giro = sinal * arco * P.embaralharGiro;
        },
      })
      .then(() => {
        peca.pos.x = destino.x;
        peca.pos.z = destino.z;
        peca.pos.y = 0;
        peca.pos.giro = 0;
      });
  });
  return Promise.all(animacoes);
}
