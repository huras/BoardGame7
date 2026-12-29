import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { projetarDegraus } from "../../escalada/metrica-escada.js";

/**
 * Kit modular da fábrica. As peças são funções paramétricas que despejam geometria num lote
 * estático (juntado por material no fim: poucas draw calls) e, quando bloqueiam passagem,
 * empurram caixas de colisão limpas numa lista.
 *
 * Colisão: `{ centro: [x, y, z], medidas: [sx, sy, sz], quat?: THREE.Quaternion }`.
 */

const EIXO_Y = new THREE.Vector3(0, 1, 0);
const ATRIBUTOS = ["position", "normal", "uv"];

/**
 * UV projetado pelo mundo na face dominante de cada vértice: a textura tem a mesma escala em
 * qualquer peça e não estica em caixas compridas.
 */
function uvMundo(geo, metros) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) {
    const nx = Math.abs(nor.getX(i));
    const ny = Math.abs(nor.getY(i));
    const nz = Math.abs(nor.getZ(i));
    let u;
    let v;
    if (ny >= nx && ny >= nz) {
      u = pos.getX(i);
      v = pos.getZ(i);
    } else if (nx >= nz) {
      u = pos.getZ(i);
      v = pos.getY(i);
    } else {
      u = pos.getX(i);
      v = pos.getY(i);
    }
    uv.setXY(i, u / metros, v / metros);
  }
  uv.needsUpdate = true;
}

/** Deixa a geometria com o mesmo formato das outras do lote (indexada, só posição/normal/uv). */
function normalizar(geo) {
  for (const nome of Object.keys(geo.attributes)) if (!ATRIBUTOS.includes(nome)) geo.deleteAttribute(nome);
  if (!geo.index) {
    const indices = new Uint32Array(geo.attributes.position.count);
    for (let i = 0; i < indices.length; i += 1) indices[i] = i;
    geo.setIndex(new THREE.BufferAttribute(indices, 1));
  }
  if (!geo.attributes.uv) geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
  geo.morphAttributes = {};
  geo.clearGroups();
  return geo;
}

/**
 * Lote estático: acumula geometria por material e junta tudo em `finalizar`.
 * @param {string} nome
 */
