import * as THREE from "three";
import { TAMANHO_TILE } from "./coordenadas.js";
import { aplicarGradeChaoJogavel } from "./grade-chao.js";

const LIMIAR_PENHASCO = 0.08;
/** Texel BoF: 32², nearest, repete várias vezes por tile de mundo. */
const TEX_PX = 32;
/** Quantas vezes a textura cabe num tile de 1u (grama densa tipo BoF III). */
const REP_CHAO = 8;
const REP_FACE = 6;

/**
 * @param {number} x
 * @param {number} y
 * @param {number} s
 */
function hash01(x, y, s = 0) {
  let n = (x * 374761393 + y * 668265263 + s * 982451653) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/**
 * @param {number} wx
 * @param {number} wz
 * @param {number} [rep]
 */
function uvMundo(wx, wz, rep = REP_CHAO) {
  return [wx * rep, wz * rep];
}

/**
 * Pinta textura PSX speckled (imagemData pixel a pixel).
 * @param {number[][]} paleta [r,g,b][]
 * @param {number} seed
 * @param {"grama"|"terra"|"agua"|"pedra"} modo
 */
function pintarTexturaPsx(paleta, seed, modo) {
  const cv = document.createElement("canvas");
  cv.width = TEX_PX;
  cv.height = TEX_PX;
  const g = cv.getContext("2d");
  const img = g.createImageData(TEX_PX, TEX_PX);
  const d = img.data;
  for (let y = 0; y < TEX_PX; y++) {
    for (let x = 0; x < TEX_PX; x++) {
      const n0 = hash01(x, y, seed);
      const n1 = hash01(x * 3 + 1, y * 5 + 2, seed ^ 0x9e);
      let idx = (n0 * paleta.length * 0.92) | 0;
      if (modo === "grama") {
        // clusters irregulares + “fio” escuro ocasional
        if (n1 > 0.88) idx = Math.min(paleta.length - 1, idx + 2);
        else if (n1 < 0.12) idx = Math.max(0, idx - 1);
        if (hash01(x, y, seed ^ 0x71) > 0.93) idx = 0;
      } else if (modo === "terra" || modo === "pedra") {
        if (n1 > 0.75) idx = (idx + 1) % paleta.length;
      } else if (modo === "agua") {
        idx = ((y + (n0 > 0.5 ? 1 : 0)) % 3 === 0 ? 1 : 0) + (n1 > 0.85 ? 1 : 0);
        idx = Math.min(paleta.length - 1, idx);
      }
      const c = paleta[Math.min(paleta.length - 1, idx)];
      const i = (y * TEX_PX + x) * 4;
      d[i] = c[0];
      d[i + 1] = c[1];
      d[i + 2] = c[2];
      d[i + 3] = 255;
    }
  }
  // Traços curtos (lâminas / rachaduras) — 1px, bem PS1
  if (modo === "grama") {
    for (let k = 0; k < 48; k++) {
      const px = (hash01(k, seed, 40) * TEX_PX) | 0;
      const py = (hash01(k, seed, 41) * TEX_PX) | 0;
      const len = 1 + ((hash01(k, seed, 42) * 3) | 0);
      const dark = hash01(k, seed, 43) > 0.45;
      const c = dark ? paleta[0] : paleta[Math.min(2, paleta.length - 1)];
      for (let t = 0; t < len; t++) {
        const yy = (py + t) % TEX_PX;
        const i = (yy * TEX_PX + px) * 4;
        d[i] = c[0];
        d[i + 1] = c[1];
        d[i + 2] = c[2];
      }
    }
  }
  g.putImageData(img, 0, 0);
  const textura = new THREE.CanvasTexture(cv);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.magFilter = THREE.NearestFilter;
  textura.minFilter = THREE.NearestFilter;
  textura.generateMipmaps = false;
  textura.wrapS = THREE.RepeatWrapping;
  textura.wrapT = THREE.RepeatWrapping;
  textura.needsUpdate = true;
  return textura;
}

/**
 * Texturas BoF III: grama speckled + terra/pedra + água, nearest + repeat.
 */
function criarTexturasBoF() {
  // Chão oliva/amarelo claro (BoF) — contraste com a copa esmeralda
  const grama = pintarTexturaPsx(
    [
      [78, 108, 52],
      [96, 128, 62],
      [118, 148, 74],
      [86, 116, 56],
      [132, 162, 86],
      [68, 92, 42],
      [108, 130, 68],
    ],
    901,
    "grama",
  );
  const terra = pintarTexturaPsx(
    [
      [72, 52, 32],
      [96, 70, 42],
      [58, 42, 28],
      [110, 82, 50],
      [48, 36, 24],
    ],
    412,
    "terra",
  );
  const pedra = pintarTexturaPsx(
    [
      [70, 68, 58],
      [90, 88, 74],
      [55, 54, 46],
      [105, 102, 88],
    ],
    777,
    "pedra",
  );
  return { grama, terra, pedra };
}

/**
 * Construtor de buffers com grupos.
 */
class ConstrutorTerreno {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.cor = [];
    this.idx = [];
    /** @type {{ start: number, count: number, materialIndex: number }[]} */
    this.grupos = [];
    this._grupoAtual = -1;
    this._grupoStart = 0;
  }

  /**
   * @param {number} materialIndex
   */
  iniciarGrupo(materialIndex) {
    if (this._grupoAtual >= 0) {
      const count = this.idx.length - this._grupoStart;
      if (count > 0) {
        this.grupos.push({
          start: this._grupoStart,
          count,
          materialIndex: this._grupoAtual,
        });
      }
    }
    this._grupoAtual = materialIndex;
    this._grupoStart = this.idx.length;
  }

  fecharGrupos() {
    this.iniciarGrupo(-1);
    this._grupoAtual = -1;
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {number} z
   * @param {number} nx
   * @param {number} ny
   * @param {number} nz
   * @param {number} u
   * @param {number} v
   * @param {number} r
   * @param {number} g
   * @param {number} b
   */
  vert(x, y, z, nx, ny, nz, u, v, r, g, b) {
    const i = this.pos.length / 3;
    this.pos.push(x, y, z);
    this.nor.push(nx, ny, nz);
    this.uv.push(u, v);
    this.cor.push(r, g, b);
    return i;
  }

  /**
   * @param {number} a
   * @param {number} b
   * @param {number} c
   */
  tri(a, b, c) {
    this.idx.push(a, b, c);
  }

  /**
   * Quad (a-b-c-d) CCW visto de fora.
   * @param {number} a
   * @param {number} b
   * @param {number} c
   * @param {number} d
   */
  quad(a, b, c, d) {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }

  paraGeometria() {
    this.fecharGrupos();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(this.cor, 3));
    geo.setIndex(this.idx);
    for (const g of this.grupos) {
      geo.addGroup(g.start, g.count, g.materialIndex);
    }
    geo.computeBoundingSphere();
    return geo;
  }
}

