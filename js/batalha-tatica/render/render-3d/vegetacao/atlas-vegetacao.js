import * as THREE from "three";

/** Ladrilho do atlas (px). */
export const ATLAS_TILE = 512;
/** Colunas × linhas de ladrilhos (selva 4×2 + savana 4×1). */
export const ATLAS_COLS = 4;
export const ATLAS_ROWS = 3;

/** Índices de ladrilho — alinhados ao atlas do projeto nature. */
export const TILE_FOLHA_LARGA = 0;
export const TILE_FOLHA_DENSA = 1;
export const TILE_PALMEIRA = 2;
export const TILE_SAMAMBAIA = 3;
export const TILE_PALMADA = 4;
export const TILE_GRAMA = 5;
export const TILE_FOLHA_RALA = 6;
export const TILE_ARBUSTO = 7;
/** Savana (linha 2). */
export const TILE_ACACIA = 8;
export const TILE_GRAMA_SECA = 9;
export const TILE_ESPINHEIRO = 10;
export const TILE_BAOBAB = 11;

/** Aliases legados. */
export const TILE_FOLHAGEM = TILE_FOLHA_DENSA;
export const TILE_FOLHAGEM_RALA = TILE_FOLHA_RALA;

/**
 * RNG determinístico 0..1.
 * @param {number} seed
 */
function criarRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * @param {number} a
 * @param {number} b
 * @param {() => number} rnd
 */
function rr(a, b, rnd) {
  return a + (b - a) * rnd();
}

/**
 * @param {number} h
 * @param {number} s
 * @param {number} l
 * @param {number} [a]
 */
function hsl(h, s, l, a) {
  return `hsla(${h.toFixed(1)},${s.toFixed(1)}%,${l.toFixed(1)}%,${a === undefined ? 1 : a})`;
}

/**
 * Casca procedural: sulcos verticais + manchas (marrom acinzentado natural).
 * @returns {THREE.CanvasTexture}
 */
export function criarTexturaCasca() {
  const S = 128;
  const cv = document.createElement("canvas");
  cv.width = S;
  cv.height = S;
  const g = cv.getContext("2d");
  const img = g.createImageData(S, S);
  const d = img.data;
  const pal = [
    [62, 48, 34],
    [78, 60, 42],
    [52, 42, 32],
    [94, 74, 52],
    [70, 58, 44],
    [48, 38, 28],
    [86, 68, 48],
    [58, 50, 40],
  ];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const fx = x / S;
      const fy = y / S;
      // Sulcos verticais irregulares
      const ridge =
        Math.sin(fx * Math.PI * 10 + Math.sin(fy * 14) * 0.8) * 0.5 +
        Math.sin(fx * Math.PI * 22 + fy * 3) * 0.25;
      const n =
        Math.sin((x * 12.9898 + y * 78.233) * 0.1) * 43758.5453;
      const speck = n - Math.floor(n);
      let idx = ((ridge * 0.5 + 0.5) * 4 + speck * 3) | 0;
      if (speck > 0.92) idx = 5;
      if (speck < 0.08) idx = 2;
      idx = Math.max(0, Math.min(pal.length - 1, idx));
      const c = pal[idx];
      const i = (y * S + x) * 4;
      d[i] = c[0];
      d[i + 1] = c[1];
      d[i + 2] = c[2];
      d[i + 3] = 255;
    }
  }
  // Rachaduras longas
  for (let k = 0; k < 18; k++) {
    const x0 = ((Math.sin(k * 12.1) * 0.5 + 0.5) * S) | 0;
    const dark = k % 3 === 0;
    const c = dark ? pal[5] : pal[2];
    for (let y = 0; y < S; y++) {
      const x = (x0 + Math.sin(y * 0.18 + k) * 2.2) | 0;
      if (x < 0 || x >= S) continue;
      const i = (y * S + x) * 4;
      d[i] = c[0];
      d[i + 1] = c[1];
      d[i + 2] = c[2];
      if (x + 1 < S) {
        const j = i + 4;
        d[j] = (d[j] + c[0]) >> 1;
        d[j + 1] = (d[j + 1] + c[1]) >> 1;
        d[j + 2] = (d[j + 2] + c[2]) >> 1;
      }
    }
  }
  g.putImageData(img, 0, 0);
  const textura = new THREE.CanvasTexture(cv);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.wrapS = THREE.RepeatWrapping;
  textura.wrapT = THREE.RepeatWrapping;
  textura.magFilter = THREE.NearestFilter;
  textura.minFilter = THREE.NearestFilter;
  textura.generateMipmaps = false;
  textura.needsUpdate = true;
  return textura;
}

