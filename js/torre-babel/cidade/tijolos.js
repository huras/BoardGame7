import * as THREE from "three";
import { hash } from "../geometria-babel.js";

/** Tijolo queimado e tijolo cru, antes da variação de cada peça. */
export const COR_TIJOLO_QUEIMADO = [0.6, 0.29, 0.16];
export const COR_TIJOLO_CRU = [0.56, 0.44, 0.31];
const COR_ESTRADO = [0.33, 0.22, 0.13];
const COR_CORDA = [0.2, 0.15, 0.1];
/** Folga entre tijolos vizinhos (a junta seca da pilha). */
const JUNTA = 0.012;
const ALTURA_ESTRADO = 0.16;

/** Real do fardo içado pelos guindastes e talhas (o mesmo tamanho do antigo bloco de carga). */
export const FARDO = { largura: 1.5, altura: 1.2, profundidade: 1.5 };

const FACES = [
  { n: [1, 0, 0], c: (b) => [[b[1], b[2], b[5]], [b[1], b[2], b[4]], [b[1], b[3], b[4]], [b[1], b[3], b[5]]] },
  { n: [-1, 0, 0], c: (b) => [[b[0], b[2], b[4]], [b[0], b[2], b[5]], [b[0], b[3], b[5]], [b[0], b[3], b[4]]] },
  { n: [0, 1, 0], c: (b) => [[b[0], b[3], b[4]], [b[0], b[3], b[5]], [b[1], b[3], b[5]], [b[1], b[3], b[4]]] },
  { n: [0, -1, 0], c: (b) => [[b[0], b[2], b[5]], [b[0], b[2], b[4]], [b[1], b[2], b[4]], [b[1], b[2], b[5]]] },
  { n: [0, 0, 1], c: (b) => [[b[0], b[2], b[5]], [b[1], b[2], b[5]], [b[1], b[3], b[5]], [b[0], b[3], b[5]]] },
  { n: [0, 0, -1], c: (b) => [[b[1], b[2], b[4]], [b[0], b[2], b[4]], [b[0], b[3], b[4]], [b[1], b[3], b[4]]] },
];
const FACE_FUNDO = 3;

/**
 * Acumula caixas alinhadas aos eixos (com cor por vértice) num buffer não
 * indexado. `semFundo` pula a face de baixo, que fica sempre encostada.
 */
export function criarAcumuladorCaixas() {
  const pos = [];
  const nor = [];
  const cor = [];

  function caixa(x0, x1, y0, y1, z0, z1, c, semFundo = false) {
    const b = [x0, x1, y0, y1, z0, z1];
    for (let f = 0; f < FACES.length; f++) {
      if (semFundo && f === FACE_FUNDO) continue;
      const q = FACES[f].c(b);
      const n = FACES[f].n;
      for (const i of [0, 1, 2, 0, 2, 3]) {
        pos.push(q[i][0], q[i][1], q[i][2]);
        nor.push(n[0], n[1], n[2]);
        cor.push(c[0], c[1], c[2]);
      }
    }
  }

  /** Geometria qualquer já transformada por `matriz`, pintada com `c` (ou com a cor própria dela). */
  function geometria(geo, matriz, c = null) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(matriz);
    const ps = g.attributes.position;
    const ns = g.attributes.normal;
    const cs = g.attributes.color;
    for (let i = 0; i < ps.count; i++) {
      pos.push(ps.getX(i), ps.getY(i), ps.getZ(i));
      nor.push(ns.getX(i), ns.getY(i), ns.getZ(i));
      if (c) cor.push(c[0], c[1], c[2]);
      else if (cs) cor.push(cs.getX(i), cs.getY(i), cs.getZ(i));
      else cor.push(1, 1, 1);
    }
    g.dispose();
  }

  function criar() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(cor, 3));
    geo.computeBoundingSphere();
    return geo;
  }

  return { caixa, geometria, criar, get vazio() { return pos.length === 0; } };
}

function variarCor(base, semente, saida) {
  const v = 0.82 + hash(semente, 1) * 0.3;
  const queimado = hash(semente, 2) < 0.08 ? 0.72 : 1;
  const tom = (hash(semente, 3) - 0.5) * 0.06;
  saida[0] = base[0] * v * queimado * (1 + tom);
  saida[1] = base[1] * v * queimado;
  saida[2] = base[2] * v * queimado * (1 - tom);
  return saida;
}

/**
 * Pilha de tijolos pequenos em fiadas cruzadas (uma fiada deitada ao longo
 * de x, a seguinte ao longo de z), só com a casca visível. As medidas são as
 * reais; `tijolosX` = quantos tijolos cabem ao longo de x numa fiada par.
 * Com `estrado` ela fica sobre um estrado de madeira e, com `cordas`,
 * amarrada por duas cintas. Com `normalizar` ela vira a caixa unitária
 * centrada na origem (para ocupar o lugar de uma caixa escalada).
 */
