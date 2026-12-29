import { GALERIA, INICIO, X_FIM, X_INICIO } from "./galeria/medidas-galeria.js";

/**
 * Planta da Caverna de Magma (dados puros, sem Three.js).
 *
 * Eixos: +X leste, −Z norte; 1 unidade = 1 m. Cada sala é um volume (x, z, piso, teto) e nenhuma
 * se sobrepõe em planta. Onde um tubo encosta numa sala há um anteparo com escotilha (LIGACOES).
 * Sala com `lava`: câmara da fábrica dentro da montanha. O `piso` é o leito, abaixo da superfície;
 * a lava do chão vem de canos que vazam. Quem sustenta o jogador são os APOIOS e as PLATAFORMAS.
 *
 *            NÚCLEO <== tubo6 == FORJA (arena 2) <== tubo5 == RIO DE LAVA <==========+
 *                                                                                    tubo4 (y 18)
 *                                                    TRAVESSIA == tuboCupula == CÚPULA (arena 3)
 *                                                                      tuboCotovelo == tuboRamal (y 8)
 *                                                                                  POÇO VERTICAL
 *                                                                                    tubo3
 *            tubo1b ==> LAGO DE LAVA == tubo2 ==> CÂMARA DE BASALTO (arena 1) ========+
 *              ||
 *            tubo1
 *              ||
 *  GALERIA DE HANGARES (15 baías, x −1032 … 1368, aberta para o cânion ao sul) — a escotilha fica
 *  no fundo da baía 7
 *
 * A galeria é uma sala só (`tipo: "galeria"`): ela monta a própria colisão e o próprio visual
 * (`galeria/`), o blockout só cuida da escotilha com o tubo 1.
 *
 * Os vãos da rota seguem o alcance da Androide Foguete (ver layout-caverna.test.mjs): `pulo` até
 * ~3,4 m, `flutuar` até ~9 m e `dash` até ~13 m, com 15% de folga sobre o alcance simulado.
 */

const LESTE = Math.PI / 2;
const OESTE = -Math.PI / 2;
const NORTE = Math.PI;
const SUL = 0;

export const LIMITES = { x: [X_INICIO, X_FIM], z: [-79, GALERIA.frente] };

/**
 * @typedef {{ id: string, nome: string, tipo: "base" | "tubo" | "caverna" | "arena",
 *   x: [number, number], z: [number, number], piso: number, teto: number, lava?: number, cupula?: boolean }} Sala
 *   tipo: base e tubo são metálicos (frios); caverna e arena são rocha (quentes); galeria é a área
 *   externa dos hangares (luz do céu)
 *   lava: altura da superfície da lava (a sala inteira é um lago)
 *   cupula: o teto visível é uma cúpula; a colisão continua sendo a caixa da sala
 */

