import * as THREE from "three";
import { hash } from "../geometria-babel.js";
import {
  layoutCidade,
  estadoCarroca,
  estadoCarrinho,
  CARROCA,
  CARRINHO,
  CARGA_CARRINHO,
} from "./layout-cidade.js";
import { criarAcumuladorCaixas, geometriaPilhaNeutra, COR_TIJOLO_CRU, COR_TIJOLO_QUEIMADO } from "./tijolos.js";

const VOLTA = Math.PI * 2;
const RAIO_RODA = 0.7;
const RAIO_RODA_CARRINHO = 0.25;
const PASSO_BOI = 1.7;
/** Pernas do boi: (x, z) do quadril e a fase da passada (diagonais juntas). */
const PERNAS_BOI = [
  [-0.22, 0.62, 0], [0.22, 0.62, 0.5], [-0.22, -0.62, 0.5], [0.22, -0.62, 0],
];
const ALTURA_QUADRIL = 0.74;
const LADO_BOI = 0.7;
const FRENTE_CARRINHO = CARRINHO.frente;
/** Cargas sobre a caçamba da carroça (x, z do centro de cada pilha). */
const LUGARES_CARGA = [[-0.42, -0.6], [0.42, -0.6], [-0.42, 0.62], [0.42, 0.62]];
const ESCALA_CARGA = [0.78, 0.5, 1.12];

const COR = {
  MADEIRA: [0.4, 0.28, 0.17],
  MADEIRA_ESCURA: [0.27, 0.18, 0.11],
  CORDA: [0.2, 0.15, 0.1],
  CHIFRE: [0.32, 0.28, 0.22],
  FOCINHO: [0.16, 0.12, 0.1],
  PELO: [1, 1, 1],
};
const TONS_BOI = [[0.86, 0.82, 0.74], [0.72, 0.64, 0.54], [0.5, 0.37, 0.27], [0.36, 0.27, 0.2], [0.8, 0.72, 0.6]];
const COR_CARGA_CARRINHO = [
  [0, 0, 0],
  COR_TIJOLO_CRU.map((c) => c * 0.6),
  COR_TIJOLO_CRU.map((c) => c * 1.15),
  COR_TIJOLO_QUEIMADO,
];

/** Caçamba, laterais, lança e canga, com o eixo das rodas na origem e a frente para +z. */
function geometriaCarroca() {
  const a = criarAcumuladorCaixas();
  const M = COR.MADEIRA;
  const E = COR.MADEIRA_ESCURA;
  a.caixa(-0.9, 0.9, 0.78, 0.92, -1.35, 1.35, M);
  a.caixa(-0.92, -0.82, 0.92, 1.22, -1.35, 1.35, M);
  a.caixa(0.82, 0.92, 0.92, 1.22, -1.35, 1.35, M);
  a.caixa(-0.82, 0.82, 0.92, 1.12, -1.35, -1.27, M);
  a.caixa(-0.82, 0.82, 0.92, 1.12, 1.27, 1.35, M);
  a.caixa(-1.0, 1.0, 0.6, 0.78, -0.12, 0.12, E);
  a.caixa(-0.08, 0.08, 0.78, 0.92, 1.35, 5.0, E);
  const yCanga = 1.42;
  a.caixa(-1.15, 1.15, yCanga - 0.08, yCanga + 0.08, 4.86, 5.04, E);
  for (const x of [-LADO_BOI, LADO_BOI]) {
    a.caixa(x - 0.3, x - 0.24, yCanga - 0.5, yCanga, 4.9, 5.0, COR.CORDA);
    a.caixa(x + 0.24, x + 0.3, yCanga - 0.5, yCanga, 4.9, 5.0, COR.CORDA);
  }
  return a.criar();
}

/** Roda maciça de tábuas com cubo, girando em torno de x. */
function geometriaRoda(raio, largura) {
  const a = criarAcumuladorCaixas();
  const disco = new THREE.CylinderGeometry(raio, raio, largura, 12);
  disco.rotateZ(Math.PI / 2);
  a.geometria(disco, new THREE.Matrix4(), COR.MADEIRA);
  const cubo = new THREE.CylinderGeometry(raio * 0.22, raio * 0.22, largura * 1.8, 8);
  cubo.rotateZ(Math.PI / 2);
  a.geometria(cubo, new THREE.Matrix4(), COR.MADEIRA_ESCURA);
  const s = raio * 0.08;
  a.caixa(-largura * 0.52, largura * 0.52, -raio * 0.95, raio * 0.95, -s, s, COR.MADEIRA_ESCURA);
  disco.dispose();
  cubo.dispose();
  return a.criar();
}

