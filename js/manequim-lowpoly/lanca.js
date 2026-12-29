/**
 * Lança de caça: haste de madeira, ponta de metal escuro em forma de folha e amarração de corda.
 * A origem fica no ponto de pega e a ponta aponta para +Y.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { criarSorteio } from "./geometria.js";

/** Medidas da lança a partir do ponto de pega. */
export const MEDIDAS_LANCA = {
  cabo: -0.98,
  ponta: 0.86,
  raio: 0.0125,
};

const INICIO_PONTA = 0.62;

function semUv(geo) {
  const n = geo.index ? geo.toNonIndexed() : geo;
  if (n !== geo) geo.dispose();
  n.deleteAttribute("uv");
  return n;
}

function juntar(geos) {
  const lista = geos.map(semUv);
  const geo = mergeGeometries(lista);
  for (const g of lista) g.dispose();
  return geo;
}

/** Haste levemente irregular, afinando no cabo. */
function geometriaHaste(sorteio) {
  const { cabo, raio } = MEDIDAS_LANCA;
  const fim = INICIO_PONTA + 0.02;
  const geo = new THREE.CylinderGeometry(raio, raio * 0.82, fim - cabo, 10, 24);
  geo.translate(0, (fim + cabo) / 2, 0);
  const pos = geo.attributes.position;
  const cores = new Float32Array(pos.count * 3);
  const base = new THREE.Color(0x8a5a34);
  const escura = new THREE.Color(0x5e3a20);
  const c = new THREE.Color();
  const fase = sorteio() * 6;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const a = Math.atan2(x, z);
    const veio = 0.5 + 0.5 * Math.sin(a * 4 + y * 3 + fase) * Math.sin(y * 11 + a);
    c.copy(base).lerp(escura, veio * 0.6);
    c.toArray(cores, i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(cores, 3));
  return geo;
}

/** Lâmina em forma de folha com nervura no meio. */
function geometriaPonta() {
  const comprimento = MEDIDAS_LANCA.ponta - INICIO_PONTA;
  const passos = 16;
  const pos = [];
  const idx = [];
  for (let i = 0; i <= passos; i += 1) {
    const t = i / passos;
    const y = INICIO_PONTA + t * comprimento;
    /* Abre rápido na base e afina até a ponta. */
    const folha = t < 0.28 ? Math.sin((t / 0.28) * Math.PI * 0.5) : (1 - (t - 0.28) / 0.72) ** 0.85;
    const largura = 0.006 + 0.03 * folha * (1 - t * 0.1);
    const espessura = 0.0015 + 0.008 * (1 - t) ** 0.8 + 0.002 * folha;
    const l = i === passos ? 0.0004 : largura;
    const e = i === passos ? 0.0004 : espessura;
    pos.push(l, y, 0, 0, y, e, -l, y, 0, 0, y, -e);
  }
  for (let i = 0; i < passos; i += 1) {
    for (let k = 0; k < 4; k += 1) {
      const a = i * 4 + k;
      const b = i * 4 + ((k + 1) % 4);
      idx.push(a, a + 4, b, b, a + 4, b + 4);
    }
  }
  idx.push(0, 1, 2, 0, 2, 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const facetada = geo.toNonIndexed();
  geo.dispose();
  facetada.computeVertexNormals();
  const encaixe = new THREE.CylinderGeometry(0.0135, 0.0145, 0.05, 10).translate(0, INICIO_PONTA - 0.005, 0);
  return juntar([facetada, encaixe]);
}

/** Voltas de corda logo abaixo da ponta. */
function geometriaAmarracao() {
  const voltas = [];
  const y0 = INICIO_PONTA - 0.1;
  for (let i = 0; i < 12; i += 1) {
    const y = y0 + i * 0.0072;
    voltas.push(new THREE.TorusGeometry(0.0142, 0.0036, 4, 10).rotateX(Math.PI / 2 + 0.12).rotateY(i * 0.7).translate(0, y, 0));
  }
  /* Cordões cruzados por cima. */
  for (const s of [1, -1]) {
    const pts = [];
    for (let k = 0; k <= 12; k += 1) {
      const t = k / 12;
      const a = s * t * Math.PI * 1.5;
      pts.push(new THREE.Vector3(Math.sin(a) * 0.0175, y0 + t * 0.08, Math.cos(a) * 0.0175));
    }
    voltas.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0022, 5));
  }
  return juntar(voltas);
}

/**
 * @returns {{ grupo: THREE.Group, ponta: THREE.Object3D, disposaveis: { dispose: () => void }[] }}
 */
export function criarLanca() {
  const sorteio = criarSorteio(23);
  const grupo = new THREE.Group();
  grupo.name = "lanca";
  const madeira = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x4a4c50, roughness: 0.42, metalness: 0.55, side: THREE.DoubleSide });
  const corda = new THREE.MeshStandardMaterial({ color: 0x6a4a30, roughness: 0.9 });
  const disposaveis = [madeira, metal, corda];
  for (const [nome, geo, mat] of [
    ["lanca-haste", geometriaHaste(sorteio), madeira],
    ["lanca-ponta", geometriaPonta(), metal],
    ["lanca-amarracao", geometriaAmarracao(), corda],
  ]) {
    const m = new THREE.Mesh(geo, mat);
    m.name = nome;
    m.castShadow = true;
    m.receiveShadow = true;
    grupo.add(m);
    disposaveis.push(geo);
  }
  const ponta = new THREE.Object3D();
  ponta.name = "lanca-extremo";
  ponta.position.y = MEDIDAS_LANCA.ponta;
  grupo.add(ponta);
  return { grupo, ponta, disposaveis };
}
