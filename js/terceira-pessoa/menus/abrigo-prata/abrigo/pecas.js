import * as THREE from "three";
import { criarConstrutor } from "../../comum/construtor.js";
import { criarRuido, criarSorteio } from "../../comum/ruido.js";

const ruido = criarRuido(5);
export const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const soma3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/** Lotes de geometria do abrigo, um por material. */
export function criarLotes(detalhe = 1) {
  return {
    s: criarSorteio(2024),
    detalhe,
    madeira: criarConstrutor(),
    palha: criarConstrutor(),
    junco: criarConstrutor(),
    corda: criarConstrutor(),
    monte: criarConstrutor(),
    fiapo: criarConstrutor({ extra: 2 }),
  };
}

/** Vara torta com nós e afunilamento. */
export function vara(L, a, b, r, { curva = 0.03, afina = 0.8, tom = 1, nos = true, lados } = {}) {
  const { s, madeira } = L;
  const comp = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const n = Math.max(3, Math.round(comp * 8 * L.detalhe));
  const sem = s() * 50;
  const pts = [], raios = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n, env = Math.sin(t * Math.PI);
    const p = mix3(a, b, t);
    p[0] += ruido(sem + t * 2.5, 0.3) * curva * env;
    p[1] += ruido(sem + t * 2.5, 7.1) * curva * env * 0.5;
    p[2] += ruido(sem + t * 2.5, 3.7) * curva * env;
    pts.push(p);
    raios.push(r * (1 + (afina - 1) * t) * (1 + ruido(sem, t * comp * 3) * 0.12));
  }
  const k = tom * (0.8 + s() * 0.35);
  const nl = lados ?? Math.max(5, Math.round((r > 0.04 ? 12 : 7) * L.detalhe));
  madeira.tubo(pts, raios, nl, {
    k: (t, p) => {
      const base = 0.6 + 0.4 * Math.min(1, Math.max(0, p[1] / 0.4));
      return [k * base, k * base, k * base];
    },
    deformar: (ang, t, ac) => 1 + ruido(Math.cos(ang) * 1.5 + sem, ac * 6 + Math.sin(ang) * 1.5) * 0.08,
  });
  if (nos && r > 0.035) {
    const qtd = Math.floor(comp * 1.5);
    for (let i = 0; i < qtd; i += 1) {
      const j = 1 + Math.floor(s() * (n - 1));
      const ang = s() * Math.PI * 2;
      const dir = [Math.cos(ang), 0.4, Math.sin(ang)];
      const p = pts[j];
      madeira.tubo([p, soma3(p, dir, raios[j] * 1.05), soma3(p, dir, raios[j] * 1.3)], [raios[j] * 0.45, raios[j] * 0.3, 0.004], 6, { k: [k * 0.8, k * 0.8, k * 0.8] });
    }
  }
  return pts;
}

/** Amarração em espiral em volta de um eixo. */
export function amarra(L, centro, eixo, r, { voltas = 5, fio = 0.007 } = {}) {
  const E = new THREE.Vector3(...eixo).normalize();
  const A = new THREE.Vector3(1, 0, 0);
  if (Math.abs(E.x) > 0.9) A.set(0, 1, 0);
  A.cross(E).normalize();
  const B = new THREE.Vector3().crossVectors(E, A);
  const n = voltas * 12;
  const pts = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n, ang = t * voltas * Math.PI * 2;
    const h = (t - 0.5) * voltas * fio * 2.1;
    const rr = r + fio * 0.6;
    pts.push([0, 1, 2].map((c) => centro[c] + E.getComponent(c) * h + (A.getComponent(c) * Math.cos(ang) + B.getComponent(c) * Math.sin(ang)) * rr));
  }
  L.corda.tubo(pts, pts.map(() => fio), 5, { k: [0.7, 0.7, 0.7], escalaUv: 4 });
}

