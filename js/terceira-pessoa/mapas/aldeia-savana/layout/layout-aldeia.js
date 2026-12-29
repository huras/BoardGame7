/**
 * Planta da Aldeia da Savana, sem Three.js. A entrada fica em +Z e a aldeia se abre para −Z.
 */
import { criarRuido, limitar, misturar, suave } from "../../../menus/comum/ruido.js";
import { criarPlantaCabana, limitesDaCabana, paraLocal, paraMundo } from "../cabanas/planta-cabana.js";

const ruido = criarRuido(4409);
const ruidoB = criarRuido(881);

export const NORTE = Math.PI;

export const AREA = { x: [-72, 72], z: [-108, 58] };

export function foraDaArea(x, z) {
  const fx = Math.max(AREA.x[0] - x, x - AREA.x[1], 0);
  const fz = Math.max(AREA.z[0] - z, z - AREA.z[1], 0);
  return Math.hypot(fx, fz);
}

export function distanciaSegmento(x, z, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const l = dx * dx + dz * dz || 1;
  const t = limitar(((x - a[0]) * dx + (z - a[1]) * dz) / l, 0, 1);
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}

export function distanciaLinha(x, z, linha) {
  let d = Infinity;
  for (let i = 0; i < linha.length - 1; i += 1) d = Math.min(d, distanciaSegmento(x, z, linha[i], linha[i + 1]));
  return d;
}

const LUGARES = [
  ["principal", "grande", 0, 0, 0, 0],
  ["oeste", "media", -13.5, -5.5, 0.45, 1],
  ["leste", "media", 13.8, -4.8, -0.4, 2],
  ["noroeste", "media", -16.5, -18, 0.25, 0],
  ["centro", "media", -1.5, -17.5, 0.05, 1],
  ["nordeste", "media", 15.5, -17, -0.35, 2],
  ["fundos-oeste", "pequena", -9.5, -31, 0.2, 0],
  ["fundos", "pequena", 5.5, -33, -0.1, 1],
  ["fundos-leste", "pequena", 17.5, -29, -0.45, 2],
];

const ESPINHA = [[0, 30], [0.2, 18], [0, 8], [0.1, 5.6], [6.4, 5.2], [6.6, -1], [5.2, -6], [5.6, -12], [6.2, -22], [1.2, -27], [-0.4, -38]];
const LESTE = [[5.2, -6], [8, -7], [10, -9], [10.2, -14], [10.4, -22]];
const OESTE = [[5.6, -12], [-4, -11.5], [-8.5, -12], [-11.2, -14], [-10.5, -22]];

function relevoBase(x, z) {
  let y = ruido(x * 0.035, z * 0.035) * 0.55 + ruidoB(x * 0.14, z * 0.14) * 0.12;
  y += suave(-20, 24, z) * 0.7;
  y += suave(28, 42, Math.abs(x)) * 0.8;
  return y;
}

export const CABANAS = LUGARES.map(([id, porte, x, z, giro, mobiliar], i) => {
  const planta = criarPlantaCabana({ id, porte, semente: 5200 + i * 83, mobiliar });
  const limites = limitesDaCabana(planta);
  const c = { id, planta, x, z, giro, y: relevoBase(x, z), limites };
  c.porta = paraMundo(c, 0, planta.raio + 0.2);
  c.pe = paraMundo(c, 0, planta.raio + 1.6);
  c.fogo = paraMundo(c, 0.15, -0.15);
  return c;
});