export function criarLote(nome) {
  /** @type {Map<THREE.Material, THREE.BufferGeometry[]>} */
  const listas = new Map();
  const matriz = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const escala = new THREE.Vector3(1, 1, 1);
  const euler = new THREE.Euler();
  const dir = new THREE.Vector3();

  /**
   * @param {THREE.BufferGeometry} geo geometria nova (o lote passa a ser dono dela)
   * @param {THREE.Material} material
   * @param {number[]} [posicao]
   * @param {number[] | THREE.Quaternion} [giro] Euler [x, y, z] ou quaternion
   */
  function adicionar(geo, material, posicao = [0, 0, 0], giro = null) {
    if (giro instanceof THREE.Quaternion) quat.copy(giro);
    else if (giro) quat.setFromEuler(euler.set(giro[0], giro[1], giro[2]));
    else quat.identity();
    matriz.compose(pos.fromArray(posicao), quat, escala);
    geo.applyMatrix4(matriz);
    if (!listas.has(material)) listas.set(material, []);
    listas.get(material).push(normalizar(geo));
    return geo;
  }

  /** Caixa pelo centro e medidas, com giro em Y opcional. */
  function caixa(material, x, y, z, sx, sy, sz, giroY = 0) {
    return adicionar(new THREE.BoxGeometry(sx, sy, sz), material, [x, y, z], giroY ? [0, giroY, 0] : null);
  }

  /** Cilindro em pé (ou deitado em X/Z) pelo centro. */
  function cilindro(material, x, y, z, raio, altura, { lados = 14, eixo = "y", raioTopo = raio, abertoNasPontas = false } = {}) {
    const giro = eixo === "x" ? [0, 0, Math.PI / 2] : eixo === "z" ? [Math.PI / 2, 0, 0] : null;
    return adicionar(new THREE.CylinderGeometry(raioTopo, raio, altura, lados, 1, abertoNasPontas), material, [x, y, z], giro);
  }

  /** Barra de seção retangular ligando dois pontos (diagonais, corrimãos, cabos retos). */
  function barra(material, a, b, largura, espessura = largura) {
    dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const comprimento = dir.length();
    if (comprimento < 1e-4) return null;
    quat.setFromUnitVectors(EIXO_Y, dir.divideScalar(comprimento));
    return adicionar(
      new THREE.BoxGeometry(largura, comprimento, espessura),
      material,
      [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
      quat.clone(),
    );
  }

  /** Tubo redondo ligando dois pontos. */
  function tubo(material, a, b, raio, lados = 10) {
    dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const comprimento = dir.length();
    if (comprimento < 1e-4) return null;
    quat.setFromUnitVectors(EIXO_Y, dir.divideScalar(comprimento));
    return adicionar(
      new THREE.CylinderGeometry(raio, raio, comprimento, lados, 1, true),
      material,
      [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
      quat.clone(),
    );
  }

  /**
   * Junta cada material numa malha e pendura em `pai`.
   * @returns {THREE.BufferGeometry[]} geometrias para liberar
   */
  function finalizar(pai, { sombra = true, receber = true } = {}) {
    const geradas = [];
    for (const [material, geos] of listas) {
      if (material.userData.metrosUv) for (const g of geos) uvMundo(g, material.userData.metrosUv);
      const junta = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      junta.computeBoundingSphere();
      const malha = new THREE.Mesh(junta, material);
      malha.name = `${nome}:${material.name || material.type}`;
      malha.castShadow = sombra && !material.transparent;
      malha.receiveShadow = receber;
      malha.matrixAutoUpdate = false;
      malha.updateMatrix();
      pai.add(malha);
      geradas.push(junta);
    }
    listas.clear();
    return geradas;
  }

  return { adicionar, caixa, cilindro, barra, tubo, finalizar };
}

/** Colisão de caixa pelo centro e medidas (giro em Y opcional). */
export function colisaoCaixa(colisoes, x, y, z, sx, sy, sz, giroY = 0) {
  const c = { centro: [x, y, z], medidas: [sx, sy, sz] };
  if (giroY) c.quat = new THREE.Quaternion().setFromAxisAngle(EIXO_Y, giroY);
  colisoes.push(c);
}

/* ======================= estrutura ======================= */

/** Pilar em I com sapata de concreto, chapa de base, parafusos e saia amarela de proteção. */
export function pilarI(l, m, x, z, altura, giroY = 0) {
  const c = Math.cos(giroY);
  const s = Math.sin(giroY);
  const local = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
  l.caixa(m.concreto, x, 0.12, z, 0.8, 0.24, 0.8, giroY);
  l.caixa(m.aco, x, 0.255, z, 0.6, 0.03, 0.6, giroY);
  for (const [dx, dz] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) {
    const [px, pz] = local(dx, dz);
    l.cilindro(m.acoClaro, px, 0.29, pz, 0.022, 0.05, { lados: 6 });
  }
  const h = altura - 0.27;
  const y = 0.27 + h / 2;
  for (const lado of [-1, 1]) {
    const [px, pz] = local(0, lado * 0.16);
    l.caixa(m.aco, px, y, pz, 0.34, h, 0.025, giroY);
  }
  l.caixa(m.aco, x, y, z, 0.02, h, 0.3, giroY);
  l.caixa(m.amarelo, x, 0.27 + 0.7, z, 0.4, 1.4, 0.38, giroY);
  for (let k = 0; k < 4; k += 1) l.caixa(m.listras, x, 0.4 + k * 0.32, z, 0.405, 0.12, 0.385, giroY);
}

/**
 * Treliça plana entre dois pontos no mesmo nível (banzo de baixo em `y`), com montantes e diagonais.
 */
export function trelica(l, m, a, b, y, altura = 1.4, passo = 2) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const comprimento = Math.hypot(dx, dz);
  const n = Math.max(1, Math.round(comprimento / passo));
  const ponto = (t, h) => [a[0] + dx * t, y + h, a[1] + dz * t];
  l.barra(m.aco, ponto(0, 0), ponto(1, 0), 0.16, 0.12);
  l.barra(m.aco, ponto(0, altura), ponto(1, altura), 0.16, 0.12);
  for (let i = 0; i <= n; i += 1) {
    l.barra(m.aco, ponto(i / n, 0), ponto(i / n, altura), 0.08, 0.08);
    if (i < n) {
      const [h0, h1] = i % 2 ? [0, altura] : [altura, 0];
      l.barra(m.aco, ponto(i / n, h0), ponto((i + 1) / n, h1), 0.07, 0.07);
    }
  }
}

/**
 * Passarela de grade com vigas de borda, guarda-corpo amarelo nos lados pedidos e colunas.
 * @param {{ x0: number, x1: number, z0: number, z1: number, y: number,
 *   guarda?: { norte?: boolean, sul?: boolean, leste?: boolean, oeste?: boolean }, apoios?: boolean }} p
 */
export function passarela(l, m, col, { x0, x1, z0, z1, y, guarda = {}, apoios = true }) {
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const sx = x1 - x0;
  const sz = z1 - z0;
  l.caixa(m.grade, cx, y - 0.025, cz, sx, 0.05, sz);
  colisaoCaixa(col, cx, y - 0.1, cz, sx, 0.2, sz);
  // Vigas de borda (perfil U) por baixo.
  l.caixa(m.aco, cx, y - 0.13, z0 + 0.05, sx, 0.2, 0.1);
  l.caixa(m.aco, cx, y - 0.13, z1 - 0.05, sx, 0.2, 0.1);
  l.caixa(m.aco, x0 + 0.05, y - 0.13, cz, 0.1, 0.2, sz);
  l.caixa(m.aco, x1 - 0.05, y - 0.13, cz, 0.1, 0.2, sz);
  const travessas = Math.max(1, Math.round(sx / 1.5));
  for (let i = 1; i < travessas; i += 1) l.caixa(m.aco, x0 + (sx * i) / travessas, y - 0.1, cz, 0.06, 0.12, sz);
  if (apoios) {
    const colunasX = Math.max(1, Math.round(sx / 6));
    for (let i = 0; i <= colunasX; i += 1) {
      const px = THREE.MathUtils.lerp(x0 + 0.15, x1 - 0.15, i / colunasX);
      for (const pz of [z0 + 0.15, z1 - 0.15]) {
        l.caixa(m.aco, px, (y - 0.23) / 2, pz, 0.16, y - 0.23, 0.16);
        colisaoCaixa(col, px, (y - 0.23) / 2, pz, 0.16, y - 0.23, 0.16);
      }
    }
  }
  const lados = [
    guarda.norte && [[x0, z0], [x1, z0]],
    guarda.sul && [[x0, z1], [x1, z1]],
    guarda.oeste && [[x0, z0], [x0, z1]],
    guarda.leste && [[x1, z0], [x1, z1]],
  ].filter(Boolean);
  for (const [a, b] of lados) guardaCorpo(l, m, col, a, b, y);
}

/** Guarda-corpo entre dois pontos do piso em `y`: montantes, corrimão, travessa e rodapé. */
export function guardaCorpo(l, m, col, a, b, y, altura = 1.1) {
  const comprimento = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.round(comprimento / 1.5));
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const px = THREE.MathUtils.lerp(a[0], b[0], t);
    const pz = THREE.MathUtils.lerp(a[1], b[1], t);
    l.caixa(m.amarelo, px, y + altura / 2, pz, 0.05, altura, 0.05);
  }
  l.tubo(m.amarelo, [a[0], y + altura, a[1]], [b[0], y + altura, b[1]], 0.03);
  l.tubo(m.amarelo, [a[0], y + altura * 0.5, a[1]], [b[0], y + altura * 0.5, b[1]], 0.02);
  l.barra(m.amarelo, [a[0], y + 0.06, a[1]], [b[0], y + 0.06, b[1]], 0.012, 0.12);
  const cx = (a[0] + b[0]) / 2;
  const cz = (a[1] + b[1]) / 2;
  const giro = Math.atan2(b[0] - a[0], b[1] - a[1]);
  colisaoCaixa(col, cx, y + altura / 2, cz, 0.08, altura, comprimento, giro);
}