/** Boi zebu (sem as pernas): tronco, cupim, pescoço, cabeça, chifres e rabo, a frente para +z. */
function geometriaBoi() {
  const a = criarAcumuladorCaixas();
  const m = new THREE.Matrix4();
  const tronco = new THREE.CylinderGeometry(0.4, 0.36, 1.75, 7);
  tronco.rotateX(Math.PI / 2);
  a.geometria(tronco, m.makeTranslation(0, 1.06, 0), COR.PELO);
  tronco.dispose();
  a.caixa(-0.17, 0.17, 1.3, 1.62, 0.42, 0.82, COR.PELO);
  const pescoco = new THREE.BoxGeometry(0.32, 0.42, 0.55);
  m.makeRotationX(0.45).setPosition(0, 1.12, 1.02);
  a.geometria(pescoco, m, COR.PELO);
  pescoco.dispose();
  const cabeca = new THREE.BoxGeometry(0.3, 0.32, 0.58);
  m.makeRotationX(0.7).setPosition(0, 0.98, 1.38);
  a.geometria(cabeca, m, COR.PELO);
  cabeca.dispose();
  const focinho = new THREE.BoxGeometry(0.26, 0.2, 0.16);
  m.makeRotationX(0.7).setPosition(0, 0.75, 1.6);
  a.geometria(focinho, m, COR.FOCINHO);
  focinho.dispose();
  const chifre = new THREE.ConeGeometry(0.05, 0.36, 5);
  for (const lado of [-1, 1]) {
    m.makeRotationZ(-lado * 0.9).setPosition(lado * 0.24, 1.22, 1.24);
    a.geometria(chifre, m, COR.CHIFRE);
    a.caixa(lado * 0.15 - 0.05, lado * 0.15 + 0.05, 1.0, 1.08, 1.12, 1.24, COR.PELO);
  }
  chifre.dispose();
  a.caixa(-0.035, 0.035, 0.55, 1.05, -0.92, -0.86, COR.FOCINHO);
  return a.criar();
}

/** Carrinho de mão (sem a roda): caçamba aberta, varais e pés; quem empurra fica na origem. */
function geometriaCarrinho() {
  const a = criarAcumuladorCaixas();
  const M = COR.MADEIRA;
  const z0 = FRENTE_CARRINHO - 0.3;
  const z1 = FRENTE_CARRINHO + 0.42;
  a.caixa(-0.32, 0.32, 0.36, 0.42, z0, z1, M);
  a.caixa(-0.34, -0.29, 0.42, 0.66, z0, z1, M);
  a.caixa(0.29, 0.34, 0.42, 0.66, z0, z1, M);
  a.caixa(-0.29, 0.29, 0.42, 0.62, z0, z0 + 0.05, M);
  a.caixa(-0.29, 0.29, 0.42, 0.58, z1 - 0.05, z1, M);
  const varal = new THREE.BoxGeometry(0.05, 0.05, 1.62);
  const zFim = FRENTE_CARRINHO + 0.58;
  const inclinacao = Math.atan2(0.72 - RAIO_RODA_CARRINHO, zFim - 0.15);
  const m = new THREE.Matrix4();
  for (const lado of [-1, 1]) {
    m.makeRotationX(inclinacao).setPosition(lado * 0.27, (0.72 + RAIO_RODA_CARRINHO) / 2, (0.15 + zFim) / 2);
    a.geometria(varal, m, COR.MADEIRA_ESCURA);
    a.caixa(lado * 0.27 - 0.03, lado * 0.27 + 0.03, 0, 0.4, z0 + 0.05, z0 + 0.11, COR.MADEIRA_ESCURA);
  }
  varal.dispose();
  return a.criar();
}

/** Meia espessura das tábuas laterais da caçamba. */
const MEIA_TABUA = 0.05;
const TOPO_PISO = 0.92;

/**
 * Caixas sólidas da carroça no referencial dela (eixo das rodas na origem,
 * frente para +z): piso da caçamba, as quatro tábuas e as pilhas que leva.
 * Escreve em `saida` (lista de { x, y, z, hx, hy, hz }) e devolve quantas.
 */
