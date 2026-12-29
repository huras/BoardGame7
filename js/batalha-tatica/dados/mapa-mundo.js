import { ID_AREA_CIDADE } from "../aldeia/estado-aldeia.js";
import { estagioFoiConcluido } from "../exploracao/mundo.js";

const TILE_ASSET_BASE = "assets/fire-emblem/cat-womans/board";

/** Tamanho da face da tile no mundo 3D. */
export const TILE_TAMANHO = 2.7;
/** Folga mínima entre tiles (junta o tabuleiro). */
export const TILE_FOLGA = 0.04;

/**
 * @typedef {{
 *   id: string,
 *   tipo: "capitulo" | "aldeia" | "marco",
 *   rotulo: string,
 *   pos: { col: number, row: number },
 *   tileAsset: string,
 *   estagioIndice?: number,
 *   areaId?: string,
 *   requerConcluido?: number,
 *   desbloqueiaComCidade?: boolean,
 * }} NoMapaMundo
 *
 * @typedef {{ a: string, b: string }} ArestaMapaMundo
 */

/**
 * Centro mundial da célula da grade 2×3.
 * @param {number} col
 * @param {number} row
 * @returns {{ x: number, y: number, z: number }}
 */
export function posicaoMundoDaGrade(col, row) {
  const cols = 3;
  const rows = 2;
  const passo = TILE_TAMANHO + TILE_FOLGA;
  const largura = cols * TILE_TAMANHO + (cols - 1) * TILE_FOLGA;
  const profundidade = rows * TILE_TAMANHO + (rows - 1) * TILE_FOLGA;
  return {
    x: col * passo - largura / 2 + TILE_TAMANHO / 2,
    y: 0,
    z: row * passo - profundidade / 2 + TILE_TAMANHO / 2,
  };
}

/**
 * Grade 2×3 em serpentina:
 * [1] [2] [3]
 * [6] [5] [4]
 * @type {NoMapaMundo[]}
 */
export const NOS_MAPA_MUNDO = [
  {
    id: "cap-1",
    tipo: "capitulo",
    rotulo: "1 · Clareira",
    pos: { col: 0, row: 0 },
    tileAsset: `${TILE_ASSET_BASE}/stage-1.jpg`,
    estagioIndice: 1,
    areaId: "estagio-1",
  },
  {
    id: "cap-2",
    tipo: "capitulo",
    rotulo: "2 · Moita",
    pos: { col: 1, row: 0 },
    tileAsset: `${TILE_ASSET_BASE}/stage-2.jpg`,
    estagioIndice: 2,
    areaId: "estagio-2",
    requerConcluido: 1,
  },
  {
    id: "cap-3",
    tipo: "capitulo",
    rotulo: "3 · Emboscada",
    pos: { col: 2, row: 0 },
    tileAsset: `${TILE_ASSET_BASE}/stage-3.jpg`,
    estagioIndice: 3,
    areaId: "estagio-3",
    requerConcluido: 2,
  },
  {
    id: "cap-4",
    tipo: "capitulo",
    rotulo: "4 · Rio",
    pos: { col: 2, row: 1 },
    tileAsset: `${TILE_ASSET_BASE}/stage-4.jpg`,
    estagioIndice: 4,
    areaId: "estagio-4",
    requerConcluido: 3,
  },
  {
    id: "cap-5",
    tipo: "capitulo",
    rotulo: "5 · Paliçada",
    pos: { col: 1, row: 1 },
    tileAsset: `${TILE_ASSET_BASE}/stage-5.jpg`,
    estagioIndice: 5,
    areaId: "estagio-5",
    requerConcluido: 4,
  },
  {
    id: "aldeia",
    tipo: "aldeia",
    rotulo: "Aldeia",
    pos: { col: 0, row: 1 },
    tileAsset: `${TILE_ASSET_BASE}/stage-6.jpg`,
    areaId: ID_AREA_CIDADE,
    desbloqueiaComCidade: true,
    requerConcluido: 5,
  },
];