const DIRECOES = { "+z": [0, 1], "-z": [0, -1], "+x": [1, 0], "-x": [-1, 0] };

/**
 * Escada de degraus de grade subindo de `(x, z)` (pé da escada, centro) na direção pedida.
 * A colisão é uma rampa lisa no nariz dos degraus (sem tropeço); os degraus são só visuais.
 * @param {{ x: number, z: number, largura: number, altura: number, comprimento: number,
 *   direcao: "+z" | "-z" | "+x" | "-x", base?: number, corrimao?: boolean }} p
 */
export function escada(l, m, col, { x, z, largura, altura, comprimento, direcao, base = 0, corrimao = true }) {
  const [fx, fz] = DIRECOES[direcao];
  const lx = -fz;
  const lz = fx;
  const giroY = Math.atan2(fx, fz);
  const degraus = Math.max(2, Math.round(altura / 0.2));
  const passo = comprimento / degraus;
  const subida = altura / degraus;
  const inclinacao = Math.atan2(altura, comprimento);
  const inclinada = Math.hypot(comprimento, altura);
  // Guinada para a direção da escada e arfagem da inclinação (sem rolar a caixa de lado).
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-inclinacao, giroY, 0, "YXZ"));
  for (let i = 0; i < degraus; i += 1) {
    const d = passo * (i + 0.5);
    l.caixa(m.grade, x + fx * d, base + subida * (i + 1) - 0.02, z + fz * d, largura, 0.04, passo + 0.02, giroY);
    l.caixa(m.amarelo, x + fx * (passo * (i + 1) - 0.02), base + subida * (i + 1) - 0.02, z + fz * (passo * (i + 1) - 0.02), largura, 0.045, 0.04, giroY);
  }
  for (const lado of [-0.5, 0.5]) {
    const ox = lx * largura * lado;
    const oz = lz * largura * lado;
    l.barra(m.aco, [x + ox, base, z + oz], [x + ox + fx * comprimento, base + altura, z + oz + fz * comprimento], 0.06, 0.22);
    if (corrimao) {
      const a = [x + ox, base + 1, z + oz];
      const b = [x + ox + fx * comprimento, base + altura + 1, z + oz + fz * comprimento];
      l.tubo(m.amarelo, a, b, 0.03);
      for (let t = 0; t <= 1.001; t += 0.25) {
        const px = x + ox + fx * comprimento * t;
        const pz = z + oz + fz * comprimento * t;
        const py = base + altura * t;
        l.caixa(m.amarelo, px, py + 0.5, pz, 0.05, 1, 0.05);
      }
      const meio = [x + ox + (fx * comprimento) / 2, base + altura / 2 + 0.55, z + oz + (fz * comprimento) / 2];
      col.push({ centro: meio, medidas: [0.08, 1.1, inclinada], quat: q.clone() });
    }
  }
  // Rampa de colisão: a face de cima passa pelos narizes dos degraus.
  const espessura = 0.3;
  const meio = [
    x + (fx * comprimento) / 2 + Math.sin(inclinacao) * (espessura / 2) * fx,
    base + altura / 2 - Math.cos(inclinacao) * (espessura / 2),
    z + (fz * comprimento) / 2 + Math.sin(inclinacao) * (espessura / 2) * fz,
  ];
  col.push({ centro: meio, medidas: [largura, espessura, inclinada + 0.1], quat: q });
}

