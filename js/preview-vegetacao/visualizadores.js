import * as THREE from "three";
import {
  ATLAS_COLS,
  ATLAS_ROWS,
  ATLAS_TILE,
  criarAtlasVegetacao,
  criarTexturaCasca,
} from "../batalha-tatica/render/render-3d/vegetacao/atlas-vegetacao.js";
import { cozinharArquetiposSelva } from "../batalha-tatica/render/render-3d/vegetacao/arquetipos-selva.js";
import { cozinharArquetiposSavana } from "../batalha-tatica/render/render-3d/vegetacao/arquetipos-savana.js";
import {
  FRAG_CARD,
  FRAG_LAMINA,
  VERT_CARD,
  VERT_LAMINA,
} from "../batalha-tatica/render/render-3d/vegetacao/shaders-grama.js";

/** @type {ReturnType<typeof criarAtlasVegetacao> | null} */
let atlasCache = null;
/** @type {THREE.CanvasTexture | null} */
let cascaCache = null;
/** @type {ReturnType<typeof cozinharArquetiposSelva> | null} */
let arquetiposSelvaCache = null;
/** @type {ReturnType<typeof cozinharArquetiposSavana> | null} */
let arquetiposSavanaCache = null;

export function obterAtlas() {
  if (!atlasCache) atlasCache = criarAtlasVegetacao();
  return atlasCache;
}

export function obterCasca() {
  if (!cascaCache) cascaCache = criarTexturaCasca();
  return cascaCache;
}

/**
 * @param {"selva" | "savana"} [conjunto]
 */
export function obterArquetipos(conjunto = "selva") {
  if (conjunto === "savana") {
    if (!arquetiposSavanaCache) arquetiposSavanaCache = cozinharArquetiposSavana();
    return arquetiposSavanaCache;
  }
  if (!arquetiposSelvaCache) arquetiposSelvaCache = cozinharArquetiposSelva();
  return arquetiposSelvaCache;
}

/**
 * Materiais compartilhados (não dispose no limparConteudo).
 */
export function criarMateriaisVegetacao() {
  const atlas = obterAtlas();
  const casca = obterCasca();
  const matCasca = new THREE.MeshLambertMaterial({
    map: casca,
    color: 0xb89a78,
    vertexColors: true,
    flatShading: true,
    transparent: true,
    depthWrite: true,
  });
  matCasca.userData.compartilhado = true;

  const matFolha = new THREE.MeshLambertMaterial({
    map: atlas.textura,
    color: 0xb8e088,
    vertexColors: true,
    alphaTest: 0.28,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
  });
  matFolha.userData.compartilhado = true;

  return { matCasca, matFolha, atlas, casca };
}

/**
 * @param {THREE.BufferGeometry} geo
 */
function contarTris(geo) {
  const idx = geo.getIndex();
  if (idx) return (idx.count / 3) | 0;
  const pos = geo.getAttribute("position");
  return pos ? (pos.count / 3) | 0 : 0;
}

/**
 * @param {THREE.BufferGeometry} geo
 */
function contarVerts(geo) {
  return geo.getAttribute("position")?.count ?? 0;
}

/**
 * Monta um arquétipo (casca + folha) como Group.
 * @param {number} tipo
 * @param {{ matCasca: THREE.Material, matFolha: THREE.Material }} mats
 * @param {{ mostrarCasca?: boolean, mostrarFolha?: boolean, yaw?: number, escala?: number, conjunto?: "selva" | "savana" }} [opts]
 */
