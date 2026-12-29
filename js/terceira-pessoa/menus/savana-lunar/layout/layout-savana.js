import { criarRuido, criarSorteio, suave } from "../../comum/ruido.js";
import { POSICAO_CAMERA, direcaoTela, escalaTela, noPlano, paraTela, pontoTela } from "./enquadramento.js";

export const ALCANCE = 1400;

const ruido = criarRuido(4041);
const ruido2 = criarRuido(977);

export const DIRECAO_LUA = direcaoTela(0.672, 0.16);

/** Planície quase plana, com ondulações suaves e serras baixas no horizonte. */
export function alturaTerreno(x, z) {
  const d = Math.hypot(x, z);
  let h = ruido.fbm(x * 0.05, z * 0.05, 3) * 0.35 * suave(3, 30, d);
  h += ruido2.fbm(x * 0.4, z * 0.4, 2) * 0.04;
  h += ruido.fbm(x * 0.008 + 4, z * 0.008, 3) * 3 * suave(60, 300, d);
  const serra = suave(700, 1200, d);
  if (serra > 0) h += serra * (25 + ruido2.fbm(x * 0.004, z * 0.004, 4) * 45);
  return h;
}

/** Ponto do chão sob (u, v). */
export function chaoNaTela(u, v) {
  const [x, , z] = noPlano(u, v, 0);
  return [x, alturaTerreno(x, z), z];
}

/** Marco apoiado no chão em (u, vBase), com o topo em vTopo. */
function marco(u, vBase, vTopo) {
  const [x, y, z] = chaoNaTela(u, vBase);
  const dist = Math.hypot(x, y - POSICAO_CAMERA[1], z);
  const topo = pontoTela(u, vTopo, dist);
  return { x, y, z, altura: topo[1] - y };
}

/** Acácias principais da composição. */
export const ACACIAS = Object.freeze([
  marco(0.815, 0.6, 0.28),
  marco(0.262, 0.57, 0.39),
  marco(0.412, 0.545, 0.455),
  marco(0.6, 0.555, 0.44),
  marco(0.93, 0.55, 0.445),
  marco(0.755, 0.545, 0.485),
  marco(0.32, 0.54, 0.495),
  marco(0.69, 0.535, 0.5),
]);

/** Animais pastando na planície. */
export const ANIMAIS = Object.freeze([
  { tipo: "elefante", ...marco(0.725, 0.585, 0.535), giro: 0.15 },
  { tipo: "elefante", ...marco(0.665, 0.585, 0.548), giro: -0.2 },
  { tipo: "elefante", ...marco(0.515, 0.558, 0.53), giro: 3.0 },
  { tipo: "girafa", ...marco(0.465, 0.575, 0.525), giro: 0.2 },
  { tipo: "antilope", ...marco(0.435, 0.575, 0.553), giro: 0.4 },
  { tipo: "antilope", ...marco(0.414, 0.577, 0.558), giro: -0.3 },
  { tipo: "antilope", ...marco(0.485, 0.572, 0.552), giro: 2.8 },
]);

/** Pedras do primeiro plano: [u, v, raio na tela]. */
const PEDRAS_TELA = [
  [0.39, 0.78, 0.06],
  [0.31, 0.87, 0.05],
  [0.68, 0.97, 0.1],
  [0.83, 0.86, 0.075],
  [0.78, 0.73, 0.04],
  [0.65, 0.74, 0.03],
  [0.57, 0.68, 0.025],
  [0.47, 0.65, 0.018],
  [0.27, 0.66, 0.02],
];

export const PEDRAS = Object.freeze(
  PEDRAS_TELA.map(([u, v, r]) => {
    const [x, y, z] = chaoNaTela(u, v);
    return { x, y, z, raio: escalaTela(Math.hypot(x, z)) * r };
  }),
);

/** Arbustos baixos espalhados pela planície. */
export function espalharArbustos({ densidade = 1, semente = 77 } = {}) {
  const s = criarSorteio(semente);
  const lista = [];
  const total = Math.round(180 * densidade);
  for (let i = 0; i < total; i += 1) {
    const d = 14 + 260 * s() ** 1.6;
    const a = (s() - 0.5) * 2.2;
    const x = Math.sin(a) * d;
    const z = -Math.cos(a) * d;
    const y = alturaTerreno(x, z);
    const raio = (0.35 + s() * 0.6) * (1 + d / 150);
    if (ACACIAS.some((t) => Math.hypot(t.x - x, t.z - z) < 1.5)) continue;
    if (ANIMAIS.some((t) => Math.hypot(t.x - x, t.z - z) < t.altura * 2.5)) continue;
    if (PEDRAS.some((t) => Math.hypot(t.x - x, t.z - z) < t.raio * 2)) continue;
    lista.push({ x, y, z, raio, giro: s() * Math.PI * 2, tom: s() });
  }
  return lista;
}

/** Acácias distantes no horizonte. */
export function espalharAcaciasDistantes({ densidade = 1, semente = 91 } = {}) {
  const s = criarSorteio(semente);
  const lista = [];
  const total = Math.round(160 * densidade);
  for (let i = 0; i < total; i += 1) {
    const d = 140 + 500 * s();
    const a = (s() - 0.5) * 2.4;
    const x = Math.sin(a) * d;
    const z = -Math.cos(a) * d;
    const y = alturaTerreno(x, z);
    lista.push({ x, y, z, altura: 6 + s() * 6, giro: s() * Math.PI * 2, tom: s() });
  }
  return lista;
}

/** Tufos de capim, mais densos perto da câmera. */
export function espalharCapim({ densidade = 1, semente = 55 } = {}) {
  const s = criarSorteio(semente);
  const lista = [];
  const total = Math.round(22000 * densidade);
  for (let i = 0; i < total; i += 1) {
    const d = 1.5 + 70 * s() ** 2.2;
    const a = (s() - 0.5) * 2.0;
    const x = Math.sin(a) * d;
    const z = -Math.cos(a) * d;
    const y = alturaTerreno(x, z);
    if (paraTela(x, y + 0.6, z)[1] > 1.25) continue;
    let folga = 1;
    for (const p of PEDRAS) folga = Math.min(folga, Math.hypot(p.x - x, p.z - z) / p.raio);
    if (folga < 0.7) continue;
    const mancha = ruido2.fbm(x * 0.12, z * 0.12, 3);
    const moita = suave(-0.2, 0.2, mancha);
    const base = 0.2 + s() * 0.3 + moita * 0.5;
    const altura = Math.max(0.08, base * (1 - 0.6 * suave(14, 32, d)) * (0.45 + 0.55 * suave(0.7, 2.0, folga)));
    lista.push({ x, y, z, altura, giro: s() * Math.PI * 2, tom: Math.min(1, Math.max(0, moita * 0.7 + s() * 0.3)) });
  }
  return lista;
}
