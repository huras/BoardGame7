/** Math e helpers compartilhados do gerador de rosto 3D. */

/**
 * @param {number} v
 * @param {number} min
 * @param {number} max
 */
export function clampar(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

/**
 * @param {number} a
 * @param {number} b
 * @param {number} t
 */
export function interpolar(a, b, t) {
  return a + (b - a) * t;
}

/**
 * @param {number} t
 * @param {number} a
 * @param {number} b
 */
export function remapear(t, a, b) {
  if (Math.abs(b - a) < 1e-8) return 0;
  return (t - a) / (b - a);
}

/**
 * RNG determinístico (mulberry32).
 * @param {number} semente
 */
export function criarGeradorSemente(semente) {
  let estado = semente >>> 0;
  return function proximo() {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * @param {number} hex
 * @returns {string}
 */
export function hexNumericoParaCss(hex) {
  return `#${(hex >>> 0).toString(16).padStart(6, "0")}`;
}

/**
 * @param {string} hex
 * @param {string} fallback
 */
export function normalizarHex(hex, fallback = "#ffffff") {
  if (typeof hex !== "string") return fallback;
  const m = /^#?([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!m) return fallback;
  return `#${m[1].toLowerCase()}`;
}

/**
 * Anel elíptico no plano XZ, empilhado em Y (lathe-like).
 * @param {number} raioX
 * @param {number} raioZ
 * @param {number} y
 * @param {number} segmentos
 * @returns {Float32Array} xyz intercalados
 */
export function anelElipse(raioX, raioZ, y, segmentos) {
  const out = new Float32Array((segmentos + 1) * 3);
  for (let i = 0; i <= segmentos; i++) {
    const a = (i / segmentos) * Math.PI * 2;
    const o = i * 3;
    out[o] = Math.cos(a) * raioX;
    out[o + 1] = y;
    out[o + 2] = Math.sin(a) * raioZ;
  }
  return out;
}

/**
 * Suaviza degrau 0–1.
 * @param {number} t
 */
export function suave(t) {
  const x = clampar(t, 0, 1);
  return x * x * (3 - 2 * x);
}
