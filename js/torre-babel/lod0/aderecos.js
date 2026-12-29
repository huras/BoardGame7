import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ADERECO, DIMENSOES_ADERECO, ANDAR_BELICHE } from "./layout-interior.js";

const cor = new THREE.Color();

function pintar(geo, hex, variacao = 0, semente = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  for (const nome of Object.keys(g.attributes)) {
    if (nome !== "position" && nome !== "normal") g.deleteAttribute(nome);
  }
  g.computeVertexNormals();
  const total = g.attributes.position.count;
  const cores = new Float32Array(total * 3);
  for (let v = 0; v < total; v += 3) {
    cor.setHex(hex);
    if (variacao > 0) {
      const f = 1 + (aleatorio(semente + v * 0.37) - 0.5) * variacao;
      cor.multiplyScalar(f);
    }
    for (let j = 0; j < 3; j++) {
      cores[(v + j) * 3] = cor.r;
      cores[(v + j) * 3 + 1] = cor.g;
      cores[(v + j) * 3 + 2] = cor.b;
    }
  }
  g.setAttribute("color", new THREE.BufferAttribute(cores, 3));
  return g;
}

function aleatorio(x) {
  const s = Math.sin(x * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function caixa(sx, sy, sz, x, y, z, hex, variacao = 0) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  g.translate(x, y, z);
  return pintar(g, hex, variacao, x * 3.1 + y * 7.7 + z * 1.3);
}

function unir(partes) {
  const g = mergeGeometries(partes);
  for (const p of partes) p.dispose();
  g.computeBoundingSphere();
  return g;
}

const MADEIRA = 0x6b4a2c;
const MADEIRA_ESCURA = 0x4a321e;
const TERRACOTA = 0xa4542c;
const LINHO = 0xd6c6a0;
const SERAPILHEIRA = 0xae9a6c;
const VIME = 0xb48a50;
const BRONZE = 0x7a5a2a;
const FERRO = 0x2a2420;

function criarCaixote() {
  const [l, p, a] = DIMENSOES_ADERECO[ADERECO.CAIXOTE];
  const partes = [caixa(l - 0.06, a - 0.06, p - 0.06, 0, a / 2, 0, MADEIRA, 0.15)];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      partes.push(caixa(0.08, a, 0.08, sx * (l / 2 - 0.04), a / 2, sz * (p / 2 - 0.04), MADEIRA_ESCURA));
    }
  }
  for (const y of [0.04, a - 0.04]) {
    partes.push(caixa(l, 0.08, 0.08, 0, y, p / 2 - 0.04, MADEIRA_ESCURA));
    partes.push(caixa(l, 0.08, 0.08, 0, y, -p / 2 + 0.04, MADEIRA_ESCURA));
  }
  partes.push(caixa(l - 0.1, 0.05, 0.03, 0, a * 0.5, p / 2 + 0.005, MADEIRA_ESCURA));
  return unir(partes);
}

function criarAnfora() {
  const perfilAnfora = [
    [0.001, 0], [0.07, 0.01], [0.12, 0.08], [0.21, 0.28], [0.26, 0.5], [0.25, 0.62],
    [0.2, 0.76], [0.12, 0.88], [0.08, 0.94], [0.085, 1.0], [0.11, 1.04], [0.1, 1.08], [0.001, 1.08],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const partes = [pintar(new THREE.LatheGeometry(perfilAnfora, 10), TERRACOTA, 0.1, 3)];
  for (const lado of [-1, 1]) {
    const alca = new THREE.TorusGeometry(0.1, 0.022, 4, 6, Math.PI);
    alca.rotateY(Math.PI / 2);
    alca.rotateX(-Math.PI / 2 + 0.3);
    alca.translate(lado * 0.13, 0.86, 0);
    partes.push(pintar(alca, TERRACOTA));
  }
  partes.push(caixa(0.36, 0.018, 0.018, 0, 0.62, 0.0, 0x6a3018));
  return unir(partes);
}

function criarSaco() {
  const g = new THREE.SphereGeometry(0.36, 12, 9);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    x *= 1.0 + (y < 0 ? 0.12 : -0.08);
    z *= 0.86 + (y < 0 ? 0.1 : -0.06);
    y = y < 0 ? y * 0.45 : y * 0.85;
    pos.setXYZ(i, x + aleatorio(i) * 0.02, y + 0.2, z);
  }
  const partes = [pintar(g, SERAPILHEIRA, 0.12, 9)];
  const boca = new THREE.CylinderGeometry(0.05, 0.09, 0.14, 7);
  boca.translate(0, 0.55, 0);
  partes.push(pintar(boca, SERAPILHEIRA));
  partes.push(caixa(0.13, 0.03, 0.13, 0, 0.5, 0, 0x5a4a2a));
  return unir(partes);
}

