import { embaralhar } from "../../vitrine-tabuleiro/nucleo/aleatorio.js";

const PASSO_SEMENTE_ANEL = 7919;

function sementeDoAnel(semente, anel) {
  return (semente + anel * PASSO_SEMENTE_ANEL) >>> 0;
}

function sequenciaDeImagens(imagens, quantidade, semente) {
  if (imagens.length === 0) return Array(quantidade).fill(null);

  const sequencia = [];
  for (let ciclo = 0; sequencia.length < quantidade; ciclo += 1) {
    const baralho = embaralhar(imagens, (semente + ciclo) >>> 0);
    const ultima = sequencia[sequencia.length - 1];
    if (baralho.length > 1 && baralho[0] === ultima) {
      [baralho[0], baralho[baralho.length - 1]] = [baralho[baralho.length - 1], baralho[0]];
    }
    sequencia.push(...baralho);
  }
  return sequencia.slice(0, quantidade);
}

/**
 * Estado do tabuleiro-elos: imagem por casa (pontes = null).
 * @param {*} mapa
 * @param {{ aneis: object[], caminho: object }} areas
 * @param {number} semente
 */
export function criarEstado(mapa, areas, semente) {
  /** @type {(object|null)[]} */
  const imagens = new Array(mapa.casas.length).fill(null);

  mapa.casasPorAnel.forEach((ids, anel) => {
    const area = areas.aneis[anel];
    const seq = sequenciaDeImagens(
      area.imagens,
      ids.length,
      sementeDoAnel(semente, anel),
    );
    ids.forEach((id, i) => {
      imagens[id] = seq[i];
    });
  });

  return { semente, imagens, selecionado: null };
}

export function redistribuir(mapa, areas, semente) {
  return criarEstado(mapa, areas, semente);
}

export function limparSelecao(estado) {
  return { ...estado, selecionado: null };
}

export function alternarSelecao(estado, id) {
  return {
    ...estado,
    selecionado: estado.selecionado === id ? null : id,
  };
}