/** @type {Sala[]} */
export const SALAS = [
  { id: "galeria", nome: "Galeria de hangares", tipo: "galeria", x: [X_INICIO, X_FIM], z: [GALERIA.fundo, GALERIA.frente], piso: GALERIA.piso, teto: GALERIA.topo },
  { id: "tubo1", nome: "Tubo 1", tipo: "tubo", x: [6, 10], z: [-2, GALERIA.fundo], piso: 0, teto: 4 },
  { id: "tubo1b", nome: "Tubo 1-B", tipo: "tubo", x: [10, 20], z: [-2, 2], piso: 0, teto: 4 },
  { id: "lago", nome: "Lago de lava", tipo: "caverna", x: [20, 64], z: [-16, 16], piso: -3, teto: 16, lava: -1.2 },
  { id: "tubo2", nome: "Tubo 2", tipo: "tubo", x: [64, 72], z: [-2, 2], piso: 0, teto: 4 },
  { id: "arena1", nome: "Câmara de basalto", tipo: "arena", x: [72, 100], z: [-14, 14], piso: 0, teto: 12 },
  { id: "tubo3", nome: "Tubo 3", tipo: "tubo", x: [84, 88], z: [-24, -14], piso: 0, teto: 4 },
  { id: "poco", nome: "Poço vertical", tipo: "caverna", x: [76, 100], z: [-48, -24], piso: -3, teto: 30, lava: -1.2 },
  { id: "tubo4", nome: "Tubo 4", tipo: "tubo", x: [84, 88], z: [-58, -48], piso: 18, teto: 22 },
  { id: "rio", nome: "Rio de lava", tipo: "caverna", x: [7, 100], z: [-74, -58], piso: 12, teto: 32, lava: 13.8 },
  { id: "tubo5", nome: "Tubo 5", tipo: "tubo", x: [-1, 7], z: [-68, -64], piso: 18, teto: 22 },
  { id: "forja", nome: "Forja antiga", tipo: "arena", x: [-29, -1], z: [-78, -54], piso: 18, teto: 30 },
  { id: "tubo6", nome: "Tubo 6", tipo: "tubo", x: [-37, -29], z: [-68, -64], piso: 18, teto: 22 },
  { id: "nucleo", nome: "Câmara do núcleo", tipo: "caverna", x: [-69, -37], z: [-78, -54], piso: 12, teto: 36, lava: 16 },
  { id: "tuboRamal", nome: "Ramal do poço", tipo: "tubo", x: [91, 95.2], z: [-56.8, -48], piso: 8, teto: 12.2 },
  { id: "tuboCotovelo", nome: "Cotovelo do ramal", tipo: "tubo", x: [95.2, 100], z: [-56.8, -52.4], piso: 8, teto: 12.2 },
  { id: "cupulaBotas", nome: "Cúpula das botas", tipo: "arena", x: [100, 130], z: [-74, -48], piso: 8, teto: 22, cupula: true },
  { id: "tuboCupula", nome: "Tubo da cúpula", tipo: "tubo", x: [130, 136], z: [-62, -57.6], piso: 8, teto: 12.2 },
  { id: "travessiaBotas", nome: "Travessia das botas", tipo: "caverna", x: [136, 176.42], z: [-72, -48], piso: 4, teto: 18, lava: 5.5 },
];

/**
 * O corredor fica um pouco acima do piso da sala. No mesmo plano, o tampo da plataforma
 * que entra na parede e o chão do tubo brigam na boca da porta.
 */
const DEGRAU_TUBO = 0.05;
for (const s of SALAS) {
  if (s.tipo !== "tubo") continue;
  s.piso += DEGRAU_TUBO;
  s.teto += DEGRAU_TUBO;
}

const SALA_POR_ID = new Map(SALAS.map((s) => [s.id, s]));

/** @param {string} id */
export function salaPorId(id) {
  const s = SALA_POR_ID.get(id);
  if (!s) throw new Error(`Sala desconhecida: ${id}`);
  return s;
}

/**
 * Cúpula esférica dentro da caixa da sala: a mola fica acima da altura de jogo e o ápice abaixo
 * do teto de colisão. O raio cabe no menor lado, com folga para a casca.
 * @param {Sala} sala
 */
export function medidasCupula(sala) {
  const cx = (sala.x[0] + sala.x[1]) / 2;
  const cz = (sala.z[0] + sala.z[1]) / 2;
  const raio = Math.min(sala.x[1] - sala.x[0], sala.z[1] - sala.z[0]) / 2 - 0.45;
  const apice = sala.teto - 0.55;
  const mola = sala.piso + 7.4;
  const altura = apice - mola;
  const raioEsfera = (raio * raio + altura * altura) / (2 * altura);
  return { cx, cz, raio, apice, mola, raioEsfera, centroY: apice - raioEsfera, oculus: 2.2 };
}

/** Altura da face interna da cúpula em (x, z), ou null fora do disco. */
export function alturaSobCupula(sala, x, z) {
  const m = medidasCupula(sala);
  const d = Math.hypot(x - m.cx, z - m.cz);
  if (d >= m.raioEsfera) return null;
  return m.centroY + Math.sqrt(m.raioEsfera * m.raioEsfera - d * d);
}

