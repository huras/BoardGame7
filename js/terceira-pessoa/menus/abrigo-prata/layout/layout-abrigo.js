import { criarRuido, criarSorteio, suave } from "../../comum/ruido.js";
import { DISTANCIA_FOCO } from "./enquadramento.js";

/** Sol alto de meio-dia, vindo da esquerda e um pouco da frente. */
export const DIRECAO_SOL = (() => {
  const v = [-0.55, 0.8, 0.24];
  const l = Math.hypot(...v);
  return Object.freeze(v.map((c) => c / l));
})();

/**
 * Planta do abrigo, num referencial girado com origem no esteio principal.
 * `s` corre pela frente aberta (para a direita) e `t` entra no abrigo.
 */
export const ABRIGO = Object.freeze({
  esteio: Object.freeze({ x: -0.68, z: -3.4, raio: 0.055 }),
  giro: 0.22,
  largura: 4.2,
  fundo: 2.7,
  alturaParede: 2.18,
  alturaCumeeira: 2.95,
  beiral: 0.5,
  beiralLado: 1.0,
  // Vão da porta na parede do fundo, em metros ao longo de `s`.
  porta: Object.freeze({ de: 1.5, ate: 2.4, altura: 1.8 }),
  profundidadeFundo: 2.4,
});

const COS = Math.cos(ABRIGO.giro), SIN = Math.sin(ABRIGO.giro);

/** Do referencial do abrigo para o mundo. */
export function noAbrigo(s, y, t) {
  return [ABRIGO.esteio.x + s * COS + t * SIN, y, ABRIGO.esteio.z + s * SIN - t * COS];
}

/** Do mundo para [s, t] no abrigo. */
export function doMundo(x, z) {
  const dx = x - ABRIGO.esteio.x, dz = z - ABRIGO.esteio.z;
  return [dx * COS + dz * SIN, dx * SIN - dz * COS];
}

export const TELHADO = Object.freeze({
  s0: -ABRIGO.beiralLado,
  s1: ABRIGO.largura + ABRIGO.beiralLado,
  t0: -ABRIGO.beiral,
  t1: ABRIGO.fundo + ABRIGO.profundidadeFundo + 0.4,
  cume: 2.3,
});

/** Altura da face inferior do telhado de duas águas; a água de trás é mais suave. */
export function alturaTelhado(t) {
  const { alturaParede, alturaCumeeira } = ABRIGO;
  const d = t - TELHADO.cume;
  return alturaCumeeira - Math.abs(d) * ((alturaCumeeira - alturaParede) / (d < 0 ? TELHADO.cume : TELHADO.t1 - TELHADO.cume));
}

/** As duas exploradoras. `rumo` gira o corpo em torno de Y; positivo vira para a direita da tela. */
export const ELENCO = Object.freeze([
  Object.freeze({ id: "alta", variante: "alta", x: -0.27, z: -DISTANCIA_FOCO + 0.02, rumo: 0.42, escala: 1.03, raio: 0.24, semente: 17 }),
  Object.freeze({ id: "firme", variante: "firme", x: 0.33, z: -DISTANCIA_FOCO - 0.12, rumo: -0.12, escala: 0.97, raio: 0.24, semente: 53 }),
]);

export const BANCADA = (() => {
  const [x, , z] = noAbrigo(2.45, 0, 1.25);
  return Object.freeze({ x, z, rumo: -0.5, largura: 1.3, fundo: 0.6, altura: 0.78 });
})();

export const MONTE = Object.freeze({ x: -2.4, z: -9.2, rx: 0.8, rz: 0.55, altura: 0.6 });

export const PORTA = Object.freeze(noAbrigo((ABRIGO.porta.de + ABRIGO.porta.ate) / 2, 1.0, ABRIGO.fundo));

/** Quanto um ponto está dentro do abrigo: 0 ao ar livre, 1 no fundo. Espelhado no shader. */
export function interior(x, z) {
  const [s, t] = doMundo(x, z);
  return suave(-0.8, 0.6, s) * (1 - suave(ABRIGO.largura, ABRIGO.largura + 1, s)) * suave(-0.9, ABRIGO.fundo, t) * (1 - suave(TELHADO.t1, TELHADO.t1 + 1, t));
}

const ruido = criarRuido(71);

/** Chão batido, plano sob as personagens e levemente ondulado ao longe. */
export function alturaTerreno(x, z) {
  const longe = suave(2.5, 9, Math.hypot(x, z + DISTANCIA_FOCO));
  const fora = 1 - suave(-2.5, -0.8, doMundo(x, z)[0]);
  return ruido.fbm(x * 0.18, z * 0.18, 3) * 0.35 * longe * fora + suave(14, 40, -z) * 1.2;
}

/** Borda da lavoura: recua em diagonal e contorna o monte. */
export function bordaLavoura(z) {
  const d = -z;
  return -2.6 - Math.max(0, 9 - d) * 0.3 + suave(10, 14, d) * 4;
}

export function naLavoura(x, z) {
  if (x > bordaLavoura(z)) return false;
  const [s, t] = doMundo(x, z);
  if (s > TELHADO.s0 - 0.6 && t < TELHADO.t1 + 0.8) return false;
  const mx = (x - MONTE.x) / (MONTE.rx + 0.5), mz = (z - MONTE.z) / (MONTE.rz + 0.6);
  return mx * mx + mz * mz > 1;
}

export const FAIXAS = Object.freeze({
  perto: Object.freeze({ d: [3.2, 11], passo: 0.3 }),
  longe: Object.freeze({ d: [11, 30], passo: 0.75 }),
});

/** Meia largura que a vegetação precisa cobrir a uma distância, em qualquer aspecto. */
export const meiaLargura = (d) => d * 1.25 + 2;

export function espalharLavoura({ faixa = "perto", densidade = 1, semente = 5 } = {}) {
  const { d: [d0, d1], passo } = FAIXAS[faixa];
  const s = criarSorteio(semente + (faixa === "perto" ? 0 : 100));
  const p = passo / Math.sqrt(densidade);
  const itens = [];
  for (let d = d0; d < d1; d += p) {
    const lim = meiaLargura(d);
    for (let x = -lim; x < 3; x += p) {
      const px = x + s() * p, pz = -Math.min(d1, d + s() * p);
      const giro = s() * Math.PI * 2, altura = 2.3 + s() * 0.9, tom = s(), variante = Math.floor(s() * 3);
      if (!naLavoura(px, pz)) continue;
      itens.push({ x: px, y: alturaTerreno(px, pz), z: pz, giro, altura, tom, variante });
    }
  }
  return itens;
}

/** Distância horizontal de um ponto até a personagem mais próxima, descontado o raio. */
export function distanciaElenco(x, z) {
  let m = Infinity;
  for (const c of ELENCO) m = Math.min(m, Math.hypot(x - c.x, z - c.z) - c.raio);
  return m;
}

/** Pedrinhas e palha solta no chão visível. */
export function espalharChao({ quantidade = 200, semente = 9 } = {}) {
  const s = criarSorteio(semente);
  const itens = [];
  for (let i = 0; i < quantidade * 4 && itens.length < quantidade; i += 1) {
    const d = 1.6 + s() * 7;
    const x = (s() * 2 - 1) * (d * 0.9 + 0.5), z = -d;
    const giro = s() * Math.PI * 2, escala = 0.5 + s() * s() * 1.6, tom = s();
    if (distanciaElenco(x, z) < 0.05 || naLavoura(x, z)) continue;
    itens.push({ x, y: alturaTerreno(x, z), z, giro, escala, tom });
  }
  return itens;
}
