import * as THREE from "three";
import { criarRuido, criarSorteio, misturar, suave } from "../../../menus/comum/ruido.js";
import { CANION, MARGENS, MOEDAS, PONTE, alturaTerreno, avancoParede, bordaEm, pesoTrilha } from "../layout/layout-ponte.js";

const ruido = criarRuido(771);

/** Colunas em X, mais densas perto da ponte. */
function colunasX() {
  const xs = [0];
  let x = 0;
  while (x < CANION.extensao) {
    x += misturar(0.8, 9, suave(24, 160, x));
    xs.push(x);
  }
  return [...xs.slice(1).reverse().map((v) => -v), ...xs];
}

/** Distâncias a partir da beirada, mais densas perto dela. */
function linhasDentro(fundo) {
  const ds = [0];
  let d = 0;
  while (d < fundo) {
    d += misturar(0.8, 10, suave(50, 140, d));
    ds.push(d);
  }
  return ds;
}

function linhasFundo() {
  const ys = [0];
  let y = 0;
  while (y > CANION.fundo) {
    y -= misturar(0.9, 8, suave(0, 90, -y));
    ys.push(y);
  }
  return ys;
}

function malhaDeGrade(nx, ny, ponto, inverter) {
  const pos = new Float32Array(nx * ny * 3);
  const p = [0, 0, 0];
  for (let j = 0; j < ny; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      ponto(i, j, p);
      pos.set(p, (j * nx + i) * 3);
    }
  }
  const idx = new Uint32Array((nx - 1) * (ny - 1) * 6);
  let k = 0;
  for (let j = 0; j < ny - 1; j += 1) {
    for (let i = 0; i < nx - 1; i += 1) {
      const a = j * nx + i;
      const b = a + 1;
      const c = a + nx;
      const d = c + 1;
      if (inverter) idx.set([a, c, b, b, c, d], k);
      else idx.set([a, b, c, b, d, c], k);
      k += 6;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  return geo;
}

/** Topo de uma margem, acompanhando a beirada. */
function geometriaTopo(lado, xs) {
  const ds = linhasDentro(220);
  /* Com i crescendo em X e j em +Z, a ordem a, c, b aponta para cima. */
  const geo = malhaDeGrade(xs.length, ds.length, (i, j, p) => {
    const x = xs[i];
    const z = bordaEm(x, lado) + lado * ds[j];
    p[0] = x;
    p[1] = alturaTerreno(x, z);
    p[2] = z;
  }, lado > 0);
  const pos = geo.attributes.position;
  const trilha = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    trilha[i] = Math.abs(x) < 40 && Math.abs(z) < 80 ? pesoTrilha(x, z) : 0;
  }
  geo.setAttribute("aTrilha", new THREE.BufferAttribute(trilha, 1));
  return geo;
}

/** Parede do cânion descendo da beirada até o fundo. */
function geometriaParede(lado, xs) {
  const ys = linhasFundo();
  const geo = malhaDeGrade(xs.length, ys.length, (i, j, p) => {
    const x = xs[i];
    const borda = bordaEm(x, lado);
    const topo = alturaTerreno(x, borda);
    const y = j === 0 ? topo : Math.min(topo - 0.3, ys[j] + topo * (1 - suave(0, 8, -ys[j])));
    p[0] = x;
    p[1] = y;
    p[2] = borda - lado * avancoParede(x, ys[j], lado);
  }, lado < 0);
  const pos = geo.attributes.position;
  const cor = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    /* Recuos da parede ficam mais escuros. */
    const a = avancoParede(x, y, lado);
    const media = (avancoParede(x - 3, y, lado) + avancoParede(x + 3, y, lado) + avancoParede(x, y - 3, lado) + avancoParede(x, Math.min(0, y + 3), lado)) / 4;
    const ao = THREE.MathUtils.clamp(0.85 + (a - media) * 0.35, 0.45, 1.1) * misturar(1, 0.7, suave(0, 80, -y));
    cor.fill(ao, i * 3, i * 3 + 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(cor, 3));
  return geo;
}

