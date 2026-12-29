/**
 * Espiral quadrada Ulam: centro (0,0), depois E → S → W → N com pernas 1,1,2,2,…
 */

import { PARAMETROS as P } from "../dados/parametros.js";

const DIR = Object.freeze([
  [1, 0], // leste
  [0, 1], // sul
  [-1, 0], // oeste
  [0, -1], // norte
]);

/**
 * Coordenada de grade da i-ésima casa (0 = centro).
 * @param {number} indice
 * @returns {{ x: number, z: number }}
 */
export function posicaoDaCasa(indice) {
  if (indice <= 0) return { x: 0, z: 0 };

  let x = 0;
  let z = 0;
  let dir = 0;
  let passoRestante = 1;
  let comprimentoPerna = 1;
  let repeticoesNoComprimento = 0;

  for (let i = 1; i <= indice; i += 1) {
    const [dx, dz] = DIR[dir];
    x += dx;
    z += dz;
    passoRestante -= 1;
    if (passoRestante === 0) {
      dir = (dir + 1) % 4;
      repeticoesNoComprimento += 1;
      if (repeticoesNoComprimento === 2) {
        repeticoesNoComprimento = 0;
        comprimentoPerna += 1;
      }
      passoRestante = comprimentoPerna;
    }
  }
  return { x, z };
}

/**
 * Anel visual da casa i (0 = centro; cresce a cada volta completa).
 * @param {number} indice
 */
export function anelDaCasa(indice) {
  if (indice <= 0) return 0;
  const { x, z } = posicaoDaCasa(indice);
  return Math.max(Math.abs(x), Math.abs(z));
}

/**
 * @param {number} quantidade
 */
export function limitarQuantidade(quantidade) {
  const n = Number.isFinite(quantidade) ? Math.round(quantidade) : P.casasInicial;
  return Math.min(P.casasMaximo, Math.max(P.casasMinimo, n));
}

/**
 * @param {number} quantidade
 */
export function construirMapa(quantidade) {
  const n = limitarQuantidade(quantidade);
  /** @type {object[]} */
  const casas = [];
  let raio = 0;

  for (let i = 0; i < n; i += 1) {
    const { x, z } = posicaoDaCasa(i);
    const anel = anelDaCasa(i);
    raio = Math.max(raio, anel);
    casas.push(
      Object.freeze({
        id: i,
        indice: i,
        x,
        z,
        anel,
        // Centro da espiral fica na origem — +/- não desloca as casas existentes
        mundo: Object.freeze({ x, z }),
      }),
    );
  }

  /** @type {number[][]} */
  const vizinhos = casas.map((_, i) => {
    /** @type {number[]} */
    const lista = [];
    if (i > 0) lista.push(i - 1);
    if (i < n - 1) lista.push(i + 1);
    return Object.freeze(lista);
  });

  const extensao = raio * 2 + 1;

  return Object.freeze({
    quantidade: n,
    casas: Object.freeze(casas),
    vizinhos: Object.freeze(vizinhos),
    extensao,
    raio,
    idInicial: 0,
    idPonta: n - 1,
  });
}

/**
 * @param {*} mapa
 * @param {number} id
 */
export function posicaoMundoDaCasa(mapa, id) {
  return mapa.casas[id].mundo;
}

/**
 * Vizinho no caminho (±1 no índice). Fora do caminho = permanece.
 * @param {*} mapa
 * @param {number} id
 * @param {number} deltaIndice
 */
export function vizinhaNoCaminho(mapa, id, deltaIndice) {
  const alvo = id + deltaIndice;
  if (alvo < 0 || alvo >= mapa.quantidade) return id;
  return alvo;
}