/**
 * Tint leve no vertex — a textura speckled carrega o look (quase branco).
 * @param {string} id
 */
function corTopo(id) {
  if (id === "floresta") return [0.78, 0.88, 0.8];
  if (id === "colina") return [0.95, 0.92, 0.78];
  return [1.0, 1.0, 0.98];
}

/**
 * @param {{ grama: THREE.Texture, terra: THREE.Texture, pedra: THREE.Texture }} tex
 * @param {{ colunas: number, linhas: number }} grade
 */
function criarMateriaisPs1(tex, grade) {
  const comum = {
    color: 0xffffff,
    vertexColors: true,
    flatShading: true,
    side: THREE.FrontSide,
  };
  const matTopo = new THREE.MeshLambertMaterial({ ...comum, map: tex.grama });
  // Grade só no topo jogável — penhasco/hinterland ficam limpos.
  aplicarGradeChaoJogavel(matTopo, {
    colunas: grade.colunas,
    linhas: grade.linhas,
    tamanhoTile: TAMANHO_TILE,
  });
  const matPenhasco = new THREE.MeshLambertMaterial({ ...comum, map: tex.terra });
  return [matTopo, matPenhasco];
}

/**
 * Monta malha low-poly PS1 do terreno (terra/penhasco). Água vai em `agua-anime`.
 * @param {object} opts
 * @param {number} opts.colunas
 * @param {number} opts.linhas
 * @param {number} opts.pad
 * @param {number} opts.seed
 * @param {(x: number, y: number) => string} opts.idEm id visual de chão
 * @param {(x: number, y: number) => number} opts.alturaEm altura lógica (gameplay)
 * @param {THREE.Object3D[]} opts.disposaveis
 * @returns {{ grupo: THREE.Group, aguaTiles: { x: number, y: number, h: number }[] }}
 */
