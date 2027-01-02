/**
 * Cabelo do Chaves: massa ondulada no topo, testa aberta, laterais curtas e nuca rente.
 * O corte segue as artes do protagonista.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { CENTRO_CALOTA, COR_CABELO, criarMecha, pontoNoCranio, superficieDaCalota } from "./cabelo.js";
import { criarSorteio, malhaDeAneis, suavizarGeometria } from "./geometria.js";

const { lerp, smoothstep } = THREE.MathUtils;
const ANGULO_DOBRA = THREE.MathUtils.degToRad(58);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const RAIO_Y = 0.142;

/** Topo deitado para trás: [azimute, y da raiz, avanço lateral, recuo, comprimento]. */
const TOPO = [
  [0.0, 1.62, 0.0, 0.022, 0.05],
  [-0.2, 1.614, -0.01, 0.018, 0.048],
  [0.22, 1.612, 0.012, 0.016, 0.046],
  [-0.4, 1.6, -0.014, 0.01, 0.04],
  [0.42, 1.598, 0.016, 0.008, 0.038],
  [-0.08, 1.632, -0.004, 0.026, 0.044],
  [0.1, 1.63, 0.008, 0.024, 0.042],
];

/** Laterais e nuca, rentes ao crânio. */
const LADOS = [
  [-1.05, 1.575, 1.542, 0.01],
  [1.08, 1.573, 1.54, 0.01],
  [-1.42, 1.558, 1.522, 0.01],
  [1.44, 1.556, 1.52, 0.01],
  [-1.88, 1.538, 1.508, 0.01],
  [1.9, 1.536, 1.506, 0.01],
  [Math.PI, 1.518, 1.492, 0.012],
  [-2.45, 1.528, 1.5, 0.01],
  [2.48, 1.526, 1.498, 0.01],
];

const larguraTopo = (t) => lerp(0.028, 0.01, t ** 0.8);
const larguraLado = (t) => lerp(0.014, 0.004, t);

function juntar(geos) {
  const lista = geos.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    if (n !== g) g.dispose();
    n.deleteAttribute("uv");
    return n;
  });
  const geo = mergeGeometries(lista);
  for (const g of lista) g.dispose();
  return geo;
}

/** Phi da borda: testa alta, têmpora média, nuca baixa. */
function phiDaBorda(az) {
  const volta = ((az % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const atras = Math.abs(volta > Math.PI ? volta - Math.PI * 2 : volta) / Math.PI;
  const y = lerp(1.612, 1.498, smoothstep(atras, 0.16, 0.82));
  return Math.acos(THREE.MathUtils.clamp((y - CENTRO_CALOTA.y) / RAIO_Y, -1, 1));
}

function criarCalotaChaves(sorteio) {
  const lados = 32;
  const faixas = 10;
  const aneis = [];
  for (let i = 0; i <= faixas; i += 1) {
    const t = i / faixas;
    const anel = [];
    for (let k = 0; k < lados; k += 1) {
      const az = (k / lados) * Math.PI * 2;
      const phi = 0.05 + t * (phiDaBorda(az) - 0.05);
      const onda = 0.012 * Math.sin(az * 2.8 + t * 3.6) + 0.006 * Math.sin(az * 5.4 - t);
      const volume = 1.14 + 0.05 * (1 - t) + onda;
      const sulco = 1 + (k % 2 ? 0.014 : -0.01) * Math.min(1, t * 2.2);
      const p = superficieDaCalota(az, phi, volume, sulco);
      p.y += 0.012 * (1 - t) + onda * 0.3;
      anel.push(p);
    }
    aneis.push(anel);
  }
  return malhaDeAneis(aneis, { cor: COR_CABELO, sorteio, variacao: 0.07, fios: { listras: lados / 2 } });
}

/** Volume arredondado só no topo, sem fechar a testa. */
function calotaVolume(sorteio) {
  const lados = 30;
  const faixas = 7;
  const aneis = [];
  for (let i = 0; i <= faixas; i += 1) {
    const t = i / faixas;
    const anel = [];
    for (let k = 0; k < lados; k += 1) {
      const az = (k / lados) * Math.PI * 2;
      const phi = 0.04 + t * 0.7;
      const onda = 0.014 * Math.sin(az * 3.1 + t * 4.0) + 0.007 * Math.sin(az * 6.0 - t * 2.2);
      const volume = 1.24 + 0.06 * (1 - t) + onda;
      const p = superficieDaCalota(az, phi, volume, 1 + (k % 2 ? 0.016 : -0.01));
      p.y += 0.012 * (1 - t) + onda * 0.4;
      anel.push(p);
    }
    aneis.push(anel);
  }
  return malhaDeAneis(aneis, { cor: COR_CABELO, sorteio, variacao: 0.07, fios: { listras: lados / 2 }, tampas: false });
}

function mechasTopo(sorteio) {
  return TOPO.map(([az, y, lado, recuo, comprimento]) => {
    const raiz = pontoNoCranio(az, y, 0.01);
    const pontos = [0, 0.35, 0.7, 1].map((t) => raiz.clone().add(V(
      Math.sin(az) * comprimento * 0.22 * t + lado * t,
      0.008 * Math.sin(t * Math.PI),
      -recuo * t,
    )));
    return criarMecha(pontos, larguraTopo, 0.016, sorteio);
  });
}

function mechasLados(sorteio) {
  return LADOS.map(([az, y0, y1, folga]) => {
    const pontos = [0, 0.4, 0.75, 1].map((t) => pontoNoCranio(az + t * 0.02, lerp(y0, y1, t), folga));
    return criarMecha(pontos, larguraLado, 0.01, sorteio);
  });
}

/**
 * Coloca o cabelo do Chaves na cabeça e esconde o corte curto do manequim.
 * @param {ReturnType<typeof import("./malha-manequim.js").criarManequimLowPoly>} base
 */
export function criarCabeloChaves(base) {
  const sorteio = criarSorteio(53);
  const partes = [
    criarCalotaChaves(sorteio),
    calotaVolume(sorteio),
    ...mechasTopo(sorteio),
    ...mechasLados(sorteio),
  ];
  const facetada = juntar(partes);
  const lisa = suavizarGeometria(facetada, ANGULO_DOBRA);
  facetada.dispose();
  const malha = new THREE.Mesh(lisa, base.materialCabelo);
  malha.name = "cabelo-chaves";
  malha.castShadow = true;
  malha.receiveShadow = true;
  base.modelo.Head.add(malha);
  base.disposaveis.push(lisa);
  return malha;
}
