/**
 * Planta da Ponte da Selva, sem Three.js. O cânion corre ao longo de X e a ponte o atravessa em
 * Z: a margem de cá fica em +Z e a de lá em −Z.
 */
import { criarRuido, limitar, misturar, suave } from "../../../menus/comum/ruido.js";

const ruido = criarRuido(4417);
const ruidoB = criarRuido(9121);

export const NORTE = Math.PI;
export const SUL = 0;

export const CANION = {
  /** Meia largura do vão na altura da ponte. */
  vao: 17,
  fundo: -130,
  /** Até onde as paredes se estendem em X. */
  extensao: 260,
};

export const PONTE = {
  x: 0,
  /** Pontas do tabuleiro, já sobre as margens. */
  z0: CANION.vao + 1.6,
  z1: -CANION.vao - 1.6,
  largura: 3,
  flecha: 2.3,
  corrimao: 1.05,
  tabua: 0.34,
};

export const MARGENS = {
  perto: { id: "perto", nome: "Margem da trilha", lado: 1, x: [-26, 26], fundo: 46 },
  longe: { id: "longe", nome: "Margem da selva", lado: -1, x: [-20, 20], fundo: 34 },
};

/** Desvio do eixo do cânion ao longo de X. */
export function eixoCanion(x) {
  return (ruido(x * 0.008 + 3.1, 0.5) * 22 + ruido(x * 0.03, 7.7) * 3) * suave(8, 60, Math.abs(x));
}

/** Z da beirada de uma margem. */
export function bordaEm(x, lado) {
  const calma = suave(2.5, 9, Math.abs(x));
  const recorte = (ruidoB(x * 0.05, lado * 4.3) * 3.2 + ruidoB(x * 0.17, lado * 9.1) * 0.9) * calma;
  const alarga = suave(20, 200, Math.abs(x)) * 8;
  return eixoCanion(x) + lado * (CANION.vao + recorte + alarga);
}

export function margemEm(z) {
  return z >= 0 ? MARGENS.perto : MARGENS.longe;
}

/** Trilhas em XZ. */
export const TRILHAS = {
  perto: [[0, 58], [-3, 50], [2.5, 41], [-1.5, 32], [0.8, 25], [0, PONTE.z0]],
  longe: [[0, PONTE.z1], [-1, -26], [2, -34], [0.5, -44]],
  lateralOeste: [[-1.5, 32], [-9, 30], [-16, 27], [-20, 23]],
  lateralLeste: [[2.5, 41], [10, 39], [16, 33], [19, 25]],
};