function criarMesa(comprimento, profundidade, altura, ferramentas) {
  const partes = [caixa(comprimento, 0.08, profundidade, 0, altura - 0.04, 0, MADEIRA, 0.12)];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      partes.push(caixa(0.09, altura - 0.08, 0.09, sx * (comprimento / 2 - 0.12), (altura - 0.08) / 2, sz * (profundidade / 2 - 0.1), MADEIRA_ESCURA));
    }
    partes.push(caixa(0.06, 0.06, profundidade - 0.2, sx * (comprimento / 2 - 0.12), 0.22, 0, MADEIRA_ESCURA));
  }
  partes.push(caixa(comprimento - 0.3, 0.06, 0.06, 0, 0.22, 0, MADEIRA_ESCURA));
  if (ferramentas) {
    partes.push(caixa(comprimento - 0.3, 0.04, profundidade - 0.25, 0, 0.3, 0, MADEIRA_ESCURA));
    for (let i = 0; i < 4; i++) {
      partes.push(caixa(0.3, 0.1, 0.15, -0.8 + i * 0.32, 0.37, -0.1 + (i % 2) * 0.12, TERRACOTA, 0.2));
    }
    partes.push(caixa(0.3, 0.1, 0.15, -0.6, altura + 0.05, -0.15, TERRACOTA));
    partes.push(caixa(0.3, 0.1, 0.15, -0.55, altura + 0.15, -0.12, 0x8c4a26));
    partes.push(caixa(0.5, 0.04, 0.3, 0.75, altura + 0.02, -0.12, 0x8a7a5a));
    const cesto = new THREE.CylinderGeometry(0.12, 0.09, 0.14, 8, 1, true);
    cesto.translate(0.05, altura + 0.07, -0.2);
    partes.push(pintar(cesto, VIME));
  }
  return unir(partes);
}

function criarCama() {
  const [l, p] = DIMENSOES_ADERECO[ADERECO.CAMA];
  const partes = [
    caixa(l, 0.12, p, 0, 0.24, 0, MADEIRA),
    caixa(l - 0.1, 0.14, p - 0.1, 0, 0.37, 0, LINHO, 0.08),
    caixa(l - 0.06, 0.05, p * 0.55, 0, 0.465, p * 0.2, 0x7a3426, 0.1),
    caixa(l * 0.62, 0.1, 0.32, 0, 0.49, -p / 2 + 0.25, 0xe8dcc0),
    caixa(l, 0.5, 0.08, 0, 0.25, -p / 2 + 0.04, MADEIRA_ESCURA),
  ];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      partes.push(caixa(0.08, 0.2, 0.08, sx * (l / 2 - 0.05), 0.1, sz * (p / 2 - 0.05), MADEIRA_ESCURA));
    }
  }
  return unir(partes);
}

function criarTijolos() {
  const partes = [];
  const [l, p] = DIMENSOES_ADERECO[ADERECO.TIJOLOS];
  const camadas = 4;
  const espessura = 0.18;
  for (let c = 0; c < camadas; c++) {
    const girado = c % 2 === 1;
    const nx = girado ? 5 : 3;
    const nz = girado ? 2 : 4;
    const sx = l / nx;
    const sz = p / nz;
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        if (c === camadas - 1 && aleatorio(i * 3 + j * 7 + c) < 0.3) continue;
        const hex = aleatorio(i * 11 + j * 5 + c * 3) < 0.5 ? TERRACOTA : 0x8e4626;
        partes.push(caixa(sx - 0.02, espessura - 0.01, sz - 0.02, -l / 2 + (i + 0.5) * sx, espessura / 2 + c * espessura, -p / 2 + (j + 0.5) * sz, hex, 0.18));
      }
    }
  }
  return unir(partes);
}

