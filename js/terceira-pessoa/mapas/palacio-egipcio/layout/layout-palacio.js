/**
 * Planta do Palácio Egípcio. 1 unidade = 1 m; +X leste, −Z norte.
 * A fachada olha para o sul (+Z). Visual, colisão, minimapa, luz e testes leem estes dados.
 */

import { rumoDe } from "../../universidade/comum/posicionamento.js";

export const AREA = Object.freeze({ x0: -72, x1: 72, z0: -62, z1: 74 });
export const PALACIO = Object.freeze({ x0: -38, x1: 38, z0: -44.4, z1: 18.4 });
export const PAREDE = 0.86;
export const ALTURA_SALA = 5.4;
export const ALTURA_HIPOSTILO = 7.2;
export const TERRACO_Y = 7.45;
export const PEITORIL = 1.12;
export const DIRECAO_SOL = Object.freeze([0.42, 0.28, 0.86]);

export const SALAS = Object.freeze([
  { id: "vestibulo", nome: "Vestíbulo da guarda", x: [-4.1, 4.1], z: [12.2, 17.6], y: 0, altura: 6.2, teto: true, superficie: "pedra" },
  { id: "patio", nome: "Primeiro pátio", x: [-14.6, 14.6], z: [1.0, 12.2], y: 0, altura: 8, teto: false, superficie: "pedra" },
  { id: "hipostilo", nome: "Sala hipóstila", x: [-12.6, 12.6], z: [-12.2, 1.0], y: 0, altura: ALTURA_HIPOSTILO, teto: true, superficie: "pedra" },
  { id: "trono", nome: "Sala do trono", x: [-8.6, 8.6], z: [-22.0, -12.2], y: 0, altura: 6.4, teto: true, superficie: "pedra" },
  { id: "antessala", nome: "Antessala real", x: [-19.9, -8.6], z: [-22.0, -12.8], y: 0, altura: ALTURA_SALA, teto: true, superficie: "madeira" },
  { id: "quarto", nome: "Câmara real", x: [-19.9, -8.6], z: [-31.6, -22.0], y: 0, altura: ALTURA_SALA, teto: true, superficie: "madeira" },
  { id: "banho", nome: "Casa de banho", x: [-19.9, -8.6], z: [-40.2, -31.6], y: 0, altura: ALTURA_SALA, teto: true, superficie: "pedra" },
  { id: "cozinha", nome: "Cozinha e padaria", x: [12.6, 19.9], z: [-8.2, 0.6], y: 0, altura: ALTURA_SALA, teto: true, superficie: "pedra" },
  { id: "depositos", nome: "Depósitos", x: [12.6, 19.9], z: [-22.0, -8.2], y: 0, altura: ALTURA_SALA, teto: true, superficie: "pedra" },
  { id: "capela", nome: "Capela palaciana", x: [-6.6, 6.6], z: [-35.4, -22.0], y: 0, altura: 6.0, teto: true, superficie: "pedra" },
  { id: "tesouro", nome: "Tesouro", x: [-5.2, 5.2], z: [-43.6, -35.4], y: 0, altura: 4.8, teto: true, superficie: "pedra" },
  { id: "jardim", nome: "Jardim com lago", x: [14.6, 32.2], z: [1.0, 14.2], y: 0, altura: 8, teto: false, superficie: "pedra" },
  { id: "terraco", nome: "Terraço", x: [-12.6, 12.6], z: [-22.0, 1.0], y: TERRACO_Y, altura: 3.2, teto: false, superficie: "pedra" },
]);

/**
 * Portas entre salas. `eixo` é o da parede; `plano` a coordenada da parede; `faixa` o vão.
 * `tranca` aponta a chave do mistério que libera a folha.
 */