export function montarArvore(tipo, mats, opts = {}) {
  const conjunto = opts.conjunto || "selva";
  const arqs = obterArquetipos(conjunto);
  const a = arqs[tipo];
  if (!a) return { grupo: new THREE.Group(), stats: { verts: 0, tris: 0 } };

  const grupo = new THREE.Group();
  grupo.name = `arquetipo-${conjunto}-${tipo}`;
  const mostrarCasca = opts.mostrarCasca !== false;
  const mostrarFolha = opts.mostrarFolha !== false;
  let verts = 0;
  let tris = 0;
  const ehArbusto =
    (conjunto === "selva" && tipo === 5) ||
    (conjunto === "savana" && (tipo === 4 || tipo === 5));

  if (mostrarCasca && a.casca?.getAttribute("position")) {
    const mesh = new THREE.Mesh(a.casca, mats.matCasca);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = "casca";
    mesh.userData.geoCompartilhada = true;
    grupo.add(mesh);
    verts += contarVerts(a.casca);
    tris += contarTris(a.casca);
  }
  if (mostrarFolha && a.folha?.getAttribute("position")) {
    const mesh = new THREE.Mesh(a.folha, mats.matFolha);
    mesh.castShadow = true;
    mesh.receiveShadow = !ehArbusto;
    mesh.name = "folha";
    mesh.renderOrder = 2;
    mesh.userData.geoCompartilhada = true;
    grupo.add(mesh);
    verts += contarVerts(a.folha);
    tris += contarTris(a.folha);
  }

  grupo.rotation.y = opts.yaw ?? 0;
  const esc = opts.escala ?? 1;
  grupo.scale.setScalar(esc);

  return { grupo, stats: { verts, tris, tipo, conjunto } };
}

/**
 * Fila dos arquétipos de um bioma.
 * @param {{ matCasca: THREE.Material, matFolha: THREE.Material }} mats
 * @param {{ mostrarCasca?: boolean, mostrarFolha?: boolean, escala?: number, conjunto?: "selva" | "savana" }} [opts]
 */
export function montarGaleriaArquetipos(mats, opts = {}) {
  const conjunto = opts.conjunto || "selva";
  const raiz = new THREE.Group();
  raiz.name = `galeria-${conjunto}`;
  const n = obterArquetipos(conjunto).length;
  const espaco = conjunto === "savana" ? 2.1 : 1.85;
  let verts = 0;
  let tris = 0;
  for (let t = 0; t < n; t++) {
    const { grupo, stats } = montarArvore(t, mats, {
      ...opts,
      conjunto,
      yaw: t * 0.35,
    });
    grupo.position.x = (t - (n - 1) / 2) * espaco;
    raiz.add(grupo);
    verts += stats.verts;
    tris += stats.tris;
  }
  return { grupo: raiz, stats: { verts, tris, tipos: n, conjunto } };
}

/**
 * Plano com um ladrilho do atlas (UV correto).
 * @param {number} tile
 * @param {ReturnType<typeof obterAtlas>} atlas
 */