/**
 * Escada de marinheiro escalável: montantes que passam 1,05 m do piso de cima (onde a mão segura
 * para sair), degraus na métrica da animação (`projetarDegraus`) e gaiola de proteção. `(x, z)` é o
 * centro do plano dos degraus; `direcao`, o lado de quem sobe. `ponte`: grade do plano dos degraus
 * até a borda do piso de cima, atrás da escada.
 *
 * Colisão: uma placa fina no plano dos degraus (ninguém atravessa a escada nem cai pelo vão da
 * guarda lá em cima); a gaiola não colide, quem sobe passa por dentro dela.
 * @param {{ id: string, x: number, z: number, chao?: number, topo: number,
 *   direcao: "+z" | "-z" | "+x" | "-x", largura?: number, ponte?: number, gaiola?: boolean }} p
 * @returns {import("../../escalada/metrica-escada.js").DescritorEscada}
 */
export function escadaMarinheiro(l, m, col, { id, x, z, chao = 0, topo, direcao, largura = 0.8, ponte = 0, gaiola = true }) {
  const [nx, nz] = DIRECOES[direcao];
  const lx = nz;
  const lz = -nx;
  const giroY = Math.atan2(nx, nz);
  const degraus = projetarDegraus({ chao, topo });
  const alturaMontante = topo + 1.05;
  const meia = largura / 2;
  const lateral = (s, y, frente = 0) => [x + lx * s + nx * frente, y, z + lz * s + nz * frente];

  for (const s of [-meia, meia]) {
    l.barra(m.amarelo, lateral(s, chao), lateral(s, alturaMontante), 0.06, 0.05);
    // Pescoço de ganso: o montante dobra para o piso de cima e desce até ele.
    l.barra(m.amarelo, lateral(s, alturaMontante), lateral(s, alturaMontante, -(ponte + 0.3)), 0.05, 0.05);
    l.barra(m.amarelo, lateral(s, alturaMontante, -(ponte + 0.3)), lateral(s, topo, -(ponte + 0.3)), 0.05, 0.05);
  }
  for (let k = 0; k < degraus.quantidade; k += 1) {
    const y = degraus.primeiro + k * degraus.passo;
    l.tubo(m.amarelo, lateral(-meia, y), lateral(meia, y), 0.018, 8);
  }

  if (gaiola && topo - chao > 3) {
    // Aros em U: laterais retas e meia-volta bem atrás das costas de quem sobe.
    const fundo = 0.4;
    // O arco do toro (plano XY, 0 a π) vai para o plano horizontal, bojo para o lado de quem sobe.
    const base = new THREE.Matrix4().makeBasis(new THREE.Vector3(lx, 0, lz), new THREE.Vector3(nx, 0, nz), new THREE.Vector3(0, -1, 0));
    const giroAro = new THREE.Quaternion().setFromRotationMatrix(base);
    const aros = [];
    for (let y = chao + 2.4; y <= alturaMontante + 1e-3; y += 0.9) aros.push(y);
    for (const y of aros) {
      for (const s of [-meia, meia]) l.barra(m.amarelo, lateral(s, y), lateral(s, y, fundo), 0.05, 0.012);
      l.adicionar(new THREE.TorusGeometry(meia, 0.012, 5, 14, Math.PI), m.amarelo, lateral(0, y, fundo), giroAro);
    }
    if (aros.length > 1) {
      for (const t of [0.2, 0.5, 0.8].map((f) => f * Math.PI)) {
        const s = meia * Math.cos(t);
        const frente = fundo + meia * Math.sin(t);
        l.barra(m.amarelo, lateral(s, aros[0], frente), lateral(s, aros[aros.length - 1], frente), 0.05, 0.012);
      }
    }
  }

  if (ponte > 0) {
    const [px, , pz] = lateral(0, topo, -ponte / 2);
    l.caixa(m.grade, px, topo - 0.03, pz, largura, 0.06, ponte, giroY);
    colisaoCaixa(col, px, topo - 0.1, pz, largura, 0.2, ponte, giroY);
  }
  colisaoCaixa(col, x, (chao + alturaMontante) / 2, z, largura + 0.1, alturaMontante - chao, 0.08, giroY);

  return {
    id,
    base: { x, y: chao, z },
    normal: { x: nx, z: nz },
    largura,
    chao,
    topo,
    ...degraus,
    saidaTopo: true,
  };
}

