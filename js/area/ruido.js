/**
 * Perlin simplex-inspired noise — deterministic, zero dependencies.
 * Implements value noise with smooth quintic interpolation, good enough
 * for procedural terrain at real-time generation speeds.
 *
 * Usage:
 *   const rng = criarRuido(semente);
 *   rng.fbm(x, y, oitavas, persistencia) → [0, 1]
 *   rng.valor(x, y) → [0, 1]
 */

const TAMANHO_PERMUTACAO = 512;
const MASCARA = TAMANHO_PERMUTACAO - 1;

/**
 * Integer hash, mixing two coordinates into a reproducible value.
 * @param {number} x
 * @param {number} y
 * @param {number} semente
 * @returns {number} value in [0, 1)
 */
export function hash2(x, y, semente = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ (semente | 0);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Quintic smoothstep — zero derivative at 0 and 1. */
function suavizar(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Create a seeded noise generator.
 * @param {number} semente - integer seed
 * @returns {{ valor: (x: number, y: number) => number, fbm: (x: number, y: number, oitavas?: number, persistencia?: number) => number }}
 */
export function criarRuido(semente = 0) {
  const perm = new Uint16Array(TAMANHO_PERMUTACAO);
  for (let i = 0; i < TAMANHO_PERMUTACAO; i++) {
    perm[i] = i;
  }
  for (let i = TAMANHO_PERMUTACAO - 1; i > 0; i--) {
    const j = Math.floor(hash2(i, semente, 42) * (i + 1));
    const tmp = perm[i];
    perm[i] = perm[j];
    perm[j] = tmp;
  }

  /** 2D value noise in [0, 1]. */
  function valor(x, y) {
    const xi = Math.floor(x) & MASCARA;
    const yi = Math.floor(y) & MASCARA;
    const xf = x - Math.floor(x);
    const yf = y - Math.floor(y);
    const u = suavizar(xf);
    const v = suavizar(yf);

    const aa = perm[(perm[xi] + yi) & MASCARA] / TAMANHO_PERMUTACAO;
    const ab = perm[(perm[xi] + yi + 1) & MASCARA] / TAMANHO_PERMUTACAO;
    const ba = perm[(perm[xi + 1] + yi) & MASCARA] / TAMANHO_PERMUTACAO;
    const bb = perm[(perm[xi + 1] + yi + 1) & MASCARA] / TAMANHO_PERMUTACAO;

    return lerp(lerp(aa, ba, u), lerp(ab, bb, u), v);
  }

  /**
   * Fractal Brownian motion: stacks octaves for natural-looking noise.
   * @param {number} x
   * @param {number} y
   * @param {number} oitavas - number of stacked noise layers (default 4)
   * @param {number} persistencia - amplitude decay per octave (default 0.5)
   * @returns {number} normalised to [0, 1]
   */
  function fbm(x, y, oitavas = 4, persistencia = 0.5) {
    let total = 0;
    let amplitude = 1;
    let frequencia = 1;
    let maxValor = 0;
    for (let i = 0; i < oitavas; i++) {
      total += valor(x * frequencia, y * frequencia) * amplitude;
      maxValor += amplitude;
      amplitude *= persistencia;
      frequencia *= 2;
    }
    return total / maxValor;
  }

  return { valor, fbm };
}