function criarBanco() {
  const [l, p, a] = DIMENSOES_ADERECO[ADERECO.BANCO];
  return unir([
    caixa(l, 0.06, p, 0, a - 0.03, 0, MADEIRA, 0.1),
    caixa(0.07, a - 0.06, p - 0.06, -l / 2 + 0.18, (a - 0.06) / 2, 0, MADEIRA_ESCURA),
    caixa(0.07, a - 0.06, p - 0.06, l / 2 - 0.18, (a - 0.06) / 2, 0, MADEIRA_ESCURA),
    caixa(l - 0.4, 0.05, 0.05, 0, 0.15, 0, MADEIRA_ESCURA),
  ]);
}

function criarCesto() {
  const pontos = [[0.001, 0], [0.22, 0.01], [0.29, 0.2], [0.31, 0.46], [0.29, 0.46], [0.27, 0.22], [0.2, 0.04], [0.001, 0.04]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const partes = [pintar(new THREE.LatheGeometry(pontos, 12), VIME, 0.2, 5)];
  const aro = new THREE.TorusGeometry(0.3, 0.025, 4, 14);
  aro.rotateX(Math.PI / 2);
  aro.translate(0, 0.46, 0);
  partes.push(pintar(aro, 0x8a6a3a));
  for (let i = 0; i < 5; i++) {
    const pao = new THREE.DodecahedronGeometry(0.09, 0);
    pao.scale(1, 0.6, 1);
    pao.translate(Math.cos(i * 1.3) * 0.12, 0.4, Math.sin(i * 1.3) * 0.12);
    partes.push(pintar(pao, 0xc89a5a));
  }
  return unir(partes);
}

function criarEscadaMao() {
  const altura = DIMENSOES_ADERECO[ADERECO.ESCADA_MAO][2];
  const partes = [];
  for (const lado of [-1, 1]) partes.push(caixa(0.07, altura, 0.07, lado * 0.24, altura / 2, 0, MADEIRA));
  for (let y = 0.35; y < altura - 0.1; y += 0.36) partes.push(caixa(0.5, 0.05, 0.05, 0, y, 0, MADEIRA_ESCURA));
  const g = unir(partes);
  g.rotateX(-0.24);
  g.translate(0, 0, 0.45);
  return g;
}

function criarEntulho() {
  const partes = [];
  for (let i = 0; i < 26; i++) {
    const a = aleatorio(i * 3.1) * Math.PI * 2;
    const r = Math.sqrt(aleatorio(i * 5.7)) * 0.75;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r * 0.75;
    const alturaMonte = (1 - r / 0.8) * 0.5;
    const tamanho = 0.14 + aleatorio(i * 7.3) * 0.2;
    const pedra = i % 3 === 0 ? new THREE.BoxGeometry(tamanho * 1.6, tamanho * 0.7, tamanho) : new THREE.DodecahedronGeometry(tamanho, 0);
    pedra.rotateY(aleatorio(i * 2.2) * 3);
    pedra.rotateX(aleatorio(i * 9.1) * 0.6);
    pedra.translate(x, alturaMonte + tamanho * 0.4, z);
    partes.push(pintar(pedra, i % 4 === 0 ? TERRACOTA : 0xb89870, 0.25, i));
  }
  const monte = new THREE.SphereGeometry(0.9, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  monte.scale(1, 0.42, 0.78);
  partes.push(pintar(monte, 0x9c8260, 0.15, 2));
  return unir(partes);
}

const CARMESIM = 0x7a1a16;
const OURO = 0xb88a2a;
const COURO = 0x5a3820;

/** Beliche da caserna: duas camas iguais à comum, a de cima `ANDAR_BELICHE` acima, com quatro esteios. */
function criarBeliche() {
  const [l, p, a] = DIMENSOES_ADERECO[ADERECO.BELICHE];
  const partes = [];
  for (const dy of [0, ANDAR_BELICHE]) {
    partes.push(
      caixa(l, 0.12, p, 0, 0.24 + dy, 0, MADEIRA),
      caixa(l - 0.1, 0.14, p - 0.1, 0, 0.37 + dy, 0, LINHO, 0.08),
      caixa(l - 0.06, 0.05, p * 0.55, 0, 0.465 + dy, p * 0.2, 0x5a2a22, 0.1),
      caixa(l * 0.62, 0.1, 0.32, 0, 0.49 + dy, -p / 2 + 0.25, 0xe8dcc0),
    );
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      partes.push(caixa(0.08, a, 0.08, sx * (l / 2 - 0.05), a / 2, sz * (p / 2 - 0.05), MADEIRA_ESCURA));
    }
    partes.push(caixa(0.05, 0.05, p - 0.1, sx * (l / 2 - 0.05), a - 0.15, 0, MADEIRA_ESCURA));
  }
  return unir(partes);
}

/** Armaria encostada na parede: cavalete das lanças e ganchos dos escudos (lanças e escudos são itens pegáveis). */
function criarSuporteLancas() {
  const [l, p] = DIMENSOES_ADERECO[ADERECO.SUPORTE_LANCAS];
  const partes = [
    caixa(l, 0.12, p, 0, 0.06, 0, MADEIRA_ESCURA),
    caixa(l, 0.08, 0.1, 0, 1.55, p / 2 - 0.12, MADEIRA),
    caixa(l, 0.1, 0.1, 0, 2.15, -p / 2 + 0.08, MADEIRA),
  ];
  for (const sx of [-1, 1]) {
    partes.push(caixa(0.1, 2.2, 0.1, sx * (l / 2 - 0.06), 1.1, -p / 2 + 0.08, MADEIRA_ESCURA));
    partes.push(caixa(0.08, 1.55, 0.08, sx * (l / 2 - 0.06), 0.78, p / 2 - 0.12, MADEIRA_ESCURA));
  }
  for (const x of [-0.55, 0.55]) {
    partes.push(caixa(0.05, 0.05, 0.12, x, 1.5, -p / 2 + 0.12, BRONZE));
  }
  return unir(partes);
}

/** Estandarte da Guarda: haste com travessa e pano carmesim com o sol de ouro, encostado na parede (-z). */
function criarEstandarte() {
  const [l, , a] = DIMENSOES_ADERECO[ADERECO.ESTANDARTE];
  const partes = [
    caixa(0.08, a, 0.08, 0, a / 2, -0.04, MADEIRA_ESCURA),
    caixa(l, 0.07, 0.07, 0, a - 0.35, -0.02, MADEIRA_ESCURA),
    caixa(l - 0.12, 2.3, 0.03, 0, a - 1.55, 0.03, CARMESIM, 0.06),
    caixa(l - 0.12, 0.12, 0.035, 0, a - 2.65, 0.035, OURO),
  ];
  const sol = new THREE.CylinderGeometry(0.28, 0.28, 0.02, 12);
  sol.rotateX(Math.PI / 2);
  sol.translate(0, a - 1.4, 0.055);
  partes.push(pintar(sol, OURO));
  for (let i = 0; i < 8; i++) {
    const raio = caixa(0.05, 0.2, 0.015, 0, 0.42, 0, OURO);
    raio.rotateZ((i / 8) * Math.PI * 2);
    raio.translate(0, a - 1.4, 0.06);
    partes.push(raio);
  }
  const pomo = new THREE.ConeGeometry(0.07, 0.25, 6);
  pomo.translate(0, a + 0.12, -0.04);
  partes.push(pintar(pomo, BRONZE));
  return unir(partes);
}

/** Mesa do comandante: tampo largo com o mapa da torre em couro, tabuinhas e um peso de bronze. */
function criarMesaMapa() {
  const [l, p, a] = DIMENSOES_ADERECO[ADERECO.MESA_MAPA];
  const partes = [criarMesa(l, p, a, false)];
  partes.push(caixa(l * 0.6, 0.012, p * 0.62, 0, a + 0.006, 0, 0xc8aa78, 0.05));
  for (let anel = 1; anel <= 3; anel++) {
    const r = 0.1 + anel * 0.09;
    const contorno = new THREE.TorusGeometry(r, 0.008, 3, 16);
    contorno.rotateX(Math.PI / 2);
    contorno.translate(0, a + 0.014, 0);
    partes.push(pintar(contorno, 0x6a3a1a));
  }
  for (let i = 0; i < 4; i++) {
    partes.push(caixa(0.17, 0.035, 0.23, -l / 2 + 0.35 + i * 0.22, a + 0.018, p / 2 - 0.25, TERRACOTA, 0.2));
  }
  partes.push(caixa(0.1, 0.08, 0.1, 0.35, a + 0.05, -0.12, BRONZE));
  return unir(partes);
}

/** Arandela de parede: tigela de bronze com a origem no centro da chama, encostada em -z. */
function criarArandela() {
  const partes = [];
  partes.push(caixa(0.22, 0.42, 0.05, 0, -0.12, -0.3, BRONZE));
  partes.push(caixa(0.06, 0.06, 0.3, 0, -0.16, -0.15, BRONZE));
  const tigela = new THREE.LatheGeometry(
    [[0.001, -0.14], [0.08, -0.12], [0.13, -0.04], [0.14, 0.0], [0.12, 0.0], [0.11, -0.03], [0.001, -0.06]].map(([x, y]) => new THREE.Vector2(x, y)),
    10,
  );
  partes.push(pintar(tigela, BRONZE));
  return unir(partes);
}

/** Lamparina suspensa: tigela + aro, com a corrente feita à parte (escalada em y). */
function criarLamparinaSuspensa() {
  const partes = [];
  const tigela = new THREE.LatheGeometry(
    [[0.001, -0.16], [0.12, -0.13], [0.2, -0.04], [0.21, 0.0], [0.18, 0.0], [0.17, -0.03], [0.001, -0.07]].map(([x, y]) => new THREE.Vector2(x, y)),
    12,
  );
  partes.push(pintar(tigela, BRONZE));
  const raioBorda = 0.19;
  const alturaEncontro = 0.41;
  const comprimento = Math.hypot(raioBorda, alturaEncontro);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const haste = new THREE.CylinderGeometry(0.008, 0.008, comprimento, 3);
    haste.translate(0, comprimento / 2, 0);
    haste.rotateZ(Math.atan2(raioBorda, alturaEncontro));
    haste.translate(raioBorda, 0, 0);
    haste.rotateY(a);
    partes.push(pintar(haste, FERRO));
  }
  return unir(partes);
}

