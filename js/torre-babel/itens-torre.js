import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ALTURA_NIVEL, hash } from "./geometria-babel.js";
import { layoutInterior, ADERECO, DIMENSOES_ADERECO } from "./lod0/layout-interior.js";
import { pisoEm } from "./colisao-babel.js";
import { FERRAMENTA } from "./pessoas/rig-pessoa.js";

const CAPACIDADE_POR_TIPO = 64;
const MAX_SOLTOS = 48;
const LIMITE_CACHE = 12;
const MEIO_PI = Math.PI / 2;

const MADEIRA = 0x6b4a2c;
const MADEIRA_ESCURA = 0x4a321e;
const BRONZE = 0x9a6c2c;
const COURO = 0x5a3820;
const OURO = 0xb88a2a;
const BARRO = 0xa4542c;
const PALHA = 0xb89a5a;
const PANO = 0x3a2416;

const cor = new THREE.Color();

function pintar(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  if (g.attributes.uv) g.deleteAttribute("uv");
  g.computeVertexNormals();
  cor.setHex(hex);
  const n = g.attributes.position.count;
  const cores = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    cores[i * 3] = cor.r;
    cores[i * 3 + 1] = cor.g;
    cores[i * 3 + 2] = cor.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(cores, 3));
  return g;
}

function caixa(sx, sy, sz, x, y, z, hex) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  g.translate(x, y, z);
  return pintar(g, hex);
}

/** Haste deitada ao longo de x, de `x0` a `x1`, com o eixo na altura `y`. */
function haste(raio, x0, x1, y, hex, lados = 6) {
  const g = new THREE.CylinderGeometry(raio, raio, x1 - x0, lados);
  g.rotateZ(MEIO_PI);
  g.translate((x0 + x1) / 2, y, 0);
  return pintar(g, hex);
}

function cilindroEmPe(rTopo, rBase, altura, x, y, z, hex, lados = 8) {
  const g = new THREE.CylinderGeometry(rTopo, rBase, altura, lados);
  g.translate(x, y + altura / 2, z);
  return pintar(g, hex);
}

function unir(partes) {
  const g = mergeGeometries(partes);
  for (const p of partes) p.dispose();
  g.computeBoundingSphere();
  return g;
}

/**
 * Ferramentas soltas, deitadas ao longo de x com a base em y = 0 (tigela e
 * copo de pé). Mesmas medidas das que as pessoas seguram.
 */
function criarGeometriasItens() {
  const F = FERRAMENTA;
  const geos = [];
  geos[F.LANCA] = unir([
    haste(0.022, -1.1, 0.86, 0.025, MADEIRA),
    (() => {
      const g = new THREE.ConeGeometry(0.045, 0.24, 6);
      g.rotateZ(-MEIO_PI);
      g.translate(0.98, 0.025, 0);
      return pintar(g, BRONZE);
    })(),
    haste(0.034, 0.83, 0.89, 0.025, BRONZE),
  ]);
  geos[F.ESCUDO] = unir([
    cilindroEmPe(0.34, 0.34, 0.024, 0, 0, 0, BRONZE, 14),
    cilindroEmPe(0.306, 0.306, 0.03, 0, 0.004, 0, COURO, 14),
    cilindroEmPe(0.075, 0.075, 0.05, 0, 0.01, 0, OURO, 8),
  ]);
  geos[F.TOCHA] = unir([
    haste(0.03, -0.34, 0.26, 0.03, MADEIRA),
    haste(0.05, 0.22, 0.36, 0.05, PANO),
  ]);
  geos[F.MARTELO] = unir([
    caixa(0.36, 0.035, 0.035, -0.04, 0.0175, 0, MADEIRA),
    caixa(0.08, 0.075, 0.2, 0.16, 0.0375, 0, 0x5a4a3a),
  ]);
  geos[F.SERROTE] = unir([
    caixa(0.1, 0.05, 0.1, -0.33, 0.025, 0, MADEIRA),
    caixa(0.56, 0.012, 0.13, 0.0, 0.006, 0, 0x8a7a6a),
  ]);
  geos[F.VASSOURA] = unir([
    caixa(1.3, 0.04, 0.04, -0.15, 0.02, 0, MADEIRA),
    caixa(0.3, 0.09, 0.24, 0.65, 0.045, 0, PALHA),
  ]);
  geos[F.CONCHA] = unir([
    caixa(0.62, 0.03, 0.03, -0.05, 0.03, 0, MADEIRA),
    cilindroEmPe(0.06, 0.04, 0.05, 0.3, 0, 0, MADEIRA, 6),
  ]);
  geos[F.TIGELA] = unir([
    cilindroEmPe(0.095, 0.06, 0.07, 0, 0, 0, BARRO),
    caixa(0.07, 0.03, 0.07, 0, 0.055, 0, 0xc89a5a),
  ]);
  geos[F.COPO] = cilindroEmPe(0.045, 0.038, 0.12, 0, 0, 0, BARRO, 7);
  geos[F.ESTILETE] = unir([
    caixa(0.17, 0.035, 0.23, 0, 0.0175, 0, BARRO),
    caixa(0.17, 0.015, 0.015, 0.02, 0.043, 0.06, MADEIRA),
  ]);
  geos[F.COLHER_PEDREIRO] = unir([
    caixa(0.13, 0.03, 0.03, -0.14, 0.015, 0, MADEIRA),
    caixa(0.18, 0.012, 0.13, 0.02, 0.006, 0, 0x8a7a6a),
  ]);
  geos[F.FLAUTA] = haste(0.016, -0.23, 0.23, 0.016, MADEIRA);
  return geos;
}

