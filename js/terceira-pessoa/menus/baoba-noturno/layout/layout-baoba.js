import { criarRuido, criarSorteio, suave } from "../../comum/ruido.js";
import { POSICAO_CAMERA, direcaoTela, escalaTela, noPlano, paraTela, pontoTela } from "./enquadramento.js";

export const ALCANCE = 4200;
/** Distância em que a serra começa a subir, bem atrás da aldeia. */
export const INICIO_SERRA = 1500;

const ruido = criarRuido(3101);
const ruido2 = criarRuido(3203);

export const DIRECAO_LUA = direcaoTela(0.33, 0.17);

/** Faixa da aldeia, bem longe, rente ao horizonte. */
export const ALDEIA = Object.freeze({ distancia: 330, profundidade: 26, u0: 0.36, u1: 1.02 });

/** Ponto do chão na coluna de tela `u`, à distância horizontal `d`. */
function noArco(u, d) {
  const r = direcaoTela(u, 0.64);
  const l = Math.hypot(r[0], r[2]);
  return [(r[0] / l) * d, (r[2] / l) * d];
}

export function alturaTerreno(x, z) {
  const d = Math.hypot(x, z);
  let h = ruido.fbm(x * 0.04, z * 0.04, 3) * 0.4 * suave(4, 30, d);
  h += ruido2.fbm(x * 0.35, z * 0.35, 2) * 0.05;
  h += ruido.fbm(x * 0.01 + 4, z * 0.01, 3) * 2 * suave(60, 300, d);
  // Leve elevação onde fica a aldeia, para as cabanas aparecerem sobre o capim.
  const faixa = 1 - suave(20, 90, Math.abs(d - ALDEIA.distancia - 10));
  if (faixa > 0) h = h * (1 - 0.7 * faixa) + faixa * (1.5 + suave(-10, 30, d - ALDEIA.distancia) * 2.5);
  const serra = suave(INICIO_SERRA, INICIO_SERRA + 900, d);
  if (serra > 0) {
    const pico = ruido2.cristas(x * 0.0008, z * 0.0008, 3);
    h += serra * (25 + pico * pico * 230);
    // Segunda cadeia, mais alta e mais distante.
    const fundo = suave(2900, 3800, d);
    if (fundo > 0) {
      const pico2 = ruido.cristas(x * 0.0006 + 3, z * 0.0006, 3);
      h += fundo * (50 + pico2 * pico2 * 220);
    }
  }
  return h;
}

/** Primeiro ponto do terreno atingido pelo raio de tela (u, v). */
export function chaoNaTela(u, v) {
  const r = direcaoTela(u, v);
  const y0 = POSICAO_CAMERA[1];
  let t0 = 0.5;
  for (let t = 0.5; t < ALCANCE; t *= 1.02) {
    if (y0 + r[1] * t <= alturaTerreno(r[0] * t, r[2] * t)) {
      let a = t0;
      let b = t;
      for (let i = 0; i < 16; i += 1) {
        const m = (a + b) / 2;
        if (y0 + r[1] * m <= alturaTerreno(r[0] * m, r[2] * m)) b = m;
        else a = m;
      }
      return [r[0] * b, alturaTerreno(r[0] * b, r[2] * b), r[2] * b];
    }
    t0 = t;
  }
  return noPlano(u, v, 0);
}

function marco(u, vBase, vTopo) {
  const [x, y, z] = chaoNaTela(u, vBase);
  const dist = Math.hypot(x, y - POSICAO_CAMERA[1], z);
  return { x, y, z, altura: pontoTela(u, vTopo, dist)[1] - y };
}

export const BAOBA = Object.freeze(marco(0.58, 0.735, 0.27));

function marcoDistante(u, dist, altura) {
  const [x, z] = noArco(u, dist);
  return { x, y: alturaTerreno(x, z), z, altura };
}

/** Acácias ao redor. */
export const ACACIAS = Object.freeze([
  marco(0.35, 0.675, 0.585),
  marcoDistante(0.435, 200, 9),
  marcoDistante(0.655, 220, 9),
  marcoDistante(0.85, 210, 10),
  marcoDistante(0.94, 160, 10),
]);

/** Núcleos da aldeia espalhados pelo horizonte: [u, largura em u, quantidade]. */
const NUCLEOS = [
  [0.395, 0.04, 7],
  [0.485, 0.07, 14],
  [0.705, 0.07, 12],
  [0.79, 0.08, 16],
  [0.895, 0.05, 9],
  [0.985, 0.05, 7],
];

/** Cabanas da aldeia distante, com as portas voltadas para a câmera. */
export const CABANAS = Object.freeze(
  (() => {
    const s = criarSorteio(3301);
    const lista = [];
    NUCLEOS.forEach(([u0, largura, n], nucleo) => {
      let feitas = 0;
      for (let tentativa = 0; tentativa < n * 30 && feitas < n; tentativa += 1) {
        const u = u0 + (s() - 0.5) * largura;
        const d = ALDEIA.distancia + (s() - 0.3) * ALDEIA.profundidade;
        const [x, z] = noArco(u, d);
        const tamanho = feitas === 0 && n >= 12 ? 1.6 : 0.95 + s() * 0.35;
        if (lista.some((o) => Math.hypot(o.x - x, o.z - z) < 2.4 * (o.tamanho + tamanho))) continue;
        lista.push({ x, y: alturaTerreno(x, z), z, tamanho, giro: Math.atan2(-x, -z) + (s() - 0.5) * 0.5, tom: s(), nucleo });
        feitas += 1;
      }
    });
    return lista;
  })(),
);