/** Corrente de 1 m (base em y = 0), escalada em y por instância até o teto. */
function criarCorrente() {
  const g = new THREE.CylinderGeometry(0.014, 0.014, 1, 4);
  g.translate(0, 0.5, 0);
  return unir([pintar(g, FERRO)]);
}

function criarBraseiro() {
  const partes = [];
  const bacia = new THREE.LatheGeometry(
    [[0.001, -0.2], [0.2, -0.18], [0.34, -0.06], [0.38, 0.02], [0.34, 0.02], [0.31, -0.04], [0.001, -0.08]].map(([x, y]) => new THREE.Vector2(x, y)),
    14,
  );
  partes.push(pintar(bacia, BRONZE));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const perna = new THREE.BoxGeometry(0.05, 0.9, 0.05);
    perna.translate(0, -0.45 - 0.15, 0);
    perna.rotateZ(0.18);
    perna.rotateY(a);
    perna.translate(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12);
    partes.push(pintar(perna, FERRO));
  }
  const brasas = new THREE.CylinderGeometry(0.3, 0.3, 0.05, 12);
  brasas.translate(0, -0.03, 0);
  partes.push(pintar(brasas, 0x3a1608));
  return unir(partes);
}

/** Geometrias por tipo de adereço (índices de ADERECO) e das luminárias. */
export function criarGeometriasAderecos() {
  const porTipo = [];
  porTipo[ADERECO.CAIXOTE] = criarCaixote();
  porTipo[ADERECO.ANFORA] = criarAnfora();
  porTipo[ADERECO.SACO] = criarSaco();
  porTipo[ADERECO.MESA] = criarMesa(DIMENSOES_ADERECO[ADERECO.MESA][0], DIMENSOES_ADERECO[ADERECO.MESA][1], DIMENSOES_ADERECO[ADERECO.MESA][2], false);
  porTipo[ADERECO.BANCADA] = criarMesa(DIMENSOES_ADERECO[ADERECO.BANCADA][0], DIMENSOES_ADERECO[ADERECO.BANCADA][1], DIMENSOES_ADERECO[ADERECO.BANCADA][2], true);
  porTipo[ADERECO.CAMA] = criarCama();
  porTipo[ADERECO.TIJOLOS] = criarTijolos();
  porTipo[ADERECO.BANCO] = criarBanco();
  porTipo[ADERECO.CESTO] = criarCesto();
  porTipo[ADERECO.ESCADA_MAO] = criarEscadaMao();
  porTipo[ADERECO.ENTULHO] = criarEntulho();
  porTipo[ADERECO.BELICHE] = criarBeliche();
  porTipo[ADERECO.SUPORTE_LANCAS] = criarSuporteLancas();
  porTipo[ADERECO.ESTANDARTE] = criarEstandarte();
  porTipo[ADERECO.MESA_MAPA] = criarMesaMapa();
  return {
    porTipo,
    arandela: criarArandela(),
    lamparina: criarLamparinaSuspensa(),
    corrente: criarCorrente(),
    braseiro: criarBraseiro(),
  };
}