/**
 * Gera atlas Canvas 2D → CanvasTexture (grama + folhagens de selva).
 * @returns {{ textura: THREE.CanvasTexture, uvTile: (indice: number) => { u0: number, v0: number, u1: number, v1: number }, uvRect: (indice: number) => [number, number, number, number] }}
 */
export function criarAtlasVegetacao() {
  const TS = ATLAS_TILE;
  const W = TS * ATLAS_COLS;
  const H = TS * ATLAS_ROWS;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d", { willReadFrequently: true });
  const rnd = criarRng(90210);
  const TAU = Math.PI * 2;

  /**
   * @param {number} x
   * @param {number} y
   * @param {number} ang
   * @param {number} len
   * @param {number} wid
   * @param {number} hue
   * @param {number} sat
   * @param {number} lig
   * @param {number} [tipk]
   */
  const leaf = (x, y, ang, len, wid, hue, sat, lig, tipk) => {
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    const k = tipk || 0.72;
    g.fillStyle = hsl(hue, sat, lig);
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(len * 0.25, -wid * 1.15, len * k, -wid * 0.9, len, 0);
    g.bezierCurveTo(len * k, wid * 0.9, len * 0.25, wid * 1.15, 0, 0);
    g.fill();
    g.fillStyle = hsl(hue + 6, sat + 4, lig + 7, 0.55);
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(len * 0.25, -wid * 1.15, len * k, -wid * 0.9, len, 0);
    g.closePath();
    g.fill();
    g.strokeStyle = hsl(hue + 12, sat - 6, lig + 16, 0.75);
    g.lineWidth = Math.max(1, wid * 0.09);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(len * 0.96, 0);
    g.stroke();
    g.lineWidth = Math.max(0.6, wid * 0.04);
    g.strokeStyle = hsl(hue + 10, sat - 6, lig + 11, 0.4);
    for (let i = 1; i < 6; i++) {
      const t = i / 6.5;
      g.beginPath();
      g.moveTo(len * t, 0);
      g.lineTo(len * (t + 0.14), -wid * 0.8 * (1 - t * 0.6));
      g.moveTo(len * t, 0);
      g.lineTo(len * (t + 0.14), wid * 0.8 * (1 - t * 0.6));
      g.stroke();
    }
    g.restore();
  };

  /**
   * @param {number} x0
   * @param {number} y0
   * @param {number} x1
   * @param {number} y1
   * @param {number} w
   * @param {number} [h]
   * @param {number} [l]
   */
  const stem = (x0, y0, x1, y1, w, h, l) => {
    g.strokeStyle = hsl(h || 30, 28, l || 20);
    g.lineWidth = w;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  };

  /**
   * @param {number} i
   * @param {() => void} fn
   */
  const tile = (i, fn) => {
    const col = i % ATLAS_COLS;
    const row = Math.floor(i / ATLAS_COLS);
    g.save();
    g.beginPath();
    g.rect(col * TS + 2, row * TS + 2, TS - 4, TS - 4);
    g.clip();
    g.translate(col * TS, row * TS);
    g.scale(TS / 512, TS / 512);
    fn();
    g.restore();
  };

  /**
   * @param {number} x
   * @param {number} y
   * @param {number} ang
   * @param {number} len
   * @param {number} depth
   * @param {object} P
   */
  const twig = (x, y, ang, len, depth, P) => {
    const n = Math.max(2, Math.round(len / P.step));
    let px = x;
    let py = y;
    let a = ang;
    for (let i = 1; i <= n; i++) {
      a += rr(-0.13, 0.13, rnd) + (P.droop || 0) * Math.cos(a) * 0.06;
      const nx = px + Math.cos(a) * (len / n);
      const ny = py + Math.sin(a) * (len / n);
      stem(
        px,
        py,
        nx,
        ny,
        Math.max(1, P.stemW * (depth + 0.6) * (1 - (i / n) * 0.6)),
        26,
        15,
      );
      px = nx;
      py = ny;
      const side = i % 2 ? 1 : -1;
      const t = i / n;
      if (depth > 0 && i > 1 && i < n && rnd() < P.branchP) {
        twig(
          px,
          py,
          a + side * rr(0.55, 1.0, rnd),
          len * rr(0.36, 0.56, rnd) * (1 - t * 0.45),
          depth - 1,
          P,
        );
      }
      if (i < 2 && depth === P.depth) continue;
      for (let q = 0; q < P.perNode; q++) {
        if (rnd() > P.leafP) continue;
        const s2 = q % 2 ? -side : side;
        const L = P.leafL * rr(0.7, 1.2, rnd);
        const dk = rnd() < 0.32 ? -10 : 0;
        leaf(
          px,
          py,
          a +
            s2 * rr(0.55, 1.2, rnd) +
            (P.droop || 0) * 0.5 * Math.cos(a),
          L,
          L * P.leafW * rr(0.85, 1.15, rnd),
          P.hue + rr(-10, 9, rnd) + (rnd() < 0.06 ? -30 : 0),
          P.sat + rr(-8, 8, rnd),
          P.lig + rr(-5, 6, rnd) + dk,
          P.tipk,
        );
      }
    }
    leaf(
      px,
      py,
      a + rr(-0.2, 0.2, rnd),
      P.leafL * 1.05,
      P.leafL * P.leafW,
      P.hue + rr(-8, 8, rnd),
      P.sat,
      P.lig + rr(-3, 6, rnd),
      P.tipk,
    );
  };

  /**
   * Copa anime: nuvens cel-shaded (2–3 valores), silhueta macia.
   * @param {{ hue: number, sat: number, lig: number, blobs?: number, jagged?: number }} P
   */
  const nuvemAnime = (P) => {
    const n = P.blobs ?? 7;
    /** @type {{ x: number, y: number, rx: number, ry: number }[]} */
    const blobs = [];
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + ((k + 0.5) / n - 0.5) * 2.4 + rr(-0.12, 0.12, rnd);
      const dist = rr(40, 165, rnd) * (0.55 + 0.45 * Math.sin(((k + 0.5) / n) * Math.PI));
      blobs.push({
        x: 256 + Math.cos(a) * dist + rr(-18, 18, rnd),
        y: 310 + Math.sin(a) * dist * 0.72 + rr(-22, 28, rnd),
        rx: rr(78, 128, rnd),
        ry: rr(62, 108, rnd),
      });
    }
    // Centro + topo mais “algodão”
    blobs.push(
      { x: 256, y: 250, rx: 150, ry: 120 },
      { x: 256, y: 180, rx: 110, ry: 88 },
      { x: 210, y: 290, rx: 95, ry: 80 },
      { x: 302, y: 285, rx: 98, ry: 82 },
    );

    const sombra = hsl(P.hue + 18, P.sat - 8, P.lig - 14);
    const meio = hsl(P.hue, P.sat, P.lig);
    const luz = hsl(P.hue - 10, P.sat + 6, P.lig + 14);
    const rim = hsl(P.hue - 22, Math.min(70, P.sat + 12), P.lig + 22);

    const desenharBlob = (b, cor, sx, sy, scale = 1) => {
      g.fillStyle = cor;
      g.beginPath();
      g.ellipse(b.x + sx, b.y + sy, b.rx * scale, b.ry * scale, rr(-0.2, 0.2, rnd), 0, TAU);
      g.fill();
    };

    // Camada sombra (volume)
    for (const b of blobs) desenharBlob(b, sombra, 6, 10, 1.02);
    // Meio
    for (const b of blobs) desenharBlob(b, meio, 0, 0, 0.96);
    // Luz no topo / lado
    for (const b of blobs) {
      if (rnd() > 0.35) desenharBlob(b, luz, -10, -16, 0.62);
    }
    // Rim anime no topo
    for (const b of blobs) {
      if (b.y < 280 && rnd() > 0.4) desenharBlob(b, rim, -14, -22, 0.38);
    }

    // Lóbulos na borda (silhueta clover / nuvem)
    const jagged = P.jagged ?? 10;
    for (let k = 0; k < jagged; k++) {
      const a = rr(-2.6, -0.5, rnd);
      const R = rr(175, 230, rnd);
      const cx = 256 + Math.cos(a) * R * 0.55;
      const cy = 300 + Math.sin(a) * R * 0.5;
      g.fillStyle = rnd() > 0.45 ? luz : meio;
      g.beginPath();
      g.ellipse(cx, cy, rr(36, 58, rnd), rr(30, 48, rnd), a, 0, TAU);
      g.fill();
    }
  };

  /**
   * @param {object} P
   * @param {number} nTw
   * @param {number} fan
   * @param {number} lenMin
   * @param {number} lenMax
   */
  const cluster = (P, nTw, fan, lenMin, lenMax) => {
    for (let layer = 0; layer < 3; layer++) {
      const Q = {
        ...P,
        lig: P.lig + [-12, -3, 6][layer],
        sat: P.sat + [-8, 0, 4][layer],
        leafP: P.leafP * [0.9, 0.85, 0.7][layer],
        hue: P.hue + [6, 0, -4][layer],
      };
      for (let k = 0; k < nTw; k++) {
        const u = (k + rr(0.1, 0.9, rnd)) / nTw - 0.5;
        const a = -Math.PI / 2 + u * fan;
        twig(
          256 + u * 70 + rr(-10, 10, rnd),
          502,
          a,
          rr(lenMin * (layer === 2 ? 0.55 : 0.8), lenMax, rnd) *
            (1 - 0.42 * Math.abs(u) * 2),
          P.depth,
          Q,
        );
      }
    }
  };

  // 0 — copa larga (folhas reais em ramos)
  tile(TILE_FOLHA_LARGA, () =>
    cluster(
      {
        depth: 2,
        step: 15,
        stemW: 2.4,
        branchP: 0.42,
        perNode: 3,
        leafP: 0.92,
        leafL: 52,
        leafW: 0.38,
        tipk: 0.55,
        hue: 118,
        sat: 42,
        lig: 30,
        droop: 0.35,
      },
      14,
      2.15,
      210,
      420,
    ),
  );

  // 1 — copa densa / mais escura
  tile(TILE_FOLHA_DENSA, () =>
    cluster(
      {
        depth: 2,
        step: 13,
        stemW: 2.2,
        branchP: 0.48,
        perNode: 4,
        leafP: 0.95,
        leafL: 46,
        leafW: 0.34,
        tipk: 0.5,
        hue: 132,
        sat: 40,
        lig: 26,
        droop: 0.28,
      },
      16,
      2.05,
      200,
      400,
    ),
  );

  // 2 — folha de palmeira
  tile(TILE_PALMEIRA, () => {
    const n = 46;
    let px = 256;
    let py = 506;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = 256 + Math.sin(t * 1.1) * 14;
      const y = 506 - t * 496;
      if (i) stem(px, py, x, y, 5 * (1 - t) + 1.2, 70, 26);
      px = x;
      py = y;
      if (i < 2) continue;
      const L =
        (60 + 170 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62)) *
        rr(0.85, 1.1, rnd) *
        (1 - t * t * 0.55);
      for (let s = -1; s <= 1; s += 2) {
        const a = -Math.PI / 2 + s * (1.25 - t * 0.55) + rr(-0.08, 0.08, rnd);
        g.strokeStyle = hsl(142 + rr(-6, 6, rnd), 48 + rr(-4, 4, rnd), 28 + rr(-2, 3, rnd));
        g.lineWidth = rr(8.5, 11.5, rnd) * (1 - t * 0.35);
        g.lineCap = "round";
        const ex = x + Math.cos(a) * L;
        const ey = y + Math.sin(a) * L + L * 0.22;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(
          x + Math.cos(a) * L * 0.55,
          y + Math.sin(a) * L * 0.55 - 6,
          ex,
          ey,
        );
        g.stroke();
      }
    }
  });

  // 3 — fronde de samambaia
  tile(TILE_SAMAMBAIA, () => {
    const n = 30;
    let px = 256;
    let py = 506;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = 256 + Math.sin(t * 2.2) * 10;
      const y = 506 - t * 494;
      if (i) stem(px, py, x, y, 3.2 * (1 - t) + 1, 80, 24);
      px = x;
      py = y;
      if (i < 2) continue;
      const L =
        190 *
        Math.pow(Math.sin(Math.min(1, 0.12 + t * 0.95) * Math.PI), 0.75) *
        (1 - t * 0.5) *
        rr(0.9, 1.05, rnd);
      for (let s = -1; s <= 1; s += 2) {
        const a = -Math.PI / 2 + s * (1.32 - t * 0.35);
        const m = Math.max(4, Math.round(L / 11));
        for (let q = 1; q <= m; q++) {
          const u = q / m;
          const qx = x + Math.cos(a) * L * u;
          const qy = y + Math.sin(a) * L * u;
          const l2 = 17 * (1 - u * 0.75) + 3;
          leaf(qx, qy, a + 1.25, l2, l2 * 0.3, 148 + rr(-8, 8, rnd), 50, 28 + rr(-5, 6, rnd), 0.6);
          leaf(qx, qy, a - 1.25, l2, l2 * 0.3, 148 + rr(-8, 8, rnd), 50, 28 + rr(-5, 6, rnd), 0.6);
        }
        g.strokeStyle = hsl(140, 38, 20);
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L);
        g.stroke();
      }
    }
  });

  // 4 — roseta palmada
  tile(TILE_PALMADA, () => {
    const pal = (cx, cy, R, rot, dl) => {
      stem(256, 506, cx, cy, 3, 55, 24 + dl);
      for (let k = 0; k < 11; k++) {
        const a = rot + (k - 5) * 0.52;
        const L = R * (1 - Math.abs(k - 5) * 0.06) * rr(0.85, 1.1, rnd);
        leaf(cx, cy, a, L, L * 0.13, 150 + rr(-8, 6, rnd), 44, 26 + dl + rr(-3, 4, rnd), 0.55);
      }
    };
    for (let layer = 0; layer < 2; layer++) {
      for (let k = 0; k < 9; k++) {
        const a = -Math.PI / 2 + rr(-1.15, 1.15, rnd);
        const r0 = rr(120, 400, rnd) * (1 - Math.abs(a + Math.PI / 2) * 0.28);
        pal(
          256 + Math.cos(a) * r0,
          504 + Math.sin(a) * r0,
          rr(62, 92, rnd),
          a + rr(-0.5, 0.5, rnd),
          layer ? 3 : -7,
        );
      }
    }
  });

  // 5 — touceira de capim
  tile(TILE_GRAMA, () => {
    const blade = (x0, L, w, a, bend, dry, lig) => {
      const x1 = x0 + Math.cos(a) * L * 0.55;
      const y1 = 508 + Math.sin(a) * L * 0.55;
      const x2 = x0 + Math.cos(a) * L + bend;
      const y2 = 508 + Math.sin(a) * L + Math.abs(bend) * 0.45;
      const gr = g.createLinearGradient(x0, 508, x2, y2);
      // Touceiras com vento: mais escuras que o chão texturizado
      const h = dry ? 48 + rr(-8, 8, rnd) : 78 + rr(-10, 10, rnd);
      const sa = dry ? 34 : 42;
      const l = lig + rr(-5, 6, rnd);
      gr.addColorStop(0, hsl(h + 14, sa, l - 10));
      gr.addColorStop(0.55, hsl(h, sa, l + 2));
      gr.addColorStop(
        1,
        hsl(dry ? h - 4 : h - 26, sa - 4, l + (dry ? 20 : 13)),
      );
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(x0 - w / 2, 508);
      g.quadraticCurveTo(x1 - w * 0.4, y1, x2, y2);
      g.quadraticCurveTo(x1 + w * 0.4, y1, x0 + w / 2, 508);
      g.fill();
      return [x2, y2];
    };
    for (let k = 0; k < 120; k++) {
      blade(
        rr(14, 498, rnd),
        rr(70, 190, rnd),
        rr(3.5, 6, rnd),
        -Math.PI / 2 + rr(-0.42, 0.42, rnd),
        rr(-22, 22, rnd),
        rnd() < 0.1,
        12,
      );
    }
    for (let k = 0; k < 100; k++) {
      blade(
        rr(18, 494, rnd),
        rr(170, 340, rnd),
        rr(3.5, 6.5, rnd),
        -Math.PI / 2 + rr(-0.32, 0.32, rnd),
        rr(-55, 55, rnd),
        rnd() < 0.16,
        16,
      );
    }
    for (let k = 0; k < 40; k++) {
      blade(
        rr(30, 482, rnd),
        rr(320, 480, rnd),
        rr(3, 5.5, rnd),
        -Math.PI / 2 + rr(-0.22, 0.22, rnd),
        rr(-80, 80, rnd),
        rnd() < 0.22,
        18,
      );
    }
    for (let k = 0; k < 8; k++) {
      const e = blade(
        rr(60, 452, rnd),
        rr(380, 470, rnd),
        2.4,
        -Math.PI / 2 + rr(-0.12, 0.12, rnd),
        rr(-28, 28, rnd),
        true,
        20,
      );
      g.fillStyle = hsl(46 + rr(-6, 6, rnd), 38, 34 + rr(-4, 6, rnd));
      for (let q = 0; q < 7; q++) {
        g.beginPath();
        g.ellipse(e[0] + rr(-3, 3, rnd), e[1] + q * 5 - 4, 2.2, 5.5, rr(-0.5, 0.5, rnd), 0, TAU);
        g.fill();
      }
    }
  });

  // 6 — folhagem rala / clara (copa alta)
  tile(TILE_FOLHA_RALA, () =>
    cluster(
      {
        depth: 1,
        step: 16,
        stemW: 1.9,
        branchP: 0.32,
        perNode: 2,
        leafP: 0.88,
        leafL: 58,
        leafW: 0.32,
        tipk: 0.58,
        hue: 108,
        sat: 38,
        lig: 34,
        droop: 0.42,
      },
      11,
      1.85,
      180,
      360,
    ),
  );

  // 7 — arbusto / moita (folhas baixas densas)
  tile(TILE_ARBUSTO, () =>
    cluster(
      {
        depth: 2,
        step: 11,
        stemW: 2.0,
        branchP: 0.55,
        perNode: 4,
        leafP: 0.97,
        leafL: 38,
        leafW: 0.42,
        tipk: 0.48,
        hue: 126,
        sat: 44,
        lig: 28,
        droop: 0.15,
      },
      18,
      2.45,
      120,
      280,
    ),
  );

  // 8 — copa de acácia (guarda-chuva achatado, oliva/ocre)
  tile(TILE_ACACIA, () => {
    const blobs = [];
    for (let k = 0; k < 14; k++) {
      const a = rr(-Math.PI, 0, rnd);
      const dist = rr(20, 210, rnd);
      blobs.push({
        x: 256 + Math.cos(a) * dist * 1.15,
        y: 290 + Math.sin(a) * dist * 0.42 + rr(-12, 18, rnd),
        rx: rr(55, 95, rnd),
        ry: rr(28, 48, rnd),
      });
    }
    blobs.push(
      { x: 256, y: 268, rx: 175, ry: 58 },
      { x: 170, y: 278, rx: 90, ry: 40 },
      { x: 340, y: 275, rx: 95, ry: 42 },
    );
    const sombra = hsl(78, 28, 26);
    const meio = hsl(72, 34, 34);
    const luz = hsl(58, 38, 44);
    const seco = hsl(48, 32, 40);
    for (const b of blobs) {
      g.fillStyle = sombra;
      g.beginPath();
      g.ellipse(b.x + 4, b.y + 6, b.rx * 1.02, b.ry * 1.05, rr(-0.15, 0.15, rnd), 0, TAU);
      g.fill();
    }
    for (const b of blobs) {
      g.fillStyle = rnd() > 0.35 ? meio : seco;
      g.beginPath();
      g.ellipse(b.x, b.y, b.rx * 0.96, b.ry * 0.94, rr(-0.12, 0.12, rnd), 0, TAU);
      g.fill();
    }
    for (const b of blobs) {
      if (rnd() > 0.4) continue;
      g.fillStyle = luz;
      g.beginPath();
      g.ellipse(b.x - 8, b.y - 8, b.rx * 0.45, b.ry * 0.4, 0, 0, TAU);
      g.fill();
    }
    // Folhas miúdas na borda (silhueta feathery)
    for (let k = 0; k < 70; k++) {
      const a = rr(-2.9, -0.2, rnd);
      const R = rr(150, 240, rnd);
      leaf(
        256 + Math.cos(a) * R * 0.7,
        300 + Math.sin(a) * R * 0.28,
        a + rr(-0.4, 0.4, rnd),
        rr(18, 36, rnd),
        rr(5, 10, rnd),
        70 + rr(-12, 10, rnd),
        36,
        34 + rr(-4, 6, rnd),
        0.55,
      );
    }
  });

  // 9 — capim seco de savana
  tile(TILE_GRAMA_SECA, () => {
    const blade = (x0, L, w, a, bend, lig) => {
      const x1 = x0 + Math.cos(a) * L * 0.55;
      const y1 = 508 + Math.sin(a) * L * 0.55;
      const x2 = x0 + Math.cos(a) * L + bend;
      const y2 = 508 + Math.sin(a) * L + Math.abs(bend) * 0.4;
      const gr = g.createLinearGradient(x0, 508, x2, y2);
      const h = 42 + rr(-10, 14, rnd);
      const sa = 36 + rr(-6, 8, rnd);
      const l = lig + rr(-4, 5, rnd);
      gr.addColorStop(0, hsl(h + 8, sa, l - 8));
      gr.addColorStop(0.5, hsl(h, sa + 4, l + 4));
      gr.addColorStop(1, hsl(h - 8, sa - 2, l + 16));
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(x0 - w / 2, 508);
      g.quadraticCurveTo(x1 - w * 0.35, y1, x2, y2);
      g.quadraticCurveTo(x1 + w * 0.35, y1, x0 + w / 2, 508);
      g.fill();
    };
    for (let k = 0; k < 90; k++) {
      blade(
        rr(16, 496, rnd),
        rr(80, 210, rnd),
        rr(3, 5.5, rnd),
        -Math.PI / 2 + rr(-0.5, 0.5, rnd),
        rr(-28, 28, rnd),
        22,
      );
    }
    for (let k = 0; k < 70; k++) {
      blade(
        rr(24, 488, rnd),
        rr(200, 380, rnd),
        rr(2.8, 5, rnd),
        -Math.PI / 2 + rr(-0.35, 0.35, rnd),
        rr(-70, 70, rnd),
        28,
      );
    }
    for (let k = 0; k < 28; k++) {
      blade(
        rr(40, 472, rnd),
        rr(340, 470, rnd),
        rr(2.4, 4.2, rnd),
        -Math.PI / 2 + rr(-0.22, 0.22, rnd),
        rr(-90, 90, rnd),
        32,
      );
    }
  });

  // 10 — espinheiro / scrub seco
  tile(TILE_ESPINHEIRO, () => {
    cluster(
      {
        depth: 1,
        step: 18,
        stemW: 1.6,
        branchP: 0.55,
        perNode: 2,
        leafP: 0.55,
        leafL: 28,
        leafW: 0.22,
        tipk: 0.62,
        hue: 68,
        sat: 28,
        lig: 32,
        droop: 0.08,
      },
      12,
      2.2,
      140,
      300,
    );
    // Espinhos / galhos secos extras
    for (let k = 0; k < 40; k++) {
      const a = -Math.PI / 2 + rr(-1.3, 1.3, rnd);
      const L = rr(80, 220, rnd);
      stem(
        256 + rr(-40, 40, rnd),
        480,
        256 + Math.cos(a) * L,
        480 + Math.sin(a) * L,
        rr(1.2, 2.4, rnd),
        32,
        18,
      );
    }
  });

  // 11 — folhagem rala de baobá (bolsas claras / pó)
  tile(TILE_BAOBAB, () => {
    for (let layer = 0; layer < 3; layer++) {
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + ((k + 0.5) / 10 - 0.5) * 2.0 + rr(-0.15, 0.15, rnd);
        const dist = rr(40, 170, rnd) * (0.5 + 0.5 * Math.sin(((k + 0.5) / 10) * Math.PI));
        const x = 256 + Math.cos(a) * dist;
        const y = 300 + Math.sin(a) * dist * 0.7 + layer * 8;
        const rx = rr(48, 88, rnd) * (1 - layer * 0.12);
        const ry = rr(36, 64, rnd) * (1 - layer * 0.1);
        g.fillStyle = hsl(
          82 + rr(-10, 8, rnd),
          22 + rr(-4, 6, rnd),
          30 + layer * 5 + rr(-3, 4, rnd),
        );
        g.beginPath();
        g.ellipse(x, y, rx, ry, rr(-0.3, 0.3, rnd), 0, TAU);
        g.fill();
      }
    }
    for (let k = 0; k < 55; k++) {
      leaf(
        rr(80, 430, rnd),
        rr(140, 420, rnd),
        rr(-2.2, -0.8, rnd),
        rr(22, 48, rnd),
        rr(7, 14, rnd),
        88 + rr(-14, 10, rnd),
        26,
        36 + rr(-4, 8, rnd),
        0.58,
      );
    }
  });

  dilatarCorEmAlfa(g, W, H);

  const textura = new THREE.CanvasTexture(cv);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = 8;
  textura.generateMipmaps = true;
  textura.minFilter = THREE.LinearMipmapLinearFilter;
  textura.magFilter = THREE.LinearFilter;
  textura.needsUpdate = true;

  /**
   * UV do ladrilho (origem bottom-left do Three.js).
   * @param {number} indice
   */
  function uvTile(indice) {
    const col = indice % ATLAS_COLS;
    const row = Math.floor(indice / ATLAS_COLS);
    const u0 = col / ATLAS_COLS;
    const u1 = (col + 1) / ATLAS_COLS;
    const v1 = 1 - row / ATLAS_ROWS;
    const v0 = 1 - (row + 1) / ATLAS_ROWS;
    return { u0, v0, u1, v1 };
  }

  /**
   * Retângulo UV estilo nature: [u0, v0, du, dv] com v0 na base do tile.
   * @param {number} indice
   */
  function uvRect(indice) {
    const t = uvTile(indice);
    return [t.u0, t.v0, t.u1 - t.u0, t.v1 - t.v0];
  }

  return { textura, uvTile, uvRect, canvas: cv };
}

/**
 * Preenche pixels quase transparentes com a cor opaca vizinha (anti-halo).
 * @param {CanvasRenderingContext2D} g
 * @param {number} W
 * @param {number} H
 */
function dilatarCorEmAlfa(g, W, H) {
  const img = g.getImageData(0, 0, W, H);
  const d = img.data;
  const out = new Uint8ClampedArray(d);
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = (y * W + x) * 4;
      if (d[i + 3] >= 8) continue;
      let br = 0;
      let bg = 0;
      let bb = 0;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const j = ((y + dy) * W + (x + dx)) * 4;
          if (d[j + 3] < 32) continue;
          br += d[j];
          bg += d[j + 1];
          bb += d[j + 2];
          n++;
        }
      }
      if (!n) continue;
      out[i] = (br / n) | 0;
      out[i + 1] = (bg / n) | 0;
      out[i + 2] = (bb / n) | 0;
      out[i + 3] = Math.max(d[i + 3], 1);
    }
  }
  img.data.set(out);
  g.putImageData(img, 0, 0);
}
