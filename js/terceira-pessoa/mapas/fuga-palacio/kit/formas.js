import * as THREE from "three";

/** Formas reaproveitadas pelo kit de arquitetura. */

const cache = new Map();
function lembrar(chave, criar) {
  let g = cache.get(chave);
  if (!g) cache.set(chave, (g = criar()));
  return g;
}

const torno = (pontos, lados = 16) => new THREE.LatheGeometry(pontos.map(([r, y]) => new THREE.Vector2(r, y)), lados);

/** Cúpula de raio 1 e altura ~1.15, com leve bojo. */
export const cupula = (lados = 20) =>
  lembrar(`cupula${lados}`, () => {
    const pts = [];
    for (let i = 0; i <= 10; i += 1) {
      const t = i / 10;
      const a = t * Math.PI * 0.5;
      const bojo = 1 + 0.08 * Math.sin(t * Math.PI);
      pts.push([Math.max(0.001, Math.cos(a) * bojo), Math.sin(a) * 1.1 + t * t * 0.12]);
    }
    return torno(pts, lados);
  });

export const esfera = (detalhe = 1) => lembrar(`esfera${detalhe}`, () => new THREE.IcosahedronGeometry(1, detalhe));

export const vaso = () =>
  lembrar("vaso", () => torno([[0.001, 0], [0.22, 0], [0.34, 0.3], [0.3, 0.6], [0.16, 0.78], [0.2, 0.9], [0.14, 0.9], [0.12, 0.8]], 12));

export const bacia = () =>
  lembrar("bacia", () => torno([[0.001, 0], [0.2, 0.02], [0.42, 0.18], [0.55, 0.4], [0.5, 0.42], [0.38, 0.22], [0.001, 0.12]], 16));

export const balaustre = () =>
  lembrar("balaustre", () => torno([[0.09, 0], [0.09, 0.06], [0.05, 0.1], [0.08, 0.25], [0.04, 0.5], [0.07, 0.6], [0.07, 0.65]], 8));

export const capitel = () =>
  lembrar("capitel", () => torno([[1, 0], [1.08, 0.1], [1.02, 0.18], [1.15, 0.45], [1.4, 0.75], [1.45, 0.9], [0.001, 0.9]], 16));

export const baseColuna = () =>
  lembrar("baseColuna", () => torno([[1.4, 0], [1.4, 0.2], [1.25, 0.3], [1.3, 0.42], [1.05, 0.6], [1, 0.7]], 16));

/**
 * Parede com vão em arco, centrada em X, apoiada em y = 0 e com espessura em Z.
 * @param {number} largura @param {number} altura @param {number} espessura
 * @param {number} vao largura do vão @param {number} mola altura onde o arco começa
 */
export function paredeArco(largura, altura, espessura, vao, mola, segmentos = 12) {
  const chave = `arco${[largura, altura, espessura, vao, mola, segmentos].map((v) => v.toFixed(2)).join(",")}`;
  return lembrar(chave, () => {
    const r = vao / 2;
    const s = new THREE.Shape();
    s.moveTo(-largura / 2, 0);
    s.lineTo(-r, 0);
    s.lineTo(-r, mola);
    s.absarc(0, mola, r, Math.PI, 0, true);
    s.lineTo(r, 0);
    s.lineTo(largura / 2, 0);
    s.lineTo(largura / 2, altura);
    s.lineTo(-largura / 2, altura);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: espessura, bevelEnabled: false, curveSegments: segmentos });
    g.translate(0, 0, -espessura / 2);
    return g;
  });
}

/** Moldura em arco (meia-volta) de raio interno `r`. */
export function molduraArco(r, faixa, espessura, segmentos = 12) {
  return lembrar(`moldura${r.toFixed(2)},${faixa.toFixed(2)},${espessura.toFixed(2)}`, () => {
    const s = new THREE.Shape();
    s.absarc(0, 0, r + faixa, 0, Math.PI, false);
    s.lineTo(-r, 0);
    s.absarc(0, 0, r, Math.PI, 0, true);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: espessura, bevelEnabled: false, curveSegments: segmentos });
    g.translate(0, 0, -espessura / 2);
    return g;
  });
}

/** Silhueta de janela em arco, plana no XY. */
export const janelaArco = () =>
  lembrar("janela", () => {
    const s = new THREE.Shape();
    s.moveTo(-0.5, 0);
    s.lineTo(0.5, 0);
    s.lineTo(0.5, 1);
    s.absarc(0, 1, 0.5, 0, Math.PI, false);
    s.closePath();
    return new THREE.ShapeGeometry(s, 6);
  });

/** Ameia pontuda de muralha. */
export const ameia = () =>
  lembrar("ameia", () => {
    const s = new THREE.Shape();
    s.moveTo(-0.5, 0);
    s.lineTo(0.5, 0);
    s.lineTo(0.5, 0.4);
    s.lineTo(0, 1);
    s.lineTo(-0.5, 0.4);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
    g.translate(0, 0, -0.5);
    return g;
  });

/** Anel horizontal. */
export function anel(r0, r1, lados = 48) {
  return lembrar(`anel${r0},${r1},${lados}`, () => {
    const g = new THREE.RingGeometry(r0, r1, lados);
    g.rotateX(-Math.PI / 2);
    return g;
  });
}

export const cone = (lados = 8) => lembrar(`cone${lados}`, () => new THREE.ConeGeometry(1, 1, lados));
