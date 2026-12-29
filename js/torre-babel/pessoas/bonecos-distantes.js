import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { corpoDaSemente, ROUPA } from "./corpo-pessoa.js";

const VOLTA = Math.PI * 2;
const COR_PELE_CLARA = [0.3, 0.16, 0.09];
const COR_PELE_ESCURA = [0.11, 0.055, 0.03];
const CORES_CARGA = [[0.45, 0.17, 0.08], [0.55, 0.45, 0.3]];

function fract(v) {
  return v - Math.floor(v);
}

/** Cores do modelo distante com a mesma regra do shader da pessoa (pele e carga saem da semente). */
export function coresDistantes(semente, corTunica, corpo) {
  corpoDaSemente(semente, corpo);
  const f = fract(semente * 7.31);
  const pele = COR_PELE_CLARA.map((c, i) => c + (COR_PELE_ESCURA[i] - c) * f);
  const tronco = corpo.roupa === ROUPA.TORSO_NU ? pele : [corTunica.r, corTunica.g, corTunica.b];
  const corCarga = CORES_CARGA[fract(semente * 3.7) < 0.5 ? 0 : 1];
  return { pele, tronco, corCarga, altura: corpo.altura };
}

function geometriaTronco() {
  const tunica = new THREE.CylinderGeometry(0.17, 0.21, 0.92, 6).translate(0, 0.96, 0);
  const bracos = [-1, 1].map((lado) => new THREE.BoxGeometry(0.09, 0.55, 0.1).translate(lado * 0.24, 1.12, 0));
  const geo = mergeGeometries([tunica.toNonIndexed(), ...bracos.map((b) => b.toNonIndexed())]);
  [tunica, ...bracos].forEach((g) => g.dispose());
  return geo;
}

function geometriaCabeca() {
  const cabeca = new THREE.IcosahedronGeometry(0.115, 0).translate(0, 1.6, 0);
  const pescoco = new THREE.CylinderGeometry(0.05, 0.06, 0.12, 5).translate(0, 1.46, 0);
  const geo = mergeGeometries([cabeca, pescoco.toNonIndexed()]);
  [cabeca, pescoco].forEach((g) => g.dispose());
  return geo;
}

/** Duas fiadas cruzadas de tijolos na cabeça, como na pessoa completa. */
function geometriaCargaCabeca() {
  const partes = [
    new THREE.BoxGeometry(0.2, 0.11, 0.3).translate(-0.11, 1.8, 0),
    new THREE.BoxGeometry(0.2, 0.11, 0.3).translate(0.11, 1.8, 0),
    new THREE.BoxGeometry(0.42, 0.11, 0.14).translate(0, 1.92, -0.075),
    new THREE.BoxGeometry(0.42, 0.11, 0.14).translate(0, 1.92, 0.075),
  ];
  const geo = mergeGeometries(partes.map((p) => p.toNonIndexed()));
  partes.forEach((p) => p.dispose());
  return geo;
}

function criarMalhaDistante(geo, material, capacidade) {
  const mesh = new THREE.InstancedMesh(geo, material, capacidade);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacidade * 3), 3);
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.count = 0;
  return { mesh, n: 0, matrizes: mesh.instanceMatrix.array, cores: mesh.instanceColor.array };
}

function publicarLote(lote) {
  lote.mesh.count = lote.n;
  if (!lote.n) return;
  for (const [a, itens] of [[lote.mesh.instanceMatrix, 16], [lote.mesh.instanceColor, 3]]) {
    a.clearUpdateRanges();
    a.addUpdateRange(0, lote.n * itens);
    a.needsUpdate = true;
  }
}

/** Matriz coluna: posição, guinada (Y), balanço (X) e escala uniforme. */
function escreverMatriz(lote, x, y, z, c, sn, balanco, s, cor) {
  const m = lote.matrizes;
  const o = lote.n * 16;
  const cb = Math.cos(balanco);
  const sb = Math.sin(balanco);
  m[o] = c * s; m[o + 1] = 0; m[o + 2] = -sn * s; m[o + 3] = 0;
  m[o + 4] = sn * sb * s; m[o + 5] = cb * s; m[o + 6] = c * sb * s; m[o + 7] = 0;
  m[o + 8] = sn * cb * s; m[o + 9] = -sb * s; m[o + 10] = c * cb * s; m[o + 11] = 0;
  m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
  const q = lote.n * 3;
  lote.cores[q] = cor[0];
  lote.cores[q + 1] = cor[1];
  lote.cores[q + 2] = cor[2];
  lote.n++;
}

/**
 * Bonecos de poucas faces para gente longe da câmera: tronco, cabeça,
 * pernas balançando no ritmo da passada e a carga na cabeça, com as cores
 * da pessoa completa. Guarda quem foi desenhado (para o clique).
 */
export function criarBonecosDistantes(grupo, disposaveis, capacidade, { escalaPessoa, passada }) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.92, flatShading: true });
  const geoTronco = geometriaTronco();
  const geoCabeca = geometriaCabeca();
  const geoPerna = new THREE.BoxGeometry(0.12, 0.86, 0.13).translate(0, -0.43, 0);
  const geoCarga = geometriaCargaCabeca();
  disposaveis.push(material, geoTronco, geoCabeca, geoPerna, geoCarga);
  const troncos = criarMalhaDistante(geoTronco, material, capacidade);
  const cabecas = criarMalhaDistante(geoCabeca, material, capacidade);
  const pernas = criarMalhaDistante(geoPerna, material, capacidade * 2);
  const cargas = criarMalhaDistante(geoCarga, material, capacidade);
  const lotes = [troncos, cabecas, pernas, cargas];
  for (const lote of lotes) grupo.add(lote.mesh);

  const distantes = {
    n: 0,
    k: new Int32Array(capacidade),
    x: new Float32Array(capacidade),
    y: new Float32Array(capacidade),
    z: new Float32Array(capacidade),
  };

  function iniciar() {
    for (const lote of lotes) lote.n = 0;
    distantes.n = 0;
  }

  /**
   * Boneco `k` com a aparência `v` ({ escala, altura, tronco, pele, corCarga })
   * no estado `e` ({ x, y, z, guinada, andado }); `amplitude` 0 deixa as pernas paradas.
   */
  function desenhar(k, v, e, carga, amplitude = 1) {
    if (distantes.n >= capacidade) return;
    const s = v.escala * escalaPessoa * v.altura;
    const fase = (e.andado / (passada * v.escala * escalaPessoa)) * VOLTA;
    const c = Math.cos(e.guinada);
    const sn = Math.sin(e.guinada);
    const y = e.y + Math.cos(fase * 2) * 0.03 * s * amplitude;
    escreverMatriz(troncos, e.x, y, e.z, c, sn, 0, s, v.tronco);
    escreverMatriz(cabecas, e.x, y, e.z, c, sn, 0, s, v.pele);
    if (carga) escreverMatriz(cargas, e.x, y, e.z, c, sn, 0, s, v.corCarga);
    const passo = Math.sin(fase) * 0.45 * amplitude;
    for (const lado of [-1, 1]) {
      const lx = lado * 0.09 * s;
      escreverMatriz(pernas, e.x + c * lx, y + 0.86 * s, e.z - sn * lx, c, sn, passo * lado, s, v.pele);
    }
    const i = distantes.n++;
    distantes.k[i] = k;
    distantes.x[i] = e.x;
    distantes.y[i] = e.y;
    distantes.z[i] = e.z;
  }

  function publicar() {
    for (const lote of lotes) publicarLote(lote);
  }

  return { iniciar, desenhar, publicar, distantes };
}
