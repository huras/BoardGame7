import * as THREE from "three";
import { criarGeradorSemente, interpolar, suave } from "./utilitarios.js";

/**
 * @typedef {Object} ContextoCabelo
 * @property {import("./params.js").ParamsRosto3d} params
 * @property {() => number} rng
 * @property {number} comprimento
 * @property {number} volume
 * @property {number} franja
 * @property {number} bagunca
 * @property {number} assimetria
 */

/**
 * @typedef {(ctx: ContextoCabelo) => THREE.BufferGeometry} ConstrutorEstilo
 */

/** @type {Readonly<Record<string, ConstrutorEstilo>>} */
export const REGISTRO_ESTILOS = Object.freeze({
  corteCurto: construirCorteCurto,
  bob: construirBob,
  camadasMedias: construirCamadasMedias,
  longoLiso: construirLongoLiso,
  twinTails: construirTwinTails,
  raboAlto: construirRaboAlto,
  trancaLateral: construirTrancaLateral,
  hime: construirHime,
});

/**
 * @param {import("./params.js").ParamsRosto3d} params
 * @returns {ContextoCabelo}
 */
export function criarContextoCabelo(params) {
  const rng = criarGeradorSemente(params.sementeCabelo | 0);
  return {
    params,
    rng,
    comprimento: params.comprimentoCabelo,
    volume: params.volumeCabelo,
    franja: params.franja,
    bagunca: params.bagunca,
    assimetria: params.assimetriaCabelo,
  };
}

/**
 * Fita de cabelo ao longo de uma curva de pontos.
 * @param {THREE.Vector3[]} curva
 * @param {number} largura
 * @param {number} segs
 */
