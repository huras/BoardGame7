import * as THREE from "three";
import { ATLAS_COLS, ATLAS_ROWS } from "./atlas-vegetacao.js";

const TAU = Math.PI * 2;
const PI = Math.PI;

/** Tint de casca (quase branco — a textura carrega o tom). */
const CASCA = [
  [0.92, 0.88, 0.8],
  [0.86, 0.82, 0.76],
  [0.9, 0.84, 0.72],
];

/**
 * @param {number} seed
 */
export function criarRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * @param {number} a
 * @param {number} b
 * @param {number} t
 */
function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * @param {number} x
 */
function sat(x) {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

/**
 * @param {number[]} v
 */
function normalizar(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

/**
 * @param {number[]} a
 * @param {number[]} b
 */
function cruzar(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

/**
 * UV do ladrilho no atlas 4×2 (Three.js, Y pra cima).
 * @param {number} tile
 * @returns {[number, number, number, number]}
 */
function uvDoLadrilho(tile) {
  const col = tile % ATLAS_COLS;
  const row = Math.floor(tile / ATLAS_COLS);
  const u0 = col / ATLAS_COLS;
  const du = 1 / ATLAS_COLS;
  const v0 = 1 - (row + 1) / ATLAS_ROWS;
  const dv = 1 / ATLAS_ROWS;
  return [u0, v0, du, dv];
}

/**
 * Construtor de malha separado em casca e folhagem.
 */
class ConstrutorMalha {
  constructor() {
    /** @type {{ p: number[], n: number[], c: number[], uv: number[], i: number[] }} */
    this.casca = { p: [], n: [], c: [], uv: [], i: [] };
    /** @type {{ p: number[], n: number[], c: number[], uv: number[], i: number[] }} */
    this.folha = { p: [], n: [], c: [], uv: [], i: [] };
    this._ehFolha = false;
    this._cor = [1, 1, 1];
  }

  /**
   * @param {boolean} folha
   */
  materialFolha(folha) {
    this._ehFolha = !!folha;
    return this;
  }

  /**
   * @param {number} r
   * @param {number} g
   * @param {number} b
   */
  cor(r, g, b) {
    this._cor = [r, g, b];
    return this;
  }

  get nvCasca() {
    return this.casca.p.length / 3;
  }

  get nvFolha() {
    return this.folha.p.length / 3;
  }

  /**
   * @param {number} px
   * @param {number} py
   * @param {number} pz
   * @param {number} nx
   * @param {number} ny
   * @param {number} nz
   * @param {number} [u]
   * @param {number} [v]
   */
  vertice(px, py, pz, nx, ny, nz, u, v) {
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    if (this._ehFolha) {
      const buf = this.folha;
      const idx = buf.p.length / 3;
      buf.p.push(px, py, pz);
      buf.n.push(nx, ny, nz);
      buf.c.push(this._cor[0], this._cor[1], this._cor[2]);
      buf.uv.push(u || 0, v || 0);
      return idx;
    }
    const buf = this.casca;
    const idx = buf.p.length / 3;
    buf.p.push(px, py, pz);
    buf.n.push(nx, ny, nz);
    buf.c.push(this._cor[0], this._cor[1], this._cor[2]);
    buf.uv.push(u || 0, v || 0);
    return idx;
  }

  /**
   * @param {number} a
   * @param {number} b
   * @param {number} c
   */
  triangulo(a, b, c) {
    const buf = this._ehFolha ? this.folha : this.casca;
    buf.i.push(a, b, c);
  }

  /**
   * @param {number} a
   * @param {number} b
   * @param {number} c
   * @param {number} d
   */
  quad(a, b, c, d) {
    this.triangulo(a, b, c);
    this.triangulo(a, c, d);
  }

  /**
   * @returns {{ casca: THREE.BufferGeometry, folha: THREE.BufferGeometry }}
   */
  paraGeometrias() {
    const casca = new THREE.BufferGeometry();
    if (this.casca.p.length) {
      casca.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(this.casca.p, 3),
      );
      casca.setAttribute(
        "normal",
        new THREE.Float32BufferAttribute(this.casca.n, 3),
      );
      casca.setAttribute(
        "color",
        new THREE.Float32BufferAttribute(this.casca.c, 3),
      );
      casca.setAttribute(
        "uv",
        new THREE.Float32BufferAttribute(this.casca.uv, 2),
      );
      casca.setIndex(this.casca.i);
      casca.computeBoundingSphere();
    }

    const folha = new THREE.BufferGeometry();
    if (this.folha.p.length) {
      folha.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(this.folha.p, 3),
      );
      folha.setAttribute(
        "normal",
        new THREE.Float32BufferAttribute(this.folha.n, 3),
      );
      folha.setAttribute(
        "color",
        new THREE.Float32BufferAttribute(this.folha.c, 3),
      );
      folha.setAttribute(
        "uv",
        new THREE.Float32BufferAttribute(this.folha.uv, 2),
      );
      folha.setIndex(this.folha.i);
      folha.computeBoundingSphere();
    }

    return { casca, folha };
  }
}

/**
 * Tubo ao longo de pontos.
 * @param {ConstrutorMalha} mb
 * @param {number[][]} pts
 * @param {(i: number) => number} rad
 * @param {number} seg
 * @param {number} tipoCasca
 * @param {number} vOff
 */
function tubo(mb, pts, rad, seg, tipoCasca, vOff) {
  const n = pts.length;
  const base = mb.nvCasca;
  let len = vOff || 0;
  mb.materialFolha(false);
  const lob = tipoCasca === 0 ? 0.085 : tipoCasca === 1 ? 0.035 : 0;
  const ph = (vOff || 0) * 1.7;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const t = normalizar([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const ref = Math.abs(t[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
    const s = normalizar(cruzar(t, ref));
    const u = cruzar(s, t);
    const r = rad(i);
    const p = pts[i];
    if (i) {
      len += Math.hypot(
        p[0] - pts[i - 1][0],
        p[1] - pts[i - 1][1],
        p[2] - pts[i - 1][2],
      );
    }
    for (let k = 0; k <= seg; k++) {
      const an = (k / seg) * TAU;
      const c = Math.cos(an);
      const sn = Math.sin(an);
      const nx = s[0] * c + u[0] * sn;
      const ny = s[1] * c + u[1] * sn;
      const nz = s[2] * c + u[2] * sn;
      const rk =
        r *
        (1 +
          lob *
            (Math.sin(an * 3 + ph + len * 0.35) +
              0.6 * Math.sin(an * 5 + 1.3 - len * 0.22 + ph)));
      // U ao redor, V ao longo do tronco (escala pra casca se repetir)
      mb.vertice(
        p[0] + nx * rk,
        p[1] + ny * rk,
        p[2] + nz * rk,
        nx,
        ny,
        nz,
        k / seg,
        len * 6.5,
      );
    }
  }
  for (let i = 0; i < n - 1; i++) {
    for (let k = 0; k < seg; k++) {
      const a = base + i * (seg + 1) + k;
      mb.quad(a, a + seg + 1, a + seg + 2, a + 1);
    }
  }
}

/**
 * Cartão de folhagem com AO esférico.
 * @param {ConstrutorMalha} mb
 * @param {number[]} b
 * @param {number[]} dir
 * @param {number[]} side
 * @param {number} L
 * @param {number} Wd
 * @param {number} tile
 * @param {{ c: number[], r: number, h: number, tint: number[] }} C
 * @param {number} droop
 * @param {number} segs
 * @param {{ aoPiso?: number, aoAltura?: number } } [aoOpts] AO mais leve p/ moitas
 */
function cartao(mb, b, dir, side, L, Wd, tile, C, droop, segs, aoOpts) {
  const uv = uvDoLadrilho(tile);
  const nrm = normalizar(cruzar(side, dir));
  segs = segs || 2;
  const aoPiso = aoOpts?.aoPiso ?? 0.3;
  const aoAltura = aoOpts?.aoAltura ?? 0.72;
  const kcPiso = aoOpts?.kcPiso ?? 0.6;
  mb.materialFolha(true);
  const base = mb.nvFolha;
  for (let j = 0; j <= segs; j++) {
    const t = j / segs;
    const dr = -(droop || 0) * t * t * L;
    const cx = b[0] + dir[0] * L * t;
    const cy = b[1] + dir[1] * L * t + dr;
    const cz = b[2] + dir[2] * L * t;
    for (let k = -1; k <= 1; k += 2) {
      const px = cx + side[0] * Wd * 0.5 * k;
      const py = cy + side[1] * Wd * 0.5 * k;
      const pz = cz + side[2] * Wd * 0.5 * k;
      const ex = (px - C.c[0]) / C.r;
      const ey = (py - C.c[1]) / C.r;
      const ez = (pz - C.c[2]) / C.r;
      const d = Math.hypot(ex, ey, ez);
      const ao =
        (aoPiso + (1 - aoPiso) * Math.pow(sat(d), 1.7)) *
        (aoAltura + (1 - aoAltura) * sat(py / C.h));
      const kc = kcPiso + (1 - kcPiso) * ao;
      mb.cor(C.tint[0] * kc, C.tint[1] * kc, C.tint[2] * kc);
      const dl = d || 1;
      const fs =
        nrm[0] * ex + nrm[1] * ey + nrm[2] * ez < 0 ? -0.2 : 0.2;
      mb.vertice(
        px,
        py,
        pz,
        ex / dl + nrm[0] * fs,
        ey / dl + 0.35 + nrm[1] * fs,
        ez / dl + nrm[2] * fs,
        uv[0] + (k > 0 ? uv[2] : 0),
        uv[1] + uv[3] * t,
      );
    }
  }
  for (let j = 0; j < segs; j++) {
    const a = base + j * 2;
    mb.quad(a, a + 1, a + 3, a + 2);
  }
}

/**
 * Árvore com galhos + topCards cobrindo o ápice.
 * @param {object} P
 * @param {number} seed
 */
export function gerarArvore(P, seed) {
  const mb = new ConstrutorMalha();
  const rnd = criarRng(seed);
  const rr = (a, b) => a + (b - a) * rnd();
  const up = [0, 1, 0];
  const H = P.H;
  const la = rr(0, TAU);
  const nT = P.trunkSeg || 9;
  const tipMin = P.tipR ?? 0.0028;
  /** @type {number[][]} */
  const tp = [];
  for (let i = 0; i <= nT; i++) {
    const t = i / nT;
    tp.push([
      Math.cos(la) * P.lean * H * t * t + Math.sin(t * 4.3 + seed) * P.wob * t,
      H * t,
      Math.sin(la) * P.lean * H * t * t +
        Math.cos(t * 3.7 + seed * 1.3) * P.wob * t,
    ]);
  }
  const c0 = P.crown0;
  const fl = P.flare === undefined ? 0.38 : P.flare;
  const baseExtra = P.rExtra ?? 0.002;
  const tR = (t) =>
    P.r0 *
      (1 + fl * Math.exp((-t * H) / (P.r0 * 1.8))) *
      (t < c0
        ? 1 - (0.28 * t) / c0
        : 0.72 *
          Math.pow(Math.max(0.02, 1 - (t - c0) / (1 - c0)), 0.7)) +
    baseExtra;
  const tAt = (t) => {
    const f = sat(t) * nT;
    const i = Math.min(nT - 1, Math.floor(f));
    const u = f - i;
    return [
      lerp(tp[i][0], tp[i + 1][0], u),
      lerp(tp[i][1], tp[i + 1][1], u),
      lerp(tp[i][2], tp[i + 1][2], u),
    ];
  };
  const bc = CASCA[P.bark ?? 0];
  mb.cor(bc[0], bc[1], bc[2]);
  tubo(mb, tp, (i) => tR(i / nT), P.trunkRad || 7, P.bark ?? 0, 0);

  const top = tAt(1);
  const C = {
    c: [
      top[0] * 0.6,
      H * (P.crown0 + (1 - P.crown0) * 0.6) + P.card * 0.3,
      top[2] * 0.6,
    ],
    r: H * P.bLen[0] * 0.9 + P.card,
    h: H + P.card,
    tint: [1, 1, 1],
  };
  let BT = [1, 1, 1];
  const novoTom = () => {
    const y = rnd();
    // Tons de selva naturais (sol quente / sombra fria, sem cel-shade lima/teal)
    BT =
      y < 0.22
        ? [0.95, 1.05, 0.62]
        : y > 0.78
          ? [0.55, 0.78, 0.68]
          : [rr(0.68, 0.92), rr(0.88, 1.05), rr(0.52, 0.72)];
  };

  /**
   * @param {number[]} b
   * @param {number[]} d
   * @param {number} n
   * @param {number} sz
   */
  const cards = (b, d, n, sz) => {
    for (let q = 0; q < n; q++) {
      const sp = P.spread || 0.9;
      const dir = normalizar([
        d[0] * 0.8 + rr(-sp, sp),
        d[1] * 0.8 + rr(-sp * 0.5, sp),
        d[2] * 0.8 + rr(-sp, sp),
      ]);
      const side = normalizar(
        cruzar(dir, normalizar([rr(-0.8, 0.8), rr(0.2, 1), rr(-0.8, 0.8)])),
      );
      const L = sz * rr(0.75, 1.25);
      const o = (P.scat || sz * 0.35) * (0.4 + 0.6 * rnd());
      const cj = rr(0.93, 1.07);
      C.tint = [BT[0] * cj, BT[1] * cj, BT[2] * rr(0.94, 1.04)];
      const cb = [
        b[0] - dir[0] * L * 0.15 + rr(-o, o),
        b[1] - dir[1] * L * 0.15 + rr(-o, o) * 0.6,
        b[2] - dir[2] * L * 0.15 + rr(-o, o),
      ];
      cartao(
        mb,
        cb,
        dir,
        side,
        L,
        L * P.aspect,
        P.tiles[Math.floor(rnd() * P.tiles.length)],
        C,
        q % 3 === 0 ? P.droop : 0,
        q % 3 === 0 ? 2 : 1,
      );
    }
  };

  for (let k = 0; k < P.nB; k++) {
    const u = (k + rr(0.2, 0.8)) / P.nB;
    const t = P.crown0 + (1 - P.crown0) * Math.pow(u, 0.85);
    const az = k * 2.39996 + rr(-0.3, 0.3);
    const el = (lerp(P.bAng[0], P.bAng[1], u) * PI) / 180;
    const L = H * lerp(P.bLen[0], P.bLen[1], u) * rr(0.8, 1.2);
    let d = [
      Math.cos(el) * Math.cos(az),
      Math.sin(el),
      Math.cos(el) * Math.sin(az),
    ];
    let p = tAt(t);
    const pts = [p];
    const dirs = [d];
    const nS = 4;
    for (let j = 0; j < nS; j++) {
      p = [
        p[0] + (d[0] * L) / nS,
        p[1] + (d[1] * L) / nS,
        p[2] + (d[2] * L) / nS,
      ];
      pts.push(p);
      d = normalizar([
        d[0] + rr(-0.12, 0.12),
        d[1] + P.upCurve * 0.22 + rr(-0.08, 0.08),
        d[2] + rr(-0.12, 0.12),
      ]);
      dirs.push(d);
    }
    const r0 = Math.min(tR(t) * 0.6, tipMin * 7 + L * 0.022);
    mb.cor(bc[0], bc[1], bc[2]);
    tubo(
      mb,
      pts,
      (i) => lerp(r0, tipMin, i / nS),
      P.brRad || 4,
      P.bark ?? 0,
      k,
    );
    novoTom();
    cards(p, d, P.tipCards, P.card);
    for (let s = 0; s < P.sub; s++) {
      const f = 0.3 + (0.62 * (s + rr(0.1, 0.9))) / P.sub;
      const fi = f * nS;
      const i0 = Math.min(nS - 1, Math.floor(fi));
      const fu = fi - i0;
      const o = [
        lerp(pts[i0][0], pts[i0 + 1][0], fu),
        lerp(pts[i0][1], pts[i0 + 1][1], fu),
        lerp(pts[i0][2], pts[i0 + 1][2], fu),
      ];
      const bd = dirs[i0];
      const perp = normalizar(cruzar(bd, up));
      const sg = s % 2 ? 1 : -1;
      let sd = normalizar([
        bd[0] * 0.55 + perp[0] * sg * rr(0.6, 1.0),
        bd[1] * 0.55 + rr(-0.05, 0.55),
        bd[2] * 0.55 + perp[2] * sg * rr(0.6, 1.0),
      ]);
      const sl = L * rr(0.3, 0.5) * (1 - f * 0.35);
      const e1 = [
        o[0] + sd[0] * sl * 0.5,
        o[1] + sd[1] * sl * 0.5,
        o[2] + sd[2] * sl * 0.5,
      ];
      sd = normalizar([sd[0], sd[1] + P.upCurve * 0.2, sd[2]]);
      const e2 = [
        e1[0] + sd[0] * sl * 0.5,
        e1[1] + sd[1] * sl * 0.5,
        e1[2] + sd[2] * sl * 0.5,
      ];
      const rs = lerp(r0, tipMin, f) * 0.6;
      mb.cor(bc[0], bc[1], bc[2]);
      tubo(
        mb,
        [o, e1, e2],
        (i) => lerp(rs, tipMin * 0.7, i / 2),
        3,
        P.bark ?? 0,
        s,
      );
      cards(e2, sd, P.subCards, P.card * 0.92);
      if (P.midCards) cards(e1, sd, P.midCards, P.card * 0.8);
    }
  }
  // Fecha o topo do tronco — evita o "poste" visível no centro
  cards(top, up, P.topCards || 8, P.card);
  return mb.paraGeometrias();
}

/**
 * Palmeira escalada pro tile tático.
 * @param {number} seed
 * @param {number} [H]
 */
export function gerarPalmeira(seed, H = 0.78) {
  const mb = new ConstrutorMalha();
  const rnd = criarRng(seed);
  const rr = (a, b) => a + (b - a) * rnd();
  const escala = H / 9.5;
  /** @type {number[][]} */
  const tp = [];
  const nT = 10;
  const la = rr(0, TAU);
  for (let i = 0; i <= nT; i++) {
    const t = i / nT;
    tp.push([
      Math.cos(la) * 1.3 * escala * t * t,
      H * t,
      Math.sin(la) * 1.3 * escala * t * t,
    ]);
  }
  const bc = CASCA[2];
  mb.cor(bc[0], bc[1], bc[2]);
  tubo(
    mb,
    tp,
    (i) =>
      0.17 * escala * (1 + 0.5 * Math.exp(-i * 0.9)) - 0.04 * escala * (i / nT),
    6,
    2,
    0,
  );
  const top = tp[nT];
  const C = {
    c: [top[0], H + 0.4 * escala, top[2]],
    r: 3.6 * escala,
    h: H + 2.5 * escala,
    tint: [1, 1, 1],
  };
  const uv = uvDoLadrilho(2);
  const nF = 17;
  mb.materialFolha(true);
  for (let k = 0; k < nF; k++) {
    const u = k / (nF - 1);
    const az = k * 2.39996 + rr(-0.2, 0.2);
    const el = lerp(1.25, -0.25, Math.pow(u, 0.8)) + rr(-0.1, 0.1);
    const L =
      rr(3.3, 4.1) * escala * (0.8 + 0.2 * Math.sin(u * PI));
    const Wd = 1.45 * escala;
    const nS = 5;
    let d = [
      Math.cos(el) * Math.cos(az),
      Math.sin(el),
      Math.cos(el) * Math.sin(az),
    ];
    let p = [top[0], top[1] - 0.1 * escala, top[2]];
    const base = mb.nvFolha;
    const dead = u > 0.9 ? 0.6 : 1;
    C.tint = [
      rr(0.55, 0.85) / dead,
      rr(0.95, 1.15) * dead,
      rr(0.7, 0.95) * dead,
    ];
    for (let j = 0; j <= nS; j++) {
      const t = j / nS;
      const side = normalizar(cruzar(d, [0, 1, 0]));
      const n = normalizar(cruzar(side, d));
      for (let q = -1; q <= 1; q++) {
        const fall = Math.abs(q) * Wd * (0.16 + 0.22 * t);
        const px = p[0] + side[0] * Wd * 0.5 * q - n[0] * fall;
        const py = p[1] + side[1] * Wd * 0.5 * q - Math.abs(n[1]) * fall;
        const pz = p[2] + side[2] * Wd * 0.5 * q - n[2] * fall;
        const ao = (q === 0 ? 0.5 : 0.75) + 0.25 * t;
        const kc = 0.7 + 0.3 * ao;
        mb.cor(C.tint[0] * kc, C.tint[1] * kc, C.tint[2] * kc);
        mb.vertice(
          px,
          py,
          pz,
          n[0] * 0.5 + d[0] * 0.3 + side[0] * q * 0.5,
          Math.abs(n[1]) * 0.6 + 0.5,
          n[2] * 0.5 + d[2] * 0.3 + side[2] * q * 0.5,
          uv[0] + uv[2] * (0.5 + 0.5 * q),
          uv[1] + uv[3] * t,
        );
      }
      p = [
        p[0] + (d[0] * L) / nS,
        p[1] + (d[1] * L) / nS,
        p[2] + (d[2] * L) / nS,
      ];
      d = normalizar([d[0], d[1] - 0.2 - 0.16 * j, d[2]]);
    }
    for (let j = 0; j < nS; j++) {
      const a = base + j * 3;
      mb.quad(a, a + 1, a + 4, a + 3);
      mb.quad(a + 1, a + 2, a + 5, a + 4);
    }
  }
  return mb.paraGeometrias();
}

/**
 * Arbusto / moita realista — galhos curtos + folhagem densa irregular.
 * @param {number} seed
 * @param {number} [escala]
 */
export function gerarArbusto(seed, escala = 0.078) {
  const mb = new ConstrutorMalha();
  const rnd = criarRng(seed);
  const rr = (a, b) => a + (b - a) * rnd();
  const bc = CASCA[Math.floor(rnd() * CASCA.length)];
  const C = {
    c: [0, 1.2 * escala, 0],
    r: 2.8 * escala,
    h: 3.2 * escala,
    tint: [1, 1, 1],
  };
  /** AO leve — moitas densas + sombra de luz ficavam pretas. */
  const aoMoita = { aoPiso: 0.55, aoAltura: 0.88, kcPiso: 0.82 };
  const tilesFolha = [7, 7, 1, 0, 3, 4];
  const nHastes = 8 + Math.floor(rnd() * 4);
  for (let k = 0; k < nHastes; k++) {
    const az = k * 2.39996 + rr(-0.55, 0.55);
    const el = rr(0.55, 1.25);
    const L = rr(1.35, 2.75) * escala;
    const d0 = normalizar([
      Math.cos(el) * Math.cos(az),
      Math.sin(el),
      Math.cos(el) * Math.sin(az),
    ]);
    const baseR = rr(0.08, 0.28) * escala;
    const p0 = [Math.cos(az) * baseR, 0, Math.sin(az) * baseR];
    const p1 = [
      p0[0] + d0[0] * L * 0.45,
      d0[1] * L * 0.45,
      p0[2] + d0[2] * L * 0.45,
    ];
    const d1 = normalizar([
      d0[0] + rr(-0.35, 0.35),
      d0[1] + rr(-0.15, 0.35),
      d0[2] + rr(-0.35, 0.35),
    ]);
    const p2 = [
      p1[0] + d1[0] * L * 0.55,
      p1[1] + d1[1] * L * 0.5 + 0.08 * escala,
      p1[2] + d1[2] * L * 0.55,
    ];
    mb.cor(bc[0], bc[1], bc[2]);
    tubo(
      mb,
      [p0, p1, p2],
      (i) => (0.052 - 0.016 * i) * escala,
      4,
      0,
      k,
    );
    // Galhos laterais curtos
    for (let s = 0; s < 2; s++) {
      if (rnd() > 0.65) continue;
      const sideAz = az + (s ? 1 : -1) * rr(0.6, 1.2);
      const sd = normalizar([
        Math.cos(sideAz) * rr(0.6, 1),
        rr(0.15, 0.55),
        Math.sin(sideAz) * rr(0.6, 1),
      ]);
      const Ls = rr(0.45, 0.95) * escala;
      const ps = [
        p1[0] + sd[0] * Ls,
        p1[1] + sd[1] * Ls,
        p1[2] + sd[2] * Ls,
      ];
      mb.cor(bc[0] * 0.95, bc[1] * 0.95, bc[2] * 0.95);
      tubo(mb, [p1, ps], (i) => (0.028 - 0.01 * i) * escala, 3, 0, k * 10 + s);
    }
    // Folhas saem ortogonais ao galho (não alinhadas ao eixo do ramo).
    const eixoGalho = d1;
    for (const [pt, n] of [
      [p1, 5],
      [p2, 9],
    ]) {
      for (let q = 0; q < n; q++) {
        let rndV = [rr(-1, 1), rr(0.15, 1), rr(-1, 1)];
        let dir = cruzar(eixoGalho, rndV);
        if (Math.hypot(dir[0], dir[1], dir[2]) < 0.12) {
          dir = cruzar(eixoGalho, [0, 1, 0]);
        }
        dir = normalizar(dir);
        // Viés pra cima, ainda no plano ⊥ ao galho.
        dir = normalizar([
          dir[0] + rr(-0.18, 0.18),
          Math.max(0.12, dir[1] + rr(0.12, 0.5)),
          dir[2] + rr(-0.18, 0.18),
        ]);
        const along =
          dir[0] * eixoGalho[0] +
          dir[1] * eixoGalho[1] +
          dir[2] * eixoGalho[2];
        dir = normalizar([
          dir[0] - eixoGalho[0] * along,
          dir[1] - eixoGalho[1] * along,
          dir[2] - eixoGalho[2] * along,
        ]);
        const side = normalizar(cruzar(dir, eixoGalho));
        const L2 = rr(0.72, 1.28) * escala;
        const cb = [
          pt[0] + rr(-0.42, 0.42) * escala,
          pt[1] + rr(-0.28, 0.38) * escala,
          pt[2] + rr(-0.42, 0.42) * escala,
        ];
        // Tons naturais um pouco mais claros (lê bem na sombra)
        C.tint = [rr(0.78, 0.98), rr(0.95, 1.12), rr(0.68, 0.9)];
        cartao(
          mb,
          cb,
          dir,
          side,
          L2,
          L2 * rr(0.85, 1.15),
          tilesFolha[Math.floor(rnd() * tilesFolha.length)],
          C,
          rr(0.05, 0.22),
          2,
          aoMoita,
        );
      }
    }
  }
  return mb.paraGeometrias();
}

/**
 * Acácia guarda-chuva — tronco fino, galhos horizontais, copa achatada.
 * @param {number} seed
 * @param {number} [H]
 */
export function gerarAcacia(seed, H = 0.95) {
  const mb = new ConstrutorMalha();
  const rnd = criarRng(seed);
  const rr = (a, b) => a + (b - a) * rnd();
  const up = [0, 1, 0];
  /** @type {number[][]} */
  const tp = [];
  const nT = 10;
  const la = rr(0, TAU);
  for (let i = 0; i <= nT; i++) {
    const t = i / nT;
    tp.push([
      Math.cos(la) * 0.04 * H * t * t + Math.sin(t * 3.1 + seed) * 0.012 * H * t,
      H * t,
      Math.sin(la) * 0.04 * H * t * t + Math.cos(t * 2.7 + seed) * 0.012 * H * t,
    ]);
  }
  const bc = [0.78, 0.7, 0.55];
  mb.cor(bc[0], bc[1], bc[2]);
  tubo(
    mb,
    tp,
    (i) => {
      const t = i / nT;
      return H * 0.028 * (1.35 - t * 0.55) * (1 + 0.25 * Math.exp(-t * 4));
    },
    6,
    1,
    0,
  );

  const top = tp[nT];
  const crownY = H * 0.88;
  const C = {
    c: [top[0], crownY, top[2]],
    r: H * 0.85,
    h: H * 1.15,
    tint: [1, 1, 1],
  };

  const nB = 7;
  /** @type {{ p: number[], d: number[] }[]} */
  const pontas = [];
  for (let k = 0; k < nB; k++) {
    const az = (k / nB) * TAU + rr(-0.18, 0.18);
    const el = rr(-0.08, 0.18);
    const L = H * rr(0.42, 0.62);
    let d = [
      Math.cos(el) * Math.cos(az),
      Math.sin(el),
      Math.cos(el) * Math.sin(az),
    ];
    let p = [top[0], top[1] - H * 0.04, top[2]];
    const pts = [p];
    const nS = 4;
    for (let j = 0; j < nS; j++) {
      p = [
        p[0] + (d[0] * L) / nS,
        p[1] + (d[1] * L) / nS + (j === nS - 1 ? -H * 0.02 : 0),
        p[2] + (d[2] * L) / nS,
      ];
      pts.push(p);
      d = normalizar([
        d[0] + rr(-0.08, 0.08),
        d[1] - 0.04 + rr(-0.05, 0.03),
        d[2] + rr(-0.08, 0.08),
      ]);
    }
    mb.cor(bc[0], bc[1], bc[2]);
    tubo(mb, pts, (i) => H * 0.014 * (1 - (i / nS) * 0.7), 4, 1, k);
    pontas.push({ p: pts[nS], d });

    for (let s = 0; s < 2; s++) {
      const mid = pts[2];
      const sg = s ? 1 : -1;
      const perp = normalizar(cruzar(d, up));
      let sd = normalizar([
        d[0] * 0.35 + perp[0] * sg * rr(0.7, 1.1),
        rr(-0.12, 0.08),
        d[2] * 0.35 + perp[2] * sg * rr(0.7, 1.1),
      ]);
      const sl = L * rr(0.28, 0.42);
      const e1 = [
        mid[0] + sd[0] * sl * 0.5,
        mid[1] + sd[1] * sl * 0.5,
        mid[2] + sd[2] * sl * 0.5,
      ];
      const e2 = [
        e1[0] + sd[0] * sl * 0.5,
        e1[1] + sd[1] * sl * 0.5 - H * 0.015,
        e1[2] + sd[2] * sl * 0.5,
      ];
      mb.cor(bc[0] * 0.95, bc[1] * 0.95, bc[2] * 0.95);
      tubo(mb, [mid, e1, e2], (i) => H * 0.008 * (1 - i * 0.35), 3, 1, k * 10 + s);
      pontas.push({ p: e2, d: sd });
    }
  }

  const tiles = [8, 8, 8, 11, 10];
  for (const { p, d } of pontas) {
    const nCards = 5 + Math.floor(rnd() * 3);
    for (let q = 0; q < nCards; q++) {
      const dir = normalizar([
        d[0] + rr(-0.9, 0.9),
        rr(-0.35, 0.15),
        d[2] + rr(-0.9, 0.9),
      ]);
      const side = normalizar(
        cruzar(dir, normalizar([rr(-1, 1), 0.4, rr(-1, 1)])),
      );
      const L = H * rr(0.16, 0.28);
      C.tint = [rr(0.85, 1.05), rr(0.9, 1.08), rr(0.55, 0.78)];
      const cb = [
        p[0] + rr(-0.08, 0.08) * H,
        p[1] + rr(-0.02, 0.05) * H,
        p[2] + rr(-0.08, 0.08) * H,
      ];
      cartao(
        mb,
        cb,
        dir,
        side,
        L,
        L * rr(1.1, 1.45),
        tiles[Math.floor(rnd() * tiles.length)],
        C,
        rr(0.02, 0.12),
        2,
      );
    }
  }
  for (let q = 0; q < 18; q++) {
    const az = q * 2.39996 + rr(-0.2, 0.2);
    const rad = H * rr(0.12, 0.55);
    const cb = [
      top[0] + Math.cos(az) * rad,
      crownY + rr(-0.04, 0.06) * H,
      top[2] + Math.sin(az) * rad,
    ];
    const dir = normalizar([rr(-0.4, 0.4), rr(-0.85, -0.35), rr(-0.4, 0.4)]);
    const side = normalizar(cruzar(dir, [0, 1, 0]));
    const L = H * rr(0.14, 0.24);
    C.tint = [rr(0.88, 1.05), rr(0.92, 1.1), rr(0.5, 0.72)];
    cartao(mb, cb, dir, side, L, L * 1.3, 8, C, 0.08, 2);
  }
  return mb.paraGeometrias();
}

/**
 * Baobá — tronco muito grosso, galhos curtos no topo, folhagem rala.
 * @param {number} seed
 * @param {number} [H]
 */
export function gerarBaobab(seed, H = 1.05) {
  const mb = new ConstrutorMalha();
  const rnd = criarRng(seed);
  const rr = (a, b) => a + (b - a) * rnd();
  /** @type {number[][]} */
  const tp = [];
  const nT = 8;
  for (let i = 0; i <= nT; i++) {
    const t = i / nT;
    tp.push([
      Math.sin(t * 2.1 + seed) * 0.02 * H,
      H * t * 0.78,
      Math.cos(t * 1.7 + seed) * 0.02 * H,
    ]);
  }
  const bc = [0.72, 0.64, 0.5];
  mb.cor(bc[0], bc[1], bc[2]);
  tubo(
    mb,
    tp,
    (i) => {
      const t = i / nT;
      const barril = 1 + 0.45 * Math.sin(t * Math.PI);
      return H * 0.12 * barril * (1.15 - t * 0.35);
    },
    8,
    0,
    0,
  );

  const top = tp[nT];
  const C = {
    c: [top[0], H * 0.85, top[2]],
    r: H * 0.55,
    h: H * 1.1,
    tint: [1, 1, 1],
  };

  const nB = 5;
  for (let k = 0; k < nB; k++) {
    const az = (k / nB) * TAU + rr(-0.25, 0.25);
    const el = rr(0.35, 0.85);
    const L = H * rr(0.22, 0.38);
    let d = [
      Math.cos(el) * Math.cos(az),
      Math.sin(el),
      Math.cos(el) * Math.sin(az),
    ];
    let p = [top[0], top[1], top[2]];
    const pts = [p];
    const nS = 3;
    for (let j = 0; j < nS; j++) {
      p = [
        p[0] + (d[0] * L) / nS,
        p[1] + (d[1] * L) / nS,
        p[2] + (d[2] * L) / nS,
      ];
      pts.push(p);
      d = normalizar([
        d[0] + rr(-0.1, 0.1),
        d[1] + rr(-0.05, 0.12),
        d[2] + rr(-0.1, 0.1),
      ]);
    }
    mb.cor(bc[0], bc[1], bc[2]);
    tubo(mb, pts, (i) => H * 0.035 * (1 - (i / nS) * 0.55), 5, 0, k);

    for (let q = 0; q < 6; q++) {
      const dir = normalizar([
        d[0] + rr(-0.7, 0.7),
        d[1] + rr(-0.2, 0.5),
        d[2] + rr(-0.7, 0.7),
      ]);
      const side = normalizar(cruzar(dir, [0, 1, 0]));
      const L2 = H * rr(0.1, 0.18);
      C.tint = [rr(0.8, 1.0), rr(0.88, 1.05), rr(0.55, 0.75)];
      cartao(
        mb,
        pts[nS],
        dir,
        side,
        L2,
        L2 * rr(0.9, 1.2),
        rnd() > 0.35 ? 11 : 8,
        C,
        0.06,
        2,
      );
    }
  }
  return mb.paraGeometrias();
}

/**
 * Arbusto seco / espinheiro de savana.
 * @param {number} seed
 * @param {number} [escala]
 */
export function gerarArbustoSeco(seed, escala = 0.22) {
  const mb = new ConstrutorMalha();
  const rnd = criarRng(seed);
  const rr = (a, b) => a + (b - a) * rnd();
  const bc = [0.7, 0.62, 0.48];
  const C = {
    c: [0, 1.1 * escala, 0],
    r: 2.4 * escala,
    h: 2.6 * escala,
    tint: [1, 1, 1],
  };
  const ao = { aoPiso: 0.5, aoAltura: 0.85, kcPiso: 0.8 };
  const tiles = [10, 10, 8, 9];
  const nHastes = 7 + Math.floor(rnd() * 4);
  for (let k = 0; k < nHastes; k++) {
    const az = k * 2.39996 + rr(-0.5, 0.5);
    const el = rr(0.45, 1.15);
    const L = rr(1.1, 2.4) * escala;
    const d0 = normalizar([
      Math.cos(el) * Math.cos(az),
      Math.sin(el),
      Math.cos(el) * Math.sin(az),
    ]);
    const p0 = [
      Math.cos(az) * rr(0.05, 0.22) * escala,
      0,
      Math.sin(az) * rr(0.05, 0.22) * escala,
    ];
    const p1 = [
      p0[0] + d0[0] * L * 0.5,
      d0[1] * L * 0.5,
      p0[2] + d0[2] * L * 0.5,
    ];
    const d1 = normalizar([
      d0[0] + rr(-0.4, 0.4),
      d0[1] + rr(-0.2, 0.25),
      d0[2] + rr(-0.4, 0.4),
    ]);
    const p2 = [
      p1[0] + d1[0] * L * 0.5,
      p1[1] + d1[1] * L * 0.45,
      p1[2] + d1[2] * L * 0.5,
    ];
    mb.cor(bc[0], bc[1], bc[2]);
    tubo(mb, [p0, p1, p2], (i) => (0.04 - 0.012 * i) * escala, 4, 1, k);

    for (const pt of [p1, p2]) {
      const n = pt === p2 ? 6 : 3;
      for (let q = 0; q < n; q++) {
        const dir = normalizar([rr(-1, 1), rr(0.05, 0.9), rr(-1, 1)]);
        const side = normalizar(cruzar(dir, d1));
        const L2 = rr(0.55, 1.05) * escala;
        C.tint = [rr(0.85, 1.05), rr(0.88, 1.08), rr(0.45, 0.7)];
        cartao(
          mb,
          [
            pt[0] + rr(-0.3, 0.3) * escala,
            pt[1] + rr(-0.15, 0.25) * escala,
            pt[2] + rr(-0.3, 0.3) * escala,
          ],
          dir,
          side,
          L2,
          L2 * rr(0.7, 1.1),
          tiles[Math.floor(rnd() * tiles.length)],
          C,
          rr(0.02, 0.15),
          2,
          ao,
        );
      }
    }
  }
  return mb.paraGeometrias();
}