/** Colisão do topo caminhável e do começo da parede. */
function colisaoMargem(m) {
  const passo = 0.8;
  const x0 = m.x[0] - 6;
  const x1 = m.x[1] + 6;
  const nx = Math.ceil((x1 - x0) / passo) + 1;
  const ds = [];
  for (let d = 0; d <= m.fundo + 6; d += passo) ds.push(d);
  const parede = [-1.5, -4, -8, -14, -22];
  const linhas = [...parede.slice().reverse().map((y) => ({ y })), ...ds.map((d) => ({ d }))];
  const geo = malhaDeGrade(nx, linhas.length, (i, j, p) => {
    const x = x0 + i * passo;
    const borda = bordaEm(x, m.lado);
    const l = linhas[j];
    p[0] = x;
    if (l.y !== undefined) {
      p[1] = l.y;
      p[2] = borda - m.lado * avancoParede(x, l.y, m.lado);
    } else {
      p[2] = borda + m.lado * l.d;
      p[1] = alturaTerreno(x, p[2]);
    }
  }, m.lado > 0);
  const r = { vertices: geo.attributes.position.array, indices: geo.index.array };
  return r;
}

/** Pedra irregular para espalhar pelas margens. */
export function geometriaPedra(semente, detalhe = 2) {
  const geo = new THREE.IcosahedronGeometry(1, detalhe);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const n = ruido.fbm(v.x * 1.3 + semente, v.z * 1.3 + v.y * 0.7, 3);
    v.multiplyScalar(1 + n * 0.45);
    v.y *= 0.7;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.deleteAttribute("uv");
  geo.deleteAttribute("normal");
  const unida = soldar(geo);
  geo.dispose();
  unida.computeVertexNormals();
  const cor = new Float32Array(unida.attributes.position.count * 3).fill(1);
  unida.setAttribute("color", new THREE.BufferAttribute(cor, 3));
  return unida;
}

