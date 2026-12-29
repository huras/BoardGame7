import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { criarSorteio } from "../../../manequim-lowpoly/geometria.js";
import { caixaDoApoio, giroHex } from "./blockout-caverna.js";
import { APOIOS, LIGACOES, PLATAFORMAS, medidasCupula, salaPorId } from "./layout-caverna.js";
import { criarRuido3D } from "./ruido-caverna.js";

/**
 * Visual de rocha da caverna, separado da colisão: a casca de cada sala e os blocos só incham para
 * FORA da caixa de colisão (o que se vê nunca invade o espaço jogável), o topo de tudo em que se pisa
 * é plano e as colunas de basalto usam o mesmo prisma do colisor.
 */

const CASCA = {
  /** Lado aproximado de cada quadrado da subdivisão (m). */
  passo: 1.1,
  /** Raio do arredondamento dos cantos (a direção do deslocamento gira nele). */
  canto: 2.2,
  base: 0.25,
  amplitude: 1.9,
  frequencia: 0.16,
  /** O teto sobe mais (cúpula irregular). */
  amplitudeTeto: 2.8,
  /** Em volta do vão de um tubo o deslocamento some (a gola da escotilha cobre a emenda). */
  fadeFuro: 2.4,
};

const BLOCO = { passo: 0.7, amplitude: 0.32, frequencia: 0.55, fadeTopo: 0.7, recuo: 0.45 };

const ATRIBUTOS = ["position", "normal", "calor"];

/** Quanto o brilho das trincas acende a uma altura `y` da sala (1 rente à lava). */
export function calorEm(sala, y) {
  if (sala.lava === undefined) return Math.max(0, 0.3 - (y - sala.piso) * 0.08);
  return Math.min(1, Math.max(0, Math.exp(-(y - sala.lava) / 1.7)));
}

/** Atributo `calor` por vértice (o material de rocha exige) a partir da altura na sala. */
export function preencherCalor(geo, sala, extra = 0) {
  const pos = geo.attributes.position;
  const calor = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i += 1) calor[i] = Math.min(1, calorEm(sala, pos.getY(i)) + extra);
  geo.setAttribute("calor", new THREE.BufferAttribute(calor, 1));
  return geo;
}

function limparAtributos(geo) {
  for (const nome of Object.keys(geo.attributes)) if (!ATRIBUTOS.includes(nome)) geo.deleteAttribute(nome);
  return geo;
}

/** Inverte o sentido dos triângulos (a casca é vista por dentro). */
function inverter(geo) {
  const idx = geo.index.array;
  for (let i = 0; i < idx.length; i += 3) {
    const t = idx[i + 1];
    idx[i + 1] = idx[i + 2];
    idx[i + 2] = t;
  }
  geo.index.needsUpdate = true;
}

/**
 * Lote de rocha: junta por material, mantém `calor` e devolve uma malha por material.
 */
export function criarLoteRocha(nome) {
  const listas = new Map();
  return {
    adicionar(geo, material) {
      limparAtributos(geo);
      if (!geo.index) geo = mergeVertices(geo);
      if (!listas.has(material)) listas.set(material, []);
      listas.get(material).push(geo);
    },
    /** @returns {THREE.BufferGeometry[]} */
    finalizar(pai, { sombra = true } = {}) {
      const geradas = [];
      for (const [material, geos] of listas) {
        const junta = mergeGeometries(geos.map((g) => (g.index ? g : mergeVertices(g))), false);
        for (const g of geos) g.dispose();
        junta.computeBoundingSphere();
        const malha = new THREE.Mesh(junta, material);
        malha.name = `${nome}:${material.name || "rocha"}`;
        malha.castShadow = sombra;
        malha.receiveShadow = true;
        malha.matrixAutoUpdate = false;
        malha.updateMatrix();
        pai.add(malha);
        geradas.push(junta);
      }
      listas.clear();
      return geradas;
    },
  };
}

