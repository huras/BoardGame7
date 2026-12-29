import * as THREE from "three";
import { anelY, malhaDeAneis } from "./geometria.js";

/** zf/zb aqui são posições absolutas em Z, convertidas para centro + raio. */
export const PERFIL_CABECA = [
  { y: 1.63, rx: 0.04, zf: 0.02, zb: -0.065 },
  { y: 1.598, rx: 0.068, zf: 0.056, zb: -0.09 },
  { y: 1.555, rx: 0.087, zf: 0.084, zb: -0.108 },
  { y: 1.52, rx: 0.088, zf: 0.087, zb: -0.106 },
  { y: 1.488, rx: 0.086, zf: 0.084, zb: -0.098 },
  { y: 1.462, rx: 0.081, zf: 0.086, zb: -0.082 },
  { y: 1.44, rx: 0.071, zf: 0.087, zb: -0.06 },
  { y: 1.42, rx: 0.054, zf: 0.086, zb: -0.032 },
  { y: 1.404, rx: 0.033, zf: 0.083, zb: 0.004 },
  { y: 1.394, rx: 0.014, zf: 0.076, zb: 0.04 },
];

export function criarGeometriaCabeca(cor, sorteio, perfil = PERFIL_CABECA) {
  const aneis = perfil.map(({ y, rx, zf, zb }) => {
    const cz = Math.min(0.02, (zf + zb) / 2 + 0.03);
    const centro = Math.max(cz, (zf + zb) / 2);
    return anelY({ y, rx, zf: zf - centro, zb: centro - zb, cz: centro }, 20, 2.3);
  });
  return malhaDeAneis(aneis, { cor, sorteio, variacao: 0.018 });
}

const ANEIS_NARIZ = [
  [[-0.002, 1.476, 0.083], [0, 1.477, 0.087], [0.002, 1.476, 0.083]],
  [[-0.0065, 1.452, 0.082], [0, 1.4555, 0.0985], [0.0065, 1.452, 0.082]],
  [[-0.004, 1.447, 0.082], [0, 1.448, 0.09], [0.004, 1.447, 0.082]],
];

export function criarGeometriaNariz(cor, sorteio, aneisNariz = ANEIS_NARIZ) {
  const aneis = aneisNariz.map((anel) => anel.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  return malhaDeAneis(aneis, { cor, sorteio, variacao: 0.01 });
}

export function criarGeometriaOrelha(lado, cor, sorteio, { x = 0.084, escala = 1 } = {}) {
  const px = x * lado;
  const aneis = [
    { y: 1.508, rx: 0.006, zf: 0.008, cz: -0.02 },
    { y: 1.5, rx: 0.011, zf: 0.016, cz: -0.02 },
    { y: 1.482, rx: 0.011, zf: 0.015, cz: -0.017 },
    { y: 1.464, rx: 0.008, zf: 0.009, cz: -0.011 },
    { y: 1.456, rx: 0.004, zf: 0.005, cz: -0.008 },
  ].map((s) => anelY({
    y: 1.482 + (s.y - 1.482) * escala,
    rx: s.rx * escala,
    zf: s.zf * escala,
    cz: s.cz,
    cx: px,
  }, 8, 2));
  return malhaDeAneis(aneis, { cor, sorteio, variacao: 0.03 });
}

/** Células da grade de projeção por unidade de modelo. */
const DENSIDADE_DECALQUE = 210;

/**
 * Cria uma malha que copia a superfície frontal da cabeça dentro do retângulo `regiao`
 * (projeção ao longo de -Z), com UV 0..1 cobrindo o retângulo. Base dos decalques do rosto.
 * @param {THREE.BufferGeometry} geoCabeca
 * @param {{ xMin: number, xMax: number, yMin: number, yMax: number }} regiao
 */
export function projetarDecalque(geoCabeca, regiao, afastamento = 0.0016) {
  const matAlvo = new THREE.MeshBasicMaterial();
  const alvo = new THREE.Mesh(geoCabeca, matAlvo);
  const raio = new THREE.Raycaster();
  const origem = new THREE.Vector3();
  const direcao = new THREE.Vector3(0, 0, -1);
  const colunas = Math.max(4, Math.round((regiao.xMax - regiao.xMin) * DENSIDADE_DECALQUE));
  const linhas = Math.max(4, Math.round((regiao.yMax - regiao.yMin) * DENSIDADE_DECALQUE));
  const pos = [];
  const uv = [];
  const validos = [];

  for (let j = 0; j <= linhas; j += 1) {
    for (let i = 0; i <= colunas; i += 1) {
      const u = i / colunas;
      const v = j / linhas;
      const x = regiao.xMin + u * (regiao.xMax - regiao.xMin);
      const y = regiao.yMin + v * (regiao.yMax - regiao.yMin);
      raio.set(origem.set(x, y, 1), direcao);
      const [toque] = raio.intersectObject(alvo, false);
      validos.push(Boolean(toque));
      pos.push(x, y, (toque ? toque.point.z : 0) + afastamento);
      uv.push(u, v);
    }
  }
  matAlvo.dispose();

  const idx = [];
  const largura = colunas + 1;
  for (let j = 0; j < linhas; j += 1) {
    for (let i = 0; i < colunas; i += 1) {
      const a = j * largura + i;
      const b = a + 1;
      const c = a + largura;
      const d = c + 1;
      if (!validos[a] || !validos[b] || !validos[c] || !validos[d]) continue;
      idx.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

