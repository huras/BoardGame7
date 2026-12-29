import { criarConstrutor } from "../../comum/construtor.js";
import { cartao } from "../../comum/geometria-savana.js";
import { criarSorteio, suave } from "../../comum/ruido.js";

/** Arvorezinha de copa arredondada, altura nominal 1. */
export function geometriaArvoreta({ semente, cartoes = 160 }) {
  const s = criarSorteio(semente);
  const tronco = criarConstrutor({ extra: 2 });
  const folhas = criarConstrutor({ extra: 2 });
  const vento = (t, p) => [suave(0, 1, p[1]) * 0.4, 0.3];
  const pontas = [];
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + s() * 0.6;
    const fim = [Math.cos(a) * 0.35, 0.65 + s() * 0.15, Math.sin(a) * 0.35];
    tronco.tubo([[0, -0.05, 0], [fim[0] * 0.4, 0.35, fim[2] * 0.4], fim], [0.035, 0.022, 0.008], 5, { k: [0.8, 0.8, 0.8], e: vento });
    pontas.push(fim);
  }
  const centro = [0, 0.7, 0];
  for (let i = 0; i < cartoes; i += 1) {
    const o = pontas[i % pontas.length];
    const a = s() * Math.PI * 2;
    const b = Math.acos(1 - s() * 1.6);
    const d = 0.1 + 0.25 * Math.sqrt(s());
    const p = [o[0] * 0.8 + Math.sin(b) * Math.cos(a) * d, o[1] + Math.cos(b) * d * 0.7, o[2] * 0.8 + Math.sin(b) * Math.sin(a) * d];
    cartao(folhas, p, 0.18 + s() * 0.12, s, centro, 0.6, 1, { achatado: 0.15 });
  }
  return { tronco: tronco.geometria("aVento"), folhas: folhas.geometria("aVento") };
}

/** Touceira de folhas largas do primeiro plano, altura unitária. */
export function geometriaTouceira({ semente = 1, folhas = 14 }) {
  const s = criarSorteio(semente);
  const c = criarConstrutor({ extra: 2 });
  for (let i = 0; i < folhas; i += 1) {
    const a = s() * Math.PI * 2;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    const h = 0.6 + s() * 0.4;
    const incl = 0.4 + s() * 0.5;
    const w = 0.05 + s() * 0.04;
    const fase = s();
    const base = c.total;
    const tomB = 0.8 + s() * 0.4;
    const passos = 5;
    for (let k = 0; k <= passos; k += 1) {
      const t = k / passos;
      const r = 0.05 + incl * t * t;
      const y = h * (t - 0.25 * t * t * t);
      const ww = w * Math.sin(Math.PI * Math.min(0.98, 0.15 + t * 0.85));
      const tom = tomB * (0.3 + t * 0.8);
      const n = [dx * 0.5, 0.85, dz * 0.5];
      c.vertice([dx * r - dz * ww, y, dz * r + dx * ww], n, [0, t], [tom, tom, tom], [t, fase]);
      c.vertice([dx * r + dz * ww, y, dz * r - dx * ww], n, [1, t], [tom, tom, tom], [t, fase]);
      if (k > 0) c.quad(base + (k - 1) * 2, base + (k - 1) * 2 + 1, base + k * 2 + 1, base + k * 2);
    }
  }
  return c.geometria("aVento");
}

/** Haste com um cacho de florzinhas no topo, altura unitária. */
export function geometriaFlor({ semente = 1 }) {
  const s = criarSorteio(semente);
  const c = criarConstrutor({ extra: 2 });
  for (let h = 0; h < 3; h += 1) {
    const ox = (s() - 0.5) * 0.4;
    const oz = (s() - 0.5) * 0.4;
    const alt = 0.8 + s() * 0.2;
    const fase = s();
    c.tubo([[0, 0, 0], [ox * 0.5, alt * 0.5, oz * 0.5], [ox, alt, oz]], [0.008, 0.006, 0.004], 3, {
      k: [0.25, 0.35, 0.12],
      e: (t) => [t, fase],
    });
    for (let i = 0; i < 6; i += 1) {
      const p = [ox + (s() - 0.5) * 0.08, alt + (s() - 0.3) * 0.06, oz + (s() - 0.5) * 0.08];
      const r = 0.016;
      const tom = 0.9 + s() * 0.3;
      const k = [tom, tom, tom];
      const e = [1, fase];
      const a = c.vertice([p[0] - r, p[1], p[2]], [0, 1, 0], [0, 0], k, e);
      const b = c.vertice([p[0], p[1] + r, p[2] + r * 0.3], [0, 1, 0], [0, 0], k, e);
      const d = c.vertice([p[0] + r, p[1], p[2]], [0, 1, 0], [0, 0], k, e);
      const f = c.vertice([p[0], p[1] - r, p[2] - r * 0.3], [0, 1, 0], [0, 0], k, e);
      c.quad(a, b, d, f);
    }
  }
  return c.geometria("aVento");
}