/** Cruza o segmento com a reta u = limite, no plano do vão. */
function cruzarU(a, b, u) {
  const t = (u - a[0]) / (b[0] - a[0] || 1e-12);
  return [u, a[1] + (b[1] - a[1]) * t];
}

/** Cruza o segmento com a reta v = limite, no plano do vão. */
function cruzarV(a, b, v) {
  const t = (v - a[1]) / (b[1] - a[1] || 1e-12);
  return [a[0] + (b[0] - a[0]) * t, v];
}

/** Recorta o polígono convexo pelo semiplano. */
function recortarSemiplano(poligono, dentro, cruzar) {
  if (poligono.length < 3) return [];
  const saida = [];
  for (let i = 0; i < poligono.length; i += 1) {
    const a = poligono[i];
    const b = poligono[(i + 1) % poligono.length];
    const aDentro = dentro(a);
    const bDentro = dentro(b);
    if (aDentro && bDentro) saida.push(b);
    else if (aDentro && !bDentro) saida.push(cruzar(a, b));
    else if (!aDentro && bDentro) {
      saida.push(cruzar(a, b));
      saida.push(b);
    }
  }
  return saida;
}

/**
 * Tira do polígono o retângulo do vão e devolve os pedaços que ficam na parede.
 * O centroide sozinho deixava a fileira do piso e a ombreira invadindo a porta.
 */
function foraDoVao(poligono, u0, u1, v0, v1) {
  const semiplanos = [
    [(p) => p[0] >= u0, (a, b) => cruzarU(a, b, u0), (p) => p[0] < u0],
    [(p) => p[0] <= u1, (a, b) => cruzarU(a, b, u1), (p) => p[0] > u1],
    [(p) => p[1] >= v0, (a, b) => cruzarV(a, b, v0), (p) => p[1] < v0],
    [(p) => p[1] <= v1, (a, b) => cruzarV(a, b, v1), (p) => p[1] > v1],
  ];
  let dentro = [poligono];
  const fora = [];
  for (const [noVao, cruzar, foraDaqui] of semiplanos) {
    const proximos = [];
    for (const pedaco of dentro) {
      const lado = recortarSemiplano(pedaco, foraDaqui, cruzar);
      const miolo = recortarSemiplano(pedaco, noVao, cruzar);
      if (lado.length >= 3) fora.push(lado);
      if (miolo.length >= 3) proximos.push(miolo);
    }
    dentro = proximos;
  }
  return fora;
}

function areaPoligono(poligono) {
  let soma = 0;
  for (let i = 0; i < poligono.length; i += 1) {
    const a = poligono[i];
    const b = poligono[(i + 1) % poligono.length];
    soma += a[0] * b[1] - b[0] * a[1];
  }
  return soma / 2;
}

/**
 * Casca de uma sala de rocha: caixa subdividida sem o fundo, com o vão de cada tubo recortado,
 * deslocada para fora por fbm (arredondada nos cantos, sem fresta entre faces) e vista por dentro.
 */
