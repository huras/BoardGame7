import { embaralhar } from "./aleatorio.js";
import { CASAS_OCUPADAS } from "./grade.js";

/**
 * Estado imutável do tabuleiro.
 * `casas` mapeia id do cenário -> índice da casa (0..8, nunca a central).
 */
export function criarEstado(cenarios, semente) {
  return distribuir({ cenarios, semente: 0, casas: {}, selecionado: null }, semente);
}

function montarCasas(cenarios, semente) {
  const sorteados = embaralhar(cenarios, semente);
  const casas = {};
  sorteados.forEach((cenario, posicao) => {
    casas[cenario.id] = CASAS_OCUPADAS[posicao];
  });
  return casas;
}

function mesmaDistribuicao(a, b) {
  return Object.keys(a).every((id) => a[id] === b[id]);
}

/** Sorteia uma nova distribuição. A seleção é limpa. */
export function distribuir(estado, semente) {
  return {
    ...estado,
    semente,
    casas: montarCasas(estado.cenarios, semente),
    selecionado: null,
  };
}

/**
 * Sorteia a partir da semente informada, avançando-a até a distribuição
 * ser diferente da atual (evita um "embaralhar" sem efeito visível).
 */
export function redistribuir(estado, semente) {
  let tentativa = semente >>> 0;
  let proximo = distribuir(estado, tentativa);
  for (let i = 0; i < 8 && mesmaDistribuicao(proximo.casas, estado.casas); i += 1) {
    tentativa = (tentativa + 1) >>> 0;
    proximo = distribuir(estado, tentativa);
  }
  return proximo;
}

/** Alterna a seleção de uma peça (selecionar de novo a mesma limpa). */
export function alternarSelecao(estado, id) {
  return { ...estado, selecionado: estado.selecionado === id ? null : id };
}

export function limparSelecao(estado) {
  return estado.selecionado === null ? estado : { ...estado, selecionado: null };
}
