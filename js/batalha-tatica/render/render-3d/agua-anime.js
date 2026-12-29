import * as THREE from "three";
import { TAMANHO_TILE } from "./coordenadas.js";
import { FRAG_AGUA, VERT_AGUA } from "./shaders-agua.js";

/** Subdivisões por aresta do tile (4 → malha 4×4 quads). */
const SEGS = 4;
/** Empurra a superfície um pouco abaixo do h do tile (ondas ainda cabem na margem). */
const Y_BIAS = -0.01;
/** Empurra a beira pra debaixo do penhasco (fecha fresta horizontal). */
const OVERLAP_MARGEM = 0.14;

/**
 * Água anime (ShaderMaterial) sobre tiles `agua`.
 * Malha contínua (verts compartilhados) — sem jitter nem costura branca entre tiles.
 * @param {object} opts
 * @param {{ x: number, y: number, h: number }[]} opts.tiles
 * @param {(x: number, y: number) => string} opts.idEm
 * @param {number} [opts.seed]
 * @param {THREE.Object3D[]} opts.disposaveis
 * @returns {{ grupo: THREE.Group, atualizar: (t: number) => void } | null}
 */
export function criarAguaAnime(opts) {
  const { tiles, idEm, disposaveis } = opts;
  if (!tiles?.length) return null;

  const setAgua = new Set(tiles.map((t) => `${t.x},${t.y}`));
  const ehAgua = (x, y) => setAgua.has(`${x},${y}`) || idEm(x, y) === "agua";

  /**
   * Shore só contra terra ortogonal (não diagonal) — evita foam em canto água↔água.
   * @param {number} wx mundo
   * @param {number} wz mundo
   */
  function shoreEmMundo(wx, wz) {
    const fx = wx / TAMANHO_TILE;
    const fz = wz / TAMANHO_TILE;
    const tx = Math.floor(fx);
    const tz = Math.floor(fz);
    // Fracção dentro do tile [0,1)
    let u = fx - tx;
    let v = fz - tz;
    // Em aresta compartilhada (u≈0/1), trata como interior se o vizinho for água
    const eps = 1e-4;
    if (u < eps && ehAgua(tx - 1, tz)) u = 0.5;
    if (u > 1 - eps && ehAgua(tx + 1, tz)) u = 0.5;
    if (v < eps && ehAgua(tx, tz - 1)) v = 0.5;
    if (v > 1 - eps && ehAgua(tx, tz + 1)) v = 0.5;

    let minD = 1;
    const orto = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [dx, dy] of orto) {
      if (ehAgua(tx + dx, tz + dy)) continue;
      let d = 1;
      if (dx > 0) d = 1 - u;
      else if (dx < 0) d = u;
      else if (dy > 0) d = 1 - v;
      else d = v;
      minD = Math.min(minD, d);
    }
    if (minD >= 0.999) return 0;
    // Faixa estreita só na beira com terra
    const shore = 1 - Math.min(1, minD * 3.2);
    return Math.max(0, shore * shore);
  }

  // Grade contínua: chave "gx,gz" em sub-passos de tile
  /** @type {Map<string, number>} */
  const vertIndex = new Map();
  const pos = [];
  const nor = [];
  const shoreAttr = [];
  const idx = [];

  /**
   * Tiles (tx,tz) que tocam o vert de grade (gx,gz).
   * @param {number} gx
   * @param {number} gz
   * @returns {[number, number][]}
   */
  function tilesDoVert(gx, gz) {
    const txs = [Math.floor(gx / SEGS)];
    const tzs = [Math.floor(gz / SEGS)];
    if (gx % SEGS === 0 && gx > 0) txs.push(gx / SEGS - 1);
    if (gz % SEGS === 0 && gz > 0) tzs.push(gz / SEGS - 1);
    /** @type {[number, number][]} */
    const out = [];
    for (const tx of txs) {
      for (const tz of tzs) out.push([tx, tz]);
    }
    return out;
  }

  /**
   * Posição mundo com overlap sob a margem de terra.
   * @param {number} gx
   * @param {number} gz
   */
  function mundoDeGrade(gx, gz) {
    let wx = (gx / SEGS) * TAMANHO_TILE;
    let wz = (gz / SEGS) * TAMANHO_TILE;
    if (gx % SEGS === 0) {
      const tx = gx / SEGS;
      const tzs = new Set(tilesDoVert(gx, gz).map(([, tz]) => tz));
      let aguaE = false;
      let aguaW = false;
      for (const tz of tzs) {
        if (ehAgua(tx, tz)) aguaE = true;
        if (ehAgua(tx - 1, tz)) aguaW = true;
      }
      if (aguaE && !aguaW) wx -= OVERLAP_MARGEM;
      else if (aguaW && !aguaE) wx += OVERLAP_MARGEM;
    }
    if (gz % SEGS === 0) {
      const tz = gz / SEGS;
      const txs = new Set(tilesDoVert(gx, gz).map(([tx]) => tx));
      let aguaN = false;
      let aguaS = false;
      for (const tx of txs) {
        if (ehAgua(tx, tz)) aguaN = true;
        if (ehAgua(tx, tz - 1)) aguaS = true;
      }
      if (aguaN && !aguaS) wz -= OVERLAP_MARGEM;
      else if (aguaS && !aguaN) wz += OVERLAP_MARGEM;
    }
    return { wx, wz };
  }

  /**
   * @param {number} gx inteiro em unidades SEGS (tile*SEGS + i)
   * @param {number} gz
   * @param {number} h
   */
  function garantirVert(gx, gz, h) {
    const key = `${gx},${gz}`;
    if (vertIndex.has(key)) return vertIndex.get(key);
    const { wx, wz } = mundoDeGrade(gx, gz);
    // Shore usa a aresta lógica (sem overlap) pra foam ficar na beira certa.
    const wxShore = (gx / SEGS) * TAMANHO_TILE;
    const wzShore = (gz / SEGS) * TAMANHO_TILE;
    const i = pos.length / 3;
    pos.push(wx, h + Y_BIAS, wz);
    nor.push(0, 1, 0);
    shoreAttr.push(shoreEmMundo(wxShore, wzShore));
    vertIndex.set(key, i);
    return i;
  }

  for (const t of tiles) {
    const { x: tx, y: ty, h } = t;
    const baseX = tx * SEGS;
    const baseZ = ty * SEGS;
    for (let j = 0; j < SEGS; j++) {
      for (let i = 0; i < SEGS; i++) {
        const a = garantirVert(baseX + i, baseZ + j, h);
        const b = garantirVert(baseX + i + 1, baseZ + j, h);
        const c = garantirVert(baseX + i, baseZ + j + 1, h);
        const d = garantirVert(baseX + i + 1, baseZ + j + 1, h);
        idx.push(a, c, b, b, c, d);
      }
    }
  }

  // Recalcula shore nos verts (após todos existirem)
  for (const [key, vi] of vertIndex) {
    const [gsx, gsz] = key.split(",").map(Number);
    const wxShore = (gsx / SEGS) * TAMANHO_TILE;
    const wzShore = (gsz / SEGS) * TAMANHO_TILE;
    shoreAttr[vi] = shoreEmMundo(wxShore, wzShore);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("aShore", new THREE.Float32BufferAttribute(shoreAttr, 1));
  geo.setIndex(idx);
  geo.computeBoundingSphere();

  const uniforms = {
    uTime: { value: 0 },
    uAmp: { value: 0.034 },
    uScale: { value: 1.05 },
    uFlow: { value: new THREE.Vector2(0.28, 0.18) },
    uShallow: { value: new THREE.Color(0x6fd4f0) },
    uDeep: { value: new THREE.Color(0x0c3558) },
    uFoam: { value: new THREE.Color(0xf2fbff) },
    uSky: { value: new THREE.Color(0x9ed8ec) },
    uSunDir: { value: new THREE.Vector3(0.45, 0.75, 0.35).normalize() },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT_AGUA,
    fragmentShader: FRAG_AGUA,
    transparent: true,
    depthWrite: true,
    side: THREE.FrontSide,
    lights: false,
    fog: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "agua-anime";
  mesh.frustumCulled = true;
  mesh.renderOrder = 1;

  const grupo = new THREE.Group();
  grupo.name = "agua-anime-raiz";
  grupo.add(mesh);

  disposaveis.push(mesh);
  disposaveis.push({ material: mat });

  /**
   * @param {number} tempoSegundos
   */
  function atualizar(tempoSegundos) {
    uniforms.uTime.value = tempoSegundos;
  }

  return { grupo, atualizar };
}