function cascaSala(sala, ruido) {
  const [x0, x1] = sala.x;
  const [z0, z1] = sala.z;
  const y0 = sala.piso - (sala.lava === undefined ? 0.4 : 0);
  const y1 = sala.teto;
  const sx = x1 - x0;
  const sy = y1 - y0;
  const sz = z1 - z0;
  const seg = (l) => Math.max(2, Math.ceil(l / CASCA.passo));
  let geo = new THREE.BoxGeometry(sx, sy, sz, seg(sx), seg(sy), seg(sz));
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

  const furos = LIGACOES.filter((l) => l.a === sala.id || l.b === sala.id);
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const idx = geo.index.array;
  const saida = [];
  const ponto = (i) => [pos.getX(i), pos.getY(i), pos.getZ(i)];
  const emitirTriangulo = (a, b, c) => {
    saida.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };
  const emitirPoligono = (poligono, paraMundo, sentido) => {
    if (poligono.length < 3 || Math.abs(areaPoligono(poligono)) < 1e-8) return;
    const giro = areaPoligono(poligono) * sentido < 0 ? [...poligono].reverse() : poligono;
    const origem = paraMundo(giro[0]);
    for (let i = 1; i < giro.length - 1; i += 1) emitirTriangulo(origem, paraMundo(giro[i]), paraMundo(giro[i + 1]));
  };

  // Recorte: sai o fundo (piso ou lava cobrem). No vão, o triângulo é cortado na borda:
  // o que está na parede fica, o que entrava na porta sai.
  for (let t = 0; t < idx.length; t += 3) {
    const [ia, ib, ic] = [idx[t], idx[t + 1], idx[t + 2]];
    if (nor.getY(ia) < -0.5) continue;
    const a = ponto(ia);
    const b = ponto(ib);
    const c = ponto(ic);
    if (sala.cupula && nor.getY(ia) > 0.5) {
      const { cx, cz, raio } = medidasCupula(sala);
      const mx = (a[0] + b[0] + c[0]) / 3;
      const mz = (a[2] + b[2] + c[2]) / 3;
      // Fica o colar de teto fora da cúpula: sem ele o vão entre a mola e a parede abre para o vazio.
      if (Math.hypot(mx - cx, mz - cz) < raio - 0.35) continue;
    }
    const nx = nor.getX(ia);
    const nz = nor.getZ(ia);
    const faces = furos.filter((l) => {
      if (l.eixo === "x") return Math.abs(nx) > 0.5 && Math.abs(a[0] - l.plano) < 0.01 && Math.abs(b[0] - l.plano) < 0.01 && Math.abs(c[0] - l.plano) < 0.01;
      return Math.abs(nz) > 0.5 && Math.abs(a[2] - l.plano) < 0.01 && Math.abs(b[2] - l.plano) < 0.01 && Math.abs(c[2] - l.plano) < 0.01;
    });
    if (!faces.length) {
      emitirTriangulo(a, b, c);
      continue;
    }
    const l0 = faces[0];
    const uDe = (p) => (l0.eixo === "x" ? p[2] : p[0]);
    const paraMundo = ([u, v]) => (l0.eixo === "x" ? [l0.plano, v, u] : [u, v, l0.plano]);
    let pedacos = [[a, b, c].map((p) => [uDe(p), p[1]])];
    const sentido = Math.sign(areaPoligono(pedacos[0])) || 1;
    for (const l of faces) {
      const proximos = [];
      for (const pedaco of pedacos) proximos.push(...foraDoVao(pedaco, l.faixa[0], l.faixa[1], l.piso, l.teto));
      pedacos = proximos;
    }
    for (const pedaco of pedacos) emitirPoligono(pedaco, paraMundo, sentido);
  }
  geo.dispose();
  geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(saida, 3));
  geo = mergeVertices(geo, 1e-4);

  // Distância (no plano) até a borda do vão mais perto, para o deslocamento sumir rente a ele.
  const distanciaFuro = (x, y, z) => {
    let menor = Infinity;
    for (const l of furos) {
      const w = l.eixo === "x" ? x : z;
      if (Math.abs(w - l.plano) > 0.01) continue;
      const u = l.eixo === "x" ? z : x;
      const du = Math.max(0, l.faixa[0] - u, u - l.faixa[1]);
      const dv = Math.max(0, l.piso - y, y - l.teto);
      menor = Math.min(menor, Math.hypot(du, dv));
    }
    return menor;
  };

  const r = CASCA.canto;
  const p = geo.attributes.position;
  const dir = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    dir.set(
      x - THREE.MathUtils.clamp(x, x0 + r, x1 - r),
      Math.max(0, y - (y1 - r)),
      z - THREE.MathUtils.clamp(z, z0 + r, z1 - r),
    );
    if (dir.lengthSq() < 1e-8) continue;
    dir.normalize();
    const f = CASCA.frequencia;
    const n = ruido.fbm(x * f, y * f * 1.4, z * f, 5);
    const amplitude = THREE.MathUtils.lerp(CASCA.amplitude, CASCA.amplitudeTeto, Math.max(0, dir.y));
    let d = CASCA.base + amplitude * n * n * 1.6;
    const df = distanciaFuro(x, y, z);
    if (df < CASCA.fadeFuro) d *= THREE.MathUtils.smoothstep(df, 0, CASCA.fadeFuro);
    p.setXYZ(i, x + dir.x * d, y + dir.y * d, z + dir.z * d);
  }
  inverter(geo);
  geo.computeVertexNormals();
  return preencherCalor(geo, sala);
}