export const PORTAS = Object.freeze([
  { id: "pilono", a: "vestibulo", b: null, eixo: "z", plano: 17.6, faixa: [-2.3, 2.3], largura: 4.6, altura: 5.2, folhas: false },
  { id: "vestibulo-patio", a: "vestibulo", b: "patio", eixo: "z", plano: 12.2, faixa: [-2.2, 2.2], largura: 4.4, altura: 4.6, folhas: false },
  { id: "patio-hipostilo", a: "patio", b: "hipostilo", eixo: "z", plano: 1.0, faixa: [-2.4, 2.4], largura: 4.8, altura: 4.8, folhas: false },
  { id: "hipostilo-trono", a: "hipostilo", b: "trono", eixo: "z", plano: -12.2, faixa: [-2.2, 2.2], largura: 4.4, altura: 4.6, folhas: false },
  { id: "hipostilo-cozinha", a: "hipostilo", b: "cozinha", eixo: "x", plano: 12.6, faixa: [-5.2, -2.8], largura: 2.4, altura: 3.4, folhas: true, aberta: true },
  { id: "cozinha-depositos", a: "cozinha", b: "depositos", eixo: "z", plano: -8.2, faixa: [14.8, 17.4], largura: 2.6, altura: 3.2, folhas: true, aberta: true },
  { id: "hipostilo-escada", a: "hipostilo", b: null, eixo: "x", plano: -12.6, faixa: [-1.4, 0.6], largura: 2.0, altura: 3.2, folhas: false },
  { id: "patio-jardim", a: "patio", b: "jardim", eixo: "x", plano: 14.6, faixa: [6.2, 8.8], largura: 2.6, altura: 3.4, folhas: true, tranca: "jardim" },
  { id: "trono-antessala", a: "trono", b: "antessala", eixo: "x", plano: -8.6, faixa: [-18.6, -16.0], largura: 2.6, altura: 3.4, folhas: true, tranca: "apartamentos" },
  { id: "antessala-quarto", a: "antessala", b: "quarto", eixo: "z", plano: -22.0, faixa: [-16.0, -13.4], largura: 2.6, altura: 3.2, folhas: true, aberta: true },
  { id: "quarto-banho", a: "quarto", b: "banho", eixo: "z", plano: -31.6, faixa: [-16.0, -13.4], largura: 2.6, altura: 3.2, folhas: true, aberta: true },
  { id: "trono-capela", a: "trono", b: "capela", eixo: "z", plano: -22.0, faixa: [-1.5, 1.5], largura: 3.0, altura: 3.8, folhas: true, tranca: "capela" },
  { id: "capela-tesouro", a: "capela", b: "tesouro", eixo: "z", plano: -35.4, faixa: [-1.3, 1.3], largura: 2.6, altura: 3.4, folhas: true, tranca: "tesouro" },
]);

