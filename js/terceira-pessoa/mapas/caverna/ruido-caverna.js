/**
 * Ruído de valor 3D com fbm (puro, sem Three.js). Determinístico pela semente: a caverna sai igual
 * em toda carga, e duas peças no mesmo ponto do mundo recebem o mesmo deslocamento (sem frestas).
 * @param {number} semente
 */
export function criarRuido3D(semente = 1) {
  const s = semente >>> 0;

  function hash(i, j, k) {
    let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 2147483647) + Math.imul(s, 1274126177)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  const suave = (t) => t * t * (3 - 2 * t);
  const mistura = (a, b, t) => a + (b - a) * t;

  /** Ruído em [0, 1) com interpolação suave na grade inteira. */
  function valor(x, y, z) {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const k = Math.floor(z);
    const u = suave(x - i);
    const v = suave(y - j);
    const w = suave(z - k);
    const x00 = mistura(hash(i, j, k), hash(i + 1, j, k), u);
    const x10 = mistura(hash(i, j + 1, k), hash(i + 1, j + 1, k), u);
    const x01 = mistura(hash(i, j, k + 1), hash(i + 1, j, k + 1), u);
    const x11 = mistura(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u);
    return mistura(mistura(x00, x10, v), mistura(x01, x11, v), w);
  }

  /** Soma de oitavas normalizada para [0, 1). */
  function fbm(x, y, z, oitavas = 4) {
    let soma = 0;
    let peso = 0.5;
    let total = 0;
    let f = 1;
    for (let o = 0; o < oitavas; o += 1) {
      soma += valor(x * f, y * f, z * f) * peso;
      total += peso;
      peso *= 0.5;
      f *= 2.03;
    }
    return soma / total;
  }

  return { valor, fbm };
}
