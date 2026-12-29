import * as THREE from "three";

/** Formas básicas do kit: malhas simples { pos, nor, uv, idx } centradas na origem. */

const cache = new Map();
function lembrar(chave, criar) {
  let f = cache.get(chave);
  if (!f) cache.set(chave, (f = criar()));
  return f;
}

export function deGeometria(geo) {
  const pos = Array.from(geo.attributes.position.array);
  const nor = Array.from(geo.attributes.normal.array);
  const uv = geo.attributes.uv ? Array.from(geo.attributes.uv.array) : new Array((pos.length / 3) * 2).fill(0);
  const idx = geo.index ? Array.from(geo.index.array) : Array.from({ length: pos.length / 3 }, (_, i) => i);
  return { pos, nor, uv, idx };
}

function vazia() {
  return { pos: [], nor: [], uv: [], idx: [] };
}

/** Polígono convexo plano; a ordem dos pontos é acertada pela normal. */
export function poligono(f, pontos, normal, normais = null) {
  const [a, b, c] = pontos;
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const d = (uy * vz - uz * vy) * normal[0] + (uz * vx - ux * vz) * normal[1] + (ux * vy - uy * vx) * normal[2];
  const base = f.pos.length / 3;
  pontos.forEach((p, i) => {
    f.pos.push(p[0], p[1], p[2]);
    const n = normais ? normais[i] : normal;
    f.nor.push(n[0], n[1], n[2]);
    f.uv.push(0, 0);
  });
  for (let i = 1; i < pontos.length - 1; i += 1) {
    if (d >= 0) f.idx.push(base, base + i, base + i + 1);
    else f.idx.push(base, base + i + 1, base + i);
  }
  return f;
}

export const FACES = { px: 1, nx: 2, py: 4, ny: 8, pz: 16, nz: 32 };

/** Caixa de meias medidas (hx, hy, hz). `ocultas` é uma máscara de FACES omitidas. */
export function formaCaixa(hx, hy, hz, ocultas = 0) {
  const f = vazia();
  const h = [hx, hy, hz];
  for (let e = 0; e < 3; e += 1) {
    for (let k = 0; k < 2; k += 1) {
      if (ocultas & (1 << (e * 2 + k))) continue;
      const s = k ? -1 : 1;
      const u = (e + 1) % 3;
      const v = (e + 2) % 3;
      const n = [0, 0, 0];
      n[e] = s;
      const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
        const p = [0, 0, 0];
        p[e] = s * h[e];
        p[u] = a * h[u];
        p[v] = b * h[v];
        return p;
      });
      poligono(f, pts, n);
    }
  }
  return f;
}

/**
 * Caixa chanfrada: as arestas ganham um chanfro com normais suavizadas, que pega brilho nas quinas.
 */
export function formaChanfrada(sx, sy, sz, chanfro) {
  const chave = `c${sx.toFixed(3)},${sy.toFixed(3)},${sz.toFixed(3)},${chanfro.toFixed(3)}`;
  return lembrar(chave, () => {
    const f = vazia();
    const h = [sx / 2, sy / 2, sz / 2];
    const c = Math.min(chanfro, h[0] * 0.9, h[1] * 0.9, h[2] * 0.9);
    const i = h.map((v) => v - c);
    const eixo = (e, s) => {
      const n = [0, 0, 0];
      n[e] = s;
      return n;
    };
    /* Ponto do canto (sinais) recuado em todos os eixos menos `e`. */
    const canto = (sg, e) => [0, 1, 2].map((k) => sg[k] * (k === e ? h[k] : i[k]));
    const suave = (e, sg) => {
      const n = sg.map((s, k) => s * (k === e ? 1 : 0.35));
      const l = Math.hypot(...n);
      return n.map((v) => v / l);
    };
    for (let e = 0; e < 3; e += 1) {
      const u = (e + 1) % 3;
      const v = (e + 2) % 3;
      for (const s of [1, -1]) {
        const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
          const sg = [0, 0, 0];
          sg[e] = s;
          sg[u] = a;
          sg[v] = b;
          return canto(sg, e);
        });
        poligono(f, pts, eixo(e, s));
        for (const t of [1, -1]) {
          const mk = (w) => {
            const sg = [0, 0, 0];
            sg[e] = s;
            sg[u] = t;
            sg[v] = w;
            return sg;
          };
          const A = mk(-1);
          const B = mk(1);
          const n = [0, 0, 0];
          n[e] = s * Math.SQRT1_2;
          n[u] = t * Math.SQRT1_2;
          poligono(f, [canto(A, e), canto(B, e), canto(B, u), canto(A, u)], n, [suave(e, A), suave(e, B), suave(u, B), suave(u, A)]);
        }
      }
    }
    for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) {
      const sg = [x, y, z];
      const k = 1 / Math.sqrt(3);
      poligono(f, [canto(sg, 0), canto(sg, 1), canto(sg, 2)], sg.map((s) => s * k), [suave(0, sg), suave(1, sg), suave(2, sg)]);
    }
    return f;
  });
}

/** Cilindro de altura 1 e raio 1 na base, centrado. */
export function formaCilindro(lados = 12, razao = 1, tampas = true) {
  return lembrar(`t${lados},${razao.toFixed(3)},${tampas}`, () => {
    const g = new THREE.CylinderGeometry(razao, 1, 1, lados, 1, !tampas);
    const f = deGeometria(g);
    g.dispose();
    return f;
  });
}

export function formaEsfera(lados = 12) {
  return lembrar(`e${lados}`, () => {
    const g = new THREE.SphereGeometry(1, lados, Math.max(6, lados >> 1));
    const f = deGeometria(g);
    g.dispose();
    return f;
  });
}

/**
 * Prisma: extruda um polígono convexo 2D [a, b][] ao longo de um eixo.
 * `mapa(a, b, t)` devolve [x, y, z].
 */
export function formaPrisma(perfil, t0, t1, mapa) {
  const f = vazia();
  const A = perfil.map(([a, b]) => mapa(a, b, t0));
  const B = perfil.map(([a, b]) => mapa(a, b, t1));
  const centro = [0, 0, 0];
  for (const p of [...A, ...B]) for (let k = 0; k < 3; k += 1) centro[k] += p[k] / (A.length * 2);
  const face = (pts) => {
    const [p, q, r] = pts;
    const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n);
    if (l < 1e-9) return;
    n = n.map((c) => c / l);
    const m = [0, 1, 2].map((k) => pts.reduce((s, w) => s + w[k], 0) / pts.length - centro[k]);
    if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) n = n.map((c) => -c);
    poligono(f, pts, n);
  };
  face(A);
  face(B);
  for (let i = 0; i < A.length; i += 1) {
    const j = (i + 1) % A.length;
    face([A[i], A[j], B[j], B[i]]);
  }
  return f;
}

export function formaParaGeometria(f) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(f.pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(f.nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(f.uv, 2));
  g.setIndex(f.idx);
  return g;
}