/** Comprimento de cada item ao longo de x (para ficar de pé com a base no chão). */
const COMPRIMENTO = { [FERRAMENTA.LANCA]: 2.2 };

/**
 * Onde há ferramentas soltas em cada adereço, no referencial dele
 * (x ao longo da fachada, z para fora da parede, y a partir do piso):
 * [tipo, x, y, z, giro, de pé].
 */
function pontosDoAdereco(a, semente) {
  const pontos = [];
  const [l, p, alto] = DIMENSOES_ADERECO[a.tipo];
  const F = FERRAMENTA;
  switch (a.tipo) {
    case ADERECO.BANCADA:
      pontos.push([F.MARTELO, 0.42, alto, 0.12, 0.1, false]);
      pontos.push([F.SERROTE, -0.2, alto, 0.2, -0.05, false]);
      pontos.push([F.COLHER_PEDREIRO, 1.0, alto, 0.18, 0.4, false]);
      if (hash(semente, 1) < 0.6) pontos.push([F.ESTILETE, -0.95, alto, 0.22, 0.2, false]);
      break;
    case ADERECO.MESA: {
      const opcoes = [F.TIGELA, F.COPO, F.CONCHA, F.FLAUTA, F.TIGELA, F.COPO];
      const total = 1 + Math.floor(hash(semente, 2) * 3);
      for (let k = 0; k < total; k++) {
        const tipo = opcoes[Math.floor(hash(semente, 10 + k) * opcoes.length)];
        const x = -0.75 + k * 0.55 + (hash(semente, 20 + k) - 0.5) * 0.2;
        const z = (hash(semente, 30 + k) - 0.5) * 0.4;
        pontos.push([tipo, x, alto, z, hash(semente, 40 + k) * Math.PI, false]);
      }
      break;
    }
    case ADERECO.MESA_MAPA:
      pontos.push([F.ESTILETE, l / 2 - 0.45, alto, p / 2 - 0.3, 0.3, false]);
      break;
    case ADERECO.SUPORTE_LANCAS: {
      const lancas = 7;
      for (let i = 0; i < lancas; i++) {
        pontos.push([F.LANCA, -l / 2 + 0.3 + (i * (l - 0.6)) / (lancas - 1), 0.12, p / 2 - 0.2, 0, true]);
      }
      for (const x of [-0.55, 0.55]) pontos.push([F.ESCUDO, x, 1.15, -p / 2 + 0.14, 0, "pendurado"]);
      break;
    }
    case ADERECO.CAIXOTE:
      if (hash(semente, 3) < 0.2) pontos.push([F.TOCHA, 0, alto, 0, hash(semente, 4) * Math.PI, false]);
      break;
    case ADERECO.CESTO:
      if (hash(semente, 5) < 0.6) pontos.push([F.VASSOURA, 0.75, 0, 0.1, 0.25, false]);
      break;
    case ADERECO.ENTULHO:
      pontos.push([F.VASSOURA, 1.1, 0, 0.35, -0.3, false]);
      break;
    default:
      break;
  }
  return pontos;
}

/**
 * Ferramentas que o jogador pode pegar: as dos móveis dos interiores
 * (bancadas, mesas, armarias, caixotes) e as que ele largou no chão. As dos
 * móveis saem do layout determinista de cada nível; as pegas ficam marcadas.
 */
