import { ALTURA_NIVEL, infoAndaime, infoGuindaste, pocosDaBateria, casasDoNivel, distanciaAngular } from "./geometria-babel.js";
import { layoutInterior, SALA } from "./lod0/layout-interior.js";
import { layoutCidade, dicaOlaria, dicaPatio } from "./cidade/layout-cidade.js";

export const CATEGORIA = {
  CARAVANA: 1,
  TERRACO: 2,
  POCO: 3,
  ANDAIME: 4,
  GUINDASTE: 5,
  CASA: 6,
  GALERIA: 7,
  OFICINA: 8,
  ESCADA: 9,
  DEPOSITO: 10,
  SALAO: 11,
  BANCOS: 12,
  DORMITORIO: 13,
  GUARDA_RONDA: 14,
  SENTINELA: 15,
  CASERNA: 16,
  QUARTEL: 17,
  ENTRADA: 18,
  BARREIRO: 19,
  MOLDAGEM: 20,
  FORNO: 21,
  CARROCEIRO: 22,
  CARRINHO: 23,
  PATIO_CARGA: 24,
};

/** Categorias da cidade das olarias, todas no chão (nível 0). */
const CATEGORIAS_CIDADE = new Set([
  CATEGORIA.BARREIRO, CATEGORIA.MOLDAGEM, CATEGORIA.FORNO, CATEGORIA.CARROCEIRO, CATEGORIA.CARRINHO, CATEGORIA.PATIO_CARGA,
]);

/** Ordem e rótulos da lista; `interior` = só existe com o LOD0 do nível carregado. */
export const LISTA_CATEGORIAS = [
  { id: CATEGORIA.CARAVANA, rotulo: "Caravana", interior: false },
  { id: CATEGORIA.BARREIRO, rotulo: "Barreiro", interior: false },
  { id: CATEGORIA.MOLDAGEM, rotulo: "Moldagem de tijolos", interior: false },
  { id: CATEGORIA.FORNO, rotulo: "Fornos e docas", interior: false },
  { id: CATEGORIA.CARROCEIRO, rotulo: "Carroceiro", interior: false },
  { id: CATEGORIA.CARRINHO, rotulo: "Carrinho de mão", interior: false },
  { id: CATEGORIA.PATIO_CARGA, rotulo: "Pátio de carga", interior: false },
  { id: CATEGORIA.TERRACO, rotulo: "Terraço", interior: false },
  { id: CATEGORIA.ENTRADA, rotulo: "Entradas", interior: false },
  { id: CATEGORIA.POCO, rotulo: "Poço de içamento", interior: false },
  { id: CATEGORIA.ANDAIME, rotulo: "Andaime", interior: false },
  { id: CATEGORIA.GUINDASTE, rotulo: "Guindaste", interior: false },
  { id: CATEGORIA.CASA, rotulo: "Casa", interior: false },
  { id: CATEGORIA.GUARDA_RONDA, rotulo: "Guarda de ronda", interior: false },
  { id: CATEGORIA.SENTINELA, rotulo: "Sentinela", interior: false },
  { id: CATEGORIA.GALERIA, rotulo: "Galeria", interior: true },
  { id: CATEGORIA.OFICINA, rotulo: "Oficina", interior: true },
  { id: CATEGORIA.ESCADA, rotulo: "Escada", interior: true },
  { id: CATEGORIA.DEPOSITO, rotulo: "Depósito", interior: true },
  { id: CATEGORIA.SALAO, rotulo: "Salão", interior: true },
  { id: CATEGORIA.BANCOS, rotulo: "Bancos da galeria", interior: true },
  { id: CATEGORIA.DORMITORIO, rotulo: "Dormitório", interior: true },
  { id: CATEGORIA.CASERNA, rotulo: "Caserna da guarda", interior: true },
  { id: CATEGORIA.QUARTEL, rotulo: "Quartel-general", interior: true },
];

const BUSCA_MAX_NIVEIS = 60;
export const INTERIOR_POR_NIVEL = 120;
export const GALERIA_POR_ANDAR_MAX = 9;
export const ARTESAOS_MAX = 10;
export const ESCADAS_MAX = 8;
export const DEPOSITOS_MAX = 6;
/** Uma ronda da guarda em cada andar da galeria. */
export const GUARDAS_GALERIA = 2;
export const SENTINELAS_MAX = 16;
export const GUARDAS_DORMINDO_MAX = 14;
export const COMANDO_MAX = 5;