/** Topo do pilar logo abaixo da cúpula, no ponto mais baixo da seção (a borda externa). */
function topoSobCupula(x, z, raio) {
  const sala = salaPorId("cupulaBotas");
  const m = medidasCupula(sala);
  const d = Math.hypot(x - m.cx, z - m.cz) + raio;
  const y = alturaSobCupula(sala, m.cx + d, m.cz);
  return Math.min(sala.teto, (y ?? m.mola) - 0.25);
}

/** Vão da escotilha (m): a colisão do anteparo deixa exatamente este retângulo livre. */
export const ESCOTILHA = { largura: 3, altura: 3.2 };

/**
 * Ligação entre duas salas que se encostam: plano de contato, faixa comum e altura do vão.
 * giro: a frente da escotilha (+Z local) aponta para +X (plano em X) ou +Z (plano em Z).
 * @returns {{ id: string, a: string, b: string, eixo: "x" | "z", plano: number, faixa: [number, number],
 *   piso: number, teto: number, centro: [number, number, number], giro: number }}
 */
function ligar(idA, idB) {
  const a = salaPorId(idA);
  const b = salaPorId(idB);
  let eixo;
  let plano;
  let faixa;
  if (a.x[1] === b.x[0] || a.x[0] === b.x[1]) {
    eixo = "x";
    plano = a.x[1] === b.x[0] ? a.x[1] : a.x[0];
    faixa = [Math.max(a.z[0], b.z[0]), Math.min(a.z[1], b.z[1])];
  } else if (a.z[1] === b.z[0] || a.z[0] === b.z[1]) {
    eixo = "z";
    plano = a.z[1] === b.z[0] ? a.z[1] : a.z[0];
    faixa = [Math.max(a.x[0], b.x[0]), Math.min(a.x[1], b.x[1])];
  } else {
    throw new Error(`${idA} e ${idB} não se encostam`);
  }
  if (faixa[1] - faixa[0] < ESCOTILHA.largura) throw new Error(`Faixa estreita entre ${idA} e ${idB}`);
  const piso = Math.max(a.piso, b.piso);
  const teto = Math.min(a.teto, b.teto);
  const meio = (faixa[0] + faixa[1]) / 2;
  return {
    id: `${idA}-${idB}`,
    a: idA,
    b: idB,
    eixo,
    plano,
    faixa,
    piso,
    teto,
    centro: eixo === "x" ? [plano, piso, meio] : [meio, piso, plano],
    giro: eixo === "x" ? LESTE : SUL,
  };
}

export const LIGACOES = [
  ["galeria", "tubo1"],
  ["tubo1", "tubo1b"],
  ["tubo1b", "lago"],
  ["lago", "tubo2"],
  ["tubo2", "arena1"],
  ["arena1", "tubo3"],
  ["tubo3", "poco"],
  ["poco", "tubo4"],
  ["tubo4", "rio"],
  ["rio", "tubo5"],
  ["tubo5", "forja"],
  ["forja", "tubo6"],
  ["tubo6", "nucleo"],
  ["poco", "tuboRamal"],
  ["tuboRamal", "tuboCotovelo"],
  ["tuboCotovelo", "cupulaBotas"],
  ["cupulaBotas", "tuboCupula"],
  ["tuboCupula", "travessiaBotas"],
].map(([a, b]) => ligar(a, b));

/**
 * Apoios estáticos. Formas:
 * - `rocha`: caixa de colisão com visual de rocha irregular (os lados incham para fora, o topo é plano);
 *   `espessura` faz laje (sem ela vai até o piso da sala);
 * - `hex`: coluna de basalto hexagonal do piso até `topo` (`raio` = circunscrito);
 * - `metal`: caixa de máquina (forja) ou carga (pouso).
 * Face encostada na parede da sala entra na rocha (o visual não fica solto da casca).
 * @typedef {{ id: string, sala: string, forma: "rocha" | "hex" | "metal", topo: number,
 *   x: number | [number, number], z: number | [number, number], raio?: number, espessura?: number }} Apoio
 */