/** Cerca de proteção (montantes amarelos + tela) entre dois pontos. */
export function cerca(l, m, col, a, b, altura = 2.2) {
  const comprimento = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.round(comprimento / 2));
  const giro = Math.atan2(b[0] - a[0], b[1] - a[1]);
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const px = THREE.MathUtils.lerp(a[0], b[0], t);
    const pz = THREE.MathUtils.lerp(a[1], b[1], t);
    l.caixa(m.amarelo, px, altura / 2, pz, 0.08, altura, 0.08);
    l.caixa(m.aco, px, 0.02, pz, 0.2, 0.04, 0.2);
  }
  const cx = (a[0] + b[0]) / 2;
  const cz = (a[1] + b[1]) / 2;
  l.caixa(m.grade, cx, altura / 2 + 0.1, cz, 0.02, altura - 0.4, comprimento, giro);
  l.barra(m.amarelo, [a[0], altura - 0.05, a[1]], [b[0], altura - 0.05, b[1]], 0.05, 0.05);
  l.barra(m.amarelo, [a[0], 0.15, a[1]], [b[0], 0.15, b[1]], 0.04, 0.04);
  colisaoCaixa(col, cx, altura / 2, cz, 0.1, altura, comprimento, giro);
}

/* ======================= adereços ======================= */