export function geometriaPilhaTijolos({
  largura,
  altura,
  profundidade,
  tijolosX = 3,
  estrado = false,
  cordas = false,
  cor = COR_TIJOLO_QUEIMADO,
  semente = 1,
  normalizar = false,
  acumulador = null,
} = {}) {
  const a = acumulador ?? criarAcumuladorCaixas();
  const y0 = estrado ? ALTURA_ESTRADO : 0;
  const comprimento = largura / tijolosX;
  const meio = comprimento / 2;
  const fiadas = Math.max(1, Math.round((altura - y0) / (meio * 0.6)));
  const h = (altura - y0) / fiadas;
  const c = [0, 0, 0];
  const x0 = -largura / 2;
  const z0 = -profundidade / 2;

  if (estrado) {
    for (const z of [-0.4, 0, 0.4]) {
      const zc = z * profundidade;
      a.caixa(x0, -x0, 0, ALTURA_ESTRADO - 0.05, zc - 0.06, zc + 0.06, COR_ESTRADO, true);
    }
    const tabuas = Math.max(3, Math.round(profundidade / 0.22));
    for (let k = 0; k < tabuas; k++) {
      const z = z0 + ((k + 0.5) / tabuas) * profundidade;
      const meiaTabua = (profundidade / tabuas) * 0.42;
      a.caixa(x0 - 0.04, -x0 + 0.04, ALTURA_ESTRADO - 0.05, ALTURA_ESTRADO, z - meiaTabua, z + meiaTabua, COR_ESTRADO, true);
    }
  }

  for (let f = 0; f < fiadas; f++) {
    const deitadoX = f % 2 === 0;
    const nx = deitadoX ? tijolosX : Math.max(1, Math.round(largura / meio));
    const nz = deitadoX ? Math.max(1, Math.round(profundidade / meio)) : Math.max(1, Math.round(profundidade / comprimento));
    const sx = largura / nx;
    const sz = profundidade / nz;
    const yb = y0 + f * h;
    const topo = f === fiadas - 1;
    for (let i = 0; i < nx; i++) {
      for (let k = 0; k < nz; k++) {
        const borda = i === 0 || k === 0 || i === nx - 1 || k === nz - 1;
        if (!borda && !topo) continue;
        const s = semente * 977 + f * 131 + i * 17 + k;
        const dx = (hash(s, 4) - 0.5) * JUNTA * 1.5;
        const dz = (hash(s, 5) - 0.5) * JUNTA * 1.5;
        const bx = x0 + i * sx + dx;
        const bz = z0 + k * sz + dz;
        a.caixa(bx + JUNTA, bx + sx - JUNTA, yb, yb + h - JUNTA * 0.6, bz + JUNTA, bz + sz - JUNTA, variarCor(cor, s, c), true);
      }
    }
  }

  if (cordas) {
    const e = 0.03;
    const xs = [-largura * 0.28, largura * 0.28];
    for (const x of xs) {
      a.caixa(x - e, x + e, y0, altura + e, z0 - e, z0, COR_CORDA, true);
      a.caixa(x - e, x + e, y0, altura + e, -z0, -z0 + e, COR_CORDA, true);
      a.caixa(x - e, x + e, altura, altura + e, z0 - e, -z0 + e, COR_CORDA, true);
    }
  }

  if (acumulador) return null;
  const geo = a.criar();
  if (normalizar) {
    geo.translate(0, -altura / 2, 0);
    geo.scale(1 / largura, 1 / altura, 1 / profundidade);
    geo.computeBoundingSphere();
  }
  return geo;
}

/** Fardo de carga: pilha de tijolos queimados sobre estrado, amarrada, na caixa unitária. */
export function geometriaFardoTijolos() {
  return geometriaPilhaTijolos({ ...FARDO, tijolosX: 3, estrado: true, cordas: true, normalizar: true, semente: 3 });
}

/**
 * Pilha solta e neutra (tons de cinza claro) na caixa unitária: a cor do
 * tijolo (cru ou queimado) vem da instância.
 */
export function geometriaPilhaNeutra() {
  return geometriaPilhaTijolos({
    largura: 0.9, altura: 0.48, profundidade: 0.9, tijolosX: 2, cor: [1, 1, 1], normalizar: true, semente: 7,
  });
}

/** Tijolo solto (caixa unitária com a base em y = 0), para os campos de secagem. */
export function geometriaTijolo() {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  geo.deleteAttribute("uv");
  return geo;
}

/** Tijolos com cor por vértice (pilhas, fardos e o que o jogador carrega). */
export function criarMaterialTijolo() {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, flatShading: true });
}

/**
 * Tijolos postos para secar: cada instância traz a fase do seu ciclo em
 * `aFaseSecagem`. O tijolo sai escuro e úmido da forma, clareia ao sol e
 * some quando a fileira é recolhida para o forno.
 */
export function criarMaterialSecagem(uTempo, periodo) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTempo = uTempo;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uTempo;\nattribute float aFaseSecagem;\nvarying float vSecagem;",
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
  float cicloSecagem = fract(uTempo / ${periodo.toFixed(1)} + aFaseSecagem);
  vSecagem = smoothstep(0.02, 0.75, cicloSecagem);
  transformed *= 1.0 - step(0.93, cicloSecagem);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vSecagem;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
  vec3 umido = vec3(${COR_TIJOLO_CRU.map((v) => (v * 0.55).toFixed(3)).join(", ")});
  vec3 seco = vec3(${COR_TIJOLO_CRU.map((v) => (v * 1.18).toFixed(3)).join(", ")});
  diffuseColor.rgb *= mix(umido, seco, vSecagem);`,
      );
  };
  material.customProgramCacheKey = () => "babel-tijolo-secagem";
  return material;
}