export const MOVEIS = Object.freeze([
  { id: "banco-guarda-e", sala: "vestibulo", tipo: "banco", x: -2.6, z: 15.0, giro: Math.PI / 2, solido: true, medidas: [0.55, 0.48, 1.8] },
  { id: "banco-guarda-d", sala: "vestibulo", tipo: "banco", x: 2.6, z: 15.0, giro: -Math.PI / 2, solido: true, medidas: [0.55, 0.48, 1.8] },
  { id: "jarro-guarda", sala: "vestibulo", tipo: "jarro", x: -3.2, z: 13.2, giro: 0, solido: false, medidas: [0.4, 0.9, 0.4] },
  { id: "lanca-guarda", sala: "vestibulo", tipo: "lanceiro", x: 3.2, z: 13.4, giro: 0, solido: true, medidas: [0.4, 2.2, 0.4] },
  { id: "bacia-patio-e", sala: "patio", tipo: "bacia", x: -8.5, z: 6.4, giro: 0, solido: true, medidas: [1.4, 0.7, 1.4] },
  { id: "bacia-patio-d", sala: "patio", tipo: "bacia", x: 8.5, z: 6.4, giro: 0, solido: true, medidas: [1.4, 0.7, 1.4] },
  { id: "braseiro-patio-e", sala: "patio", tipo: "braseiro", x: -4.2, z: 3.2, giro: 0, solido: true, medidas: [0.7, 1.1, 0.7] },
  { id: "braseiro-patio-d", sala: "patio", tipo: "braseiro", x: 4.2, z: 3.2, giro: 0, solido: true, medidas: [0.7, 1.1, 0.7] },
  { id: "esteira-hipo", sala: "hipostilo", tipo: "esteira", x: 0, z: -5.4, giro: 0, solido: false, medidas: [4.8, 0.04, 8.4] },
  { id: "lampada-hipo-e", sala: "hipostilo", tipo: "lampada", x: -6.4, z: -5.6, giro: 0, solido: false, medidas: [0.3, 1.2, 0.3] },
  { id: "lampada-hipo-d", sala: "hipostilo", tipo: "lampada", x: 6.4, z: -5.6, giro: 0, solido: false, medidas: [0.3, 1.2, 0.3] },
  { id: "estrado-trono", sala: "trono", tipo: "estrado", x: 0, z: -19.4, giro: 0, solido: true, medidas: [4.2, 0.42, 2.6] },
  { id: "trono", sala: "trono", tipo: "trono", x: 0, z: -19.6, giro: 0, solido: true, medidas: [1.3, 1.7, 1.1] },
  { id: "mesa-oferenda", sala: "trono", tipo: "mesa", x: 0, z: -16.4, giro: 0, solido: true, medidas: [1.6, 0.85, 0.8] },
  { id: "banco-trono-e", sala: "trono", tipo: "banco", x: -3.4, z: -16.6, giro: Math.PI / 2, solido: true, medidas: [0.5, 0.46, 1.4] },
  { id: "banco-trono-d", sala: "trono", tipo: "banco", x: 3.4, z: -16.6, giro: -Math.PI / 2, solido: true, medidas: [0.5, 0.46, 1.4] },
  { id: "bau-antessala", sala: "antessala", tipo: "bau", x: -17.6, z: -17.4, giro: Math.PI / 2, solido: true, medidas: [1.1, 0.7, 0.55] },
  { id: "cadeira-antessala", sala: "antessala", tipo: "cadeira", x: -12.4, z: -17.2, giro: Math.PI, solido: true, medidas: [0.55, 0.9, 0.55] },
  { id: "cama-real", sala: "quarto", tipo: "cama", x: -14.4, z: -27.2, giro: 0, solido: true, medidas: [2.1, 0.7, 1.2] },
  { id: "bau-quarto", sala: "quarto", tipo: "bau", x: -17.8, z: -24.2, giro: 0, solido: true, medidas: [1.0, 0.65, 0.5] },
  { id: "lampada-quarto", sala: "quarto", tipo: "lampada", x: -11.0, z: -24.4, giro: 0, solido: false, medidas: [0.3, 1.2, 0.3] },
  { id: "laje-banho", sala: "banho", tipo: "laje", x: -14.2, z: -36.4, giro: 0, solido: true, medidas: [1.8, 0.18, 1.2] },
  { id: "jarro-banho", sala: "banho", tipo: "jarro", x: -17.8, z: -38.4, giro: 0, solido: false, medidas: [0.4, 0.85, 0.4] },
  { id: "estela-banho", sala: "banho", tipo: "estela", x: -14.2, z: -39.6, giro: 0, solido: true, medidas: [0.7, 1.8, 0.22] },
  { id: "forno", sala: "cozinha", tipo: "forno", x: 18.2, z: -2.4, giro: -Math.PI / 2, solido: true, medidas: [1.4, 1.3, 1.2] },
  { id: "moinho", sala: "cozinha", tipo: "moinho", x: 14.6, z: -1.6, giro: 0, solido: true, medidas: [0.9, 0.7, 0.9] },
  { id: "anfora-cozinha", sala: "cozinha", tipo: "jarro", x: 18.4, z: -6.6, giro: 0, solido: false, medidas: [0.45, 1.0, 0.45] },
  { id: "jarros-deposito", sala: "depositos", tipo: "jarros", x: 18.0, z: -12.4, giro: 0, solido: true, medidas: [1.6, 1.1, 0.8] },
  { id: "bau-deposito", sala: "depositos", tipo: "bau", x: 14.6, z: -18.8, giro: 0, solido: true, medidas: [1.15, 0.7, 0.55] },
  { id: "selo-real", sala: "depositos", tipo: "selo", x: 14.6, z: -18.8, giro: 0, solido: false, medidas: [0.3, 0.2, 0.3] },
  { id: "cesto-grao", sala: "depositos", tipo: "cesto", x: 18.2, z: -19.4, giro: 0, solido: true, medidas: [0.9, 0.7, 0.9] },
  { id: "naos", sala: "capela", tipo: "naos", x: 0, z: -33.4, giro: 0, solido: true, medidas: [1.6, 2.2, 1.2] },
  { id: "mesa-capela", sala: "capela", tipo: "mesa", x: 0, z: -30.6, giro: 0, solido: true, medidas: [1.4, 0.85, 0.7] },
  { id: "braseiro-capela", sala: "capela", tipo: "braseiro", x: -3.6, z: -28.4, giro: 0, solido: true, medidas: [0.7, 1.1, 0.7] },
  { id: "bau-tesouro", sala: "tesouro", tipo: "bau", x: 0, z: -40.6, giro: 0, solido: true, medidas: [1.4, 0.8, 0.7] },
  { id: "ouro-tesouro", sala: "tesouro", tipo: "jarros", x: -3.2, z: -40.8, giro: 0, solido: true, medidas: [1.2, 0.9, 0.7] },
  { id: "palmeira-jardim", sala: "jardim", tipo: "palmeira", x: 24.4, z: 4.2, giro: 0.4, solido: true, medidas: [0.5, 5.5, 0.5] },
  { id: "palmeira-jardim-2", sala: "jardim", tipo: "palmeira", x: 28.6, z: 11.4, giro: 1.2, solido: true, medidas: [0.5, 5.2, 0.5] },
  { id: "banco-terraco", sala: "terraco", tipo: "banco", x: 0, z: -8, giro: 0, solido: true, medidas: [1.8, 0.46, 0.5] },
]);