/** Contêiner de 20 pés com cantoneiras, travas da porta e colisão. */
export function conteiner(l, m, col, x, z, giroY, material, base = 0) {
  const [cx, cy, cz] = [6.06, 2.59, 2.44];
  const y = base + cy / 2;
  l.caixa(material, x, y, z, cx - 0.1, cy - 0.1, cz - 0.06, giroY);
  const c = Math.cos(giroY);
  const s = Math.sin(giroY);
  for (const ex of [-1, 1]) {
    for (const ez of [-1, 1]) {
      const dx = ex * (cx / 2 - 0.08);
      const dz = ez * (cz / 2 - 0.08);
      l.caixa(m.aco, x + dx * c + dz * s, y, z - dx * s + dz * c, 0.16, cy, 0.16, giroY);
    }
    const dx = ex * (cx / 2 - 0.08);
    l.caixa(m.aco, x + dx * c, base + cy - 0.08, z - dx * s, 0.16, 0.16, cz, giroY);
    l.caixa(m.aco, x + dx * c, base + 0.08, z - dx * s, 0.16, 0.16, cz, giroY);
  }
  // Travas verticais na porta (lado +X local).
  for (const dz of [-0.75, -0.35, 0.35, 0.75]) {
    const dx = cx / 2 + 0.02;
    l.cilindro(m.acoClaro, x + dx * c + dz * s, y, z - dx * s + dz * c, 0.025, cy - 0.3, { lados: 6 });
  }
  colisaoCaixa(col, x, y, z, cx, cy, cz, giroY);
}

/** Palete com pilha de caixas de papelão envoltas (sem colisão própria: quem chama decide). */
export function palete(l, m, x, z, giroY = 0, base = 0) {
  l.caixa(m.madeira, x, base + 0.07, z, 1.2, 0.14, 1, giroY);
  l.caixa(m.concreto, x, base + 0.6, z, 1.1, 0.9, 0.95, giroY);
}

/** Tubulação por pontos, com flanges nas emendas. */
export function tubulacao(l, m, pontos, raio, material) {
  for (let i = 0; i < pontos.length - 1; i += 1) l.tubo(material, pontos[i], pontos[i + 1], raio, 12);
  for (const p of pontos) l.adicionar(new THREE.SphereGeometry(raio * 1.05, 10, 8), material, p);
  for (let i = 0; i < pontos.length - 1; i += 1) {
    const a = pontos[i];
    const b = pontos[i + 1];
    const comprimento = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const passos = Math.floor(comprimento / 3);
    for (let k = 1; k <= passos; k += 1) {
      const t = k / (passos + 1);
      const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      const d = [(b[0] - a[0]) / comprimento, (b[1] - a[1]) / comprimento, (b[2] - a[2]) / comprimento];
      l.tubo(m.aco, [p[0] - d[0] * 0.03, p[1] - d[1] * 0.03, p[2] - d[2] * 0.03], [p[0] + d[0] * 0.03, p[1] + d[1] * 0.03, p[2] + d[2] * 0.03], raio * 1.35, 12);
    }
  }
}

/** Eletrocalha com cabos, pendurada por tirantes até `topo`. */
export function eletrocalha(l, m, a, b, y, topo) {
  l.barra(m.acoClaro, [a[0], y, a[1]], [b[0], y, b[1]], 0.4, 0.06);
  for (const lado of [-0.19, 0.19]) {
    const nx = -(b[1] - a[1]);
    const nz = b[0] - a[0];
    const n = Math.hypot(nx, nz);
    const ox = (nx / n) * lado;
    const oz = (nz / n) * lado;
    l.barra(m.acoClaro, [a[0] + ox, y + 0.06, a[1] + oz], [b[0] + ox, y + 0.06, b[1] + oz], 0.02, 0.12);
  }
  l.barra(m.cabo, [a[0], y + 0.07, a[1]], [b[0], y + 0.07, b[1]], 0.3, 0.08);
  const comprimento = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.round(comprimento / 3));
  for (let i = 0; i <= n; i += 1) {
    const px = THREE.MathUtils.lerp(a[0], b[0], i / n);
    const pz = THREE.MathUtils.lerp(a[1], b[1], i / n);
    l.barra(m.aco, [px, y, pz], [px, topo, pz], 0.025, 0.025);
  }
}

