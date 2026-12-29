/**
 * Interior maps — separate explorable layouts entered from the overworld.
 * Classic 2D RPG flow: walk into village gate → fade → interior map.
 */

import { TERRENO } from "./terreno.js";
import { gerarCabanasVila, colisoresDasCabanas } from "./cabanas.js";

const ESPESSURA = 0.14;

function parede(colX, colY, colLarg, colAlt) {
  return {
    tipo: "parede-mapa",
    x: colX + colLarg / 2,
    y: colY + colAlt,
    colX,
    colY,
    colLarg,
    colAlt,
    largura: colLarg,
    altura: colAlt,
  };
}

/**
 * @param {number} colunas
 * @param {number} linhas
 */
function terrenoPatio(colunas, linhas) {
  const grid = [];
  for (let l = 0; l < linhas; l++) {
    const linha = [];
    for (let c = 0; c < colunas; c++) {
      const noPatio = c >= 3 && c < colunas - 3 && l >= 3 && l < linhas - 2;
      linha.push(noPatio ? TERRENO.TERRA : TERRENO.GRAMA);
    }
    grid.push(linha);
  }
  return grid;
}

function paredesPerimetro(colunas, linhas, aberturaSul) {
  const paredes = [];
  const topo = 2.2;
  const base = linhas - 2.1;
  const esq = 2.2;
  const dir = colunas - 2.34;

  paredes.push(parede(esq, topo, colunas - esq * 2, ESPESSURA));
  paredes.push(parede(esq, topo, ESPESSURA, base - topo));
  paredes.push(parede(dir, topo, ESPESSURA, base - topo));

  const gapEsq = aberturaSul.cx - aberturaSul.metadeX;
  const gapDir = aberturaSul.cx + aberturaSul.metadeX;
  paredes.push(parede(esq, base, gapEsq - esq, ESPESSURA));
  paredes.push(parede(gapDir, base, dir + ESPESSURA - gapDir, ESPESSURA));

  return paredes;
}

/**
 * Bantu village interior — courtyard + large huts.
 * @param {object} [opcoes]
 * @param {{ cartaId: string, nome: string, cenaId?: string|null }} [opcoes.entidadeVila]
 */
export function gerarMapaAldeiaBantu(opcoes = {}) {
  const colunas = 32;
  const linhas = 24;
  const ancoraX = colunas / 2;
  const ancoraY = linhas * 0.4;

  const saida = {
    cx: ancoraX,
    cy: linhas - 1.15,
    metadeX: 2.2,
    metadeY: 0.55,
  };

  const cabanas = gerarCabanasVila(ancoraX, ancoraY);
  const obstaculos = [
    ...paredesPerimetro(colunas, linhas, saida),
    ...colisoresDasCabanas(cabanas),
  ];

  const entidades = opcoes.entidadeVila
    ? [{
        id: "vila-interior-nucleo",
        cartaId: opcoes.entidadeVila.cartaId,
        nome: opcoes.entidadeVila.nome,
        arte: opcoes.entidadeVila.arte || null,
        estrutura: null,
        cabanas: null,
        mapaInternoId: null,
        portal: null,
        persistente: true,
        raioInteracao: 2.4,
        x: ancoraX,
        y: ancoraY + 1.8,
        coletada: false,
        img: null,
      }]
    : [];

  return {
    id: "aldeia-bantu",
    nome: "Aldeia Bantu",
    colunas,
    linhas,
    gridTerreno: terrenoPatio(colunas, linhas),
    obstaculos,
    cabanas,
    entidades,
    spawn: { x: ancoraX, y: linhas - 4.2 },
    saida,
    ancoraX,
    ancoraY,
  };
}

/** @type {Record<string, typeof gerarMapaAldeiaBantu>} */
export const GERADORES_MAPA_INTERNO = Object.freeze({
  "aldeia-bantu": gerarMapaAldeiaBantu,
});

export function gerarMapaInterno(id, opcoes = {}) {
  const gerar = GERADORES_MAPA_INTERNO[id];
  if (!gerar) return null;
  return gerar(opcoes);
}

/**
 * @param {number} px
 * @param {number} py
 * @param {{ cx: number, cy: number, metadeX: number, metadeY: number }} zona
 * @param {number} [margem=0]
 */
export function jogadorNaZona(px, py, zona, margem = 0) {
  return (
    Math.abs(px - zona.cx) <= zona.metadeX + margem &&
    Math.abs(py - zona.cy) <= zona.metadeY + margem
  );
}

/** Exit trigger — only the outer doorstep, not the whole interior threshold. */
export function jogadorNaSaidaMapa(px, py, zona, raio = 0) {
  return (
    Math.abs(px - zona.cx) <= zona.metadeX + raio * 0.5 &&
    py >= zona.cy + zona.metadeY * 0.35 - raio * 0.25 &&
    py <= zona.cy + zona.metadeY + raio * 0.5
  );
}

/** Portal entry — only when standing in the outer gate, not when walking away. */
export function jogadorNoPortalEntrada(px, py, portal, raio = 0) {
  return (
    Math.abs(px - portal.cx) <= portal.metadeX + raio * 0.4 &&
    py >= portal.cy - portal.metadeY * 0.15 &&
    py <= portal.cy + portal.metadeY + raio * 0.4
  );
}

/** Safe overworld position just outside the gate (south of portal). */
export function posicaoRetornoVila(portal) {
  return {
    x: portal.cx,
    y: portal.cy + portal.metadeY + 1.6,
  };
}
