import * as THREE from "three";
import { deGeometria, formaCaixa, formaChanfrada, formaCilindro, formaEsfera, formaPrisma } from "./formas.js";

/**
 * Kit de construção dos prédios. Tudo é descrito em coordenadas locais do prédio:
 * - a geometria estática é fundida por zona e material, com UV em metros e cor por vértice;
 * - peças repetidas viram instâncias;
 * - os colisores acompanham a mesma pilha de transformações e são levados ao mundo pelo
 *   posicionamento do prédio.
 *
 * `materiais` é um mapa nome -> material. Em `material.userData`: `metrosUv` (tamanho da
 * textura), `semSombra`, `semCor` e `girarUv`.
 */

const CIMA = new THREE.Vector3(0, 1, 0);
const _m = new THREE.Matrix4();
const _l = new THREE.Matrix4();
const _n = new THREE.Matrix3();
const _p = new THREE.Vector3();
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const _d = new THREE.Vector3();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();

class Acumulador {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.cor = [];
    this.idx = [];
  }
}

export function criarKit({ nome, materiais, posicionamento, fisica = null }) {
  const grupo = new THREE.Group();
  grupo.name = nome;
  const zonas = new Map();
  const instancias = new Map();
  const prototipos = new Map();
  const marcas = [];
  const colisores = [];
  const disposaveis = [];
  const grades = [];
  const pilha = [{ m: new THREE.Matrix4(), giro: 0 }];
  const topo = () => pilha[pilha.length - 1];
  let zonaAtual = "geral";
  let captura = null;

  const quatMundo = new THREE.Quaternion().setFromAxisAngle(CIMA, posicionamento?.giro ?? 0);

  function material(chave) {
    const m = typeof chave === "string" ? materiais[chave] : chave;
    if (!m) throw new Error(`Material desconhecido: ${chave}`);
    return m;
  }

  function zona(id) {
    let z = zonas.get(id);
    if (!z) {
      const g = new THREE.Group();
      g.name = `${nome}:${id}`;
      grupo.add(g);
      zonas.set(id, (z = { grupo: g, lotes: new Map() }));
    }
    return z;
  }

  function empurrar(forma, chave, matriz, cor = 0xffffff, o = {}) {
    const mat = material(chave);
    const lotes = captura ?? zona(zonaAtual).lotes;
    let acc = lotes.get(mat);
    if (!acc) lotes.set(mat, (acc = new Acumulador()));
    _m.multiplyMatrices(topo().m, matriz);
    _n.getNormalMatrix(_m);
    _c.set(cor);
    const inv = 1 / (mat.userData.metrosUv ?? 1);
    const girar = o.girarUv ?? mat.userData.girarUv ?? false;
    const base = acc.pos.length / 3;
    const { pos, nor, uv, idx } = forma;
    const du = o.desvioUv?.[0] ?? 0;
    const dv = o.desvioUv?.[1] ?? 0;
    for (let i = 0, j = 0; i < pos.length; i += 3, j += 2) {
      _p.set(pos[i], pos[i + 1], pos[i + 2]).applyMatrix4(_m);
      _v.set(nor[i], nor[i + 1], nor[i + 2]).applyMatrix3(_n).normalize();
      acc.pos.push(_p.x, _p.y, _p.z);
      acc.nor.push(_v.x, _v.y, _v.z);
      if (o.uvProprio) acc.uv.push(uv[j], uv[j + 1]);
      else {
        const ax = Math.abs(_v.x), ay = Math.abs(_v.y), az = Math.abs(_v.z);
        let u, v;
        if (ay >= ax && ay >= az) { u = _p.x; v = _p.z; }
        else if (ax >= az) { u = _p.z; v = _p.y; }
        else { u = _p.x; v = _p.y; }
        if (girar) acc.uv.push(v * inv + du, u * inv + dv);
        else acc.uv.push(u * inv + du, v * inv + dv);
      }
      /* Leve escurecimento das faces voltadas para baixo. */
      const k = _v.y < -0.5 ? 0.86 : 1;
      acc.cor.push(_c.r * k, _c.g * k, _c.b * k);
    }
    for (let i = 0; i < idx.length; i += 1) acc.idx.push(base + idx[i]);
  }

  function local(x, y, z, sx = 1, sy = 1, sz = 1, giro = 0) {
    if (typeof giro === "number") _q.setFromAxisAngle(CIMA, giro);
    else _q.copy(giro);
    return _l.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
  }

  /** Orientação com Y ao longo de `d` e X o mais horizontal possível. */
  function orientar(d) {
    _y.copy(d).normalize();
    if (Math.abs(_y.y) > 0.999) return new THREE.Quaternion().setFromUnitVectors(CIMA, _y);
    _x.crossVectors(CIMA, _y).normalize();
    const z = new THREE.Vector3().crossVectors(_x, _y);
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(_x, _y, z));
  }

  function geometria(acc, mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(acc.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(acc.nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(acc.uv, 2));
    if (!mat.userData.semCor) g.setAttribute("color", new THREE.Float32BufferAttribute(acc.cor, 3));
    g.setIndex(acc.idx);
    g.computeBoundingSphere();
    g.computeBoundingBox();
    disposaveis.push(g);
    return g;
  }

  function preparar(malha, mat, id) {
    malha.name = `${nome}:${id}:${mat.name}`;
    malha.castShadow = !mat.userData.semSombra;
    malha.receiveShadow = !mat.userData.semReceber;
    malha.matrixAutoUpdate = false;
    malha.updateMatrix();
    zona(id).grupo.add(malha);
    return malha;
  }

  function noPredio(x, y, z) {
    const p = new THREE.Vector3(x, y, z).applyMatrix4(topo().m);
    return [p.x, p.y, p.z];
  }

  function registrarCaixa(centro, meias, giro, tipo) {
    const marca = { forma: "caixa", centro, meias, giro, tipo, colisor: null };
    if (fisica) {
      const q = new THREE.Quaternion().setFromAxisAngle(CIMA, giro).premultiply(quatMundo);
      marca.colisor = fisica.adicionarCaixa(posicionamento.paraMundo(centro), { x: meias[0], y: meias[1], z: meias[2] }, { x: q.x, y: q.y, z: q.z, w: q.w });
      colisores.push(marca.colisor);
    }
    marcas.push(marca);
    return marca;
  }

  const kit = {
    grupo,
    marcas,
    colisores,
    grades,
    fisica,

    zona(id) {
      zonaAtual = id;
      return zona(id).grupo;
    },
    grupoDaZona: (id) => zona(id).grupo,
    /** Ponto do referencial atual no espaço do prédio. */
    ponto: noPredio,
    get giro() {
      return topo().giro;
    },

    /** Executa `fn` num referencial deslocado e girado em Y. */
    em(x, y, z, giro, fn) {
      const m = new THREE.Matrix4().makeRotationY(giro).setPosition(x, y, z);
      pilha.push({ m: new THREE.Matrix4().multiplyMatrices(topo().m, m), giro: topo().giro + giro });
      try {
        return fn();
      } finally {
        pilha.pop();
      }
    },

    /** Caixa entre dois cantos. `o.chanfro` arredonda as arestas; `o.solido` cria o colisor. */
    bloco(mat, x0, y0, z0, x1, y1, z1, o = {}) {
      const sx = Math.abs(x1 - x0), sy = Math.abs(y1 - y0), sz = Math.abs(z1 - z0);
      if (sx < 1e-5 || sy < 1e-5 || sz < 1e-5) return;
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
      const forma = o.chanfro ? formaChanfrada(sx, sy, sz, o.chanfro) : formaCaixa(sx / 2, sy / 2, sz / 2, o.ocultas ?? 0);
      empurrar(forma, mat, local(cx, cy, cz), o.cor, o);
      if (o.solido) kit.colisor(x0, y0, z0, x1, y1, z1, typeof o.solido === "string" ? o.solido : "solido");
    },

    /** Caixa por centro e medidas. */
    caixa(mat, x, y, z, sx, sy, sz, o = {}) {
      const forma = o.chanfro ? formaChanfrada(sx, sy, sz, o.chanfro) : formaCaixa(sx / 2, sy / 2, sz / 2, o.ocultas ?? 0);
      empurrar(forma, mat, local(x, y, z, 1, 1, 1, o.giro ?? 0), o.cor, o);
    },

    cilindro(mat, x, y, z, raio, altura, o = {}) {
      const forma = formaCilindro(o.lados ?? 12, (o.topo ?? raio) / raio, o.tampas ?? true);
      empurrar(forma, mat, local(x, y, z, raio, altura, raio, o.giro ?? 0), o.cor, o);
    },

    esfera(mat, x, y, z, raio, o = {}) {
      empurrar(formaEsfera(o.lados ?? 12), mat, local(x, y, z, raio, raio * (o.achatar ?? 1), raio), o.cor, o);
    },

    /** Barra retangular entre dois pontos: `largura` na horizontal, `altura` no plano vertical. */
    barra(mat, a, b, largura, altura = largura, o = {}) {
      _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const comp = _d.length();
      if (comp < 1e-4) return;
      const q = orientar(_d);
      const forma = o.chanfro ? formaChanfrada(largura, comp, altura, o.chanfro) : formaCaixa(largura / 2, comp / 2, altura / 2);
      empurrar(forma, mat, local((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 1, 1, 1, q), o.cor, o);
    },

    haste(mat, a, b, raio, o = {}) {
      _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const comp = _d.length();
      if (comp < 1e-4) return;
      const q = orientar(_d);
      empurrar(formaCilindro(o.lados ?? 8, 1, o.tampas ?? true), mat, local((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, raio, comp, raio, q), o.cor, o);
    },

    /** Perfil I de aço entre dois pontos. */
    perfilI(mat, a, b, largura, altura, o = {}) {
      _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const comp = _d.length();
      if (comp < 1e-4) return;
      const q = orientar(_d);
      const c = new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      const e = Math.max(0.02, altura * 0.1);
      const mesa = formaCaixa(largura / 2, comp / 2, e / 2);
      for (const s of [-1, 1]) {
        const p = new THREE.Vector3(0, 0, s * (altura / 2 - e / 2)).applyQuaternion(q).add(c);
        empurrar(mesa, mat, local(p.x, p.y, p.z, 1, 1, 1, q), o.cor, o);
      }
      empurrar(formaCaixa(e / 2, comp / 2, altura / 2 - e), mat, local(c.x, c.y, c.z, 1, 1, 1, q), o.cor, o);
    },

    /** Prisma de perfil convexo. `eixo` é a direção da extrusão; o perfil usa os outros dois eixos em ordem. */
    prisma(mat, perfil, eixo, t0, t1, o = {}) {
      const mapa = eixo === "x" ? (a, b, t) => [t, b, a] : eixo === "y" ? (a, b, t) => [a, t, b] : (a, b, t) => [a, b, t];
      empurrar(formaPrisma(perfil, t0, t1, mapa), mat, local(0, 0, 0), o.cor, o);
    },

    /** Quadrilátero com UV 0..1, de frente para +Z. */
    painel(mat, x, y, z, largura, altura, o = {}) {
      const w = largura / 2, h = altura / 2;
      const [u0, v0, u1, v1] = o.recorte ?? [0, 0, 1, 1];
      const forma = { pos: [-w, -h, 0, w, -h, 0, w, h, 0, -w, h, 0], nor: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], uv: [u0, v0, u1, v0, u1, v1, u0, v1], idx: [0, 1, 2, 0, 2, 3] };
      empurrar(forma, mat, local(x, y, z, 1, 1, 1, o.giro ?? 0), o.cor, { ...o, uvProprio: true });
    },

    forma(mat, formaOuGeo, x = 0, y = 0, z = 0, o = {}) {
      const f = formaOuGeo.isBufferGeometry ? deGeometria(formaOuGeo) : formaOuGeo;
      const e = o.escala ?? 1;
      const [sx, sy, sz] = Array.isArray(e) ? e : [e, e, e];
      empurrar(f, mat, local(x, y, z, sx, sy, sz, o.giro ?? 0), o.cor, o);
    },

    /** Registra uma peça modelo para instanciar. */
    prototipo(id, fn) {
      if (prototipos.has(id)) return;
      const antes = captura;
      const salvo = pilha.splice(0, pilha.length, { m: new THREE.Matrix4(), giro: 0 });
      captura = new Map();
      fn();
      const partes = [...captura].map(([mat, acc]) => ({ mat, geo: geometria(acc, mat) }));
      captura = antes;
      pilha.splice(0, 1, ...salvo);
      prototipos.set(id, partes);
    },

    instancia(id, x, y, z, giro = 0, escala = 1, cor = 0xffffff) {
      const chave = `${zonaAtual}|${id}`;
      let lista = instancias.get(chave);
      if (!lista) instancias.set(chave, (lista = { zona: zonaAtual, id, itens: [] }));
      const [sx, sy, sz] = Array.isArray(escala) ? escala : [escala, escala, escala];
      lista.itens.push({ m: new THREE.Matrix4().multiplyMatrices(topo().m, local(x, y, z, sx, sy, sz, giro)), cor });
    },

    /** Grupo móvel (folhas de porta): o que `fn` desenhar fica num grupo próprio na origem atual. */
    movel(id, fn) {
      const g = new THREE.Group();
      g.name = `${nome}:${id}`;
      topo().m.decompose(g.position, g.quaternion, g.scale);
      const antes = captura;
      const salvo = pilha.splice(0, pilha.length, { m: new THREE.Matrix4(), giro: 0 });
      captura = new Map();
      fn();
      for (const [mat, acc] of captura) {
        const malha = new THREE.Mesh(geometria(acc, mat), mat);
        malha.castShadow = !mat.userData.semSombra;
        malha.receiveShadow = !mat.userData.semReceber;
        g.add(malha);
      }
      captura = antes;
      pilha.splice(0, 1, ...salvo);
      zona(zonaAtual).grupo.add(g);
      return g;
    },

    colisor(x0, y0, z0, x1, y1, z1, tipo = "solido") {
      const meias = [Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, Math.abs(z1 - z0) / 2];
      if (meias.some((v) => v < 1e-4)) return null;
      return registrarCaixa(noPredio((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), meias, topo().giro, tipo);
    },

    /** Casco convexo a partir de pontos no referencial atual. */
    convexo(pontos, tipo = "solido") {
      const pts = pontos.map((p) => noPredio(p[0], p[1], p[2]));
      const c = [0, 1, 2].map((k) => pts.reduce((s, p) => s + p[k], 0) / pts.length);
      const marca = { forma: "convexo", centro: c, pontos: pts, tipo, colisor: null };
      if (fisica) {
        const rel = new Float32Array(pts.length * 3);
        pts.forEach((p, i) => rel.set([p[0] - c[0], p[1] - c[1], p[2] - c[2]], i * 3));
        marca.colisor = fisica.adicionarConvexo(rel, posicionamento.paraMundo(c), { x: quatMundo.x, y: quatMundo.y, z: quatMundo.z, w: quatMundo.w });
        if (marca.colisor) colisores.push(marca.colisor);
      }
      marcas.push(marca);
      return marca;
    },

    /** Cunha maciça: sobe de y0 em z0 até y1 em z1, entre x0 e x1, cheia até `base`. */
    rampa(x0, x1, z0, z1, y0, y1, base = y0 - 0.2, tipo = "rampa") {
      const pts = [];
      for (const x of [x0, x1]) pts.push([x, base, z0], [x, base, z1], [x, y0, z0], [x, y1, z1]);
      return kit.convexo(pts, tipo);
    },

    /** Guarda um trecho de guarda-corpo para bloquear a escalada de bordas. */
    marcarGrade(a, b, altura) {
      grades.push({ a: noPredio(...a), b: noPredio(...b), altura });
    },

    finalizar() {
      for (const [id, z] of zonas) {
        for (const [mat, acc] of z.lotes) preparar(new THREE.Mesh(geometria(acc, mat), mat), mat, id);
        z.lotes.clear();
      }
      for (const { zona: id, id: proto, itens } of instancias.values()) {
        const partes = prototipos.get(proto);
        if (!partes) throw new Error(`Protótipo desconhecido: ${proto}`);
        for (const { mat, geo } of partes) {
          const malha = new THREE.InstancedMesh(geo, mat, itens.length);
          const tingir = itens.some((i) => i.cor !== 0xffffff);
          itens.forEach((it, i) => {
            malha.setMatrixAt(i, it.m);
            if (tingir) malha.setColorAt(i, _c.set(it.cor));
          });
          malha.instanceMatrix.needsUpdate = true;
          malha.computeBoundingSphere();
          malha.computeBoundingBox();
          preparar(malha, mat, id);
          disposaveis.push(malha);
        }
      }
      instancias.clear();
      return grupo;
    },

    liberar() {
      grupo.removeFromParent();
      for (const c of colisores) fisica.removerColisor(c);
      colisores.length = 0;
      for (const d of disposaveis) d.dispose();
      disposaveis.length = 0;
    },
  };
  return kit;
}

/** Verdadeiro quando o ponto (local) está sobre ou junto de um guarda-corpo. */
export function pertoDeGrade(grades, p, folga = 0.45) {
  for (const { a, b, altura } of grades) {
    const dx = b[0] - a[0], dz = b[2] - a[2];
    const l2 = dx * dx + dz * dz || 1;
    const t = Math.min(1, Math.max(0, ((p.x - a[0]) * dx + (p.z - a[2]) * dz) / l2));
    const y = a[1] + (b[1] - a[1]) * t;
    if (p.y < y - 0.6 || p.y > y + altura + 0.6) continue;
    if (Math.hypot(p.x - (a[0] + dx * t), p.z - (a[2] + dz * t)) < folga) return true;
  }
  return false;
}