export const COLUNAS = Object.freeze([
  ...[-10.4, 10.4].flatMap((x) => [3.2, 6.6, 10.0].map((z) => ({ sala: "patio", x, z, altura: 5.2, raio: 0.42 }))),
  ...[-8.2, -4.1, 4.1, 8.2].flatMap((x) => [-3.2, -8.0].map((z) => ({ sala: "hipostilo", x, z, altura: 6.6, raio: 0.48 }))),
  ...[-5.4, 5.4].map((x) => ({ sala: "trono", x, z: -14.6, altura: 5.6, raio: 0.4 })),
]);

export const ESCADA_TERRACO = Object.freeze({
  id: "escada-terraco",
  x: [-18.4, -15.65],
  z0: -0.1,
  z1: -11.2,
  y0: 0,
  y1: TERRACO_Y,
});

export const PISCINA = Object.freeze({ x: [22.2, 28.4], z: [6.4, 11.6], y: -0.35 });

const salaPorId = Object.fromEntries(SALAS.map((s) => [s.id, s]));

export function salaEm(x, z, y = 0) {
  if (y > TERRACO_Y - 0.6) {
    const t = salaPorId.terraco;
    if (x >= t.x[0] && x <= t.x[1] && z >= t.z[0] && z <= t.z[1]) return t;
  }
  for (const s of SALAS) {
    if (s.id === "terraco") continue;
    if (x >= s.x[0] && x <= s.x[1] && z >= s.z[0] && z <= s.z[1]) return s;
  }
  return null;
}

export function superficieEm(p) {
  const s = salaEm(p.x, p.z, p.y);
  return s?.superficie ?? "areia";
}

export function dentroDaArea(x, z, folga = 0) {
  return x >= AREA.x0 + folga && x <= AREA.x1 - folga && z >= AREA.z0 + folga && z <= AREA.z1 - folga;
}

export function alturaTerreno(x, z) {
  const dentro = Math.max(0, Math.max(PALACIO.x0 - 8 - x, x - (PALACIO.x1 + 8), PALACIO.z0 - 6 - z, z - (PALACIO.z1 + 18)));
  const duna = Math.sin(x * 0.035) * Math.cos(z * 0.028) * 0.55 + Math.sin(x * 0.09 + z * 0.04) * 0.18;
  const longe = Math.max(0, Math.hypot(x, z) - 90) * 0.012;
  return dentro < 1 ? 0 : duna * Math.min(1, dentro / 18) + longe;
}

