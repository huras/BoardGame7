import { embaralhar } from "../../vitrine-tabuleiro/nucleo/aleatorio.js";
import { casasPorAnel } from "./grade.js";

const PASSO_SEMENTE_ANEL = 7919;

function sementeDoAnel(semente, anel) {
  return (semente + anel * PASSO_SEMENTE_ANEL) >>> 0;
}

/**
 * Sequência de imagens para `quantidade` casas: baralhos embaralhados em
 * sequência, sem repetir a mesma imagem na emenda entre dois baralhos.
 * Sem imagens (área provisória) devolve nulos.
 */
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
 * Estado imutável do tabuleiro.
 * `pecas` guarda a identidade de cada peça (anel e imagem); `casas` mapeia
 * id da peça -> índice da casa. Peças só trocam de casa dentro do próprio anel.
 */
export function criarEstado(tamanho, semente, areas) {
  const casas = {};
  const pecas = [];

  casasPorAnel(tamanho).forEach((casasDoAnel, anel) => {
    const area = areas[anel];
    const imagens = sequenciaDeImagens(
      area.imagens,
      casasDoAnel.length,
      sementeDoAnel(semente, anel)
    );
    casasDoAnel.forEach((casa, indice) => {
      const id = `peca-${anel}-${indice}`;
      pecas.push({ id, anel, areaId: area.id, imagem: imagens[indice] });
      casas[id] = casa;
    });
  });

  return { tamanho, semente, pecas, casas, selecionado: null };
}

function embaralharCasas(estado, semente) {
  const casas = {};
  casasPorAnel(estado.tamanho).forEach((casasDoAnel, anel) => {
    const sorteadas = embaralhar(casasDoAnel, sementeDoAnel(semente, anel));
    estado.pecas
      .filter((peca) => peca.anel === anel)
      .forEach((peca, indice) => {
        casas[peca.id] = sorteadas[indice];
      });
  });
  return casas;
}

function mesmaDistribuicao(a, b) {
  return Object.keys(a).every((id) => a[id] === b[id]);
}

/**
 * Troca as peças de lugar dentro de cada anel, avançando a semente até a
 * distribuição ser diferente da atual (evita um "embaralhar" sem efeito visível).
 * Um anel de uma casa só nunca muda; os demais mudam.
 */
export function redistribuir(estado, semente) {
  let tentativa = semente >>> 0;
  let casas = embaralharCasas(estado, tentativa);
  for (let i = 0; i < 8 && mesmaDistribuicao(casas, estado.casas); i += 1) {
    tentativa = (tentativa + 1) >>> 0;
    casas = embaralharCasas(estado, tentativa);
  }
  return { ...estado, semente: tentativa, casas, selecionado: null };
}

/** Mapa casa -> id da peça que a ocupa. */
export function pecaPorCasa(estado) {
  return new Map(Object.entries(estado.casas).map(([id, casa]) => [casa, id]));
}

/** Alterna a seleção de uma peça (selecionar de novo a mesma limpa). */
export function alternarSelecao(estado, id) {
  return { ...estado, selecionado: estado.selecionado === id ? null : id };
}

export function limparSelecao(estado) {
  return estado.selecionado === null ? estado : { ...estado, selecionado: null };
}
