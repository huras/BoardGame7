import { MARGEM_MAPA_VISUAL_MIN } from "../params.js";
import { montarCelulas } from "./terreno.js";

/**
 * Mapa pacífico da aldeia (modo cidade / estágio 6).
 * Diferente da paliçada de combate do estágio 5: pátio cercado com 4 cabanas 2×2.
 */

const LEGENDA = {
  p: "plano",
  f: "floresta",
  c: "colina",
  a: "agua",
  m: "muro",
  t: "forte",
  o: "fogueira",
  z: "fazenda",
  d: "depositoMadeira",
};

/**
 * Floresta fora da paliçada — usa o mínimo global de hinterland.
 * O pátio / paliçada / huts ficam centrados nessa margem.
 */
const MARGEM_FLORESTA = MARGEM_MAPA_VISUAL_MIN;

/** Largura/altura internas da cerca (tiles de muro a muro, inclusivo). */
const CERCA_W = 18; // x muro..muro = 18
const CERCA_H = 14; // y muro..muro = 14

/**
 * Floresta externa dobrada em todos os lados + caminho oeste limpo até a borda.
 * @returns {string[][]}
 */
export function montarGradeAldeia() {
  const m = MARGEM_FLORESTA;
  const COLS = CERCA_W + 2 * m; // 30
  const ROWS = CERCA_H + 2 * m; // 26
  const x0 = m; // muro oeste
  const y0 = m; // muro norte
  const x1 = m + CERCA_W - 1; // muro leste
  const y1 = m + CERCA_H - 1; // muro sul

  const g = Array.from({ length: ROWS }, () => Array(COLS).fill("f"));
  const pintar = (x, y, id) => {
    if (y >= 0 && y < ROWS && x >= 0 && x < COLS) g[y][x] = id;
  };

  // Pátio interno
  for (let x = x0 + 1; x <= x1 - 1; x++) {
    for (let y = y0 + 1; y <= y1 - 1; y++) pintar(x, y, "p");
  }

  // Paliçada
  for (let x = x0; x <= x1; x++) {
    pintar(x, y0, "m");
    pintar(x, y1, "m");
  }
  for (let y = y0; y <= y1; y++) {
    pintar(x0, y, "m");
    pintar(x1, y, "m");
  }

  // Portão oeste (miolo N–S do pátio)
  const yPorta0 = y0 + Math.floor(CERCA_H / 2) - 1;
  const yPorta1 = yPorta0 + 1;
  pintar(x0, yPorta0, "p");
  pintar(x0, yPorta1, "p");

  // Caminho até a borda oeste (sem floresta/árvores)
  for (let x = 0; x <= x0; x++) {
    for (let y = yPorta0 - 1; y <= yPorta1 + 1; y++) pintar(x, y, "p");
  }

  // Galpão de madeira fora do portão (norte do caminho) + pátio limpo
  const dx0 = x0 - 4; // 8
  const dy0 = yPorta0 - 3; // 15
  for (let x = dx0 - 1; x <= dx0 + 2; x++) {
    for (let y = dy0 - 1; y <= dy0 + 2; y++) pintar(x, y, "p");
  }
  pintar(dx0, dy0, "d");
  pintar(dx0 + 1, dy0, "d");
  pintar(dx0, dy0 + 1, "d");
  pintar(dx0 + 1, dy0 + 1, "d");
  // Ligação do galpão ao caminho do portão
  for (let y = dy0 + 2; y < yPorta0 - 1; y++) {
    pintar(dx0, y, "p");
    pintar(dx0 + 1, y, "p");
  }
  // Árvores de corte ao redor do galpão (garantidas floresta)
  const arvores = [
    [dx0 - 2, dy0 - 2],
    [dx0 - 1, dy0 - 2],
    [dx0 - 3, dy0 - 1],
    [dx0 - 2, dy0],
    [dx0 - 3, dy0 + 1],
    [dx0 - 1, dy0 - 3],
    [dx0 + 2, dy0 - 2],
    [dx0 + 3, dy0 - 3],
  ];
  for (const [ax, ay] of arvores) pintar(ax, ay, "f");

  // 4 cabanas 2×2 nos cantos do pátio
  const huts = [
    [x0 + 2, y0 + 2], // NW
    [x1 - 3, y0 + 2], // NE
    [x0 + 2, y1 - 3], // SW
    [x1 - 3, y1 - 3], // SE chefe
  ];
  for (const [hx, hy] of huts) {
    pintar(hx, hy, "t");
    pintar(hx + 1, hy, "t");
    pintar(hx, hy + 1, "t");
    pintar(hx + 1, hy + 1, "t");
  }

  // Fogueira central
  const fx = Math.floor((x0 + x1) / 2);
  const fy = Math.floor((y0 + y1) / 2);
  pintar(fx, fy, "o");

  // 2 fazendas de nabos (2×2) — limite de 2 coletores de comida
  const fazendas = [
    [fx + 2, fy - 3], // nordeste da fogueira
    [fx + 2, fy + 2], // sudeste da fogueira
  ];
  for (const [zx, zy] of fazendas) {
    pintar(zx, zy, "z");
    pintar(zx + 1, zy, "z");
    pintar(zx, zy + 1, "z");
    pintar(zx + 1, zy + 1, "z");
  }

  // Colinas na floresta externa
  pintar(1, 2, "c");
  pintar(COLS - 2, 3, "c");
  pintar(COLS - 3, ROWS - 3, "c");
  pintar(2, ROWS - 3, "c");
  pintar(Math.floor(COLS / 2), 1, "c");
  pintar(COLS - 2, Math.floor(ROWS / 2), "c");

  return g;
}

