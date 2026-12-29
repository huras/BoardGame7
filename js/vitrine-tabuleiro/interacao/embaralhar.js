import { PARAMETROS as P } from "../dados/parametros.js";
import { suavizar } from "../nucleo/animador.js";
import { posicaoMundoDaCasa } from "../render/tabuleiro3d.js";

/**
 * Entrada: as peças caem do alto em sequência e assentam com leve retorno.
 * Cada peça fica invisível até o início da própria animação.
 */
export function animarEntrada(tabuleiro, animador) {
  const animacoes = [];
  let ordem = 0;
  for (const peca of tabuleiro.pecas.values()) {
    peca.grupo.visible = false;
    peca.pos.y = P.entradaAlturaInicial;
    const sinal = ordem % 2 === 0 ? 1 : -1;

    animacoes.push(
      animador.iniciar({
        duracao: P.entradaDuracaoMs,
        atraso: ordem * P.entradaAtrasoMs,
        easing: suavizar.saidaComVolta,
        aoInicio: () => {
          peca.grupo.visible = true;
        },
        aoQuadro: (e, t) => {
          peca.pos.y = P.entradaAlturaInicial * (1 - e);
          peca.pos.giro = sinal * 0.35 * (1 - t) ** 2;
        },
      })
    );
    ordem += 1;
  }
  return Promise.all(animacoes);
}

/**
 * Embaralhar: cada peça voa em arco da casa antiga até a nova, inclinando
 * levemente durante o trajeto, com atraso escalonado entre elas.
 */
export function animarEmbaralhamento(tabuleiro, animador, estado) {
  const animacoes = [];
  let ordem = 0;
  for (const peca of tabuleiro.pecas.values()) {
    const origem = { x: peca.pos.x, z: peca.pos.z };
    const destino = posicaoMundoDaCasa(estado.casas[peca.id]);
    if (origem.x === destino.x && origem.z === destino.z) continue;

    const sinal = ordem % 2 === 0 ? 1 : -1;
    animacoes.push(
      animador.iniciar({
        duracao: P.embaralharDuracaoMs,
        atraso: ordem * P.embaralharAtrasoMs,
        easing: suavizar.entradaSaidaCubica,
        aoQuadro: (e, t) => {
          const arco = Math.sin(Math.PI * t);
          peca.pos.x = origem.x + (destino.x - origem.x) * e;
          peca.pos.z = origem.z + (destino.z - origem.z) * e;
          peca.pos.y = arco * P.embaralharArco;
          peca.pos.giro = sinal * arco * P.embaralharGiro;
        },
      }).then(() => {
        peca.pos.x = destino.x;
        peca.pos.z = destino.z;
        peca.pos.y = 0;
        peca.pos.giro = 0;
      })
    );
    ordem += 1;
  }
  return Promise.all(animacoes);
}