/**
 * Bloco de rocha pela caixa de colisão: os lados e o fundo incham para fora com ruído, o topo
 * fica plano (pisável) e o inchaço cresce do topo para baixo.
 */
function blocoRocha(caixa, sala, ruido) {
  const sx = caixa.x[1] - caixa.x[0];
  const sy = caixa.topo - caixa.base;
  const sz = caixa.z[1] - caixa.z[0];
  const seg = (l) => Math.max(1, Math.ceil(l / BLOCO.passo));
  let geo = new THREE.BoxGeometry(sx, sy, sz, seg(sx), seg(sy), seg(sz));
  geo.translate((caixa.x[0] + caixa.x[1]) / 2, (caixa.base + caixa.topo) / 2, (caixa.z[0] + caixa.z[1]) / 2);
  geo.deleteAttribute("uv");
  geo.deleteAttribute("normal");
  geo = mergeVertices(geo, 1e-4);
  const p = geo.attributes.position;
  const rx = Math.min(BLOCO.recuo, sx / 2);
  const rz = Math.min(BLOCO.recuo, sz / 2);
  const dir = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const abaixoDoTopo = caixa.topo - y;
    if (abaixoDoTopo < 1e-4) continue;
    dir.set(
      x - THREE.MathUtils.clamp(x, caixa.x[0] + rx, caixa.x[1] - rx),
      Math.min(0, y - (caixa.base + 0.3)),
      z - THREE.MathUtils.clamp(z, caixa.z[0] + rz, caixa.z[1] - rz),
    );
    if (dir.lengthSq() < 1e-8) continue;
    dir.normalize();
    const f = BLOCO.frequencia;
    const d = (0.04 + BLOCO.amplitude * ruido.fbm(x * f + 17, y * f, z * f - 9, 3)) * THREE.MathUtils.smoothstep(abaixoDoTopo, 0, BLOCO.fadeTopo);
    p.setXYZ(i, x + dir.x * d, y + dir.y * d, z + dir.z * d);
  }
  geo.computeVertexNormals();
  return preencherCalor(geo, sala);
}

/** Coluna de basalto: prisma de 6 lados com faces chapadas (mesma geometria do colisor). */
export function colunaHex(raio, altura, giro, segmentos = 1) {
  const geo = new THREE.CylinderGeometry(raio, raio, altura, 6, segmentos);
  geo.rotateY(giro);
  geo.translate(0, altura / 2, 0);
  const solta = geo.toNonIndexed();
  geo.dispose();
  solta.deleteAttribute("uv");
  solta.computeVertexNormals();
  return solta;
}

/** Estalactites: cone de 6 lados torto, base no topo (y = 0) e ponta para baixo. */
function geometriaEstalactite() {
  const geo = new THREE.ConeGeometry(0.5, 1, 6, 3);
  geo.rotateX(Math.PI);
  geo.translate(0, -0.5, 0);
  const p = geo.attributes.position;
  const sorteio = criarSorteio(77);
  for (let i = 0; i < p.count; i += 1) {
    const k = 1 + (sorteio() - 0.5) * 0.35;
    p.setXYZ(i, p.getX(i) * k + Math.sin(p.getY(i) * 3) * 0.06, p.getY(i), p.getZ(i) * k);
  }
  geo.deleteAttribute("uv");
  const solta = geo.toNonIndexed();
  geo.dispose();
  solta.computeVertexNormals();
  solta.setAttribute("calor", new THREE.BufferAttribute(new Float32Array(solta.attributes.position.count), 1));
  return solta;
}