/** @type {Apoio[]} */
export const APOIOS = [
  // Lago: praia segura (flutuar pela primeira vez sem lava embaixo), depois colunas sobre a lava
  { id: "lagoEntrada", sala: "lago", forma: "rocha", x: [20, 25], z: [-5, 5], topo: 0 },
  { id: "lagoPraia", sala: "lago", forma: "rocha", x: [25, 36], z: [-9, 9], topo: -0.8 },
  { id: "lagoC1", sala: "lago", forma: "hex", x: 27.5, z: 0, raio: 1.2, topo: 0.5 },
  { id: "lagoC2", sala: "lago", forma: "hex", x: 34.5, z: -1, raio: 1.2, topo: 1 },
  { id: "lagoC3", sala: "lago", forma: "hex", x: 39, z: -3.5, raio: 1.2, topo: 0.6 },
  { id: "lagoC5", sala: "lago", forma: "hex", x: 47.5, z: 2, raio: 1.3, topo: 1.4 },
  { id: "lagoSaida", sala: "lago", forma: "rocha", x: [59, 64], z: [-5, 5], topo: 0 },
  { id: "lagoIlha1", sala: "lago", forma: "hex", x: 44, z: 9, raio: 2.2, topo: 0.2 },
  { id: "lagoIlha2", sala: "lago", forma: "hex", x: 54, z: -9, raio: 1.8, topo: 0.4 },

  // Câmara de basalto (arena 1): coberturas baixas e pilares até o teto
  { id: "a1Rocha1", sala: "arena1", forma: "rocha", x: [81, 83], z: [-4.5, -1.5], topo: 1.3 },
  { id: "a1Rocha2", sala: "arena1", forma: "rocha", x: [80.5, 83.5], z: [5, 6.6], topo: 1.2 },
  { id: "a1Rocha3", sala: "arena1", forma: "rocha", x: [94, 96.5], z: [-11, -9], topo: 1.4 },
  { id: "a1Rocha4", sala: "arena1", forma: "rocha", x: [94.5, 96.5], z: [8.5, 11], topo: 1.2 },
  { id: "a1Rocha5", sala: "arena1", forma: "rocha", x: [88, 90], z: [6, 8.5], topo: 1.1 },
  { id: "a1Pilar1", sala: "arena1", forma: "hex", x: 90, z: 0, raio: 1.4, topo: 12 },
  { id: "a1Pilar2", sala: "arena1", forma: "hex", x: 78, z: 9, raio: 1, topo: 12 },
  { id: "a1Pilar3", sala: "arena1", forma: "hex", x: 89, z: -9, raio: 1.1, topo: 12 },

  // Poço vertical: lajes em espiral subindo 18 m
  { id: "pocoEntrada", sala: "poco", forma: "rocha", x: [82, 90], z: [-28, -24], topo: 0 },
  { id: "pocoL1", sala: "poco", forma: "rocha", x: [92.5, 100], z: [-30, -26], topo: 2, espessura: 1.4 },
  { id: "pocoL2", sala: "poco", forma: "rocha", x: [96, 100], z: [-36, -32], topo: 4, espessura: 1.4 },
  { id: "pocoL3", sala: "poco", forma: "rocha", x: [96, 100], z: [-42, -38], topo: 6, espessura: 1.4 },
  { id: "pocoL4", sala: "poco", forma: "rocha", x: [91, 95], z: [-48, -44], topo: 8, espessura: 1.4 },
  { id: "pocoL5", sala: "poco", forma: "rocha", x: [80, 84], z: [-48, -45], topo: 10, espessura: 1.4 },
  { id: "pocoL6", sala: "poco", forma: "rocha", x: [76, 79], z: [-43, -39], topo: 12, espessura: 1.4 },
  { id: "pocoL7", sala: "poco", forma: "rocha", x: [76, 79], z: [-35, -31], topo: 13.5, espessura: 1.4 },
  { id: "pocoL8", sala: "poco", forma: "hex", x: 86, z: -34, raio: 1.5, topo: 15.5 },
  { id: "pocoSaida", sala: "poco", forma: "rocha", x: [82, 90], z: [-48, -44], topo: 18, espessura: 2 },

  // Rio de lava: elevador, laje alta, trilho, colunas e o vão do dash (com banco seguro embaixo)
  { id: "rioEntrada", sala: "rio", forma: "rocha", x: [82, 90], z: [-62, -58], topo: 18 },
  { id: "rioR1", sala: "rio", forma: "rocha", x: [66, 72], z: [-74, -69], topo: 22, espessura: 2 },
  { id: "rioR2", sala: "rio", forma: "hex", x: 30.5, z: -68.5, raio: 1.2, topo: 20.5 },
  { id: "rioR3", sala: "rio", forma: "hex", x: 26.5, z: -66, raio: 1.4, topo: 20 },
  { id: "rioBanco", sala: "rio", forma: "rocha", x: [13, 24], z: [-72, -60], topo: 15 },
  { id: "rioDegrau", sala: "rio", forma: "rocha", x: [13, 15.5], z: [-65, -62], topo: 16.6 },
  { id: "rioSaida", sala: "rio", forma: "rocha", x: [7, 13], z: [-70, -62], topo: 18 },

  // Forja antiga (arena 2): fornalha, bigornas e pilares
  { id: "fForno", sala: "forja", forma: "metal", x: [-20.5, -17.5], z: [-67.5, -64.5], topo: 21 },
  { id: "fBigorna1", sala: "forja", forma: "metal", x: [-12, -9], z: [-61, -59.5], topo: 19.2 },
  { id: "fBigorna2", sala: "forja", forma: "metal", x: [-12, -9], z: [-72.5, -71], topo: 19.2 },
  { id: "fCaixa", sala: "forja", forma: "metal", x: [-7, -5.5], z: [-68, -64], topo: 19.1 },
  { id: "fRocha1", sala: "forja", forma: "rocha", x: [-26, -23.5], z: [-59, -56.5], topo: 19.3 },
  { id: "fRocha2", sala: "forja", forma: "rocha", x: [-26, -23.5], z: [-75.5, -73], topo: 19.3 },
  { id: "fPilar1", sala: "forja", forma: "hex", x: -15, z: -58, raio: 1.1, topo: 30 },
  { id: "fPilar2", sala: "forja", forma: "hex", x: -15, z: -74, raio: 1.1, topo: 30 },

  // Núcleo: ponte quebrada até a ilha (o dash agora é obrigatório)
  { id: "nucleoEntrada", sala: "nucleo", forma: "rocha", x: [-43, -37], z: [-70, -62], topo: 18 },
  { id: "nucleoIlha", sala: "nucleo", forma: "hex", x: -60.2, z: -66, raio: 6, topo: 18 },

  // Cúpula das botas: coberturas baixas e pilares até o teto
  { id: "cbRocha1", sala: "cupulaBotas", forma: "rocha", x: [108, 110.4], z: [-58.2, -55.6], topo: 9.2 },
  { id: "cbRocha2", sala: "cupulaBotas", forma: "rocha", x: [114.2, 116.6], z: [-68.4, -65.8], topo: 9.3 },
  { id: "cbRocha3", sala: "cupulaBotas", forma: "rocha", x: [121.4, 123.8], z: [-57.2, -54.8], topo: 9.15 },
  { id: "cbRocha4", sala: "cupulaBotas", forma: "rocha", x: [118.6, 121], z: [-66.8, -64.4], topo: 9.25 },
  { id: "cbPilar1", sala: "cupulaBotas", forma: "hex", x: 112.5, z: -62.5, raio: 1.15, topo: topoSobCupula(112.5, -62.5, 1.15) },
  { id: "cbPilar2", sala: "cupulaBotas", forma: "hex", x: 121, z: -61.2, raio: 1.05, topo: topoSobCupula(121, -61.2, 1.05) },
  { id: "cbPilar3", sala: "cupulaBotas", forma: "hex", x: 116.4, z: -52.2, raio: 0.95, topo: topoSobCupula(116.4, -52.2, 0.95) },

  // Travessia das botas: cada vão é o dobro do anterior; a sala alonga para caber o altar
  { id: "botasEntrada", sala: "travessiaBotas", forma: "rocha", x: [136, 140], z: [-62.4, -57.2], topo: 8 },
  { id: "botasP1", sala: "travessiaBotas", forma: "rocha", x: [143.36, 146.66], z: [-61.6, -58], topo: 8, espessura: 1.2 },
  { id: "botasP2", sala: "travessiaBotas", forma: "rocha", x: [149.66, 152.96], z: [-61.6, -58], topo: 8.45, espessura: 1.2 },
  { id: "botasC1", sala: "travessiaBotas", forma: "rocha", x: [156.08, 159.38], z: [-61.6, -58], topo: 8.15, espessura: 1.2 },
  { id: "botasAltar", sala: "travessiaBotas", forma: "rocha", x: [171.14, 176.42], z: [-63.2, -56.4], topo: 8.8 },
];