/** Tábua irregular no referencial dado por `mapa(x, y, z)`. */
export function tabua(L, mapa, [x0, y0, z0], [x1, y1, z1], tom = 1) {
  const { s, madeira } = L;
  const n = 6;
  const k = tom * (0.8 + s() * 0.3);
  const sem = s() * 20;
  const faces = [
    [[0, 1, 0], (u, v) => [u, 1, v]],
    [[0, -1, 0], (u, v) => [u, 0, 1 - v]],
    [[0, 0, 1], (u, v) => [u, 1 - v, 1]],
    [[0, 0, -1], (u, v) => [u, v, 0]],
    [[1, 0, 0], (u, v) => [1, u, v]],
    [[-1, 0, 0], (u, v) => [0, 1 - u, v]],
  ];
  const o = mapa(0, 0, 0);
  for (const [nrm, f] of faces) {
    const q = mapa(...nrm);
    const N = [q[0] - o[0], q[1] - o[1], q[2] - o[2]];
    const ids = [];
    for (let i = 0; i <= n; i += 1) {
      ids.push([0, 1].map((v) => {
        const [a, b, c] = f(i / n, v);
        const x = x0 + (x1 - x0) * a, y = y0 + (y1 - y0) * b + ruido(sem + a * 3, c) * 0.004, z = z0 + (z1 - z0) * c + ruido(sem, a * 4 + c) * 0.008;
        return madeira.vertice(mapa(x, y, z), N, [z + y + sem, x + sem], [k, k, k]);
      }));
    }
    for (let i = 0; i < n; i += 1) quadOrientado(madeira, [ids[i][0], ids[i][1], ids[i + 1][1], ids[i + 1][0]], N, (j) => {
      const [a, b, c] = f(Math.floor((j - ids[0][0]) / 2) / n, (j - ids[0][0]) % 2);
      return mapa(x0 + (x1 - x0) * a, y0 + (y1 - y0) * b, z0 + (z1 - z0) * c);
    });
  }
}

function quadOrientado(c, [a, b, d, e], N, pos) {
  const A = pos(a), B = pos(b), D = pos(d);
  const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
  const cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  if (cr[0] * N[0] + cr[1] * N[1] + cr[2] * N[2] >= 0) c.quad(a, b, d, e);
  else c.quad(a, e, d, b);
}

/** Fiapo de palha pendente. */
export function fiapo(L, raiz, dir, comp, { largura = 0.006, tom = 1, balanco = 1, queda = 0.6 } = {}) {
  const { s, fiapo: c } = L;
  const seg = 4;
  const fase = s();
  const ang = s() * Math.PI;
  const ox = Math.cos(ang), oz = Math.sin(ang);
  const k = tom * (0.65 + s() * 0.6);
  const torto = (s() - 0.5) * 0.3;
  let ant = null;
  for (let i = 0; i <= seg; i += 1) {
    const t = i / seg;
    const p = [raiz[0] + (dir[0] + torto * t) * comp * t, raiz[1] + dir[1] * comp * t - queda * comp * t * t, raiz[2] + dir[2] * comp * t];
    const w = largura * (1 - t * 0.8);
    const kk = k * (0.7 + t * 0.4);
    const e = [t * balanco, fase];
    const par = [c.vertice([p[0] - ox * w, p[1], p[2] - oz * w], [0, 0.5, 0.86], [0, t], [kk, kk, kk], e), c.vertice([p[0] + ox * w, p[1], p[2] + oz * w], [0, 0.5, 0.86], [1, t], [kk, kk, kk], e)];
    if (ant) c.quad(ant[0], ant[1], par[1], par[0]);
    ant = par;
  }
}

/** Superfície paramétrica f(u, v) -> { p, n, uv, k }. */
export function grade(c, nu, nv, f) {
  const ids = [];
  for (let j = 0; j <= nv; j += 1) {
    const linha = [];
    for (let i = 0; i <= nu; i += 1) {
      const { p, n, uv, k } = f(i / nu, j / nv);
      linha.push(c.vertice(p, n, uv, [k, k, k]));
    }
    ids.push(linha);
  }
  // Mantém a face da frente do lado da normal, para o verso não escurecer.
  const A = f(0.4, 0.4), B = f(0.6, 0.4).p, D = f(0.6, 0.6).p;
  const u = B.map((v, i) => v - A.p[i]), w = D.map((v, i) => v - A.p[i]);
  const cr = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  const frente = cr[0] * A.n[0] + cr[1] * A.n[1] + cr[2] * A.n[2] >= 0;
  for (let j = 0; j < nv; j += 1) for (let i = 0; i < nu; i += 1) {
    const a = ids[j][i], b = ids[j][i + 1], d = ids[j + 1][i + 1], e = ids[j + 1][i];
    if (frente) c.quad(a, b, d, e);
    else c.quad(a, e, d, b);
  }
}
