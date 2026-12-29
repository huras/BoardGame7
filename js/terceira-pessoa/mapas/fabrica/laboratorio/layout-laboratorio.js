/**
 * Planta do laboratório subterrâneo (dados puros, sem Three.js). Fica a leste da fábrica, fora
 * de LIMITES (o chão único da fábrica não chega aqui): cada sala traz o próprio piso e teto.
 *
 * Mesma convenção da fábrica: +X leste, −Z norte, grade de 1 m, salas encostadas viram
 * passagem e o resto vira parede. Pisos podem ser rampas (`piso: [y0, y1]` ao longo do eixo
 * `rampa`), que é como se desce até −8 m.
 *
 *            servico (y 0)          rampa1 (0 → −4)           patamar (−4)
 *  CONTROLE ▮1▮=========================>=========================+
 *                                   ████ parede central ████      |
 *                  inferior (−8) <==========rampa2 (−8 ← −4)=======+
 *                      ▮2▮ antecâmara
 *                      ▮ ▮ (porta interna)
 *            +-------------------- LABORATÓRIO (−8, pé-direito 7 m) ----------------+
 *            | criogenia          mesa holográfica                  galeria / racks |
 *            | escritório de vidro                                                   |
 *            +------------------------------▮3▮ cofre ------------------------------+
 */

export const BASE_LAB = -8;

/**
 * @typedef {{ id: string, x: [number, number], z: [number, number], piso: number | [number, number],
 *   rampa?: "x" | "-x", teto: number, parede: string, chao: string, escuridao: number }} SalaLab
 *   piso: altura do chão ou [início, fim] da rampa ao longo de `rampa` ("x": y0 em x0, y1 em x1)
 *   parede/chao: chaves de material · escuridao: 0 claro … 1 breu (liga a lanterna do drone)
 */

/** @type {SalaLab[]} */
export const SALAS_LAB = [
  { id: "servico", x: [47, 60], z: [-2, 2], piso: 0, teto: 3.6, parede: "concreto", chao: "piso", escuridao: 0.85 },
  { id: "rampa1", x: [60, 74], z: [-2, 2], piso: [0, -4], rampa: "x", teto: 3.6, parede: "concreto", chao: "piso", escuridao: 0.75 },
  { id: "patamar", x: [74, 79], z: [-2, 7], piso: -4, teto: 3.6, parede: "concreto", chao: "piso", escuridao: 0.75 },
  { id: "rampa2", x: [60, 74], z: [3, 7], piso: [-8, -4], rampa: "x", teto: 3.6, parede: "concreto", chao: "piso", escuridao: 0.7 },
  { id: "inferior", x: [52, 60], z: [3, 7], piso: -8, teto: -4.4, parede: "paredeLab", chao: "pisoLab", escuridao: 0.65 },
  { id: "antecamara", x: [54, 58], z: [7, 12], piso: -8, teto: -4.8, parede: "paredeLab", chao: "pisoLab", escuridao: 0.3 },
  { id: "lab", x: [48, 78], z: [12, 35], piso: -8, teto: -1, parede: "paredeLab", chao: "pisoLab", escuridao: 0.2 },
  { id: "cofreEntrada", x: [62, 66], z: [35, 37], piso: -8, teto: -4.6, parede: "paredeLab", chao: "pisoLab", escuridao: 0.6 },
  { id: "cofre", x: [60, 68], z: [37, 43], piso: -8, teto: -4, parede: "paredeLab", chao: "pisoLab", escuridao: 0.55 },
];

/** Caixa que envolve todo o laboratório (fator de zona do ambiente e da iluminação). */
export const EXTENSAO_LAB = { x: [47, 80], z: [-3, 44] };

/**
 * Portas de segurança. `centro` no piso, `giro` em Y (a frente da porta, +Z local girado);
 * `painel`: centro da tela e giro (a tela olha para o lado de onde se chega).
 * @type {Array<{ id: string, nivel: 1 | 2 | 3 | 0, centro: [number, number, number], giro: number,
 *   painel?: { posicao: [number, number, number], giro: number }, rotulo: string }>}
 *   nivel 0: porta interna sem painel (abre sozinha)
 */
export const PORTAS_LAB = [
  {
    id: "porta1",
    nivel: 1,
    rotulo: "SERVIÇO B-1",
    centro: [47.35, 0, 0],
    giro: Math.PI / 2,
    painel: { posicao: [45.96, 1.45, 2.55], giro: -Math.PI / 2 },
  },
  {
    id: "porta2",
    nivel: 2,
    rotulo: "DESCONTAMINAÇÃO",
    centro: [56, BASE_LAB, 7.35],
    giro: 0,
    painel: { posicao: [59.2, BASE_LAB + 1.45, 6.96], giro: Math.PI },
  },
  { id: "portaInterna", nivel: 0, rotulo: "LAB", centro: [56, BASE_LAB, 11.7], giro: 0 },
  {
    id: "porta3",
    nivel: 3,
    rotulo: "COFRE",
    centro: [64, BASE_LAB, 35.35],
    giro: 0,
    painel: { posicao: [66.75, BASE_LAB + 1.45, 34.96], giro: Math.PI },
  },
];

/** Ponto de depuração (`?ponto=lab`): na frente da porta 1, do lado da fábrica. */
export const PONTO_DEPURACAO_LAB = { x: 43.5, y: 0, z: 0.5, rumo: Math.PI / 2 };

/** Altura do piso da sala no ponto (rampa interpolada). */
export function pisoEm(sala, x) {
  if (!Array.isArray(sala.piso)) return sala.piso;
  const t = Math.min(1, Math.max(0, (x - sala.x[0]) / (sala.x[1] - sala.x[0])));
  return sala.piso[0] + (sala.piso[1] - sala.piso[0]) * t;
}

/** Sala do laboratório que contém (x, z) e cujo piso está perto de `y` (as salas não se empilham). */
export function salaLabEm(x, y, z) {
  for (const s of SALAS_LAB) {
    if (x < s.x[0] || x >= s.x[1] || z < s.z[0] || z >= s.z[1]) continue;
    const piso = pisoEm(s, x);
    if (y > piso - 1.5 && y < s.teto + 0.5) return s;
  }
  return null;
}