function soldar(geo) {
  const pos = geo.attributes.position;
  const mapa = new Map();
  const novos = [];
  const idx = [];
  for (let i = 0; i < pos.count; i += 1) {
    const chave = `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
    if (!mapa.has(chave)) {
      mapa.set(chave, novos.length / 3);
      novos.push(pos.getX(i), pos.getY(i), pos.getZ(i));
    }
    idx.push(mapa.get(chave));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(novos, 3));
  g.setIndex(idx);
  return g;
}

/** Paredões distantes que fecham o horizonte do cânion. */
function geometriaHorizonte() {
  const lados = 160;
  const faixas = 8;
  const geo = malhaDeGrade(lados + 1, faixas + 1, (i, j, p) => {
    const a = (i / lados) * Math.PI * 2;
    const t = j / faixas;
    const r = 420 + ruido(Math.cos(a) * 3, Math.sin(a) * 3) * 60;
    const pico = 30 + ruido.cristas(Math.cos(a) * 4 + 9, Math.sin(a) * 4, 4) * 90;
    p[0] = Math.cos(a) * (r + t * 30);
    p[1] = misturar(pico, -140, t);
    p[2] = Math.sin(a) * (r + t * 30);
  }, true);
  geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(0.8), 3));
  return geo;
}

/** Pilares de rocha soltos dentro do cânion, longe da ponte. */
function geometriaPilar(semente, altura, raio) {
  const lados = 18;
  const faixas = 24;
  const geo = malhaDeGrade(lados + 1, faixas + 1, (i, j, p) => {
    const a = ((i % lados) / lados) * Math.PI * 2;
    const t = j / faixas;
    const y = -altura * t;
    const n = ruido.fbm(Math.cos(a) * 1.5 + semente, y * 0.05 + Math.sin(a) * 1.5, 3);
    const r = raio * (0.55 + t * 0.7) * (1 + n * 0.5) * (j === 0 ? 0.2 : 1);
    p[0] = Math.cos(a) * r;
    p[1] = y;
    p[2] = Math.sin(a) * r;
  }, false);
  geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(0.85), 3));
  return geo;
}

/**
 * Cânion: topos caminháveis, paredes em camadas, pedras e paredões ao longe.
 * @returns {{ grupo: THREE.Group, colisores: object[], liberar: () => void }}
 */
export function criarCanion({ grupo, fisica, m }) {
  const raiz = new THREE.Group();
  raiz.name = "ponte-selva:canion";
  grupo.add(raiz);
  const disposaveis = [];
  const colisores = [];
  const malha = (geo, mat, nome, { sombra = false } = {}) => {
    const o = new THREE.Mesh(geo, mat);
    o.name = nome;
    o.receiveShadow = true;
    o.castShadow = sombra;
    o.matrixAutoUpdate = false;
    raiz.add(o);
    disposaveis.push(geo);
    return o;
  };

  const xs = colunasX();
  for (const margem of Object.values(MARGENS)) {
    malha(geometriaTopo(margem.lado, xs), m.chao, `topo-${margem.id}`);
    malha(geometriaParede(margem.lado, xs), m.rocha, `parede-${margem.id}`);
    const c = colisaoMargem(margem);
    colisores.push(fisica.adicionarTrimesh(c.vertices, c.indices));
    /* Limites invisíveis da área caminhável. */
    const [xa, xb] = margem.x;
    const zFundo = margem.lado * (CANION.vao + margem.fundo);
    const zBorda = margem.lado * (CANION.vao - 6);
    const zMeio = (zFundo + zBorda) / 2;
    const meioZ = Math.abs(zFundo - zBorda) / 2;
    colisores.push(fisica.adicionarCaixa({ x: xa - 1, y: 10, z: zMeio }, { x: 1, y: 20, z: meioZ }));
    colisores.push(fisica.adicionarCaixa({ x: xb + 1, y: 10, z: zMeio }, { x: 1, y: 20, z: meioZ }));
    colisores.push(fisica.adicionarCaixa({ x: 0, y: 10, z: zFundo + margem.lado }, { x: xb + 2, y: 20, z: 1 }));
  }

  const horizonte = malha(geometriaHorizonte(), m.rocha, "horizonte");
  horizonte.frustumCulled = false;

  const s = criarSorteio(19);
  for (let i = 0; i < 8; i += 1) {
    const lado = i % 2 ? 1 : -1;
    const x = lado * (70 + i * 22 + s() * 10);
    const margem = s() < 0.5 ? 1 : -1;
    const z = bordaEm(x, margem) - margem * (6 + s() * 6);
    const topo = -10 - s() * 25;
    const pilar = malha(geometriaPilar(i * 3.1, topo - CANION.fundo, 5 + s() * 4), m.rocha, "pilar");
    pilar.position.set(x, topo, z);
    pilar.updateMatrix();
  }

  /* Pedras nas margens, fora das trilhas. */
  const pedras = [geometriaPedra(1), geometriaPedra(7), geometriaPedra(13)];
  disposaveis.push(...pedras);
  const listas = pedras.map(() => []);
  const mat = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const esc = new THREE.Vector3();
  for (const margem of Object.values(MARGENS)) {
    for (let i = 0; i < 70; i += 1) {
      const x = misturar(margem.x[0] - 4, margem.x[1] + 4, s());
      const z = bordaEm(x, margem.lado) + margem.lado * (0.8 + s() * margem.fundo);
      if (pesoTrilha(x, z) > 0.05 || Math.hypot(x, z - (margem.lado > 0 ? PONTE.z0 : PONTE.z1)) < 5) continue;
      if (MOEDAS.some((c) => Math.hypot(c.posicao[0] - x, c.posicao[2] - z) < 2.5)) continue;
      const t = 0.2 + s() ** 2.5 * 1.3;
      p.set(x, alturaTerreno(x, z) - t * 0.15, z);
      q.setFromEuler(e.set(s() * 0.4, s() * 6.28, s() * 0.4));
      esc.set(t * (0.8 + s() * 0.5), t * (0.6 + s() * 0.4), t * (0.8 + s() * 0.5));
      listas[i % 3].push(mat.compose(p, q, esc).clone());
      if (t > 0.9) colisores.push(fisica.adicionarCaixa({ x, y: p.y + t * 0.2, z }, { x: t * 0.7, y: t * 0.45, z: t * 0.7 }));
    }
  }
  listas.forEach((lista, i) => {
    const inst = new THREE.InstancedMesh(pedras[i], m.rocha, lista.length);
    lista.forEach((mm, k) => inst.setMatrixAt(k, mm));
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.name = "pedras";
    inst.computeBoundingSphere();
    raiz.add(inst);
    disposaveis.push(inst);
  });

  return {
    grupo: raiz,
    colisores,
    liberar() {
      for (const c of colisores) fisica.removerColisor(c);
      for (const d of disposaveis) d.dispose();
      raiz.removeFromParent();
    },
  };
}
