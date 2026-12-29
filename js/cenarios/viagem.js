/**
 * Viagem entre cenários vizinhos (bordas cardinais).
 */
import { idEspaco } from "../dados-cartas.js";
import { lerCoordenadas } from "../peca-jogador.js";

export const DIRECOES_VIAGEM = Object.freeze(["N", "S", "E", "W"]);

export const OPOSTO_DIRECAO = Object.freeze({
  N: "S",
  S: "N",
  E: "W",
  W: "E",
});

export const ROTULO_DIRECAO = Object.freeze({
  N: "Norte",
  S: "Sul",
  E: "Leste",
  W: "Oeste",
});

/**
 * @param {string} posicaoId
 * @param {{ colunas: number, linhas: number, forma?: string }} cenario
 * @returns {Set<string>} direções de borda onde o tile está
 */
export function direcoesDeBordaNoTile(posicaoId, cenario) {
  const coords = lerCoordenadas(posicaoId);
  const set = new Set();
  if (!coords || !cenario) return set;
  const { linha, coluna } = coords;
  const linhas = Math.max(1, Number(cenario.linhas) || 1);
  const colunas = Math.max(1, Number(cenario.colunas) || 1);
  const maxL = linhas - 1;
  const maxC = colunas - 1;

  // Cruz: qualquer tile do braço (além do centro) conta como saída naquela ponta
  if (cenario.forma === "cruz") {
    const midL = Math.floor(linhas / 2);
    const midC = Math.floor(colunas / 2);
    if (coluna === midC && linha < midL) set.add("N");
    if (coluna === midC && linha > midL) set.add("S");
    if (linha === midL && coluna < midC) set.add("W");
    if (linha === midL && coluna > midC) set.add("E");
    return set;
  }

  if (linha === 0) set.add("N");
  if (linha === maxL) set.add("S");
  if (coluna === 0) set.add("W");
  if (coluna === maxC) set.add("E");
  return set;
}

/**
 * Tile de entrada no destino após viajar na direção `direcaoViagem`.
 * Entra pela borda oposta (foi para o Norte → chega pela borda Sul do destino).
 * @param {object} cenarioDestino
 * @param {string} direcaoViagem
 */
export function idEntradaAoViajar(cenarioDestino, direcaoViagem) {
  if (!cenarioDestino) return null;
  const borda = OPOSTO_DIRECAO[direcaoViagem];
  if (!borda) return null;

  const linhas = Math.max(1, Number(cenarioDestino.linhas) || 1);
  const colunas = Math.max(1, Number(cenarioDestino.colunas) || 1);
  const midL = Math.floor(linhas / 2);
  const midC = Math.floor(colunas / 2);

  if (borda === "N") return idEspaco(0, midC);
  if (borda === "S") return idEspaco(linhas - 1, midC);
  if (borda === "W") return idEspaco(midL, 0);
  if (borda === "E") return idEspaco(midL, colunas - 1);
  return null;
}

/**
 * Exits válidos na posição atual (borda + vizinho cadastrado).
 * @param {object} cenario
 * @param {string} posicaoId
 * @param {(id: string) => object | null} [resolverCenario]
 * @returns {Array<{ direcao: string, cenarioId: string, nome: string, rotuloDirecao: string }>}
 */
export function obterExitsDisponiveis(cenario, posicaoId, resolverCenario) {
  const vizinhos = cenario?.vizinhos || {};
  const bordas = direcoesDeBordaNoTile(posicaoId, cenario);
  const exits = [];

  for (const direcao of DIRECOES_VIAGEM) {
    if (!bordas.has(direcao)) continue;
    const cenarioId = vizinhos[direcao];
    if (!cenarioId || cenarioId === cenario?.id) continue;
    const destino = typeof resolverCenario === "function"
      ? resolverCenario(cenarioId)
      : null;
    exits.push({
      direcao,
      cenarioId,
      nome: destino?.nome || cenarioId,
      rotuloDirecao: ROTULO_DIRECAO[direcao] || direcao,
    });
  }

  return exits;
}
