import * as THREE from "three";

/**
 * Lote estático com cor por vértice. Junta as peças por material, projeta o UV pelo mundo e
 * assa uma oclusão de ambiente simples: escurece perto do chão, nas faces de baixo e na base de
 * cada volume.
 */

const _m = new THREE.Matrix4();
const _n = new THREE.Matrix3();
const _p = new THREE.Vector3();
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const _d = new THREE.Vector3();
const CIMA = new THREE.Vector3(0, 1, 0);

const caixaUnitaria = new THREE.BoxGeometry(1, 1, 1);
const cilindros = new Map();
function cilindroUnitario(lados, razao) {
  const chave = `${lados}:${razao.toFixed(3)}`;
  let g = cilindros.get(chave);
  if (!g) {
    g = new THREE.CylinderGeometry(razao, 1, 1, lados);
    cilindros.set(chave, g);
  }
  return g;
}

class Acumulador {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.cor = [];
    this.idx = [];
  }
}

/**
 * @param {string} nome
 * @param {{ chao?: number }} [opcoes] chao: altura da rua, para a oclusão de base
 */
export function criarLote(nome, { chao = 0 } = {}) {
  const listas = new Map();
  /** Transformação de grupo aplicada a tudo que entra (para montar peças em espaço local). */
  const pilha = [new THREE.Matrix4()];
  const topo = () => pilha[pilha.length - 1];

  /**
   * @param {THREE.BufferGeometry} geo
   * @param {THREE.Material} material
   * @param {THREE.Matrix4} matriz
   * @param {number | THREE.Color} cor
   * @param {{ oclusao?: number, uvProprio?: boolean }} [o]
   */
  function empurrar(geo, material, matriz, cor, o = {}) {
    let acc = listas.get(material);
    if (!acc) listas.set(material, (acc = new Acumulador()));
    _m.multiplyMatrices(topo(), matriz);
    _n.getNormalMatrix(_m);
    const pos = geo.attributes.position;
    const nor = geo.attributes.normal;
    const uv = geo.attributes.uv;
    const metros = material.userData.metrosUv ?? 1;
    _c.set(cor);
    const base = acc.pos.length / 3;

    let yMin = Infinity;
    let yMax = -Infinity;
    const inicio = acc.pos.length;
    for (let i = 0; i < pos.count; i += 1) {
      _p.fromBufferAttribute(pos, i).applyMatrix4(_m);
      _v.fromBufferAttribute(nor, i).applyMatrix3(_n).normalize();
      acc.pos.push(_p.x, _p.y, _p.z);
      acc.nor.push(_v.x, _v.y, _v.z);
      if (_p.y < yMin) yMin = _p.y;
      if (_p.y > yMax) yMax = _p.y;
      if (o.uvProprio && uv) acc.uv.push(uv.getX(i), uv.getY(i));
      else {
        const ax = Math.abs(_v.x);
        const ay = Math.abs(_v.y);
        const az = Math.abs(_v.z);
        if (ay >= ax && ay >= az) acc.uv.push(_p.x / metros, _p.z / metros);
        else if (ax >= az) acc.uv.push(_p.z / metros, _p.y / metros);
        else acc.uv.push(_p.x / metros, _p.y / metros);
      }
    }
    const forca = o.oclusao ?? 1;
    const altura = yMax - yMin;
    for (let i = 0; i < pos.count; i += 1) {
      const k = inicio + i * 3;
      const y = acc.pos[k + 1];
      const ny = acc.nor[k + 1];
      let ao = 1;
      if (forca > 0) {
        if (ny < -0.5) ao *= 0.62;
        else if (ny < 0.5 && altura > 0.4) {
          const t = (y - yMin) / altura;
          ao *= 0.8 + 0.2 * t;
        }
        const doChao = Math.min(1, Math.max(0, (y - chao) / 6));
        ao *= 0.72 + 0.28 * doChao;
        ao = 1 + (ao - 1) * forca;
      }
      acc.cor.push(_c.r * ao, _c.g * ao, _c.b * ao);
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i += 1) acc.idx.push(base + geo.index.getX(i));
    else for (let i = 0; i < pos.count; i += 1) acc.idx.push(base + i);
  }

  const local = new THREE.Matrix4();
  function matrizDe(x, y, z, sx = 1, sy = 1, sz = 1, giro = 0) {
    if (typeof giro === "number") _q.setFromAxisAngle(CIMA, giro);
    else if (giro.isQuaternion) _q.copy(giro);
    else _q.setFromEuler(_e.set(giro[0], giro[1], giro[2]));
    return local.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
  }

  const api = {
    /** Executa `fn` num referencial local deslocado e girado em Y. */
    em(x, y, z, giro, fn) {
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(CIMA, giro), new THREE.Vector3(1, 1, 1));
      pilha.push(new THREE.Matrix4().multiplyMatrices(topo(), m));
      fn();
      pilha.pop();
    },
    caixa(mat, cor, x, y, z, sx, sy, sz, giro = 0, o) {
      empurrar(caixaUnitaria, mat, matrizDe(x, y, z, sx, sy, sz, giro), cor, o);
    },
    /** Caixa entre dois cantos. */
    bloco(mat, cor, x0, y0, z0, x1, y1, z1, o) {
      api.caixa(mat, cor, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), 0, o);
    },
    cilindro(mat, cor, x, y, z, raio, altura, { lados = 12, topo: rTopo = raio, giro = 0, ...o } = {}) {
      empurrar(cilindroUnitario(lados, rTopo / raio), mat, matrizDe(x, y, z, raio, altura, raio, giro), cor, o);
    },
    /** Barra de seção quadrada entre dois pontos. */
    barra(mat, cor, a, b, espessura, largura = espessura, o) {
      _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const comp = _d.length();
      if (comp < 1e-4) return;
      const q = new THREE.Quaternion().setFromUnitVectors(CIMA, _d.normalize());
      api.caixa(mat, cor, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, largura, comp, espessura, q, o);
    },
    /** Haste redonda entre dois pontos. */
    haste(mat, cor, a, b, raio, lados = 6, o) {
      _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const comp = _d.length();
      if (comp < 1e-4) return;
      const q = new THREE.Quaternion().setFromUnitVectors(CIMA, _d.normalize());
      api.cilindro(mat, cor, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, raio, comp, { lados, giro: q, ...o });
    },
    /** Geometria qualquer (não é descartada aqui). */
    geo(mat, cor, geo, x = 0, y = 0, z = 0, { escala = 1, giro = 0, ...o } = {}) {
      const [sx, sy, sz] = Array.isArray(escala) ? escala : [escala, escala, escala];
      empurrar(geo, mat, matrizDe(x, y, z, sx, sy, sz, giro), cor, o);
    },
    finalizar(pai, { sombra = true, recebe = true } = {}) {
      const geos = [];
      for (const [mat, acc] of listas) {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(acc.pos, 3));
        g.setAttribute("normal", new THREE.Float32BufferAttribute(acc.nor, 3));
        g.setAttribute("uv", new THREE.Float32BufferAttribute(acc.uv, 2));
        g.setAttribute("color", new THREE.Float32BufferAttribute(acc.cor, 3));
        g.setIndex(acc.idx);
        g.computeBoundingSphere();
        g.computeBoundingBox();
        const malha = new THREE.Mesh(g, mat);
        malha.name = nome;
        malha.castShadow = sombra;
        malha.receiveShadow = recebe;
        malha.matrixAutoUpdate = false;
        pai.add(malha);
        geos.push(g);
      }
      listas.clear();
      return geos;
    },
  };
  return api;
}

