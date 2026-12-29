/**
 * Campo de distância com sinal montado por primitivas. Cada primitiva pertence a um osso e a
 * uma região, e as operações são aplicadas na ordem em que foram declaradas.
 */

const ELIPSOIDE = 0;
const CONE = 1;
const CAIXA = 2;
const PERFIL = 3;
const AMOSTRAS_PERFIL = 64;
const UNIR = 0;
const CORTAR = 1;

export function uniaoSuave(a, b, k) {
  if (k <= 0) return a < b ? a : b;
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return (a < b ? a : b) - h * h * k * 0.25;
}

export function corteSuave(a, b, k) {
  return -uniaoSuave(-a, b, k);
}

/** Matriz de rotação (linhas) a partir de ângulos XYZ. */
export function rotacao([x, y, z] = [0, 0, 0]) {
  const cx = Math.cos(x), sx = Math.sin(x);
  const cy = Math.cos(y), sy = Math.sin(y);
  const cz = Math.cos(z), sz = Math.sin(z);
  // R = Ry * Rx * Rz
  return [
    cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx,
    cx * sz, cx * cz, -sx,
    -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx,
  ];
}

/** Reamostra seções [t, rx, rf, rb, ox, oz] com Catmull-Rom numa tabela densa. */
function tabelaPerfil(secoes) {
  const s = secoes.map(([t, rx, rf = rx, rb = rf, ox = 0, oz = 0]) => [t, rx, rf, rb, ox, oz]);
  const tab = new Float64Array((AMOSTRAS_PERFIL + 1) * 5);
  let i = 0;
  for (let n = 0; n <= AMOSTRAS_PERFIL; n += 1) {
    const t = n / AMOSTRAS_PERFIL;
    while (i < s.length - 2 && s[i + 1][0] < t) i += 1;
    const p0 = s[Math.max(0, i - 1)], p1 = s[i], p2 = s[i + 1], p3 = s[Math.min(s.length - 1, i + 2)];
    const h = p2[0] - p1[0];
    const u = Math.min(1, Math.max(0, (t - p1[0]) / h));
    for (let c = 1; c < 6; c += 1) {
      const m1 = ((p2[c] - p0[c]) / (p2[0] - p0[0])) * h;
      const m2 = ((p3[c] - p1[c]) / (p3[0] - p1[0])) * h;
      const u2 = u * u, u3 = u2 * u;
      const v = (2 * u3 - 3 * u2 + 1) * p1[c] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[c] + (u3 - u2) * m2;
      tab[n * 5 + c - 1] = c < 4 ? Math.max(v, 1e-4) : v;
    }
  }
  return tab;
}

function distanciaPerfil(p, px, py, pz) {
  const { Y, X, Z, comp, tab, tampa } = p;
  const ao = px * Y[0] + py * Y[1] + pz * Y[2];
  const f = Math.min(1, Math.max(0, ao / comp)) * AMOSTRAS_PERFIL;
  const i = Math.min(AMOSTRAS_PERFIL - 1, f | 0), w = f - i, a = i * 5;
  const rx = tab[a] + (tab[a + 5] - tab[a]) * w;
  const lx = px * X[0] + py * X[1] + pz * X[2] - (tab[a + 3] + (tab[a + 8] - tab[a + 3]) * w);
  const lz = px * Z[0] + py * Z[1] + pz * Z[2] - (tab[a + 4] + (tab[a + 9] - tab[a + 4]) * w);
  const rf = tab[a + 1] + (tab[a + 6] - tab[a + 1]) * w;
  const rb = tab[a + 2] + (tab[a + 7] - tab[a + 2]) * w;
  // Transição contínua entre frente e costas, sem degrau no equador.
  const s = Math.min(1, Math.max(0, 0.5 + lz / (rf + rb)));
  const rz = rb + (rf - rb) * s * s * (3 - 2 * s);
  const ax = lx / rx, az = lz / rz;
  const k0 = Math.sqrt(ax * ax + az * az);
  const bx = ax / rx, bz = az / rz;
  const k1 = Math.sqrt(bx * bx + bz * bz);
  const fora = ao < 0 ? -ao : ao > comp ? ao - comp : 0;
  if (fora > 0) {
    // Tampa elipsoidal além das pontas.
    const e = fora / tampa, be = e / tampa;
    const q0 = Math.sqrt(k0 * k0 + e * e), q1 = Math.sqrt(k1 * k1 + be * be);
    return (q0 * (q0 - 1)) / q1;
  }
  return k1 < 1e-9 ? -Math.min(rx, rz) : (k0 * (k0 - 1)) / k1;
}