export function geometriaFita(curva, largura, segs = 6) {
  if (curva.length < 2) {
    return new THREE.BufferGeometry();
  }
  const pos = [];
  const nor = [];
  const uvs = [];
  const idx = [];

  for (let i = 0; i < curva.length; i++) {
    const p = curva[i];
    const prev = curva[Math.max(0, i - 1)];
    const next = curva[Math.min(curva.length - 1, i + 1)];
    const tang = new THREE.Vector3().subVectors(next, prev).normalize();
    if (tang.lengthSq() < 1e-8) tang.set(0, -1, 0);
    const side = new THREE.Vector3().crossVectors(tang, new THREE.Vector3(0, 0, 1));
    if (side.lengthSq() < 1e-8) {
      side.crossVectors(tang, new THREE.Vector3(1, 0, 0));
    }
    side.normalize().multiplyScalar(largura * 0.5);

    const a = p.clone().add(side);
    const b = p.clone().sub(side);
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    const n = new THREE.Vector3().crossVectors(tang, side).normalize();
    nor.push(n.x, n.y, n.z, n.x, n.y, n.z);
    const v = i / (curva.length - 1);
    uvs.push(0, v, 1, v);

    if (i < curva.length - 1) {
      const base = i * 2;
      idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
  }

  // subdivisão leve se segs > curva (já usamos curva densa)
  void segs;

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  return g;
}

/**
 * @param {THREE.BufferGeometry[]} geos
 */
export function mesclarGeometrias(geos) {
  const validas = geos.filter((g) => g.getAttribute("position")?.count > 0);
  if (validas.length === 0) return new THREE.BufferGeometry();
  if (validas.length === 1) return validas[0];
  const merged = mergeBufferGeometriesCompat(validas);
  for (const g of validas) g.dispose();
  return merged;
}

/** Merge simples sem depender de BufferGeometryUtils (evita path issues). */
function mergeBufferGeometriesCompat(geos) {
  let posCount = 0;
  let idxCount = 0;
  for (const g of geos) {
    posCount += g.getAttribute("position").count;
    idxCount += g.index ? g.index.count : g.getAttribute("position").count;
  }
  const pos = new Float32Array(posCount * 3);
  const nor = new Float32Array(posCount * 3);
  const uvs = new Float32Array(posCount * 2);
  const idx = new Uint32Array(idxCount);
  let po = 0;
  let no = 0;
  let uo = 0;
  let io = 0;
  let vertexOffset = 0;

  for (const g of geos) {
    const p = g.getAttribute("position");
    const n = g.getAttribute("normal");
    const u = g.getAttribute("uv");
    for (let i = 0; i < p.count; i++) {
      pos[po++] = p.getX(i);
      pos[po++] = p.getY(i);
      pos[po++] = p.getZ(i);
      if (n) {
        nor[no++] = n.getX(i);
        nor[no++] = n.getY(i);
        nor[no++] = n.getZ(i);
      } else {
        nor[no++] = 0;
        nor[no++] = 1;
        nor[no++] = 0;
      }
      if (u) {
        uvs[uo++] = u.getX(i);
        uvs[uo++] = u.getY(i);
      } else {
        uvs[uo++] = 0;
        uvs[uo++] = 0;
      }
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) {
        idx[io++] = g.index.getX(i) + vertexOffset;
      }
    } else {
      for (let i = 0; i < p.count; i++) idx[io++] = i + vertexOffset;
    }
    vertexOffset += p.count;
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/**
 * @param {ContextoCabelo} ctx
 * @param {number} ang
 * @param {number} elev
 * @param {number} len
 * @param {number} curva
 * @param {number} largura
 * @param {number} passos
 */
export function fitaDoCouro(ctx, ang, elev, len, curva, largura, passos = 8) {
  const r = interpolar(0.38, 0.5, ctx.volume);
  const frente = Math.max(0, Math.sin(ang));
  const origem = new THREE.Vector3(
    Math.cos(ang) * r * Math.cos(elev),
    0.38 + Math.sin(elev) * 0.28 + (ctx.rng() - 0.5) * ctx.bagunca * 0.04,
    Math.sin(ang) * r * Math.cos(elev) * 0.88 - frente * 0.02
  );
  origem.x += (ctx.rng() - 0.5) * ctx.assimetria * 0.08;

  const curvaPts = [];
  for (let i = 0; i <= passos; i++) {
    const t = i / passos;
    const queda = len * suave(t);
    const abre = curva * t * t;
    const ruido = (ctx.rng() - 0.5) * ctx.bagunca * 0.06 * t;
    // mechas frontais caem para os lados, não no meio da cara
    const evitaFace = frente * t * 0.12;
    curvaPts.push(
      new THREE.Vector3(
        origem.x * (1 + abre * 0.18) +
          Math.cos(ang + 0.2) * ruido +
          Math.sign(origem.x || 0.01) * evitaFace,
        origem.y - queda,
        origem.z * (1 + abre * 0.08) -
          abre * 0.05 +
          Math.sin(ang) * abre * 0.08 +
          ruido -
          frente * t * 0.04
      )
    );
  }
  return geometriaFita(curvaPts, largura * interpolar(0.8, 1.25, ctx.volume));
}

function anelMechas(ctx, qtd, elev, lenBase, curva, largura) {
  const geos = [];
  // Evita o arco frontal pra não tapar o rosto
  const angIni = Math.PI * 0.22;
  const angSpan = Math.PI * 1.56;
  for (let i = 0; i < qtd; i++) {
    const ang = angIni + (i / Math.max(1, qtd - 1)) * angSpan + ctx.rng() * 0.05;
    const len =
      lenBase *
      interpolar(0.75, 1.25, ctx.comprimento) *
      (0.85 + ctx.rng() * 0.3);
    geos.push(fitaDoCouro(ctx, ang, elev, len, curva, largura));
  }
  return geos;
}

function franjaFrontal(ctx, qtd, len) {
  const geos = [];
  for (let i = 0; i < qtd; i++) {
    const u = i / Math.max(1, qtd - 1);
    const x = interpolar(-0.2, 0.2, u);
    const L = len * interpolar(0.25, 0.85, ctx.franja) * (0.85 + ctx.rng() * 0.2);
    const pts = [];
    for (let s = 0; s <= 6; s++) {
      const t = s / 6;
      pts.push(
        new THREE.Vector3(
          x + (ctx.rng() - 0.5) * ctx.bagunca * 0.015,
          0.42 - L * t * 0.7,
          0.34 + t * 0.02
        )
      );
    }
    geos.push(geometriaFita(pts, 0.035));
  }
  return geos;
}

/** @param {ContextoCabelo} ctx */
function construirCorteCurto(ctx) {
  const geos = [
    ...anelMechas(ctx, 18, 0.55, 0.22, 0.05, 0.05),
    ...anelMechas(ctx, 12, 0.15, 0.18, 0.08, 0.045),
    ...franjaFrontal(ctx, 5, 0.16),
  ];
  return mesclarGeometrias(geos);
}

/** @param {ContextoCabelo} ctx */
function construirBob(ctx) {
  const geos = [
    ...anelMechas(ctx, 20, 0.4, 0.42, 0.2, 0.055),
    ...anelMechas(ctx, 10, -0.1, 0.38, 0.25, 0.05),
    ...franjaFrontal(ctx, 7, 0.22),
  ];
  return mesclarGeometrias(geos);
}

/** @param {ContextoCabelo} ctx */
function construirCamadasMedias(ctx) {
  const geos = [
    ...anelMechas(ctx, 16, 0.5, 0.55, 0.18, 0.05),
    ...anelMechas(ctx, 14, 0.1, 0.7, 0.28, 0.048),
    ...anelMechas(ctx, 10, -0.25, 0.62, 0.32, 0.045),
    ...franjaFrontal(ctx, 6, 0.24),
  ];
  return mesclarGeometrias(geos);
}

/** @param {ContextoCabelo} ctx */
function construirLongoLiso(ctx) {
  const geos = [
    ...anelMechas(ctx, 14, 0.45, 0.95, 0.12, 0.048),
    ...anelMechas(ctx, 12, 0.05, 1.05, 0.18, 0.045),
    ...anelMechas(ctx, 10, -0.3, 0.9, 0.22, 0.042),
    ...franjaFrontal(ctx, 6, 0.28),
  ];
  return mesclarGeometrias(geos);
}

/** @param {ContextoCabelo} ctx */
function construirTwinTails(ctx) {
  const geos = [
    ...anelMechas(ctx, 12, 0.5, 0.28, 0.1, 0.045),
    ...franjaFrontal(ctx, 6, 0.2),
  ];
  const len = interpolar(0.55, 1.1, ctx.comprimento);
  for (const lado of [-1, 1]) {
    const base = new THREE.Vector3(lado * 0.32, 0.42, -0.05);
    for (let m = 0; m < 5; m++) {
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        pts.push(
          new THREE.Vector3(
            base.x + lado * 0.04 * t + (ctx.rng() - 0.5) * ctx.bagunca * 0.05,
            base.y - len * t,
            base.z - 0.05 * t + Math.sin(t * 4 + m) * 0.02
          )
        );
      }
      geos.push(geometriaFita(pts, 0.055 + m * 0.006));
    }
  }
  return mesclarGeometrias(geos);
}

/** @param {ContextoCabelo} ctx */
function construirRaboAlto(ctx) {
  const geos = [
    ...anelMechas(ctx, 10, 0.55, 0.22, 0.08, 0.042),
    ...franjaFrontal(ctx, 5, 0.18),
  ];
  const len = interpolar(0.5, 1.15, ctx.comprimento);
  const raiz = new THREE.Vector3(0, 0.55, -0.08);
  for (let m = 0; m < 8; m++) {
    const ang = (m / 8) * Math.PI * 2;
    const pts = [];
    for (let i = 0; i <= 11; i++) {
      const t = i / 11;
      pts.push(
        new THREE.Vector3(
          raiz.x + Math.cos(ang) * 0.04 * (1 + t) + (ctx.rng() - 0.5) * ctx.bagunca * 0.04,
          raiz.y - len * t * 0.95,
          raiz.z + Math.sin(ang) * 0.04 * (1 + t) - t * 0.08
        )
      );
    }
    geos.push(geometriaFita(pts, 0.038));
  }
  return mesclarGeometrias(geos);
}

/** @param {ContextoCabelo} ctx */
function construirTrancaLateral(ctx) {
  const geos = [
    ...anelMechas(ctx, 12, 0.45, 0.35, 0.12, 0.045),
    ...franjaFrontal(ctx, 5, 0.2),
  ];
  const lado = ctx.assimetria > 0.5 ? 1 : -1;
  const len = interpolar(0.55, 1.05, ctx.comprimento);
  const raiz = new THREE.Vector3(lado * 0.28, 0.4, 0.05);
  for (let m = 0; m < 3; m++) {
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const twist = Math.sin(t * Math.PI * 6 + m * 2.1) * 0.035;
      pts.push(
        new THREE.Vector3(
          raiz.x + lado * 0.08 * t + twist,
          raiz.y - len * t,
          raiz.z + Math.cos(t * Math.PI * 6 + m) * 0.03 - t * 0.05
        )
      );
    }
    geos.push(geometriaFita(pts, 0.032));
  }
  return mesclarGeometrias(geos);
}