/**
 * Plataformas móveis (colisor cinemático). `trilho` e `elevador` vão de `de` a `ate` (topo da
 * plataforma) com pausa nas pontas; `desaba` treme ao ser pisada, cai e volta.
 * @typedef {{ id: string, sala: string, tipo: "trilho" | "elevador" | "desaba", forma: "caixa" | "hex",
 *   medidas?: [number, number, number], raio?: number, de?: [number, number, number],
 *   ate?: [number, number, number], periodo?: number, pausa?: number, fase?: number,
 *   x?: number, z?: number, topo?: number }} Plataforma
 *   medidas: largura, espessura, profundidade da caixa
 */

/** @type {Plataforma[]} */
export const PLATAFORMAS = [
  { id: "lagoT1", sala: "lago", tipo: "trilho", forma: "caixa", medidas: [2.6, 0.5, 2.6], de: [51, 1.2, 2], ate: [56.5, 1.2, 2], periodo: 5, pausa: 0.8 },
  { id: "lagoC4", sala: "lago", tipo: "desaba", forma: "hex", x: 43.5, z: -1, raio: 1.1, topo: 0.8 },
  { id: "pocoL9", sala: "poco", tipo: "desaba", forma: "hex", x: 89.5, z: -37.5, raio: 1.2, topo: 16.5 },
  { id: "rioElevador", sala: "rio", tipo: "elevador", forma: "caixa", medidas: [3, 0.5, 3], de: [79.5, 16, -65.5], ate: [79.5, 22, -65.5], periodo: 7, pausa: 1.2 },
  { id: "rioTrilho", sala: "rio", tipo: "trilho", forma: "caixa", medidas: [3, 0.5, 3], de: [62, 21, -70.5], ate: [36, 21, -70.5], periodo: 14, pausa: 1 },
  { id: "botasTrilho", sala: "travessiaBotas", tipo: "trilho", forma: "caixa", medidas: [3, 0.5, 3], de: [164.04, 8.4, -59.8], ate: [166.64, 8.4, -59.8], periodo: 6, pausa: 0.8 },
];