function distanciaSegmento(x, z, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const t = limitar(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}

export function distanciaTrilha(x, z, trilha) {
  let d = Infinity;
  for (let i = 0; i < trilha.length - 1; i += 1) d = Math.min(d, distanciaSegmento(x, z, trilha[i], trilha[i + 1]));
  return d;
}

/** Distância à trilha mais próxima. */
export function distanciaDasTrilhas(x, z) {
  let d = Infinity;
  for (const t of Object.values(TRILHAS)) d = Math.min(d, distanciaTrilha(x, z, t));
  return d;
}

/** 1 no meio da trilha, 0 fora dela. */
export function pesoTrilha(x, z) {
  const d = distanciaDasTrilhas(x, z) + ruidoB(x * 0.4, z * 0.4) * 0.5;
  return 1 - suave(0.8, 1.9, d);
}

/** Plataformas de pedra onde ficam moedas. */
export const SALIENCIAS = [
  { id: "pedra-oeste", x: -21, z: 24, raio: 2.2, altura: 0.55 },
  { id: "pedra-leste", x: 20, z: 25, raio: 2.0, altura: 0.45 },
  { id: "pedra-fundo", x: -12, z: 50, raio: 2.4, altura: 0.6 },
];

/** Quanto o ponto está fora da área caminhável de uma margem (metros). */
export function foraDaArea(x, z) {
  const m = margemEm(z);
  const dentro = (z - bordaEm(x, m.lado)) * m.lado;
  const fx = Math.max(m.x[0] - x, x - m.x[1], 0);
  const fz = Math.max(dentro - m.fundo, 0);
  return Math.hypot(fx, fz);
}

/** Altura do topo das margens. */
export function alturaTerreno(x, z) {
  const m = margemEm(z);
  const dentro = (z - bordaEm(x, m.lado)) * m.lado;
  const trilha = pesoTrilha(x, z);
  const ponte = suave(2, 9, Math.hypot(x - PONTE.x, z - (m.lado > 0 ? PONTE.z0 : PONTE.z1)));
  let y = ruido(x * 0.06, z * 0.06) * 0.9 + ruidoB(x * 0.21, z * 0.21) * 0.18;
  y *= misturar(1, 0.25, trilha) * ponte;
  y += suave(0, 40, dentro) * 1.2 * ponte;
  /* A beirada cai um pouco. */
  y -= (1 - suave(0, 2.5, dentro)) * 0.25 * ponte;
  /* Rebaixo sob as pontas da ponte, para as tábuas ficarem à vista. */
  const sobPonte = (1 - suave(PONTE.largura / 2 + 0.2, PONTE.largura / 2 + 1.2, Math.abs(x - PONTE.x))) * (1 - suave(2.2, 3.6, dentro));
  y -= sobPonte * 0.28;
  for (const s of SALIENCIAS) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < s.raio + 1.6) y += s.altura * (1 - suave(s.raio, s.raio + 1.6, d));
  }
  /* Fora da área a mata sobe e fecha o caminho. */
  const fora = foraDaArea(x, z);
  if (fora > 0) y += suave(0, 10, fora) * 4 + suave(10, 80, fora) * 14 * (0.6 + 0.4 * ruido(x * 0.02, z * 0.02));
  return y;
}

/* ---------- ponte ---------- */

export const COMPRIMENTO_PONTE = PONTE.z0 - PONTE.z1;

/** Fração ao longo da ponte: 0 na margem de cá, 1 na de lá. */
export function fracaoPonte(z) {
  return limitar((PONTE.z0 - z) / COMPRIMENTO_PONTE, 0, 1);
}

export function zDaPonte(t) {
  return misturar(PONTE.z0, PONTE.z1, t);
}

/** Catenária normalizada: 0 nas pontas e 1 no meio. */
export function catenaria(t) {
  const a = 1.2;
  const u = (t - 0.5) * 2;
  const ponta = Math.cosh(a);
  return (ponta - Math.cosh(a * u)) / (ponta - 1);
}

/** Altura do tabuleiro: plano sobre as margens e em catenária entre as beiradas. */
export function alturaPonte(z) {
  const t = limitar((CANION.vao - z) / (CANION.vao * 2), 0, 1);
  return -PONTE.flecha * catenaria(t);
}

export function sobrePonte(x, z, folga = 0) {
  return Math.abs(x - PONTE.x) <= PONTE.largura / 2 + folga && z <= PONTE.z0 + folga && z >= PONTE.z1 - folga;
}

/** Piso caminhável no ponto, ou null sobre o abismo. */
export function pisoEm(x, z) {
  if (sobrePonte(x, z)) return alturaPonte(z);
  const m = margemEm(z);
  if ((z - bordaEm(x, m.lado)) * m.lado < 0) return null;
  return alturaTerreno(x, z);
}

/* ---------- parede do cânion ---------- */

/**
 * Quanto a parede avança para dentro do vão na profundidade `y`.
 * Camadas de rocha formam degraus e colunas verticais.
 */
export function avancoParede(x, y, lado) {
  const prof = -y;
  const calma = suave(2, 7, Math.abs(x)) * 0.75 + 0.25;
  const colunas = ruidoB.cristas(x * 0.09 + lado * 13, y * 0.012, 3);
  const camadas = Math.sin(y * 0.35 + ruido(x * 0.04, lado) * 3) * 0.5 + 0.5;
  const degrau = suave(0.55, 0.9, camadas) * 0.9;
  const fino = ruido(x * 0.4, y * 0.25 + lado * 5) * 0.5;
  const base = suave(0, 3, prof);
  const estreita = suave(20, 120, prof) * 5;
  return base * calma * (colunas * 3.4 + degrau + fino) + estreita;
}