/** Quantos moradores de cada sala o interior do nível recebe, já com o teto por nível. */
function contagemInterior(idx) {
  const L = layoutInterior(idx);
  let vagas = INTERIOR_POR_NIVEL;
  const ocupar = (quantos) => {
    const usados = Math.max(0, Math.min(quantos, vagas));
    vagas -= usados;
    return usados;
  };
  const depositos = L.salasInf.filter((s) => s.tipo === SALA.DEPOSITO && s.baiaPorta !== undefined).length;
  return {
    [CATEGORIA.GALERIA]: ocupar(2 * Math.min(GALERIA_POR_ANDAR_MAX, Math.round(L.n / 6))),
    [CATEGORIA.GUARDA_RONDA]: ocupar(GUARDAS_GALERIA),
    [CATEGORIA.SENTINELA]: ocupar(Math.min(SENTINELAS_MAX, L.sentinelas.length)),
    [CATEGORIA.CASERNA]: ocupar(Math.min(GUARDAS_DORMINDO_MAX, L.guardasDormindo.length)),
    [CATEGORIA.QUARTEL]: ocupar(Math.min(COMANDO_MAX, L.comando.length)),
    [CATEGORIA.OFICINA]: ocupar(Math.min(ARTESAOS_MAX, L.trabalhadores.length)),
    [CATEGORIA.ESCADA]: ocupar(Math.min(ESCADAS_MAX, L.escadas.length)),
    [CATEGORIA.DEPOSITO]: ocupar(Math.min(DEPOSITOS_MAX, depositos)),
    [CATEGORIA.SALAO]: ocupar(L.convivas.length),
    [CATEGORIA.BANCOS]: ocupar(L.assentosGaleria.length),
    [CATEGORIA.DORMITORIO]: ocupar(L.dormentes.length),
  };
}

function nivelTem(categoria, idx) {
  if (CATEGORIAS_CIDADE.has(categoria)) return idx === 0;
  switch (categoria) {
    case CATEGORIA.CARAVANA:
      return idx === 0;
    case CATEGORIA.TERRACO:
    case CATEGORIA.ENTRADA:
    case CATEGORIA.GUARDA_RONDA:
    case CATEGORIA.SENTINELA:
      return true;
    case CATEGORIA.POCO:
      return pocosDaBateria(idx).length > 0;
    case CATEGORIA.ANDAIME:
      return !!infoAndaime(idx);
    case CATEGORIA.GUINDASTE:
      return !!infoGuindaste(idx);
    case CATEGORIA.CASA:
      return casasDoNivel(idx).length > 0;
    default:
      return (contagemInterior(idx)[categoria] ?? 0) > 0;
  }
}

/** Nível mais perto de `nivelAtual` onde a categoria tem gente, ou -1. */
export function nivelMaisProximo(categoria, nivelAtual) {
  if (categoria === CATEGORIA.CARAVANA || CATEGORIAS_CIDADE.has(categoria)) return 0;
  for (let d = 0; d <= BUSCA_MAX_NIVEIS; d++) {
    if (nivelTem(categoria, nivelAtual + d)) return nivelAtual + d;
    if (d > 0 && nivelAtual - d >= 0 && nivelTem(categoria, nivelAtual - d)) return nivelAtual - d;
  }
  return -1;
}

/** Altura em que a gente da categoria fica naquele nível (terraço, casas e ronda externa ficam no topo do nível). */
export function alturaDaCategoria(categoria, nivel) {
  const sobreTerraco =
    categoria === CATEGORIA.TERRACO ||
    categoria === CATEGORIA.CASA ||
    categoria === CATEGORIA.ANDAIME ||
    categoria === CATEGORIA.GUINDASTE ||
    categoria === CATEGORIA.POCO ||
    categoria === CATEGORIA.ENTRADA ||
    categoria === CATEGORIA.GUARDA_RONDA;
  return (nivel + (sobreTerraco ? 1 : 0)) * ALTURA_NIVEL;
}

/**
 * Onde olhar para achar gente de uma categoria da cidade: a olaria (ou o
 * pátio) mais perto do ângulo da câmera. Null para as categorias da torre.
 */
export function dicaDaCategoria(categoria, anguloCamera) {
  if (!CATEGORIAS_CIDADE.has(categoria)) return null;
  const { olarias, patios } = layoutCidade();
  const lugares = categoria === CATEGORIA.PATIO_CARGA ? patios.map((p) => dicaPatio(p.indice)) : olarias.map((o) => dicaOlaria(o.indice));
  let melhor = lugares[0];
  let melhorD = Infinity;
  for (const l of lugares) {
    const d = distanciaAngular(l.angulo, anguloCamera);
    if (d < melhorD) {
      melhorD = d;
      melhor = l;
    }
  }
  return melhor;
}
