/**
 * Catálogo completo da vegetação de batalha-tática.
 * Fonte única de verdade da UI do browser.
 */

import {
  TILE_ACACIA,
  TILE_ARBUSTO,
  TILE_BAOBAB,
  TILE_ESPINHEIRO,
  TILE_FOLHA_DENSA,
  TILE_FOLHA_LARGA,
  TILE_FOLHA_RALA,
  TILE_GRAMA,
  TILE_GRAMA_SECA,
  TILE_PALMADA,
  TILE_PALMEIRA,
  TILE_SAMAMBAIA,
} from "../batalha-tatica/render/render-3d/vegetacao/atlas-vegetacao.js";

/** @typedef {"arquetipo" | "atlas" | "grama" | "galeria"} CategoriaVegetacao */
/** @typedef {"selva" | "savana" | "comum"} BiomaVegetacao */

/**
 * @typedef {object} ItemCatalogo
 * @property {string} id
 * @property {CategoriaVegetacao} categoria
 * @property {BiomaVegetacao} bioma
 * @property {string} nome
 * @property {string} subtitulo
 * @property {string} descricao
 * @property {string[]} tags
 * @property {number} [tipo] índice no conjunto do bioma
 * @property {"selva" | "savana"} [conjunto]
 * @property {number} [tile] índice do atlas
 * @property {"casca"} [textura]
 * @property {"laminas" | "cards" | "misto" | "seca"} [modoGrama]
 */