/**
 * Rota principal para o teste de alcance: [de, para, mecânica mínima].
 * @type {[string, string, "pulo" | "flutuar" | "dash"][]}
 */
export const ROTA = [
  ["lagoEntrada", "lagoC1", "pulo"],
  ["lagoC1", "lagoC2", "flutuar"],
  ["lagoC2", "lagoC3", "pulo"],
  ["lagoC3", "lagoC4", "pulo"],
  ["lagoC4", "lagoC5", "pulo"],
  ["lagoC5", "lagoT1", "pulo"],
  ["lagoT1", "lagoSaida", "pulo"],
  ["pocoEntrada", "pocoL1", "pulo"],
  ["pocoL1", "pocoL2", "pulo"],
  ["pocoL2", "pocoL3", "pulo"],
  ["pocoL3", "pocoL4", "pulo"],
  ["pocoL4", "pocoL5", "flutuar"],
  ["pocoL5", "pocoL6", "pulo"],
  ["pocoL6", "pocoL7", "flutuar"],
  ["pocoL7", "pocoL8", "flutuar"],
  ["pocoL8", "pocoL9", "pulo"],
  ["pocoL9", "pocoSaida", "flutuar"],
  ["rioEntrada", "rioElevador", "pulo"],
  ["rioElevador", "rioR1", "flutuar"],
  ["rioR1", "rioTrilho", "pulo"],
  ["rioTrilho", "rioR2", "pulo"],
  ["rioR2", "rioR3", "pulo"],
  ["rioR3", "rioSaida", "dash"],
  ["rioBanco", "rioDegrau", "pulo"],
  ["rioDegrau", "rioSaida", "pulo"],
  ["nucleoEntrada", "nucleoIlha", "dash"],
];

