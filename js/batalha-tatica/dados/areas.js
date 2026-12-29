import { montarCelulas } from "./terreno.js";
import { obterEstagio } from "./estagios.js";
import { LAYOUT_ALDEIA } from "./mapa-aldeia.js";

/**
 * @typedef {{
 *   id: string,
 *   x: number,
 *   y: number,
 *   destinoAreaId: string,
 *   destinoX: number,
 *   destinoY: number,
 *   rotulo?: string,
 *   exigeConcluido?: number,
 *   iniciaBatalha?: number,
 *   soExploracao?: boolean,
 * }} PortalArea
 *
 * @typedef {{
 *   id: string,
 *   nome: string,
 *   estagioIndice?: number | null,
 *   mapaDeEstagio?: number | null,
 *   criarMapa?: (() => object) | null,
 *   seed?: number,
 *   spawnX: number,
 *   spawnY: number,
 *   portais: PortalArea[],
 *   investigaveis: string[],
 *   pacifica?: boolean,
 *   modoCidade?: boolean,
 * }} AreaMundo
 */

const LEGENDA = {
  p: "plano",
  f: "floresta",
  c: "colina",
  a: "agua",
  m: "muro",
  t: "forte",
  o: "fogueira",
  r: "ruina",
  R: "ruinaBloqueia",
};

/**
 * @param {string[][]} grade
 */
function montarDeGrade(grade) {
  return montarCelulas(grade.map((linha) => linha.map((ch) => LEGENDA[ch] || "plano")));
}

/** Interior compacto 6×5 — porta no sul. */
const GRADE_CABANA = [
  ["m", "m", "m", "m", "m", "m"],
  ["m", "p", "p", "p", "p", "m"],
  ["m", "p", "p", "p", "p", "m"],
  ["m", "p", "p", "p", "p", "m"],
  ["m", "m", "p", "p", "m", "m"],
];

/**
 * @param {string} id
 * @param {string} nome
 * @param {string} portalVoltaId
 * @param {string} destinoVolta
 * @param {number} dx
 * @param {number} dy
 * @param {string[]} investigaveis
 * @returns {AreaMundo}
 */
function areaCabana(id, nome, portalVoltaId, destinoVolta, dx, dy, investigaveis) {
  return {
    id,
    nome,
    estagioIndice: null,
    mapaDeEstagio: null,
    criarMapa: () => {
      const mapa = montarDeGrade(GRADE_CABANA);
      mapa.seed = 0xcaba0001;
      mapa.estagioId = id;
      return mapa;
    },
    seed: 0xcaba0001,
    spawnX: 2,
    spawnY: 3,
    pacifica: true,
    portais: [
      {
        id: portalVoltaId,
        x: 2,
        y: 4,
        destinoAreaId: destinoVolta,
        destinoX: dx,
        destinoY: dy,
        rotulo: "Voltar à aldeia",
        soExploracao: true,
      },
      {
        id: `${portalVoltaId}-b`,
        x: 3,
        y: 4,
        destinoAreaId: destinoVolta,
        destinoX: dx,
        destinoY: dy,
        rotulo: "Voltar à aldeia",
        soExploracao: true,
      },
    ],
    investigaveis,
  };
}