export function criarEscultura() {
  const pecas = [];

  function limites(p, min, max) {
    const m = p.k + 0.002;
    p.min = min.map((v) => v - m);
    p.max = max.map((v) => v + m);
    pecas.push(p);
    return p;
  }

  const api = {
    pecas,
    /** Elipsoide orientado. `giro` em radianos ou `matriz` (local -> mundo). */
    elipsoide(c, r, { k = 0.03, osso = 0, regiao = 0, giro, matriz, cortar = false, mistura, canto = 0 } = {}) {
      const R = matriz ?? (giro ? rotacao(giro) : null);
      const ext = [0, 1, 2].map((i) => (R ? Math.hypot(R[i * 3] * r[0], R[i * 3 + 1] * r[1], R[i * 3 + 2] * r[2]) : r[i]));
      // Com `canto`, a forma vira uma caixa arredondada de mesmas meias medidas.
      const p = { tipo: canto > 0 ? CAIXA : ELIPSOIDE, op: cortar ? CORTAR : UNIR, c, r, R, k, osso, regiao, canto, mistura: mistura ?? Math.max(k, 0.012) };
      return limites(p, c.map((v, i) => v - ext[i]), c.map((v, i) => v + ext[i]));
    },
    /** Cone arredondado entre dois pontos. */
    cone(a, b, r0, r1, { k = 0.03, osso = 0, regiao = 0, cortar = false, mistura } = {}) {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const l2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
      const p = { tipo: CONE, op: cortar ? CORTAR : UNIR, c: a, d, inv: 1 / l2, r0, r1, k, osso, regiao, mistura: mistura ?? Math.max(k, 0.012) };
      return limites(p, a.map((v, i) => Math.min(v - r0, b[i] - r1)), a.map((v, i) => Math.max(v + r0, b[i] + r1)));
    },
    /**
     * Volume varrido de `a` até `b` por seções elípticas [t, rx, rf, rb, ox, oz].
     * `frente` orienta o eixo Z local; rf e rb são os raios da frente e de trás.
     */
    perfil(a, b, secoes, { k = 0.03, osso = 0, regiao = 0, cortar = false, mistura, frente = [0, 0, 1], tampa = 0.02 } = {}) {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const comp = Math.hypot(...d);
      const Y = d.map((v) => v / comp);
      const cruz = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      let X = cruz(Y, frente);
      const lx = Math.hypot(...X);
      X = X.map((v) => v / lx);
      const Z = cruz(X, Y);
      const tab = tabelaPerfil(secoes);
      let r = tampa;
      for (let n = 0; n < tab.length; n += 5) r = Math.max(r, tab[n] + Math.abs(tab[n + 3]), Math.max(tab[n + 1], tab[n + 2]) + Math.abs(tab[n + 4]));
      const p = { tipo: PERFIL, op: cortar ? CORTAR : UNIR, c: a, Y, X, Z, comp, tab, tampa, k, osso, regiao, mistura: mistura ?? Math.max(k, 0.012) };
      return limites(p, a.map((v, i) => Math.min(v, b[i]) - r), a.map((v, i) => Math.max(v, b[i]) + r));
    },
  };
  return api;
}