/** Lista de colisores do mapa. */
export function criarColisoes() {
  const caixas = [];
  const convexos = [];
  return {
    caixas,
    convexos,
    caixa(x, y, z, sx, sy, sz, giro = 0) {
      const quat = giro ? new THREE.Quaternion().setFromAxisAngle(CIMA, giro) : undefined;
      caixas.push({ centro: [x, y, z], medidas: [sx, sy, sz], quat });
    },
    bloco(x0, y0, z0, x1, y1, z1) {
      caixas.push({ centro: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], medidas: [Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)] });
    },
    /** Prisma vertical de `lados` lados. */
    prisma(x, y0, z, raio, altura, lados = 16) {
      const pts = new Float32Array(lados * 6);
      for (let i = 0; i < lados; i += 1) {
        const a = (i / lados) * Math.PI * 2;
        const px = Math.cos(a) * raio;
        const pz = Math.sin(a) * raio;
        pts.set([px, 0, pz, px, altura, pz], i * 6);
      }
      convexos.push({ pontos: pts, centro: [x, y0, z] });
    },
    /** Cunha de rampa: sobe de y0 em zSul para y1 em zNorte, maciça até `base`. */
    rampa(x0, x1, zNorte, zSul, y0, y1, base) {
      const cx = (x0 + x1) / 2;
      const cz = (zNorte + zSul) / 2;
      const hx = (x1 - x0) / 2;
      const hz = (zSul - zNorte) / 2;
      const pts = [];
      for (const sx of [-hx, hx]) {
        pts.push(sx, 0, hz, sx, 0, -hz, sx, y0 - base, hz, sx, y1 - base, -hz);
      }
      convexos.push({ pontos: new Float32Array(pts), centro: [cx, base, cz] });
    },
    registrar(fisica) {
      const lista = caixas.map(({ centro, medidas, quat }) =>
        fisica.adicionarCaixa(
          { x: centro[0], y: centro[1], z: centro[2] },
          { x: medidas[0] / 2, y: medidas[1] / 2, z: medidas[2] / 2 },
          quat ? { x: quat.x, y: quat.y, z: quat.z, w: quat.w } : undefined,
        ),
      );
      for (const c of convexos) {
        const col = fisica.adicionarConvexo(c.pontos, { x: c.centro[0], y: c.centro[1], z: c.centro[2] });
        if (col) lista.push(col);
      }
      return lista;
    },
  };
}