/** @type {AreaMundo[]} */
export const AREAS = [
  {
    id: "estagio-1",
    nome: "Clareira do Slime",
    estagioIndice: 1,
    mapaDeEstagio: 1,
    spawnX: 1,
    spawnY: 5,
    portais: [
      {
        id: "p1-leste",
        x: 11,
        y: 5,
        destinoAreaId: "estagio-2",
        destinoX: 1,
        destinoY: 5,
        rotulo: "Floresta adiante",
        exigeConcluido: 1,
        iniciaBatalha: 2,
      },
    ],
    investigaveis: [
      "inv-ruina-portal",
      "inv-ruina-escrita",
      "inv-ruina-coluna-ne",
      "inv-ruina-muro-o",
      "inv-ruina-muro-l",
      "inv-ruina-anel",
      "inv-ruina-piso-s",
      "inv-ruina-coluna-so",
      "inv-ruina-muro-se",
      "inv-ruina-coluna-s",
      "inv-ruina-coluna-se",
      "inv-arvore-clareira-1",
      "inv-arvore-clareira-2",
      "inv-espada-isekai",
    ],
  },
  {
    id: "estagio-2",
    nome: "Trilha dos Slimes",
    estagioIndice: 2,
    mapaDeEstagio: 2,
    spawnX: 2,
    spawnY: 5,
    portais: [
      {
        id: "p2-oeste",
        x: 0,
        y: 5,
        destinoAreaId: "estagio-1",
        destinoX: 10,
        destinoY: 5,
        rotulo: "Voltar à clareira",
        exigeConcluido: 1,
      },
      {
        id: "p2-leste",
        x: 15,
        y: 5,
        destinoAreaId: "estagio-3",
        destinoX: 1,
        destinoY: 5,
        rotulo: "Emboscada adiante",
        exigeConcluido: 2,
        iniciaBatalha: 3,
      },
    ],
    investigaveis: ["inv-moita-irmas", "inv-moita-irmas-sul", "inv-arvore-s2-b"],
  },
  {
    id: "estagio-3",
    nome: "Emboscada na Trilha",
    estagioIndice: 3,
    mapaDeEstagio: 3,
    spawnX: 2,
    spawnY: 5,
    portais: [
      {
        id: "p3-oeste",
        x: 0,
        y: 5,
        destinoAreaId: "estagio-2",
        destinoX: 14,
        destinoY: 5,
        rotulo: "Voltar à trilha",
        exigeConcluido: 2,
      },
      {
        id: "p3-leste",
        x: 15,
        y: 5,
        destinoAreaId: "estagio-4",
        destinoX: 6,
        destinoY: 12,
        rotulo: "Rio das caçadoras",
        exigeConcluido: 3,
        iniciaBatalha: 4,
      },
    ],
    investigaveis: ["inv-arvore-s2-b"],
  },
  {
    id: "estagio-4",
    nome: "Rio das Caçadoras",
    estagioIndice: 4,
    mapaDeEstagio: 4,
    spawnX: 10,
    spawnY: 12,
    portais: [
      {
        id: "p4-oeste",
        x: 0,
        y: 12,
        destinoAreaId: "estagio-3",
        destinoX: 14,
        destinoY: 5,
        rotulo: "Voltar à trilha",
        exigeConcluido: 3,
      },
      {
        id: "p4-leste",
        x: 21,
        y: 12,
        destinoAreaId: "estagio-5",
        destinoX: 2,
        destinoY: 21,
        rotulo: "Aldeia goblin",
        exigeConcluido: 4,
        iniciaBatalha: 5,
      },
    ],
    investigaveis: ["inv-arvore-s4-ponte"],
  },
  {
    id: "estagio-5",
    nome: "Paliçada da Aldeia",
    estagioIndice: 5,
    mapaDeEstagio: 5,
    spawnX: 5,
    spawnY: 21,
    portais: [
      {
        id: "p5-oeste",
        x: 0,
        y: 21,
        destinoAreaId: "estagio-4",
        destinoX: 20,
        destinoY: 12,
        rotulo: "Voltar ao rio",
        exigeConcluido: 4,
      },
      {
        id: "p5-cabana",
        x: 4,
        y: 18,
        destinoAreaId: "estagio-5-cabana",
        destinoX: 2,
        destinoY: 3,
        rotulo: "Entrar na Cabana (Forte)",
        soExploracao: true,
      },
    ],
    investigaveis: [
      "inv-palicada-portao",
      "inv-palicada-norte",
      "inv-cabana-forte",
      "inv-fogueira-aldeia",
    ],
  },
  areaCabana(
    "estagio-5-cabana",
    "Cabana (Forte)",
    "p5c-saida",
    "estagio-5",
    4,
    19,
    ["inv-interior-cabana-forte"],
  ),
  {
    id: "estagio-6",
    nome: "Aldeia Goblin",
    estagioIndice: 6,
    mapaDeEstagio: 6,
    spawnX: LAYOUT_ALDEIA.spawnX,
    spawnY: LAYOUT_ALDEIA.spawnY,
    pacifica: true,
    modoCidade: true,
    portais: [
      {
        id: "p6-oeste",
        x: LAYOUT_ALDEIA.portao.x,
        y: LAYOUT_ALDEIA.portao.y,
        destinoAreaId: "estagio-5",
        destinoX: 2,
        destinoY: 21,
        rotulo: "Posto da paliçada",
        exigeConcluido: 5,
        soExploracao: true,
      },
      {
        id: "p6-cabana",
        x: LAYOUT_ALDEIA.cabanaChefe.x,
        y: LAYOUT_ALDEIA.cabanaChefe.y,
        destinoAreaId: "estagio-6-cabana",
        destinoX: 2,
        destinoY: 3,
        rotulo: "Entrar na Cabana do Chefe",
        soExploracao: true,
      },
    ],
    investigaveis: [
      "inv-vila-portao",
      "inv-vila-cabana-nw",
      "inv-vila-cabana-ne",
      "inv-vila-cabana-sw",
      "inv-vila-cabana-chefe",
      "inv-vila-fogueira",
      "inv-aldeia-madeira",
      "inv-aldeia-fazenda-norte",
      "inv-aldeia-fazenda-sul",
      "inv-aldeia-missoes",
    ],
  },
  areaCabana(
    "estagio-6-cabana",
    "Cabana do Chefe",
    "p6c-saida",
    "estagio-6",
    LAYOUT_ALDEIA.saidaCabana.x,
    LAYOUT_ALDEIA.saidaCabana.y,
    ["inv-interior-cabana-forte"],
  ),
];

/**
 * @param {string} id
 * @returns {AreaMundo | null}
 */
export function obterArea(id) {
  return AREAS.find((a) => a.id === id) || null;
}

/**
 * @param {number} indiceEstagio
 */
export function areaIdDoEstagio(indiceEstagio) {
  const a = AREAS.find((x) => x.estagioIndice === indiceEstagio);
  return a?.id || `estagio-${indiceEstagio}`;
}

/**
 * Monta o mapa jogável da área (sem inimigos).
 * @param {AreaMundo} area
 */
export function criarMapaDaArea(area) {
  if (area.criarMapa) {
    const mapa = area.criarMapa();
    mapa.seed = area.seed ?? mapa.seed ?? 1;
    mapa.estagioId = area.id;
    return mapa;
  }
  const estagio = obterEstagio(area.mapaDeEstagio || area.estagioIndice || 1);
  const mapa = estagio.criarMapa();
  mapa.seed = estagio.seed ?? area.seed ?? 1;
  mapa.estagioId = area.id;
  return mapa;
}

/**
 * Índice espacial de portais da área.
 * @param {AreaMundo} area
 * @returns {Map<string, PortalArea>}
 */
export function indicePortaisPorTile(area) {
  /** @type {Map<string, PortalArea>} */
  const mapa = new Map();
  for (const p of area.portais || []) {
    mapa.set(`${p.x},${p.y}`, p);
  }
  return mapa;
}