/** Ponto da parede do cânion. */
export function pontoParede(x, y, lado, saida = [0, 0, 0]) {
  saida[0] = x;
  saida[1] = y;
  saida[2] = bordaEm(x, lado) - lado * avancoParede(x, y, lado);
  return saida;
}

/* ---------- marcos ---------- */

const noChao = (x, z, dy = 0) => [x, alturaTerreno(x, z) + dy, z];

export const PONTO_INICIAL = noChao(0, 56);
export const RUMO_INICIAL = NORTE;

export const GUARDA = {
  x: 0,
  z: 0,
  /** Distância em que Naya percebe quem chega. */
  percepcao: 9,
  /** Distância em que a conversa começa. */
  conversa: 3.4,
  /** Barreira logo atrás dela. */
  barreira: -0.9,
  /** Onde ela fica depois de liberar a passagem. */
  lado: { x: 1.05, z: -0.6 },
  /** Trecho da ponte usado na luta. */
  arena: [-9, 16.5],
};

export const PEDAGIO = 10;

/** Esconderijos de moedas de prata na margem de cá. */
export const MOEDAS = [
  { id: "m1", posicao: noChao(-2.6, 49, 0.45), tipo: "trilha" },
  { id: "m2", posicao: noChao(10, 39, 0.45), tipo: "trilha" },
  { id: "m3", posicao: noChao(16, 33, 0.45), tipo: "trilha" },
  { id: "m4", posicao: noChao(20, 25, 0.45), tipo: "saliencia" },
  { id: "m5", posicao: noChao(-9, 30, 0.45), tipo: "trilha" },
  { id: "m6", posicao: noChao(-21, 24, 0.45), tipo: "saliencia" },
  { id: "m7", posicao: noChao(-12, 50, 0.45), tipo: "saliencia" },
  { id: "m8", posicao: noChao(11, 52, 0.45), tipo: "esconderijo" },
  { id: "m9", posicao: noChao(-19, 39, 0.45), tipo: "esconderijo" },
  { id: "m10", posicao: noChao(8, 21.5, 0.45), tipo: "beira" },
  { id: "m11", posicao: noChao(-7, 21.5, 0.45), tipo: "beira" },
  { id: "m12", posicao: noChao(21, 44, 0.45), tipo: "esconderijo" },
];

export const CHECKPOINTS = [
  { id: "inicio", posicao: PONTO_INICIAL, rumo: NORTE, raio: 4 },
  { id: "cabeceira", posicao: noChao(0, 24), rumo: NORTE, raio: 4 },
  { id: "chegada", posicao: noChao(-1, -26), rumo: NORTE, raio: 4 },
];

export const CHEGADA = { posicao: noChao(0.5, -42), raio: 4 };

/** Abaixo desta altura conta como queda no abismo. */
export const ALTURA_QUEDA = -14;

export const SECOES = [
  { id: "perto", nome: MARGENS.perto.nome, x: MARGENS.perto.x, z: [PONTE.z0, CANION.vao + MARGENS.perto.fundo] },
  { id: "ponte", nome: "Ponte da Selva", x: [-PONTE.largura / 2, PONTE.largura / 2], z: [PONTE.z1, PONTE.z0] },
  { id: "longe", nome: MARGENS.longe.nome, x: MARGENS.longe.x, z: [-CANION.vao - MARGENS.longe.fundo, PONTE.z1] },
];

export function secaoEm(x, z) {
  if (z > PONTE.z0) return SECOES[0];
  if (z < PONTE.z1) return SECOES[2];
  return SECOES[1];
}

/** Rota principal, da trilha de cá até a chegada. */
export const ROTA = [
  ...TRILHAS.perto.map(([x, z]) => noChao(x, z)),
  ...Array.from({ length: 9 }, (_, i) => {
    const z = zDaPonte((i + 1) / 10);
    return [PONTE.x, alturaPonte(z), z];
  }),
  ...TRILHAS.longe.map(([x, z]) => noChao(x, z)),
];