/** @type {ItemCatalogo[]} */
export const CATALOGO_VEGETACAO = Object.freeze([
  // —— Selva ——
  {
    id: "arq-0",
    categoria: "arquetipo",
    bioma: "selva",
    conjunto: "selva",
    nome: "Árvore grande",
    subtitulo: "selva · tipo 0 · seed 11",
    descricao:
      "Copa volumosa de selva. Preset nature escalado (M=0.11) com 5 galhos e muitos tip cards.",
    tags: ["copa", "tronco", "selva"],
    tipo: 0,
  },
  {
    id: "arq-1",
    categoria: "arquetipo",
    bioma: "selva",
    conjunto: "selva",
    nome: "Árvore média",
    subtitulo: "selva · tipo 1 · seed 23",
    descricao: "Nuvem larga — arquétipo mais comum no sorteio (peso ~0.36).",
    tags: ["copa", "comum", "selva"],
    tipo: 1,
  },
  {
    id: "arq-2",
    categoria: "arquetipo",
    bioma: "selva",
    conjunto: "selva",
    nome: "Árvore alta",
    subtitulo: "selva · tipo 2 · seed 37",
    descricao: "Esguia com tufo no topo; casca variante bark=1 e folhas ralas.",
    tags: ["alta", "esguia", "selva"],
    tipo: 2,
  },
  {
    id: "arq-3",
    categoria: "arquetipo",
    bioma: "selva",
    conjunto: "selva",
    nome: "Palmeira",
    subtitulo: "selva · tipo 3 · seed 41",
    descricao: "Rara no sorteio (~4%). Tronco alongado + frondes de palmeira.",
    tags: ["palmeira", "rara", "selva"],
    tipo: 3,
  },
  {
    id: "arq-4",
    categoria: "arquetipo",
    bioma: "selva",
    conjunto: "selva",
    nome: "Arvoreta",
    subtitulo: "selva · tipo 4 · seed 53",
    descricao: "Copa baixa e volumosa; reforçada na borda da mata.",
    tags: ["baixa", "borda", "selva"],
    tipo: 4,
  },
  {
    id: "arq-5",
    categoria: "arquetipo",
    bioma: "selva",
    conjunto: "selva",
    nome: "Arbusto / moita",
    subtitulo: "selva · tipo 5 · TIPO_ARBUSTO",
    descricao:
      "Só via tiles de moita (esconderijo). Não entra no sortearTipoSelva.",
    tags: ["moita", "esconderijo", "selva"],
    tipo: 5,
  },

  // —— Savana ——
  {
    id: "sav-0",
    categoria: "arquetipo",
    bioma: "savana",
    conjunto: "savana",
    nome: "Acácia grande",
    subtitulo: "savana · tipo 0 · seed 71",
    descricao:
      "Guarda-chuva clássico: tronco fino, galhos horizontais, copa achatada oliva/ocre.",
    tags: ["acacia", "guarda-chuva", "savana"],
    tipo: 0,
  },
  {
    id: "sav-1",
    categoria: "arquetipo",
    bioma: "savana",
    conjunto: "savana",
    nome: "Acácia média",
    subtitulo: "savana · tipo 1 · seed 83",
    descricao: "Mesma silhueta em escala menor — comum no sorteio de savana.",
    tags: ["acacia", "comum", "savana"],
    tipo: 1,
  },
  {
    id: "sav-2",
    categoria: "arquetipo",
    bioma: "savana",
    conjunto: "savana",
    nome: "Baobá",
    subtitulo: "savana · tipo 2 · seed 97",
    descricao: "Tronco em barril, galhos curtos no topo, folhagem rala. Raro.",
    tags: ["baoba", "rara", "savana"],
    tipo: 2,
  },
  {
    id: "sav-3",
    categoria: "arquetipo",
    bioma: "savana",
    conjunto: "savana",
    nome: "Árvore seca",
    subtitulo: "savana · tipo 3 · seed 101",
    descricao: "Esguia com copa dourada/rala — borda e áreas abertas.",
    tags: ["seca", "esguia", "savana"],
    tipo: 3,
  },
  {
    id: "sav-4",
    categoria: "arquetipo",
    bioma: "savana",
    conjunto: "savana",
    nome: "Arbusto seco",
    subtitulo: "savana · tipo 4 · TIPO_ARBUSTO_SECO",
    descricao: "Espinheiro / scrub — moitas de savana.",
    tags: ["arbusto", "espinheiro", "savana"],
    tipo: 4,
  },
  {
    id: "sav-5",
    categoria: "arquetipo",
    bioma: "savana",
    conjunto: "savana",
    nome: "Touceira baixa",
    subtitulo: "savana · tipo 5",
    descricao: "Scrub baixo com capim seco misturado na folhagem.",
    tags: ["touceira", "capim", "savana"],
    tipo: 5,
  },

  // —— Atlas ——
  {
    id: "tile-folha-larga",
    categoria: "atlas",
    bioma: "selva",
    nome: "Folha larga",
    subtitulo: `tile ${TILE_FOLHA_LARGA}`,
    descricao: "Cluster de ramos com folhas largas — copas volumosas.",
    tags: ["atlas", "folha", "selva"],
    tile: TILE_FOLHA_LARGA,
  },
  {
    id: "tile-folha-densa",
    categoria: "atlas",
    bioma: "selva",
    nome: "Folha densa",
    subtitulo: `tile ${TILE_FOLHA_DENSA}`,
    descricao: "Folhagem mais escura e densa (alias legado TILE_FOLHAGEM).",
    tags: ["atlas", "folha", "selva"],
    tile: TILE_FOLHA_DENSA,
  },
  {
    id: "tile-palmeira",
    categoria: "atlas",
    bioma: "selva",
    nome: "Folha de palmeira",
    subtitulo: `tile ${TILE_PALMEIRA}`,
    descricao: "Frondes alongadas para a palmeira procedural.",
    tags: ["atlas", "palmeira", "selva"],
    tile: TILE_PALMEIRA,
  },
  {
    id: "tile-samambaia",
    categoria: "atlas",
    bioma: "selva",
    nome: "Samambaia",
    subtitulo: `tile ${TILE_SAMAMBAIA}`,
    descricao: "Fronde pinada; disponível no atlas (uso futuro / detalhe).",
    tags: ["atlas", "samambaia", "selva"],
    tile: TILE_SAMAMBAIA,
  },
  {
    id: "tile-palmada",
    categoria: "atlas",
    bioma: "selva",
    nome: "Roseta palmada",
    subtitulo: `tile ${TILE_PALMADA}`,
    descricao: "Rosetas de folhas palmadas em camadas.",
    tags: ["atlas", "folha", "selva"],
    tile: TILE_PALMADA,
  },
  {
    id: "tile-grama",
    categoria: "atlas",
    bioma: "selva",
    nome: "Touceira de capim",
    subtitulo: `tile ${TILE_GRAMA}`,
    descricao: "Atlas da grama usada nos cards billboard de longe.",
    tags: ["atlas", "grama", "selva"],
    tile: TILE_GRAMA,
  },
  {
    id: "tile-folha-rala",
    categoria: "atlas",
    bioma: "selva",
    nome: "Folhagem rala",
    subtitulo: `tile ${TILE_FOLHA_RALA}`,
    descricao: "Copa alta / clara (alias legado TILE_FOLHAGEM_RALA).",
    tags: ["atlas", "folha", "selva"],
    tile: TILE_FOLHA_RALA,
  },
  {
    id: "tile-arbusto",
    categoria: "atlas",
    bioma: "selva",
    nome: "Arbusto (atlas)",
    subtitulo: `tile ${TILE_ARBUSTO}`,
    descricao: "Folhas baixas densas para moitas.",
    tags: ["atlas", "moita", "selva"],
    tile: TILE_ARBUSTO,
  },
  {
    id: "tile-acacia",
    categoria: "atlas",
    bioma: "savana",
    nome: "Copa de acácia",
    subtitulo: `tile ${TILE_ACACIA}`,
    descricao: "Silhueta achatada oliva/ocre para o guarda-chuva.",
    tags: ["atlas", "acacia", "savana"],
    tile: TILE_ACACIA,
  },
  {
    id: "tile-grama-seca",
    categoria: "atlas",
    bioma: "savana",
    nome: "Capim seco",
    subtitulo: `tile ${TILE_GRAMA_SECA}`,
    descricao: "Lâminas douradas de savana para cards e scrub.",
    tags: ["atlas", "grama", "savana"],
    tile: TILE_GRAMA_SECA,
  },
  {
    id: "tile-espinheiro",
    categoria: "atlas",
    bioma: "savana",
    nome: "Espinheiro",
    subtitulo: `tile ${TILE_ESPINHEIRO}`,
    descricao: "Scrub ralo com galhos secos.",
    tags: ["atlas", "espinheiro", "savana"],
    tile: TILE_ESPINHEIRO,
  },
  {
    id: "tile-baobab",
    categoria: "atlas",
    bioma: "savana",
    nome: "Folhagem de baobá",
    subtitulo: `tile ${TILE_BAOBAB}`,
    descricao: "Bolsas claras e folhas miúdas em pó/verde seco.",
    tags: ["atlas", "baoba", "savana"],
    tile: TILE_BAOBAB,
  },
  {
    id: "tex-casca",
    categoria: "atlas",
    bioma: "comum",
    nome: "Casca procedural",
    subtitulo: "128×128 nearest",
    descricao:
      "Sulcos verticais + manchas; MeshLambert nas árvores (não é tile do atlas).",
    tags: ["casca", "textura"],
    textura: "casca",
  },

  // —— Grama ——
  {
    id: "grama-laminas",
    categoria: "grama",
    bioma: "selva",
    nome: "Lâminas (perto)",
    subtitulo: "shader VERT/FRAG_LAMINA",
    descricao:
      "Faixas verticais com vento. Densidade alta no anel jogável (dist ≤ 2.5).",
    tags: ["grama", "shader", "perto"],
    modoGrama: "laminas",
  },
  {
    id: "grama-cards",
    categoria: "grama",
    bioma: "selva",
    nome: "Cards (longe)",
    subtitulo: "shader VERT/FRAG_CARD",
    descricao: "Billboards do tile grama; LOD barato no hinterland.",
    tags: ["grama", "shader", "longe"],
    modoGrama: "cards",
  },
  {
    id: "grama-misto",
    categoria: "grama",
    bioma: "selva",
    nome: "Patch misto",
    subtitulo: "lâminas + cards",
    descricao: "Amostra do sistema completo num patch de demonstração.",
    tags: ["grama", "demo"],
    modoGrama: "misto",
  },
  {
    id: "grama-seca",
    categoria: "grama",
    bioma: "savana",
    nome: "Capim seco (cards)",
    subtitulo: "TILE_GRAMA_SECA",
    descricao: "Cards de savana com atlas dourado e vento.",
    tags: ["grama", "savana", "seca"],
    modoGrama: "seca",
  },

  // —— Galerias ——
  {
    id: "galeria-arquetipos",
    categoria: "galeria",
    bioma: "selva",
    conjunto: "selva",
    nome: "Galeria · selva",
    subtitulo: "6 arquétipos",
    descricao: "Todos os arquétipos de selva na mesma cena, espaçados.",
    tags: ["overview", "comparar", "selva"],
  },
  {
    id: "galeria-savana",
    categoria: "galeria",
    bioma: "savana",
    conjunto: "savana",
    nome: "Galeria · savana",
    subtitulo: "6 arquétipos",
    descricao: "Acácias, baobá, árvore seca e scrub lado a lado.",
    tags: ["overview", "comparar", "savana"],
  },
  {
    id: "galeria-atlas",
    categoria: "galeria",
    bioma: "comum",
    nome: "Galeria · atlas 4×3",
    subtitulo: "selva + savana",
    descricao: "Atlas inteiro no chão da cena para inspecionar ladrilhos.",
    tags: ["overview", "atlas"],
  },
]);

/** @type {{ id: CategoriaVegetacao, rotulo: string }[]} */
export const CATEGORIAS = Object.freeze([
  { id: "arquetipo", rotulo: "Arquétipos 3D" },
  { id: "atlas", rotulo: "Atlas & casca" },
  { id: "grama", rotulo: "Grama no chão" },
  { id: "galeria", rotulo: "Galerias" },
]);

/**
 * @param {string} id
 * @returns {ItemCatalogo | undefined}
 */
export function itemPorId(id) {
  return CATALOGO_VEGETACAO.find((i) => i.id === id);
}