/** Chama em cone torcido, animada no vertex shader por instância. */
export function criarMaterialChama(uTempo) {
  return new THREE.ShaderMaterial({
    uniforms: { uTempo },
    vertexShader: /* glsl */ `
      attribute float aSemente;
      varying float vAltura;
      uniform float uTempo;
      void main() {
        vec3 p = position;
        float t = uTempo * 7.0 + aSemente * 40.0;
        float altura = clamp(p.y / 0.42, 0.0, 1.0);
        p.x += sin(t + altura * 5.0) * 0.04 * altura;
        p.z += cos(t * 1.3 + altura * 4.0) * 0.035 * altura;
        p.y *= 0.85 + 0.25 * sin(t * 1.7) * sin(t * 0.37 + 1.0);
        vAltura = altura;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAltura;
      void main() {
        vec3 base = vec3(1.0, 0.62, 0.22) * 3.2;
        vec3 ponta = vec3(1.0, 0.3, 0.05) * 1.6;
        gl_FragColor = vec4(mix(base, ponta, vAltura), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Halo aditivo em billboard ao redor das chamas (sem custo de luz real). */
export function criarMaterialHalo(uTempo) {
  return new THREE.ShaderMaterial({
    uniforms: { uTempo },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aSemente;
      varying vec2 vUv;
      varying float vBrilho;
      uniform float uTempo;
      void main() {
        vec4 centro = viewMatrix * modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float escala = length(instanceMatrix[0].xyz);
        float t = uTempo * 9.0 + aSemente * 50.0;
        vBrilho = 0.85 + 0.1 * sin(t) + 0.06 * sin(t * 2.3);
        vUv = position.xy;
        centro.xy += position.xy * escala;
        centro.z += 0.4;
        gl_Position = projectionMatrix * centro;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying float vBrilho;
      void main() {
        float d = length(vUv);
        float a = exp(-d * d * 7.0) * 0.6 + exp(-d * d * 40.0) * 0.5;
        gl_FragColor = vec4(vec3(1.0, 0.55, 0.2) * a * vBrilho, 1.0);
      }
    `,
  });
}