export const TRILHAS = [
  ESPINHA, LESTE, OESTE,
  ...CABANAS.map((c) => {
    const [px, pz] = c.pe;
    let melhor = [0, -6];
    let dist = Infinity;
    for (const t of [ESPINHA, LESTE, OESTE]) {
      for (let i = 0; i < t.length - 1; i += 1) {
        const a = t[i];
        const b = t[i + 1];
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const k = limitar(((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
        const q = [a[0] + dx * k, a[1] + dz * k];
        const d = Math.hypot(q[0] - px, q[1] - pz);
        if (d < dist) {
          dist = d;
          melhor = q;
        }
      }
    }
    return [c.porta, c.pe, melhor];
  }),
];

export function distanciaDasTrilhas(x, z) {
  let d = Infinity;
  for (const t of TRILHAS) d = Math.min(d, distanciaLinha(x, z, t));
  return d;
}

export function pesoTrilha(x, z) {
  const d = distanciaDasTrilhas(x, z) + ruidoB(x * 0.28, z * 0.28) * 0.55;
  return 1 - suave(0.7, 2.1, d);
}

/** Canteiros cercados. */
export const CANTEIROS = [
  { x0: -24, x1: -15, z0: 6, z1: 16 },
  { x0: 16, x1: 26, z0: 5, z1: 15 },
];

export function noCanteiro(x, z) {
  return CANTEIROS.some((c) => x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1);
}

/** Cercas: segmentos [x0, z0, x1, z1]. */
export const CERCAS = [
  [-24, 6, -15, 6], [-24, 16, -15, 16], [-24, 6, -24, 16], [-15, 6, -15, 16],
  [16, 5, 26, 5], [16, 15, 26, 15], [16, 5, 16, 15], [26, 5, 26, 15],
  [-30, 22, -8, 24], [8, 24, 30, 22],
  [-34, -8, -28, -22], [30, -6, 34, -20],
  [-28, -40, -10, -44], [8, -44, 26, -40],
  [-62, 48, -18, 52], [18, 52, 62, 48],
  [-64, -20, -66, -70], [64, -18, 66, -72],
  [-58, -96, -16, -100], [16, -100, 58, -96],
];

export function distanciaDasCercas(x, z) {
  let d = Infinity;
  for (const [x0, z0, x1, z1] of CERCAS) d = Math.min(d, distanciaSegmento(x, z, [x0, z0], [x1, z1]));
  return d;
}

const local = [0, 0];

export function distanciaDaCabana(c, x, z) {
  const d = Math.hypot(x - c.x, z - c.z);
  return Math.max(0, d - c.planta.raioTelhado);
}

export function distanciaDasCabanas(x, z) {
  let d = Infinity;
  for (const c of CABANAS) d = Math.min(d, distanciaDaCabana(c, x, z));
  return d;
}

export function alturaTerreno(x, z) {
  let y = relevoBase(x, z);
  const fora = foraDaArea(x, z);
  if (fora > 0) y += suave(0, 36, fora) * 1.6 + suave(28, 150, fora) * 8 * (0.7 + 0.3 * ruido(x * 0.012, z * 0.012));
  let soma = 0;
  let peso = 0;
  let maximo = 0;
  for (const c of CABANAS) {
    const d = Math.hypot(x - c.x, z - c.z);
    const w = 1 - suave(c.planta.raio + 0.4, c.planta.raio + 3.4, d);
    if (w <= 0) continue;
    const q = w * w;
    soma += c.y * q;
    peso += q;
    maximo = Math.max(maximo, w);
  }
  if (peso > 0) y = misturar(y, soma / peso, maximo);
  return y;
}

export function soloEm(x, z, saida = [0, 0, 0]) {
  const trilha = pesoTrilha(x, z);
  const cabana = 1 - suave(0, 1.6, distanciaDasCabanas(x, z) + ruidoB(x * 0.4, z * 0.4) * 0.4);
  const terra = limitar(Math.max(trilha * 0.95, cabana * 0.8, noCanteiro(x, z) ? 0.55 : 0), 0, 1);
  const palha = limitar((ruido(x * 0.1, z * 0.1) + 1) * 0.18, 0, 1) * (1 - terra);
  saida[0] = terra;
  saida[2] = palha;
  saida[1] = limitar(1 - terra - palha, 0, 1);
  return saida;
}

export const PEDRAS = [
  { x: -6.2, z: 11.5, raio: 1.15, escala: [1.2, 0.8, 1], giro: 0.4, semente: 4 },
  { x: 7.4, z: 12.2, raio: 1.05, escala: [1.1, 0.7, 1.2], giro: 1.1, semente: 8 },
  { x: -18, z: 2, raio: 1.4, escala: [1.2, 0.9, 1], giro: 0.7, semente: 12 },
  { x: 20, z: -8, raio: 1.3, escala: [1, 1, 1.1], giro: 1.6, semente: 16 },
  { x: -8, z: -42, raio: 1.6, escala: [1.3, 0.8, 1], giro: 0.2, semente: 20 },
];

export const AREAS = [
  { id: "entrada", nome: "Entrada da Aldeia", x: AREA.x, z: [8, AREA.z[1]] },
  { id: "centro", nome: "Centro da Aldeia", x: AREA.x, z: [-28, 8] },
  { id: "fundos", nome: "Fundos da Aldeia", x: AREA.x, z: [AREA.z[0], -28] },
];

export function areaEm(x, z) {
  return AREAS.find((a) => x >= a.x[0] && x <= a.x[1] && z >= a.z[0] && z <= a.z[1]) ?? null;
}

export const noChao = (x, z, dy = 0) => [x, alturaTerreno(x, z) + dy, z];
export const PONTO_INICIAL = noChao(0, 8.8);
export const RUMO_INICIAL = NORTE;
export const ALTURA_QUEDA = -16;

export function cabanaEm(p, folga = 0) {
  for (const c of CABANAS) {
    if (Math.hypot(p.x - c.x, p.z - c.z) > c.planta.raio + 1) continue;
    paraLocal(c, p.x, p.z, local);
    const y = p.y - c.y;
    if (Math.hypot(local[0], local[1]) < c.planta.raio - 0.25 - folga && y > -0.2 && y < c.planta.parede) return c;
  }
  return null;
}

export function permiteBordaNaAldeia(labio) {
  for (const c of CABANAS) {
    const d = Math.hypot(labio.x - c.x, labio.z - c.z);
    if (d < c.planta.raioTelhado + 0.4 && labio.y > c.y + 0.4) return false;
  }
  return true;
}