/** @param {ContextoCabelo} ctx */
function construirHime(ctx) {
  const geos = [
    ...anelMechas(ctx, 14, 0.35, 0.75, 0.15, 0.05),
    ...anelMechas(ctx, 8, -0.15, 0.7, 0.2, 0.045),
  ];
  // franja reta pesada
  const qtd = 9;
  for (let i = 0; i < qtd; i++) {
    const u = i / (qtd - 1);
    const x = interpolar(-0.28, 0.28, u);
    const pts = [];
    const len = interpolar(0.18, 0.42, ctx.franja);
    for (let s = 0; s <= 6; s++) {
      const t = s / 6;
      pts.push(
        new THREE.Vector3(
          x + (ctx.rng() - 0.5) * 0.01,
          0.48 - len * t,
          0.36 + t * 0.02
        )
      );
    }
    geos.push(geometriaFita(pts, 0.04));
  }
  // mechas laterais face-framing
  for (const lado of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      pts.push(
        new THREE.Vector3(
          lado * (0.3 + t * 0.05),
          0.35 - interpolar(0.35, 0.7, ctx.comprimento) * t,
          0.25 - t * 0.05
        )
      );
    }
    geos.push(geometriaFita(pts, 0.04));
  }
  return mesclarGeometrias(geos);
}