export function distanciaPeca(p, x, y, z) {
  const px = x - p.c[0], py = y - p.c[1], pz = z - p.c[2];
  if (p.tipo === CONE) {
    const d = p.d;
    let t = (px * d[0] + py * d[1] + pz * d[2]) * p.inv;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = px - d[0] * t, qy = py - d[1] * t, qz = pz - d[2] * t;
    return Math.sqrt(qx * qx + qy * qy + qz * qz) - (p.r0 + (p.r1 - p.r0) * t);
  }
  if (p.tipo === PERFIL) return distanciaPerfil(p, px, py, pz);
  let lx = px, ly = py, lz = pz;
  const R = p.R;
  if (R) {
    lx = R[0] * px + R[3] * py + R[6] * pz;
    ly = R[1] * px + R[4] * py + R[7] * pz;
    lz = R[2] * px + R[5] * py + R[8] * pz;
  }
  const r = p.r;
  if (p.tipo === CAIXA) {
    const b = p.canto;
    const qx = Math.abs(lx) - r[0] + b, qy = Math.abs(ly) - r[1] + b, qz = Math.abs(lz) - r[2] + b;
    const mx = qx > 0 ? qx : 0, my = qy > 0 ? qy : 0, mz = qz > 0 ? qz : 0;
    return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(qx, qy, qz), 0) - b;
  }
  const ax = lx / r[0], ay = ly / r[1], az = lz / r[2];
  const k0 = Math.sqrt(ax * ax + ay * ay + az * az);
  const bx = ax / r[0], by = ay / r[1], bz = az / r[2];
  const k1 = Math.sqrt(bx * bx + by * by + bz * bz);
  return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
}

/**
 * Avaliador com índice espacial: cada célula guarda só as peças que a alcançam.
 * Longe de tudo devolve `alcance`.
 */
export function criarCampo(pecas, alcance = 0.12, celula = 0.08) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const p of pecas) {
    if (p.op !== UNIR) continue;
    for (let i = 0; i < 3; i += 1) {
      min[i] = Math.min(min[i], p.min[i]);
      max[i] = Math.max(max[i], p.max[i]);
    }
  }
  const o = min.map((v) => v - alcance);
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] + alcance - o[i]) / celula));
  const listas = Array.from({ length: n[0] * n[1] * n[2] }, () => []);
  for (const p of pecas) {
    const m = p.op === UNIR ? alcance : 0;
    const a = [0, 1, 2].map((i) => Math.max(0, Math.floor((p.min[i] - m - o[i]) / celula)));
    const b = [0, 1, 2].map((i) => Math.min(n[i] - 1, Math.floor((p.max[i] + m - o[i]) / celula)));
    for (let k = a[2]; k <= b[2]; k += 1)
      for (let j = a[1]; j <= b[1]; j += 1)
        for (let i = a[0]; i <= b[0]; i += 1) listas[i + n[0] * (j + n[1] * k)].push(p);
  }
  const vazio = [];
  const inv = 1 / celula;
  function vizinhas(x, y, z) {
    const i = Math.floor((x - o[0]) * inv), j = Math.floor((y - o[1]) * inv), k = Math.floor((z - o[2]) * inv);
    if (i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2]) return vazio;
    return listas[i + n[0] * (j + n[1] * k)];
  }

  function distancia(x, y, z) {
    const l = vizinhas(x, y, z);
    let d = alcance;
    for (let i = 0; i < l.length; i += 1) {
      const p = l[i];
      if (p.op === UNIR) {
        const e = distanciaPeca(p, x, y, z);
        if (e < d + p.k) d = uniaoSuave(d, e, p.k);
      } else if (x > p.min[0] && x < p.max[0] && y > p.min[1] && y < p.max[1] && z > p.min[2] && z < p.max[2]) {
        d = corteSuave(d, distanciaPeca(p, x, y, z), p.k);
      }
    }
    return d;
  }

  function normal(x, y, z, saida, e = 0.002) {
    const a = distancia(x + e, y - e, z - e);
    const b = distancia(x - e, y - e, z + e);
    const c = distancia(x - e, y + e, z - e);
    const d = distancia(x + e, y + e, z + e);
    const nx = a - b - c + d, ny = -a - b + c + d, nz = -a + b - c + d;
    const l = Math.hypot(nx, ny, nz) || 1;
    saida[0] = nx / l;
    saida[1] = ny / l;
    saida[2] = nz / l;
    return saida;
  }

  return { distancia, normal, vizinhas, min, max, alcance };
}

export const ehUniao = (p) => p.op === UNIR;