/**
 * Gêiseres na lava: borbulham (aviso), jorram e descansam. `altura`: topo do jato acima da lava.
 * @type {{ id: string, sala: string, x: number, z: number, raio: number, altura: number, periodo: number, fase: number }[]}
 */
export const GEISERES = [
  { id: "botasG1", sala: "travessiaBotas", x: 148.2, z: -67.4, raio: 1, altura: 5.5, periodo: 5.2, fase: 1.4 },
  { id: "pocoG1", sala: "poco", x: 91.3, z: -27.5, raio: 0.9, altura: 5, periodo: 4.5, fase: 0 },
  { id: "pocoG2", sala: "poco", x: 82.2, z: -33.5, raio: 1, altura: 19, periodo: 5.5, fase: 2 },
  { id: "rioG1", sala: "rio", x: 55, z: -62, raio: 1.1, altura: 10, periodo: 6, fase: 1 },
  { id: "nucleoG1", sala: "nucleo", x: -49, z: -57.5, raio: 1.2, altura: 16, periodo: 7, fase: 0.5 },
  { id: "nucleoG2", sala: "nucleo", x: -49, z: -74.5, raio: 1.2, altura: 16, periodo: 7, fase: 4 },
];

/**
 * Cascatas de lava presas a uma parede (`parede`: n = z mínimo, s = z máximo, o = x mínimo, l = x máximo).
 * @type {{ sala: string, parede: "n" | "s" | "o" | "l", centro: number, largura: number }[]}
 */
export const CASCATAS = [
  { sala: "lago", parede: "n", centro: 40, largura: 3 },
  { sala: "lago", parede: "n", centro: 53, largura: 2 },
  { sala: "lago", parede: "s", centro: 31, largura: 2.5 },
  { sala: "poco", parede: "o", centro: -27, largura: 2 },
  { sala: "poco", parede: "l", centro: -46, largura: 1.6 },
  { sala: "travessiaBotas", parede: "n", centro: 151.3, largura: 2.2 },
  { sala: "rio", parede: "n", centro: 17, largura: 3 },
  { sala: "rio", parede: "n", centro: 50, largura: 4 },
  { sala: "rio", parede: "n", centro: 76, largura: 2.5 },
  { sala: "nucleo", parede: "o", centro: -60, largura: 3 },
  { sala: "nucleo", parede: "o", centro: -72, largura: 3 },
  { sala: "nucleo", parede: "n", centro: -53, largura: 4 },
];

/**
 * Estações de salvamento: tocar ativa e passa a ser o ponto de renascer.
 * @type {{ id: string, sala: string, estacao: [number, number, number], giro: number,
 *   renascer: [number, number, number], rumo: number }[]}
 *   giro: para onde o painel da estação olha
 */
