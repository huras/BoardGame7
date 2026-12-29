import { criarSorteio } from "../../../manequim-lowpoly/geometria.js";

export { criarSorteio };

export const limitar = (v, a, b) => (v < a ? a : v > b ? b : v);
export const misturar = (a, b, t) => a + (b - a) * t;
export function suave(a, b, v) {
  const t = limitar((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Ruído de gradiente 2D em [-1, 1], com semente. */
export function criarRuido(semente) {
  const s = criarSorteio(semente);
  const perm = new Uint8Array(512);
  const base = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i -= 1) {
    const j = Math.floor(s() * (i + 1));
    [base[i], base[j]] = [base[j], base[i]];
  }
  for (let i = 0; i < 512; i += 1) perm[i] = base[i & 255];
  const gx = new Float32Array(256);
  const gy = new Float32Array(256);
  for (let i = 0; i < 256; i += 1) {
    const a = (i / 256) * Math.PI * 2;
    gx[i] = Math.cos(a);
    gy[i] = Math.sin(a);
  }
  const g = (x, y, dx, dy) => {
    const h = perm[perm[x & 255] + (y & 255)];
    return gx[h] * dx + gy[h] * dy;
  };
  const ruido = (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
    const v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const a = g(xi, yi, fx, fy);
    const b = g(xi + 1, yi, fx - 1, fy);
    const c = g(xi, yi + 1, fx, fy - 1);
    const d = g(xi + 1, yi + 1, fx - 1, fy - 1);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 1.4;
  };
  ruido.fbm = (x, y, oitavas = 4) => {
    let soma = 0;
    let amp = 0.5;
    let total = 0;
    for (let i = 0; i < oitavas; i += 1) {
      soma += ruido(x, y) * amp;
      total += amp;
      amp *= 0.5;
      const nx = x * 1.6 - y * 1.2 + 17.3;
      y = x * 1.2 + y * 1.6 + 9.1;
      x = nx;
    }
    return soma / total;
  };
  ruido.cristas = (x, y, oitavas = 4) => {
    let soma = 0;
    let amp = 0.5;
    let total = 0;
    for (let i = 0; i < oitavas; i += 1) {
      const n = 1 - Math.abs(ruido(x, y));
      soma += n * n * amp;
      total += amp;
      amp *= 0.5;
      x = x * 2.03 + 5.1;
      y = y * 2.03 + 1.7;
    }
    return soma / total;
  };
  return ruido;
}