/** Pedregulho: icosaedro amassado pelo ruído. */
function geometriaPedregulho(ruido) {
  let geo = new THREE.IcosahedronGeometry(1, 1);
  geo.deleteAttribute("uv");
  geo.deleteAttribute("normal");
  geo = mergeVertices(geo);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const k = 0.75 + ruido.fbm(x * 1.3 + 4, y * 1.3, z * 1.3, 3) * 0.6;
    p.setXYZ(i, x * k, y * k * 0.7, z * k);
  }
  geo.computeVertexNormals();
  geo.setAttribute("calor", new THREE.BufferAttribute(new Float32Array(p.count).fill(0.15), 1));
  return geo;
}

/** Altura mais alta em que a jogadora pode estar numa sala (estalactites ficam acima). */
function alturaDeJogo(sala) {
  let topo = sala.lava === undefined ? sala.piso : sala.lava;
  for (const a of APOIOS) if (a.sala === sala.id && a.forma !== "hex") topo = Math.max(topo, a.topo);
  for (const a of APOIOS) if (a.sala === sala.id && a.forma === "hex" && a.topo < sala.teto) topo = Math.max(topo, a.topo);
  for (const p of PLATAFORMAS) if (p.sala === sala.id) topo = Math.max(topo, p.topo ?? Math.max(p.de[1], p.ate[1]));
  return topo + 4.8;
}

/**
 * Rocha de uma sala: casca (sem sombra projetada: o teto taparia a luz), apoios de rocha e colunas
 * (com sombra), estalactites e pedregulhos instanciados.
 * @param {{ sala: import("./layout-caverna.js").Sala, m: Record<string, THREE.Material>,
 *   loteCasca: ReturnType<typeof criarLoteRocha>, loteApoios: ReturnType<typeof criarLoteRocha>,
 *   grupo: THREE.Object3D, disposaveis: { dispose: () => void }[], ruido: ReturnType<typeof criarRuido3D> }} p
 */