function caixaMovel(m) {
  const [sx, sy, sz] = m.medidas;
  const c = Math.abs(Math.cos(m.giro)) > 0.5;
  const hx = (c ? sx : sz) / 2;
  const hz = (c ? sz : sx) / 2;
  return { x: [m.x - hx, m.x + hx], z: [m.z - hz, m.z + hz], y0: salaPorId[m.sala].y, y1: salaPorId[m.sala].y + sy };
}

export const LAJES = [
  { x: [AREA.x0, AREA.x1], z: [AREA.z0, AREA.z1], y: 0, base: -0.4 },
  { x: salaPorId.terraco.x, z: salaPorId.terraco.z, y: TERRACO_Y, base: TERRACO_Y - 0.28 },
  { x: [-18.4, -12.4], z: [-11.55, -11.05], y: TERRACO_Y, base: TERRACO_Y - 0.28 },
  { x: [-4.2, 4.2], z: [-20.7, -18.1], y: 0.42, base: 0 },
];

export const RAMPAS = [
  { x: ESCADA_TERRACO.x, z: [ESCADA_TERRACO.z1, ESCADA_TERRACO.z0], eixo: "z", h0: TERRACO_Y, h1: 0, base: -0.2 },
];

export function alturaRampa(r, _x, z) {
  const t = (z - r.z[0]) / (r.z[1] - r.z[0]);
  return r.h0 + (r.h1 - r.h0) * t;
}

function paredesDasSalas() {
  const barreiras = [];
  const visto = new Set();
  const add = (x, z, y0, y1) => {
    const chave = `${x[0].toFixed(2)}:${x[1].toFixed(2)}:${z[0].toFixed(2)}:${z[1].toFixed(2)}:${y0}`;
    if (visto.has(chave)) return;
    visto.add(chave);
    barreiras.push({ x, z, y0, y1 });
  };
  for (const s of SALAS) {
    if (s.id === "terraco") continue;
    const y0 = s.y;
    const y1 = s.y + s.altura;
    const vaosZ = PORTAS.filter((p) => p.eixo === "z" && (Math.abs(p.plano - s.z[0]) < 0.05 || Math.abs(p.plano - s.z[1]) < 0.05));
    const vaosX = PORTAS.filter((p) => p.eixo === "x" && (Math.abs(p.plano - s.x[0]) < 0.05 || Math.abs(p.plano - s.x[1]) < 0.05));
    for (const lado of [0, 1]) {
      const z0 = s.z[lado] - (lado ? 0 : PAREDE);
      const z1 = s.z[lado] + (lado ? PAREDE : 0);
      const cortes = vaosZ.filter((p) => Math.abs(p.plano - s.z[lado]) < 0.05).map((p) => p.faixa);
      let trechos = [[s.x[0] - PAREDE, s.x[1] + PAREDE]];
      for (const [a, b] of cortes) {
        trechos = trechos.flatMap(([p, q]) => {
          if (b <= p || a >= q) return [[p, q]];
          const r = [];
          if (a > p) r.push([p, a]);
          if (b < q) r.push([b, q]);
          return r;
        });
      }
      for (const [a, b] of trechos) if (b - a > 0.05) add([a, b], [z0, z1], y0, y1);
    }
    for (const lado of [0, 1]) {
      const x0 = s.x[lado] - (lado ? 0 : PAREDE);
      const x1 = s.x[lado] + (lado ? PAREDE : 0);
      const cortes = vaosX.filter((p) => Math.abs(p.plano - s.x[lado]) < 0.05).map((p) => p.faixa);
      let trechos = [[s.z[0], s.z[1]]];
      for (const [a, b] of cortes) {
        trechos = trechos.flatMap(([p, q]) => {
          if (b <= p || a >= q) return [[p, q]];
          const r = [];
          if (a > p) r.push([p, a]);
          if (b < q) r.push([b, q]);
          return r;
        });
      }
      for (const [a, b] of trechos) if (b - a > 0.05) add([x0, x1], [a, b], y0, y1);
    }
  }
  return barreiras;
}

export const PAREDES = paredesDasSalas();

