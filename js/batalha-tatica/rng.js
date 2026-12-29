/**
 * PRNG Mulberry32 — determinístico a partir da seed.
 * @param {number} seed
 * @returns {() => number} retorna float em [0, 1)
 */
export function criarRng(seed) {
  let estado = seed >>> 0;
  return function sortear() {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * @param {() => number} rng
 * @param {number} min
 * @param {number} max
 */
export function sortearInteiro(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

/**
 * @param {() => number} rng
 * @param {number} porcentagem 0–100
 */
export function testarChance(rng, porcentagem) {
  return sortearInteiro(rng, 1, 100) <= porcentagem;
}