/** @type {ArestaMapaMundo[]} */
export const ARESTAS_MAPA_MUNDO = [
  { a: "cap-1", b: "cap-2" },
  { a: "cap-2", b: "cap-3" },
  { a: "cap-3", b: "cap-4" },
  { a: "cap-4", b: "cap-5" },
  { a: "cap-5", b: "aldeia" },
];

/**
 * @param {string} id
 * @returns {NoMapaMundo | null}
 */
export function obterNoMapaMundo(id) {
  return NOS_MAPA_MUNDO.find((n) => n.id === id) || null;
}

/**
 * @param {number} indice
 */
export function noIdDoEstagio(indice) {
  const n = NOS_MAPA_MUNDO.find(
    (x) => x.tipo === "capitulo" && x.estagioIndice === indice,
  );
  return n?.id || "cap-1";
}

/**
 * @param {import("../exploracao/mundo.js").ProgressoMundo} progresso
 * @param {NoMapaMundo} no
 */
export function noEstaDesbloqueado(progresso, no) {
  if (!no) return false;
  if (no.desbloqueiaComCidade) {
    return Boolean(progresso?.estadoAldeia?.cidadeDesbloqueada);
  }
  if (no.requerConcluido != null) {
    return estagioFoiConcluido(progresso, no.requerConcluido);
  }
  return true;
}

/**
 * @param {import("../exploracao/mundo.js").ProgressoMundo} progresso
 */
export function nosDisponiveis(progresso) {
  return NOS_MAPA_MUNDO.filter((n) => noEstaDesbloqueado(progresso, n));
}

/**
 * @param {string} id
 */
export function vizinhos(id) {
  const ids = [];
  for (const e of ARESTAS_MAPA_MUNDO) {
    if (e.a === id) ids.push(e.b);
    else if (e.b === id) ids.push(e.a);
  }
  return ids;
}

/**
 * Resolve o que acontece ao confirmar um nó.
 * @param {NoMapaMundo} no
 * @param {import("../exploracao/mundo.js").ProgressoMundo} progresso
 * @returns {{
 *   tipo: "bloqueado" | "batalha" | "exploracao" | "aldeia",
 *   estagioIndice?: number,
 *   areaId?: string,
 *   mensagem?: string,
 * }}
 */
export function resolverDestinoNo(no, progresso) {
  if (!no || !noEstaDesbloqueado(progresso, no)) {
    return { tipo: "bloqueado", mensagem: "Ainda não dá para ir aí." };
  }
  if (no.tipo === "aldeia") {
    return { tipo: "aldeia", areaId: no.areaId || ID_AREA_CIDADE };
  }
  if (no.tipo === "capitulo" && no.estagioIndice != null) {
    if (estagioFoiConcluido(progresso, no.estagioIndice)) {
      return {
        tipo: "exploracao",
        areaId: no.areaId || `estagio-${no.estagioIndice}`,
        estagioIndice: no.estagioIndice,
      };
    }
    return {
      tipo: "batalha",
      estagioIndice: no.estagioIndice,
      areaId: no.areaId,
    };
  }
  if (no.areaId) {
    return { tipo: "exploracao", areaId: no.areaId };
  }
  return { tipo: "bloqueado", mensagem: "Destino inválido." };
}

/**
 * Estado persistido do mapa mundial.
 * @returns {{ noAtualId: string, presenter: "3d" }}
 */
export function criarEstadoMapaMundoVazio() {
  return {
    noAtualId: "cap-1",
    presenter: "3d",
  };
}

/**
 * @param {object | null | undefined} bruto
 */
export function restaurarEstadoMapaMundo(bruto) {
  const base = criarEstadoMapaMundoVazio();
  if (!bruto || typeof bruto !== "object") return base;
  const noAtualId =
    typeof bruto.noAtualId === "string" && obterNoMapaMundo(bruto.noAtualId)
      ? bruto.noAtualId
      : base.noAtualId;
  return { noAtualId, presenter: "3d" };
}