export const BARREIRAS_FIXAS = [
  ...PAREDES,
  ...MOVEIS.filter((m) => m.solido).map(caixaMovel),
  ...COLUNAS.map((c) => ({ x: [c.x - c.raio, c.x + c.raio], z: [c.z - c.raio, c.z + c.raio], y0: 0, y1: c.altura })),
  { x: [PISCINA.x[0], PISCINA.x[1]], z: [PISCINA.z[0], PISCINA.z[1]], y0: -0.4, y1: 0.15 },
  { x: [-38, -20.4], z: [-44.4, -12.2], y0: 0, y1: 12 },
  { x: [20.4, 38], z: [-44.4, 0.6], y0: 0, y1: 12 },
  { x: [-38, -15.2], z: [1.0, 18.4], y0: 0, y1: 11 },
  { x: [32.6, 38], z: [1.0, 18.4], y0: 0, y1: 11 },
];

export function barreirasComPortas(abertas = new Set()) {
  const extra = [];
  for (const p of PORTAS) {
    if (!p.folhas) continue;
    if (p.aberta || abertas.has(p.id) || (p.tranca && abertas.has(p.tranca))) continue;
    if (p.eixo === "z") extra.push({ x: p.faixa, z: [p.plano - 0.12, p.plano + 0.12], y0: 0, y1: p.altura });
    else extra.push({ x: [p.plano - 0.12, p.plano + 0.12], z: p.faixa, y0: 0, y1: p.altura });
  }
  return [...BARREIRAS_FIXAS, ...extra];
}

export const GRADES = [
  { a: [-12.6, TERRACO_Y, -22.0], b: [12.6, TERRACO_Y, -22.0], altura: PEITORIL },
  { a: [-12.6, TERRACO_Y, 1.0], b: [12.6, TERRACO_Y, 1.0], altura: PEITORIL },
  { a: [-12.6, TERRACO_Y, -22.0], b: [-12.6, TERRACO_Y, -11.7], altura: PEITORIL },
  { a: [-12.6, TERRACO_Y, -10.7], b: [-12.6, TERRACO_Y, 1.0], altura: PEITORIL },
  { a: [12.6, TERRACO_Y, -22.0], b: [12.6, TERRACO_Y, 1.0], altura: PEITORIL },
];

export const PONTO_INICIAL = [0, 0, 56];
export const RUMO_INICIAL = rumoDe(0, -1);

export const PONTOS = Object.freeze({
  dromos: { posicao: [0, 0, 28], rumo: rumoDe(0, -1) },
  patio: { posicao: [0, 0, 6.4], rumo: rumoDe(0, -1) },
  hipostilo: { posicao: [0, 0, -5.5], rumo: rumoDe(0, -1) },
  trono: { posicao: [0, 0, -15.2], rumo: rumoDe(0, -1) },
  depositos: { posicao: [16.4, 0, -15.0], rumo: rumoDe(-1, 0) },
  terraco: { posicao: [2.4, TERRACO_Y, -6.2], rumo: rumoDe(0, 1) },
  quarto: { posicao: [-14.2, 0, -26.6], rumo: rumoDe(0, -1) },
  capela: { posicao: [0, 0, -28.8], rumo: rumoDe(0, -1) },
  tesouro: { posicao: [0, 0, -39.4], rumo: rumoDe(0, -1) },
});

export const ROTA_PUBLICA = [
  PONTO_INICIAL,
  [0, 0, 28],
  [0, 0, 15],
  [0, 0, 6.4],
  [0, 0, -5.5],
  [0, 0, -15.2],
  [6.5, 0, -4.0],
  [16.4, 0, -4.0],
  [16.4, 0, -15.0],
];

export const VOLUME_INTERNO = Object.freeze({
  min: [-20.4, 0, -44.0],
  max: [20.4, 8.0, 17.8],
});

export const INTERIORES = SALAS.filter((s) => s.teto);

export function portaPorId(id) {
  return PORTAS.find((p) => p.id === id) ?? null;
}

export function centroPorta(p) {
  const meio = (p.faixa[0] + p.faixa[1]) / 2;
  return p.eixo === "z" ? { x: meio, y: 0, z: p.plano } : { x: p.plano, y: 0, z: meio };
}