export function montarMalhaTerrenoPs1(opts) {
  const { colunas, linhas, pad, seed, idEm, alturaEm, disposaveis } = opts;
  const tex = criarTexturasBoF();
  const materiais = criarMateriaisPs1(tex, { colunas, linhas });
  disposaveis.push({ material: materiais[0] });
  disposaveis.push({ material: materiais[1] });
  disposaveis.push({
    material: {
      dispose: () => {
        tex.grama.dispose();
        tex.terra.dispose();
        tex.pedra.dispose();
      },
    },
  });

  const mb = new ConstrutorTerreno();
  const x0 = -pad;
  const y0 = -pad;
  const x1 = colunas + pad;
  const y1 = linhas + pad;

  /**
   * Altura visual: hinterland fora da área jogável desce (skirt de pouso).
   * @param {number} x
   * @param {number} y
   */
  function alturaVisual(x, y) {
    const hLog = alturaEm(x, y);
    const dentro = x >= 0 && y >= 0 && x < colunas && y < linhas;
    if (dentro) return hLog;
    const dx = x < 0 ? -x : x >= colunas ? x - (colunas - 1) : 0;
    const dy = y < 0 ? -y : y >= linhas ? y - (linhas - 1) : 0;
    const dist = dx === 0 ? dy : dy === 0 ? dx : Math.hypot(dx, dy);
    // Queda progressiva fora do mapa jogável
    const queda = Math.min(0.72, 0.18 + dist * 0.14 + hash01(x, y, seed ^ 0xc11f) * 0.12);
    return Math.max(0.02, hLog - queda);
  }

  /**
   * Canto com jitter PSX (compartilhado entre tiles vizinhos via hash do canto).
   * @param {number} cx
   * @param {number} cy
   */
  function jitterCanto(cx, cy) {
    const jx = (hash01(cx, cy, seed ^ 0x11) - 0.5) * 0.08;
    const jz = (hash01(cx, cy, seed ^ 0x22) - 0.5) * 0.08;
    return { jx, jz };
  }

  /**
   * Jitter do topo: na margem de água quase some pra fechar com o penhasco.
   * @param {number} cx
   * @param {number} cy
   */
  function jitterCantoTopo(cx, cy) {
    const j = jitterCanto(cx, cy);
    const tocaAgua =
      idEm(cx - 1, cy - 1) === "agua" ||
      idEm(cx, cy - 1) === "agua" ||
      idEm(cx - 1, cy) === "agua" ||
      idEm(cx, cy) === "agua";
    if (tocaAgua) return { jx: j.jx * 0.12, jz: j.jz * 0.12 };
    return j;
  }

  // —— Topos ——
  mb.iniciarGrupo(0);
  /** @type {{ x: number, y: number, h: number }[]} */
  const aguaTiles = [];

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const id = idEm(x, y);
      const h = alturaVisual(x, y);
      if (id === "agua") {
        aguaTiles.push({ x, y, h });
        continue;
      }

      const c = corTopo(id);
      const c0 = jitterCantoTopo(x, y);
      const c1 = jitterCantoTopo(x + 1, y);
      const c2 = jitterCantoTopo(x + 1, y + 1);
      const c3 = jitterCantoTopo(x, y + 1);

      const x0w = x * TAMANHO_TILE;
      const z0w = y * TAMANHO_TILE;
      const x1w = (x + 1) * TAMANHO_TILE;
      const z1w = (y + 1) * TAMANHO_TILE;

      const p0 = [x0w + c0.jx, h, z0w + c0.jz];
      const p1 = [x1w + c1.jx, h, z0w + c1.jz];
      const p2 = [x1w + c2.jx, h, z1w + c2.jz];
      const p3 = [x0w + c3.jx, h, z1w + c3.jz];

      const colina = id === "colina";
      const pico =
        h +
        (colina ? 0.1 + hash01(x, y, seed ^ 0x33) * 0.06 : 0.012 + hash01(x, y, seed) * 0.01);
      const pc = [
        (x + 0.5) * TAMANHO_TILE + (hash01(x, y, seed ^ 0x44) - 0.5) * 0.1,
        pico,
        (y + 0.5) * TAMANHO_TILE + (hash01(x, y, seed ^ 0x55) - 0.5) * 0.1,
      ];

      const ny = 1;
      const u0 = uvMundo(p0[0], p0[2]);
      const u1 = uvMundo(p1[0], p1[2]);
      const u2 = uvMundo(p2[0], p2[2]);
      const u3 = uvMundo(p3[0], p3[2]);
      const uc = uvMundo(pc[0], pc[2]);

      const i0 = mb.vert(p0[0], p0[1], p0[2], 0, ny, 0, u0[0], u0[1], c[0], c[1], c[2]);
      const i1 = mb.vert(p1[0], p1[1], p1[2], 0, ny, 0, u1[0], u1[1], c[0], c[1], c[2]);
      const i2 = mb.vert(p2[0], p2[1], p2[2], 0, ny, 0, u2[0], u2[1], c[0], c[1], c[2]);
      const i3 = mb.vert(p3[0], p3[1], p3[2], 0, ny, 0, u3[0], u3[1], c[0], c[1], c[2]);
      const ic = mb.vert(pc[0], pc[1], pc[2], 0, ny, 0, uc[0], uc[1], c[0], c[1], c[2]);

      // CCW visto de +Y (senão FrontSide some e o fog preto vaza)
      mb.tri(i0, ic, i1);
      mb.tri(i1, ic, i2);
      mb.tri(i2, ic, i3);
      mb.tri(i3, ic, i0);
    }
  }

  // —— Penhascos entre tiles + anel de pouso ——
  mb.iniciarGrupo(1);
  const dirs = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];

  /**
   * Emite face de penhasco jagged entre (x,y) alto e vizinho baixo.
   * @param {number} x
   * @param {number} y
   * @param {number} dx
   * @param {number} dy
   * @param {number} hTop
   * @param {number} hBot
   */
  /**
   * @param {number} x
   * @param {number} y
   * @param {number} dx
   * @param {number} dy
   * @param {number} hTop
   * @param {number} hBot
   * @param {boolean} [paraAgua]
   */
  function emitirPenhasco(x, y, dx, dy, hTop, hBot, paraAgua = false) {
    // Tint quase branco — a textura de terra speckled faz o trabalho
    const cr = 0.88 + hash01(x, y, 7) * 0.12;
    const cg = 0.82 + hash01(x, y, 8) * 0.12;
    const cb = 0.72 + hash01(x, y, 9) * 0.12;
    // Em margem de rio o pé do cliff entra na água (nunca puxa pra dentro da terra).
    const hPe = paraAgua ? hBot - 0.03 : hBot;

    // Segmentos ao longo da aresta (jagged)
    const segs = 3;
    /** @type {[number, number][]} */
    const edgeA = [];
    /** @type {[number, number][]} */
    const edgeB = [];

    /**
     * @param {number} s
     * @param {number} xor
     */
    function outEdge(s, xor) {
      let out = (hash01(x, y, seed ^ (s * xor)) - 0.35) * 0.14;
      if (paraAgua) out = Math.max(0.1, 0.08 + Math.abs(out));
      return out;
    }

    if (dx === 1) {
      // aresta x+1, z de y..y+1
      const wx = (x + 1) * TAMANHO_TILE;
      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const z = (y + t) * TAMANHO_TILE;
        const j = jitterCanto(x + 1, y + (s === 0 ? 0 : s === segs ? 1 : t));
        const out = outEdge(s, 13);
        const jTop = paraAgua ? 0.15 : 0.3;
        edgeA.push([wx + j.jx * jTop, z + j.jz * (paraAgua ? 0.35 : 1)]);
        edgeB.push([wx + out, z + (hash01(s, y, 3) - 0.5) * (paraAgua ? 0.02 : 0.06)]);
      }
    } else if (dx === -1) {
      const wx = x * TAMANHO_TILE;
      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const z = (y + t) * TAMANHO_TILE;
        const j = jitterCanto(x, y + (s === 0 ? 0 : s === segs ? 1 : t));
        const out = outEdge(s, 17);
        const jTop = paraAgua ? 0.15 : 0.3;
        edgeA.push([wx + j.jx * jTop, z + j.jz * (paraAgua ? 0.35 : 1)]);
        edgeB.push([wx - out, z + (hash01(s, y, 5) - 0.5) * (paraAgua ? 0.02 : 0.06)]);
      }
    } else if (dy === 1) {
      const wz = (y + 1) * TAMANHO_TILE;
      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const wx = (x + t) * TAMANHO_TILE;
        const j = jitterCanto(x + (s === 0 ? 0 : s === segs ? 1 : t), y + 1);
        const out = outEdge(s, 19);
        const jTop = paraAgua ? 0.15 : 0.3;
        edgeA.push([wx + j.jx * (paraAgua ? 0.35 : 1), wz + j.jz * jTop]);
        edgeB.push([wx + (hash01(s, x, 4) - 0.5) * (paraAgua ? 0.02 : 0.06), wz + out]);
      }
    } else {
      const wz = y * TAMANHO_TILE;
      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const wx = (x + t) * TAMANHO_TILE;
        const j = jitterCanto(x + (s === 0 ? 0 : s === segs ? 1 : t), y);
        const out = outEdge(s, 23);
        const jTop = paraAgua ? 0.15 : 0.3;
        edgeA.push([wx + j.jx * (paraAgua ? 0.35 : 1), wz + j.jz * jTop]);
        edgeB.push([wx + (hash01(s, x, 6) - 0.5) * (paraAgua ? 0.02 : 0.06), wz - out]);
      }
    }

    const nx = dx;
    const nz = dy;
    const delta = hTop - hPe;
    const usaDegrau = !paraAgua && delta > 0.22;
    const hMid = usaDegrau ? hPe + delta * (0.45 + hash01(x, y, 41) * 0.2) : hPe;
    // Aresta sempre percorre +Y/+Z na parametrização; em −X e +Z isso
    // inverte a normal — espelha o quad pra apontar pra fora.
    const inverter = dx < 0 || dy > 0;

    /**
     * @param {number} a
     * @param {number} b
     * @param {number} c
     * @param {number} d
     */
    const emitirQuad = (a, b, c, d) => {
      if (inverter) mb.quad(a, d, c, b);
      else mb.quad(a, b, c, d);
    };

    for (let s = 0; s < segs; s++) {
      const a0 = edgeA[s];
      const a1 = edgeA[s + 1];
      const b0 = edgeB[s];
      const b1 = edgeB[s + 1];
      // UV ao longo da face (mundo) pra repetir terra speckled
      const uA = s * REP_FACE * 0.35;
      const uB = (s + 1) * REP_FACE * 0.35;
      const vTop = hTop * REP_FACE;
      const vMidU = hMid * REP_FACE;
      const vBot = hPe * REP_FACE;

      if (usaDegrau) {
        const v0 = mb.vert(a0[0], hTop, a0[1], nx, 0.15, nz, uA, vTop, cr, cg, cb);
        const v1 = mb.vert(a1[0], hTop, a1[1], nx, 0.15, nz, uB, vTop, cr, cg, cb);
        const v2 = mb.vert(a1[0], hMid, a1[1], nx, 0.05, nz, uB, vMidU, cr * 0.92, cg * 0.9, cb * 0.88);
        const v3 = mb.vert(a0[0], hMid, a0[1], nx, 0.05, nz, uA, vMidU, cr * 0.92, cg * 0.9, cb * 0.88);
        emitirQuad(v0, v1, v2, v3);
        const w0 = mb.vert(a0[0], hMid, a0[1], nx, 0.05, nz, uA, vMidU, cr * 0.88, cg * 0.85, cb * 0.8);
        const w1 = mb.vert(a1[0], hMid, a1[1], nx, 0.05, nz, uB, vMidU, cr * 0.88, cg * 0.85, cb * 0.8);
        const w2 = mb.vert(b1[0], hPe, b1[1], nx, 0, nz, uB, vBot, cr * 0.8, cg * 0.75, cb * 0.7);
        const w3 = mb.vert(b0[0], hPe, b0[1], nx, 0, nz, uA, vBot, cr * 0.8, cg * 0.75, cb * 0.7);
        emitirQuad(w0, w1, w2, w3);
      } else {
        const v0 = mb.vert(a0[0], hTop, a0[1], nx, 0.12, nz, uA, vTop, cr, cg, cb);
        const v1 = mb.vert(a1[0], hTop, a1[1], nx, 0.12, nz, uB, vTop, cr, cg, cb);
        const v2 = mb.vert(b1[0], hPe, b1[1], nx, 0, nz, uB, vBot, cr * 0.85, cg * 0.8, cb * 0.75);
        const v3 = mb.vert(b0[0], hPe, b0[1], nx, 0, nz, uA, vBot, cr * 0.85, cg * 0.8, cb * 0.75);
        emitirQuad(v0, v1, v2, v3);
      }
    }
  }

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const id = idEm(x, y);
      if (id === "agua") continue;
      const h = alturaVisual(x, y);
      for (const d of dirs) {
        const nx = x + d.dx;
        const ny = y + d.dy;
        if (nx < x0 || ny < y0 || nx >= x1 || ny >= y1) {
          // Borda do hinterland: cliff pra baixo absoluto
          if (h > 0.1) emitirPenhasco(x, y, d.dx, d.dy, h, 0.02);
          continue;
        }
        const idN = idEm(nx, ny);
        const hN = alturaVisual(nx, ny);
        // Margem de rio: sempre cliff pra água, mesmo com pouco desnível.
        if (idN === "agua") {
          emitirPenhasco(x, y, d.dx, d.dy, h, hN, true);
        } else if (h - hN > LIMIAR_PENHASCO) {
          emitirPenhasco(x, y, d.dx, d.dy, h, hN, false);
        }
      }
    }
  }

  // Anel extra de cliff jagged na borda jogável (landing)
  const perimetro = [];
  for (let x = 0; x < colunas; x++) {
    perimetro.push({ x, y: 0, dx: 0, dy: -1 });
    perimetro.push({ x, y: linhas - 1, dx: 0, dy: 1 });
  }
  for (let y = 0; y < linhas; y++) {
    perimetro.push({ x: 0, y, dx: -1, dy: 0 });
    perimetro.push({ x: colunas - 1, y, dx: 1, dy: 0 });
  }
  for (const p of perimetro) {
    const hIn = alturaVisual(p.x, p.y);
    const hOut = alturaVisual(p.x + p.dx, p.y + p.dy);
    const boost =
      0.28 + hash01(p.x, p.y, seed ^ 0x1a2d) * 0.4;
    const hTop = Math.max(hIn, hOut + 0.05) + boost * 0.15;
    const hBot = Math.min(hOut, hIn) - boost * 0.55;
    if (hTop - hBot > LIMIAR_PENHASCO) {
      emitirPenhasco(p.x, p.y, p.dx, p.dy, hTop, Math.max(0.02, hBot));
    }
  }

  const geo = mb.paraGeometria();
  const mesh = new THREE.Mesh(geo, materiais);
  mesh.name = "terreno-ps1";
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = true;

  const grupo = new THREE.Group();
  grupo.name = "malha-terreno-ps1";
  grupo.add(mesh);
  disposaveis.push(mesh);
  return { grupo, aguaTiles };
}