export const CHECKPOINTS = [
  { id: "pouso", sala: "galeria", estacao: [16, 0, 32.2], giro: SUL, renascer: [16, 0, 40], rumo: SUL },
  { id: "arena1", sala: "arena1", estacao: [75, 0, -8], giro: SUL, renascer: [75.5, 0, 0], rumo: LESTE },
  { id: "tubo4", sala: "tubo4", estacao: [87.5, 18, -53], giro: OESTE, renascer: [86, 18, -51], rumo: NORTE },
  { id: "forja", sala: "forja", estacao: [-4, 18, -57], giro: SUL, renascer: [-4, 18, -66], rumo: OESTE },
  { id: "nucleo", sala: "nucleo", estacao: [-60.2, 18, -61.5], giro: SUL, renascer: [-60.2, 18, -66], rumo: OESTE },
  { id: "cotovelo", sala: "tuboCotovelo", estacao: [98.3, 8, -55.6], giro: SUL, renascer: [97.4, 8, -54.6], rumo: LESTE },
];

/** Androides Pratas das duas arenas (o `y` vem do piso da arena ao encaixar). */
export const DEFENSORAS = [
  { arena: "arena1", posto: { x: 93, z: -4, rumo: OESTE } },
  {
    arena: "arena1",
    posto: { x: 96, z: 4, rumo: OESTE },
    rota: [{ x: 86, z: 11, espera: 2 }, { x: 97, z: 11, espera: 2 }, { x: 97, z: -2, espera: 1.5 }],
  },
  { arena: "arena1", posto: { x: 85, z: -11.5, rumo: OESTE } },
  { arena: "arena1", armadilha: true, posto: { x: 79, z: -8, rumo: SUL } },
  { arena: "forja", posto: { x: -21, z: -60, rumo: LESTE } },
  {
    arena: "forja",
    posto: { x: -23, z: -70, rumo: LESTE },
    rota: [{ x: -25, z: -64, espera: 2 }, { x: -13, z: -76, espera: 2 }, { x: -9, z: -66, espera: 1.5 }],
  },
  { arena: "forja", posto: { x: -14, z: -66, rumo: LESTE } },
  { arena: "cupulaBotas", posto: { x: 118.5, z: -56.5, rumo: OESTE } },
  {
    arena: "cupulaBotas",
    posto: { x: 124.5, z: -66.5, rumo: OESTE },
    rota: [{ x: 123, z: -70, espera: 2 }, { x: 126.5, z: -64, espera: 1.5 }, { x: 122, z: -58, espera: 2 }],
  },
  { arena: "cupulaBotas", posto: { x: 110.5, z: -68, rumo: LESTE } },
  { arena: "cupulaBotas", armadilha: true, posto: { x: 114, z: -54.5, rumo: SUL } },
];

/** Pedestal das botas de foguete pairante, no altar da travessia. */
export const PEDESTAL_BOTAS = Object.freeze({
  sala: "travessiaBotas",
  posicao: /** @type {[number, number, number]} */ ([174.12, 8.8, -59.8]),
  raio: 1.7,
});

/**
 * Rota até as botas: vãos com o dobro da distância anterior, ida e volta.
 * @type {[string, string, "pulo"][]}
 */
export const ROTA_BOTAS = [
  ["botasEntrada", "botasP1", "pulo"],
  ["botasP1", "botasP2", "pulo"],
  ["botasP2", "botasC1", "pulo"],
  ["botasC1", "botasTrilho", "pulo"],
  ["botasTrilho", "botasAltar", "pulo"],
  ["botasAltar", "botasTrilho", "pulo"],
  ["botasTrilho", "botasC1", "pulo"],
  ["botasC1", "botasP2", "pulo"],
  ["botasP2", "botasP1", "pulo"],
  ["botasP1", "botasEntrada", "pulo"],
];

/** Onde a exploração começa: na baía 7, de costas para a escotilha, vendo a plataforma e o cânion. */
export const PONTO_INICIAL = [...INICIO.ponto];
export const RUMO_INICIAL = Math.atan2(INICIO.alvo[0] - PONTO_INICIAL[0], INICIO.alvo[1] - PONTO_INICIAL[2]);
export { LESTE, OESTE, NORTE, SUL };