/** Uma fogueira diante de cada núcleo maior. */
export const FOGUEIRAS = Object.freeze(
  NUCLEOS.filter(([, , n]) => n >= 9).map(([u]) => {
    const [x, z] = noArco(u, ALDEIA.distancia - 12);
    return { x, y: alturaTerreno(x, z), z };
  }),
);

const PEDRAS_TELA = [
  [0.34, 0.84, 0.05],
  [0.68, 0.9, 0.06],
  [0.2, 0.95, 0.06],
  [0.55, 0.95, 0.04],
  [0.86, 0.97, 0.05],
  [0.45, 0.8, 0.025],
];
export const PEDRAS = Object.freeze(
  PEDRAS_TELA.map(([u, v, r]) => {
    const [x, y, z] = chaoNaTela(u, v);
    return { x, y, z, raio: escalaTela(Math.hypot(x, z)) * r };
  }),
);

/** Verdadeiro dentro da faixa ocupada pela aldeia. */
export function naAldeia(x, z, folga = 0) {
  const d = Math.hypot(x, z);
  if (d < ALDEIA.distancia - 20 - folga || d > ALDEIA.distancia + ALDEIA.profundidade + folga) return false;
  const [u] = paraTela(x, 0, z);
  return z < 0 && u > ALDEIA.u0 - 0.02 && u < ALDEIA.u1 + 0.02;
}

/** Touceiras altas que emolduram a base da tela. */
export function espalharTouceiras({ densidade = 1, semente = 3407 } = {}) {
  const s = criarSorteio(semente);
  const lista = [];
  const grupos = [[0.04, 1.02, 0.14], [0.13, 1.01, 0.08], [0.3, 1.04, 0.07], [0.5, 1.05, 0.06], [0.95, 1.02, 0.13], [0.85, 1.05, 0.07]];
  for (const [u, v, h] of grupos) {
    const [cx, , cz] = chaoNaTela(u, v);
    const metro = escalaTela(Math.hypot(cx, cz));
    const n = Math.round(26 * Math.max(0.5, densidade));
    for (let i = 0; i < n; i += 1) {
      const a = s() * Math.PI * 2;
      const r = Math.sqrt(s()) * metro * h * 0.6;
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r * 0.6;
      lista.push({ x, y: alturaTerreno(x, z), z, altura: metro * h * (0.5 + s() * 0.7), giro: s() * Math.PI * 2, tom: s() * 0.5 });
    }
  }
  return lista;
}

export function espalharAcaciasDistantes({ densidade = 1, semente = 3401 } = {}) {
  const s = criarSorteio(semente);
  const lista = [];
  const total = Math.round(120 * densidade);
  for (let i = 0; i < total; i += 1) {
    const d = 120 + 330 * s();
    const a = (s() - 0.5) * 2.4;
    const x = Math.sin(a) * d;
    const z = -Math.cos(a) * d;
    const altura = 6 + s() * 6;
    const giro = s() * Math.PI * 2;
    const tom = s();
    if (naAldeia(x, z, 15)) continue;
    // Poupa a vista da aldeia.
    const [u] = paraTela(x, 0, z);
    if (d < ALDEIA.distancia && u > ALDEIA.u0 && u < ALDEIA.u1 && tom < 0.75) continue;
    lista.push({ x, y: alturaTerreno(x, z), z, altura, giro, tom });
  }
  return lista;
}

export function espalharArbustos({ densidade = 1, semente = 3403 } = {}) {
  const s = criarSorteio(semente);
  const lista = [];
  const total = Math.round(160 * densidade);
  for (let i = 0; i < total; i += 1) {
    const d = 18 + 220 * s() ** 1.5;
    const a = (s() - 0.5) * 2.2;
    const x = Math.sin(a) * d;
    const z = -Math.cos(a) * d;
    const raio = (0.4 + s() * 0.7) * (1 + d / 150);
    const giro = s() * Math.PI * 2;
    const tom = s();
    if (Math.hypot(x - BAOBA.x, z - BAOBA.z) < BAOBA.altura * 0.4) continue;
    lista.push({ x, y: alturaTerreno(x, z), z, raio, giro, tom });
  }
  return lista;
}

export function espalharCapim({ densidade = 1, semente = 3405 } = {}) {
  const s = criarSorteio(semente);
  const lista = [];
  const total = Math.round(26000 * densidade);
  for (let i = 0; i < total; i += 1) {
    const d = 8 + 100 * s() ** 1.8;
    const a = (s() - 0.5) * 1.7;
    const x = Math.sin(a) * d;
    const z = -Math.cos(a) * d;
    const r = s();
    const giro = s() * Math.PI * 2;
    const r2 = s();
    const y = alturaTerreno(x, z);
    const moita = suave(-0.2, 0.2, ruido2.fbm(x * 0.1, z * 0.1, 3));
    let altura = (0.45 + r * 0.45 + moita * 0.5) * (1 - 0.5 * suave(25, 60, d));
    if (paraTela(x, y + altura, z)[1] > 1.3) continue;
    let folga = 1;
    for (const p of PEDRAS) folga = Math.min(folga, Math.hypot(p.x - x, p.z - z) / p.raio);
    if (folga < 0.7) continue;
    altura *= 0.45 + 0.55 * suave(0.7, 2, folga);
    lista.push({ x, y, z, altura, giro, tom: Math.min(1, moita * 0.7 + r2 * 0.3) });
  }
  return lista;
}