/** Moldura de portão com batentes listrados e caixa da porta de enrolar (meio aberta). */
export function portao(l, m, x, z, largura, altura, eixo = "x", abertura = 0.75) {
  const ao = eixo === "x" ? [1, 0] : [0, 1];
  const giro = eixo === "x" ? 0 : Math.PI / 2;
  for (const lado of [-1, 1]) {
    const px = x + ao[0] * lado * (largura / 2 + 0.15);
    const pz = z + ao[1] * lado * (largura / 2 + 0.15);
    l.caixa(m.listras, px, altura / 2, pz, 0.3, altura, 0.5, giro);
  }
  l.caixa(m.aco, x, altura + 0.35, z, largura + 0.8, 0.7, 0.7, giro);
  const descida = altura * (1 - abertura);
  if (descida > 0.05) {
    l.caixa(m.paredeMetal, x, altura - descida / 2, z, largura, descida, 0.08, giro);
    l.caixa(m.listras, x, altura - descida + 0.06, z, largura, 0.12, 0.1, giro);
  }
}

/** Estante porta-paletes (longarinas laranja) com carga e colisão. */
export function estante(l, m, col, x, z, comprimento, giroY = 0, niveis = 3) {
  const c = Math.cos(giroY);
  const s = Math.sin(giroY);
  const profundidade = 1.1;
  const altura = niveis * 1.5 + 0.4;
  const vaos = Math.max(1, Math.round(comprimento / 2.7));
  for (let i = 0; i <= vaos; i += 1) {
    const dx = -comprimento / 2 + (comprimento * i) / vaos;
    for (const dz of [-profundidade / 2, profundidade / 2]) {
      l.caixa(m.marinho, x + dx * c + dz * s, altura / 2, z - dx * s + dz * c, 0.09, altura, 0.09, giroY);
    }
  }
  for (let n = 0; n < niveis; n += 1) {
    const y = 0.25 + n * 1.5;
    for (const dz of [-profundidade / 2, profundidade / 2]) {
      l.caixa(m.laranja, x + dz * s, y, z + dz * c, comprimento, 0.12, 0.06, giroY);
    }
    for (let i = 0; i < vaos; i += 1) {
      const dx = -comprimento / 2 + (comprimento * (i + 0.5)) / vaos;
      if ((i + n) % 3 === 2) continue;
      palete(l, m, x + dx * c, z - dx * s, giroY, y + 0.06);
    }
  }
  colisaoCaixa(col, x, altura / 2, z, comprimento + 0.1, altura, profundidade + 0.1, giroY);
}

/**
 * Painel/console com tela. A carcaça fica no lote; a tela (material emissivo do chamador) e o
 * colisor do corpo são instalações quebráveis: a tela racha, o corpo fura e entra em curto.
 * @param {ReturnType<typeof import("../../destrutiveis/instalacoes/campo-instalacoes.js").criarCampoInstalacoes>} instalacoes
 */
export function painelControle(l, m, instalacoes, x, z, giroY, materialTela) {
  const c = Math.cos(giroY);
  const s = Math.sin(giroY);
  l.caixa(m.grafite, x, 0.45, z, 1.6, 0.9, 0.8, giroY);
  l.adicionar(new THREE.BoxGeometry(1.6, 0.06, 0.6), m.aco, [x - 0.1 * s, 0.95, z - 0.1 * c], [-0.35, giroY, 0]);
  l.caixa(m.grafite, x + 0.3 * s, 1.35, z + 0.3 * c, 1.5, 0.75, 0.08, giroY);
  const frente = [-s, 0, -c];
  const tela = instalacoes.adicionar({
    tipo: "tela",
    lente: { posicao: [x + 0.25 * s, 1.35, z + 0.25 * c], giro: [0, giroY, 0], medidas: [1.36, 0.62, 0.02] },
    material: materialTela,
    frente,
  });
  instalacoes.adicionar({
    tipo: "console",
    colisor: { posicao: [x, 0.55, z], giro: [0, giroY, 0], medidas: [1.6, 1.1, 0.8] },
    frente,
    tela,
  });
}