export function montarPlanoTile(tile, atlas) {
  const uv = atlas.uvTile(tile);
  const geo = new THREE.PlaneGeometry(1.6, 1.6);
  const uvs = geo.attributes.uv;
  // PlaneGeometry UV padrão 0..1 — remap para o tile
  for (let i = 0; i < uvs.count; i++) {
    const u = uvs.getX(i);
    const v = uvs.getY(i);
    uvs.setXY(i, uv.u0 + u * (uv.u1 - uv.u0), uv.v0 + v * (uv.v1 - uv.v0));
  }
  uvs.needsUpdate = true;

  const mat = new THREE.MeshBasicMaterial({
    map: atlas.textura,
    transparent: true,
    alphaTest: 0.12,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.85;
  mesh.name = `tile-${tile}`;

  // Cruz: segundo plano ortogonal (leitura 3D)
  const mesh2 = mesh.clone();
  mesh2.rotation.y = Math.PI / 2;
  const grupo = new THREE.Group();
  grupo.add(mesh, mesh2);
  return {
    grupo,
    stats: {
      verts: 8,
      tris: 4,
      tile,
      resolucao: `${ATLAS_TILE}×${ATLAS_TILE}`,
    },
  };
}

/**
 * Textura de casca em plano.
 * @param {THREE.Texture} casca
 */
export function montarPlanoCasca(casca) {
  const geo = new THREE.PlaneGeometry(1.4, 1.4);
  const mat = new THREE.MeshBasicMaterial({
    map: casca,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.75;
  const mesh2 = mesh.clone();
  mesh2.rotation.y = Math.PI / 2;
  const grupo = new THREE.Group();
  grupo.add(mesh, mesh2);
  return { grupo, stats: { verts: 8, tris: 4, resolucao: "128×128" } };
}

/**
 * Atlas completo no chão.
 * @param {ReturnType<typeof obterAtlas>} atlas
 */
export function montarGaleriaAtlas(atlas) {
  const aspect = ATLAS_COLS / ATLAS_ROWS;
  const w = 4.8;
  const h = w / aspect;
  const geo = new THREE.PlaneGeometry(w, h);
  const mat = new THREE.MeshBasicMaterial({
    map: atlas.textura,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.02;
  mesh.name = "atlas-completo";
  const grupo = new THREE.Group();
  grupo.add(mesh);
  return {
    grupo,
    stats: {
      verts: 4,
      tris: 2,
      atlas: `${ATLAS_COLS * ATLAS_TILE}×${ATLAS_ROWS * ATLAS_TILE}`,
    },
  };
}

/**
 * @param {number} segmentos
 */
function geoLamina(segmentos = 2) {
  const verts = [];
  const indices = [];
  for (let i = 0; i <= segmentos; i++) {
    const t = i / segmentos;
    verts.push(-0.5, t, 0, 0.5, t, 0);
  }
  for (let i = 0; i < segmentos; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * @param {number} a
 * @param {number} b
 */
function rr(a, b, rnd) {
  return a + (b - a) * rnd();
}

/**
 * Patch de grama para o laboratório (sem mapa completo).
 * @param {"laminas" | "cards" | "misto" | "seca"} modo
 * @param {ReturnType<typeof obterAtlas>} atlas
 * @param {{ vento: { value: THREE.Vector2 }, tempo: { value: number }, camPos: { value: THREE.Vector3 } }} refs
 */
export function montarPatchGrama(modo, atlas, refs) {
  const grupo = new THREE.Group();
  grupo.name = `grama-${modo}`;
  const rnd = (() => {
    let s = 0x61a55 >>> 0;
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  })();

  let nLam = 0;
  let nCard = 0;
  const querLaminas = modo === "laminas" || modo === "misto";
  const querCards =
    modo === "cards" || modo === "misto" || modo === "seca";
  const tileCard = modo === "seca" ? 9 : 5;

  if (querLaminas) {
    const qtd = modo === "misto" ? 900 : 1400;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTempo: refs.tempo,
        uVento: refs.vento,
      },
      vertexShader: VERT_LAMINA,
      fragmentShader: FRAG_LAMINA,
      side: THREE.DoubleSide,
      depthWrite: true,
      toneMapped: false,
    });
    const geoBase = geoLamina(2);
    const geo = new THREE.InstancedBufferGeometry();
    geo.setIndex(geoBase.index);
    geo.setAttribute("position", geoBase.getAttribute("position"));
    geo.instanceCount = qtd;
    const posArr = new Float32Array(qtd * 3);
    const dadosArr = new Float32Array(qtd * 4);
    for (let i = 0; i < qtd; i++) {
      const ang = rnd() * Math.PI * 2;
      const rad = Math.sqrt(rnd()) * 2.4;
      posArr[i * 3] = Math.cos(ang) * rad;
      posArr[i * 3 + 1] = 0;
      posArr[i * 3 + 2] = Math.sin(ang) * rad;
      dadosArr[i * 4] = rr(0.05, 0.14, rnd);
      dadosArr[i * 4 + 1] = rr(0.035, 0.07, rnd);
      dadosArr[i * 4 + 2] = rnd();
      dadosArr[i * 4 + 3] = rnd() * Math.PI * 2;
    }
    geo.setAttribute(
      "instanciaPos",
      new THREE.InstancedBufferAttribute(posArr, 3),
    );
    geo.setAttribute(
      "instanciaDados",
      new THREE.InstancedBufferAttribute(dadosArr, 4),
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.name = "preview-laminas";
    grupo.add(mesh);
    nLam = qtd;
  }

  if (querCards) {
    const qtd = modo === "misto" ? 80 : modo === "seca" ? 140 : 160;
    const uvG = atlas.uvTile(tileCard);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTempo: refs.tempo,
        uVento: refs.vento,
        uCameraPos: refs.camPos,
        uAtlas: { value: atlas.textura },
      },
      vertexShader: VERT_CARD,
      fragmentShader: FRAG_CARD,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const geoBase = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.setIndex(geoBase.index);
    geo.setAttribute("position", geoBase.getAttribute("position"));
    geo.setAttribute("uv", geoBase.getAttribute("uv"));
    geo.instanceCount = qtd;
    const posArr = new Float32Array(qtd * 3);
    const dadosArr = new Float32Array(qtd * 4);
    const uvArr = new Float32Array(qtd * 4);
    for (let i = 0; i < qtd; i++) {
      const ang = rnd() * Math.PI * 2;
      const rad = Math.sqrt(rnd()) * 2.6;
      posArr[i * 3] = Math.cos(ang) * rad;
      posArr[i * 3 + 1] = 0;
      posArr[i * 3 + 2] = Math.sin(ang) * rad;
      const escY = rr(0.1, 0.2, rnd);
      dadosArr[i * 4] = escY;
      dadosArr[i * 4 + 1] = escY * rr(0.85, 1.25, rnd);
      dadosArr[i * 4 + 2] = rnd();
      dadosArr[i * 4 + 3] = rnd() * Math.PI * 2;
      uvArr[i * 4] = uvG.u0;
      uvArr[i * 4 + 1] = uvG.v0;
      uvArr[i * 4 + 2] = uvG.u1;
      uvArr[i * 4 + 3] = uvG.v1;
    }
    geo.setAttribute(
      "instanciaPos",
      new THREE.InstancedBufferAttribute(posArr, 3),
    );
    geo.setAttribute(
      "instanciaDados",
      new THREE.InstancedBufferAttribute(dadosArr, 4),
    );
    geo.setAttribute(
      "instanciaUv",
      new THREE.InstancedBufferAttribute(uvArr, 4),
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    mesh.name = "preview-cards";
    grupo.add(mesh);
    nCard = qtd;
  }

  return {
    grupo,
    stats: {
      laminas: nLam,
      cards: nCard,
      verts: nLam * 6 + nCard * 4,
      tris: nLam * 4 + nCard * 2,
    },
  };
}

/**
 * Gera data-URLs dos thumbnails do atlas (e casca) uma vez.
 * @returns {Map<string, string>}
 */
export function gerarThumbnails() {
  const mapa = new Map();
  const atlas = obterAtlas();
  const cv = atlas.canvas;
  const TS = ATLAS_TILE;
  const tmp = document.createElement("canvas");
  tmp.width = 96;
  tmp.height = 96;
  const g = tmp.getContext("2d");

  for (let i = 0; i < ATLAS_COLS * ATLAS_ROWS; i++) {
    const col = i % ATLAS_COLS;
    const row = Math.floor(i / ATLAS_COLS);
    g.clearRect(0, 0, 96, 96);
    g.fillStyle = "#152018";
    g.fillRect(0, 0, 96, 96);
    g.drawImage(
      cv,
      col * TS,
      row * TS,
      TS,
      TS,
      4,
      4,
      88,
      88,
    );
    mapa.set(`tile-${i}`, tmp.toDataURL("image/png"));
  }

  // Casca
  const casca = obterCasca();
  const src = casca.image;
  g.clearRect(0, 0, 96, 96);
  g.fillStyle = "#1a1410";
  g.fillRect(0, 0, 96, 96);
  if (src) g.drawImage(src, 4, 4, 88, 88);
  mapa.set("casca", tmp.toDataURL("image/png"));

  return mapa;
}