export function montarRochaSala({ sala, m, loteCasca, loteApoios, grupo, disposaveis, ruido }) {
  if (sala.tipo === "caverna" || sala.tipo === "arena") {
    loteCasca.adicionar(cascaSala(sala, ruido), m.rocha);
    if (sala.lava === undefined) {
      // Chão da arena: placa plana larga, por baixo da casca inchada.
      const [x0, x1] = sala.x;
      const [z0, z1] = sala.z;
      const piso = new THREE.BoxGeometry(x1 - x0 + 6, 0.4, z1 - z0 + 6, Math.ceil((x1 - x0) / 2), 1, Math.ceil((z1 - z0) / 2));
      piso.translate((x0 + x1) / 2, sala.piso - 0.2 - 0.01, (z0 + z1) / 2);
      loteCasca.adicionar(preencherCalor(piso, sala), m.basalto);
    }
  }

  for (const a of APOIOS) {
    if (a.sala !== sala.id || a.forma === "metal") continue;
    // Câmara de lava: o apoio vira aço na fábrica (fabrica-lava.js); a colisão não muda.
    if (sala.lava !== undefined) continue;
    if (a.forma === "hex") {
      const altura = a.topo - sala.piso;
      const geo = colunaHex(a.raio, altura, giroHex(a.id), Math.max(1, Math.round(altura / 3)));
      geo.translate(a.x, sala.piso, a.z);
      loteApoios.adicionar(preencherCalor(geo, sala), m.basalto);
      continue;
    }
    loteApoios.adicionar(blocoRocha(caixaDoApoio(a), sala, ruido), m.rocha);
  }

  if (sala.tipo !== "caverna" && sala.tipo !== "arena") return;
  if (sala.cupula) return;
  // Na câmara de lava o teto é chapa da fábrica; estalactite furaria o forro.
  if (sala.lava !== undefined) return;
  const sorteio = criarSorteio(sala.id.length * 991 + Math.round(sala.x[0] * 7));
  const [x0, x1] = sala.x;
  const [z0, z1] = sala.z;

  const comprimentoMax = Math.min(4, sala.teto - alturaDeJogo(sala));
  if (comprimentoMax > 0.8) {
    const geo = geometriaEstalactite();
    disposaveis.push(geo);
    const quantidade = Math.min(140, Math.round(((x1 - x0) * (z1 - z0)) / 7));
    const malha = new THREE.InstancedMesh(geo, m.rocha, quantidade);
    const matriz = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    const t = new THREE.Vector3();
    for (let i = 0; i < quantidade; i += 1) {
      const x = x0 + 1 + sorteio() * (x1 - x0 - 2);
      const z = z0 + 1 + sorteio() * (z1 - z0 - 2);
      const comprimento = 0.8 + sorteio() ** 1.6 * (comprimentoMax - 0.8);
      const largura = 0.35 + comprimento * (0.2 + sorteio() * 0.15);
      e.set((sorteio() - 0.5) * 0.12, sorteio() * Math.PI * 2, (sorteio() - 0.5) * 0.12);
      matriz.compose(t.set(x, sala.teto + 0.7, z), q.setFromEuler(e), s.set(largura, comprimento + 0.7, largura));
      malha.setMatrixAt(i, matriz);
    }
    malha.castShadow = false;
    malha.receiveShadow = true;
    malha.name = `${sala.id}:estalactites`;
    grupo.add(malha);
  }

  if (sala.lava === undefined) {
    // Pedregulhos encostados nas paredes da arena (só visual, baixos o bastante para não enganar).
    const geo = geometriaPedregulho(ruido);
    disposaveis.push(geo);
    const quantidade = Math.round((x1 - x0 + z1 - z0) * 0.9);
    const malha = new THREE.InstancedMesh(geo, m.rocha, quantidade);
    const matriz = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    const t = new THREE.Vector3();
    const furos = LIGACOES.filter((l) => l.a === sala.id || l.b === sala.id);
    let n = 0;
    for (let tentativa = 0; tentativa < quantidade * 3 && n < quantidade; tentativa += 1) {
      const lado = Math.floor(sorteio() * 4);
      const u = sorteio();
      const recuo = sorteio() * 0.9;
      const x = lado === 0 ? x0 + recuo : lado === 1 ? x1 - recuo : x0 + u * (x1 - x0);
      const z = lado === 2 ? z0 + recuo : lado === 3 ? z1 - recuo : z0 + u * (z1 - z0);
      const pertoDoVao = furos.some((l) => {
        const w = l.eixo === "x" ? x : z;
        const v = l.eixo === "x" ? z : x;
        return Math.abs(w - l.plano) < 3 && v > l.faixa[0] - 1.5 && v < l.faixa[1] + 1.5;
      });
      if (pertoDoVao) continue;
      const tamanho = 0.25 + sorteio() ** 2 * 0.7;
      e.set(sorteio() * 6, sorteio() * 6, sorteio() * 6);
      matriz.compose(t.set(x, sala.piso + tamanho * 0.15, z), q.setFromEuler(e), s.set(tamanho, tamanho, tamanho));
      malha.setMatrixAt(n, matriz);
      n += 1;
    }
    malha.count = n;
    malha.castShadow = true;
    malha.receiveShadow = true;
    malha.name = `${sala.id}:pedregulhos`;
    grupo.add(malha);
  }
}

export function criarRuidoCaverna() {
  return criarRuido3D(4242);
}