/**
 * @returns {object}
 */
export function criarMapaAldeia() {
  const grade = montarGradeAldeia();
  const mapa = montarCelulas(
    grade.map((linha) => linha.map((ch) => LEGENDA[ch] || "plano")),
  );
  mapa.seed = 0x616c6465;
  mapa.estagioId = "estagio-6";
  return mapa;
}

const M = MARGEM_FLORESTA;
const X0 = M;
const Y0 = M;
const X1 = M + CERCA_W - 1;
const Y1 = M + CERCA_H - 1;
const FX = Math.floor((X0 + X1) / 2);
const FY = Math.floor((Y0 + Y1) / 2);
const Y_PORTA = Y0 + Math.floor(CERCA_H / 2) - 1;

/** Âncoras úteis do layout da aldeia. */
export const LAYOUT_ALDEIA = Object.freeze({
  margemFloresta: M,
  spawnX: FX,
  spawnY: FY + 2,
  fogueira: { x: FX, y: FY },
  portao: { x: 1, y: Y_PORTA },
  cabanaChefe: { x: X1 - 3, y: Y1 - 2 },
  huts: [
    { id: "nw", x: X0 + 2, y: Y0 + 2, titulo: "Cabana norte" },
    { id: "ne", x: X1 - 3, y: Y0 + 2, titulo: "Cabana leste" },
    { id: "sw", x: X0 + 2, y: Y1 - 3, titulo: "Cabana sul" },
    { id: "se", x: X1 - 3, y: Y1 - 3, titulo: "Cabana do Chefe" },
  ],
  /** Galpão externo (canto NW do footprint 2×2, bloqueia). */
  depositoMadeira: { x: X0 - 4, y: Y_PORTA - 3 },
  /**
   * Drop-off na frente do galpão (sul / +Y).
   * Centro do pátio 2×1 imediatamente ao sul — evita .5 (Math.round sobe pro tile do galpão).
   */
  madeira: { x: X0 - 4 + 1.0, y: Y_PORTA - 3 + 2.4 },
  /**
   * Tiles de floresta próximos ao galpão pra corte visual.
   * (âncoras fixas — floresta ao redor do pátio limpo)
   */
  arvoresCorte: Object.freeze([
    { x: X0 - 6, y: Y_PORTA - 5 },
    { x: X0 - 5, y: Y_PORTA - 5 },
    { x: X0 - 7, y: Y_PORTA - 4 },
    { x: X0 - 6, y: Y_PORTA - 3 },
    { x: X0 - 7, y: Y_PORTA - 2 },
    { x: X0 - 5, y: Y_PORTA - 6 },
    { x: X0 - 2, y: Y_PORTA - 5 },
    { x: X0 - 1, y: Y_PORTA - 6 },
  ]),
  /** Âncora legada (centro entre as duas fazendas). */
  comida: { x: FX + 2, y: FY },
  fazendas: [
    { id: "norte", x: FX + 2, y: FY - 3, titulo: "Fazenda de nabos (norte)" },
    { id: "sul", x: FX + 2, y: FY + 2, titulo: "Fazenda de nabos (sul)" },
  ],
  missoes: { x: FX + 1, y: FY + 1 },
  saidaCabana: { x: X1 - 4, y: Y1 - 2 },
});