export function caixasCarroca(estado, saida) {
  let n = 0;
  const caixa = (x, y, z, hx, hy, hz) => {
    const c = saida[n++];
    c.x = x;
    c.y = y;
    c.z = z;
    c.hx = hx;
    c.hy = hy;
    c.hz = hz;
  };
  caixa(0, 0.76, 0, 0.92, TOPO_PISO - 0.76, 1.35);
  for (const lado of [-1, 1]) {
    caixa(lado * 0.87, 1.07, 0, MEIA_TABUA, 0.15, 1.35);
    caixa(0, 1.02, lado * 1.31, 0.82, 0.1, 0.04);
  }
  const meiaCarga = ESCALA_CARGA[1] / 2;
  for (let k = 0; k < estado.cargas && k < LUGARES_CARGA.length; k++) {
    const [lx, lz] = LUGARES_CARGA[k];
    caixa(lx, TOPO_PISO + meiaCarga, lz, ESCALA_CARGA[0] / 2, meiaCarga, ESCALA_CARGA[2] / 2);
  }
  return n;
}

/** Total de caixas que `caixasCarroca` pode escrever. */
export const MAX_CAIXAS_CARROCA = 5 + LUGARES_CARGA.length;

function criarInstancias(geo, material, capacidade, sombra = true) {
  const mesh = new THREE.InstancedMesh(geo, material, Math.max(1, capacidade));
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.castShadow = sombra;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Carroças de bois que levam os fardos das olarias aos pátios e os
 * carrinhos de mão que giram dentro de cada olaria. Tudo sai do estado
 * analítico de `layout-cidade.js`: rodas e pernas giram pela distância andada.
 */
export function criarCarrocas(grupo, disposaveis) {
  const { olarias } = layoutCidade();
  const carrocas = olarias.flatMap((o) => o.carrocas);
  const carrinhos = olarias.flatMap((o) => o.carrinhos.map((c) => ({ olaria: o, carrinho: c })));

  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
  const geoCarroca = geometriaCarroca();
  const geoRoda = geometriaRoda(RAIO_RODA, 0.16);
  const geoBoi = geometriaBoi();
  const geoPerna = new THREE.BoxGeometry(0.15, ALTURA_QUADRIL, 0.17).translate(0, -ALTURA_QUADRIL / 2, 0);
  const geoCarga = geometriaPilhaNeutra();
  const geoCarrinho = geometriaCarrinho();
  const geoRodaCarrinho = geometriaRoda(RAIO_RODA_CARRINHO, 0.08);
  const cores = new Float32Array(geoPerna.attributes.position.count * 3).fill(1);
  geoPerna.setAttribute("color", new THREE.BufferAttribute(cores, 3));
  disposaveis.push(material, geoCarroca, geoRoda, geoBoi, geoPerna, geoCarga, geoCarrinho, geoRodaCarrinho);

  const nC = carrocas.length;
  const nK = carrinhos.length;
  const mCarroca = criarInstancias(geoCarroca, material, nC);
  const mRoda = criarInstancias(geoRoda, material, nC * 2);
  const mRodaCarrinho = criarInstancias(geoRodaCarrinho, material, nK);
  const mBoi = criarInstancias(geoBoi, material, nC * 2);
  const mPerna = criarInstancias(geoPerna, material, nC * 8, false);
  const mCarga = criarInstancias(geoCarga, material, nC * LUGARES_CARGA.length + nK);
  const mCarrinho = criarInstancias(geoCarrinho, material, nK);
  const malhas = [mCarroca, mRoda, mBoi, mPerna, mCarga, mCarrinho, mRodaCarrinho];
  malhas.forEach((m, i) => {
    m.name = `cidade-carrocas-${i}`;
    grupo.add(m);
  });

  const cor = new THREE.Color();
  const tonsBoi = carrocas.flatMap((c, i) => [0, 1].map((k) => TONS_BOI[Math.floor(hash(i + 2100, k) * TONS_BOI.length)]));
  tonsBoi.forEach((t, i) => {
    mBoi.setColorAt(i, cor.setRGB(t[0], t[1], t[2]));
    for (let p = 0; p < 4; p++) mPerna.setColorAt(i * 4 + p, cor.setRGB(t[0] * 0.9, t[1] * 0.9, t[2] * 0.9));
  });
  const branco = new THREE.Color(1, 1, 1);
  for (let i = 0; i < mCarga.count; i++) mCarga.setColorAt(i, branco);

  const aux = new THREE.Object3D();
  aux.rotation.order = "YXZ";
  const estado = {};
  const contagem = { roda: 0, carga: 0 };

  /** Escreve a instância `i` de `malha` num ponto local (lx, ly, lz) do veículo em (x, z) com guinada g. */
  function escrever(malha, i, x, z, c, s, g, lx, ly, lz, giroX = 0, sx = 1, sy = 1, sz = 1) {
    aux.position.set(x + lx * c + lz * s, ly, z - lx * s + lz * c);
    aux.rotation.set(giroX, g, 0);
    aux.scale.set(sx, sy, sz);
    aux.updateMatrix();
    malha.setMatrixAt(i, aux.matrix);
  }

  function desenharCarroca(i, carroca, t) {
    const e = estadoCarroca(carroca, t, estado);
    const g = e.guinada;
    const c = Math.cos(g);
    const s = Math.sin(g);
    escrever(mCarroca, i, e.x, e.z, c, s, g, 0, 0, 0);
    const giroRoda = e.andado / RAIO_RODA;
    for (const lado of [-1, 1]) escrever(mRoda, contagem.roda++, e.x, e.z, c, s, g, lado * 1.02, RAIO_RODA, 0, giroRoda);
    for (let k = 0; k < LUGARES_CARGA.length; k++) {
      const [lx, lz] = LUGARES_CARGA[k];
      const j = contagem.carga++;
      if (k < e.cargas) {
        escrever(mCarga, j, e.x, e.z, c, s, g, lx, 0.92 + ESCALA_CARGA[1] / 2, lz, 0, ...ESCALA_CARGA);
        mCarga.setColorAt(j, cor.setRGB(...COR_TIJOLO_QUEIMADO));
      } else {
        escrever(mCarga, j, e.x, e.z, c, s, g, 0, -10, 0, 0, 0, 0, 0);
      }
    }
    const fasePasso = (e.andado / PASSO_BOI) * VOLTA;
    const respiro = e.movendo ? 0 : Math.sin(t * 1.3 + carroca.semente * 9) * 0.03;
    for (let b = 0; b < 2; b++) {
      const lx = (b === 0 ? -1 : 1) * LADO_BOI;
      const lz = CARROCA.bois;
      const iBoi = i * 2 + b;
      const balanco = Math.sin(fasePasso * 2 + b) * 0.025 * e.movendo;
      escrever(mBoi, iBoi, e.x, e.z, c, s, g, lx, 0.02 + Math.abs(balanco), lz, respiro + balanco);
      for (let p = 0; p < 4; p++) {
        const [px, pz, fase] = PERNAS_BOI[p];
        const giro = Math.sin(fasePasso + fase * VOLTA + b * 0.4) * 0.42 * e.movendo;
        escrever(mPerna, iBoi * 4 + p, e.x, e.z, c, s, g, lx + px, ALTURA_QUADRIL + 0.02, lz + pz, giro);
      }
    }
  }

  function desenharCarrinho(i, { olaria, carrinho }, t) {
    const e = estadoCarrinho(olaria, carrinho, t, estado);
    const g = e.guinada;
    const c = Math.cos(g);
    const s = Math.sin(g);
    escrever(mCarrinho, i, e.x, e.z, c, s, g, 0, 0, 0);
    escrever(mRodaCarrinho, i, e.x, e.z, c, s, g, 0, RAIO_RODA_CARRINHO, FRENTE_CARRINHO + 0.58, e.andado / RAIO_RODA_CARRINHO);
    const j = contagem.carga++;
    if (e.carga === CARGA_CARRINHO.NADA) {
      escrever(mCarga, j, e.x, e.z, c, s, g, 0, -10, 0, 0, 0, 0, 0);
    } else {
      escrever(mCarga, j, e.x, e.z, c, s, g, 0, 0.42 + 0.14, FRENTE_CARRINHO + 0.06, 0, 0.56, 0.28, 0.66);
      mCarga.setColorAt(j, cor.setRGB(...COR_CARGA_CARRINHO[e.carga]));
    }
  }

  return {
    animar(t) {
      contagem.roda = 0;
      contagem.carga = 0;
      for (let i = 0; i < nC; i++) desenharCarroca(i, carrocas[i], t);
      for (let i = 0; i < nK; i++) desenharCarrinho(i, carrinhos[i], t);
      for (const m of malhas) m.instanceMatrix.needsUpdate = true;
      if (mCarga.instanceColor) mCarga.instanceColor.needsUpdate = true;
    },
  };
}