export function criarItens({ grupo, disposaveis }) {
  const geos = criarGeometriasItens();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.05 });
  disposaveis.push(material);
  const malhas = [];
  for (let tipo = 0; tipo < geos.length; tipo++) {
    if (!geos[tipo]) continue;
    const m = new THREE.InstancedMesh(geos[tipo], material, CAPACIDADE_POR_TIPO);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.count = 0;
    grupo.add(m);
    malhas[tipo] = m;
    disposaveis.push(geos[tipo]);
  }

  const cache = new Map();
  const pegos = new Set();
  const soltos = [];
  let visiveis = [];
  let chaveNiveis = "";
  let sujo = true;
  const aux = new THREE.Object3D();
  aux.rotation.order = "YXZ";

  function itensDoNivel(idx) {
    let lista = cache.get(idx);
    if (lista) return lista;
    lista = [];
    const layout = layoutInterior(idx);
    layout.aderecos.forEach((a, ia) => {
      const semente = idx * 1000 + ia + a.theta * 17;
      const pontos = pontosDoAdereco(a, semente);
      if (!pontos.length) return;
      const raio = layout.r - a.o;
      const cx = raio * Math.sin(a.theta);
      const cz = raio * Math.cos(a.theta);
      const giro = a.theta + a.giro;
      const c = Math.cos(giro);
      const s = Math.sin(giro);
      pontos.forEach(([tipo, lx, ly, lz, g, pose], k) => {
        const e = a.escala;
        const item = {
          chave: `${idx}:${ia}:${k}`,
          tipo,
          x: cx + (lx * c + lz * s) * e,
          y: layout.y0 + a.y + ly * e,
          z: cz + (-lx * s + lz * c) * e,
          guinada: giro + g,
          rx: 0,
          rz: 0,
        };
        if (pose === true) {
          item.rz = MEIO_PI;
          item.y += (COMPRIMENTO[tipo] ?? 0.5) / 2;
        } else if (pose === "pendurado") {
          item.rx = MEIO_PI;
        }
        lista.push(item);
      });
    });
    if (cache.size >= LIMITE_CACHE) cache.delete(cache.keys().next().value);
    cache.set(idx, lista);
    return lista;
  }

  /** Itens dos níveis em volta de `posicao` (null = nenhum, fora do controle de alguém). */
  function atualizar(posicao) {
    const nivel = posicao ? Math.max(0, Math.floor(posicao.y / ALTURA_NIVEL)) : -1;
    const chave = String(nivel);
    if (chave !== chaveNiveis) {
      chaveNiveis = chave;
      sujo = true;
    }
    if (!sujo) return;
    sujo = false;
    visiveis = [];
    if (nivel >= 0) {
      for (let j = Math.max(0, nivel - 1); j <= nivel + 1; j++) {
        for (const item of itensDoNivel(j)) if (!pegos.has(item.chave)) visiveis.push(item);
      }
    }
    for (const item of soltos) visiveis.push(item);
    desenhar();
  }

  function desenhar() {
    for (const m of malhas) if (m) m.count = 0;
    for (const item of visiveis) {
      const m = malhas[item.tipo];
      if (!m || m.count >= CAPACIDADE_POR_TIPO) continue;
      aux.position.set(item.x, item.y, item.z);
      aux.rotation.set(item.rx, item.guinada, item.rz);
      aux.updateMatrix();
      m.setMatrixAt(m.count++, aux.matrix);
    }
    for (const m of malhas) if (m) m.instanceMatrix.needsUpdate = true;
  }

  /** Item mais perto do corpo (no alcance e na altura das mãos), ou null. */
  function maisProximo(x, y, z, alcance) {
    let melhor = null;
    let melhorDist = alcance;
    for (const item of visiveis) {
      const dy = item.y - y;
      if (dy < -0.6 || dy > 2.2) continue;
      const d = Math.hypot(item.x - x, item.z - z);
      if (d < melhorDist) {
        melhorDist = d;
        melhor = item;
      }
    }
    return melhor;
  }

  /** Tira o item do mundo e devolve o tipo dele. */
  function pegar(item) {
    const i = soltos.indexOf(item);
    if (i >= 0) soltos.splice(i, 1);
    else pegos.add(item.chave);
    sujo = true;
    return item.tipo;
  }

  /** Larga uma ferramenta no chão em (x, z), deitada na direção `guinada`. */
  function largar(tipo, x, y, z, guinada) {
    if (!malhas[tipo]) return false;
    const piso = pisoEm(x, z, y + 0.4);
    if (!Number.isFinite(piso) || Math.abs(piso - y) > 1.2) return false;
    if (soltos.length >= MAX_SOLTOS) soltos.shift();
    soltos.push({ chave: null, tipo, x, y: piso, z, guinada, rx: 0, rz: 0 });
    sujo = true;
    return true;
  }

  return { atualizar, maisProximo, pegar, largar };
}
