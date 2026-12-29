import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { TAMBOR } from "./tipos-destrutiveis.js";

/**
 * Geometrias dos props, todas com grupos de material compatíveis com `materiais-destrutiveis.js`:
 * caixa unitária (escalada pela aresta na instância) = [face, quinas]; tambor = [corpo, tampas].
 */

/** Cópia não indexada (`mergeGeometries` exige todas iguais); a original fica com quem chamou. */
function semIndice(g) {
  return g.index ? g.toNonIndexed() : g.clone();
}

/** Ripas/cantoneiras nas 12 arestas de um cubo unitário, saltando `saliencia` para fora. */
function arestas(espessura, saliencia) {
  const partes = [];
  const meio = 0.5 - espessura / 2 + saliencia;
  const comprimento = 1 + saliencia * 2;
  for (const eixo of ["x", "y", "z"]) {
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        const g =
          eixo === "x" ? new THREE.BoxGeometry(comprimento, espessura, espessura)
            : eixo === "y" ? new THREE.BoxGeometry(espessura, comprimento, espessura)
              : new THREE.BoxGeometry(espessura, espessura, comprimento);
        if (eixo === "x") g.translate(0, a * meio, b * meio);
        else if (eixo === "y") g.translate(a * meio, 0, b * meio);
        else g.translate(a * meio, b * meio, 0);
        partes.push(g);
      }
    }
  }
  const unidas = mergeGeometries(partes);
  for (const p of partes) p.dispose();
  return unidas;
}

/**
 * Caixa de aresta 1 com quinas chanfradas e ripas nas arestas (madeira: tábua; metal: cantoneira).
 * @param {{ espessura: number, saliencia: number, chanfro: number }} estilo
 */
export function criarGeometriaCaixa({ espessura, saliencia, chanfro }) {
  const corpo = new RoundedBoxGeometry(1, 1, 1, 2, chanfro);
  const bordas = arestas(espessura, saliencia);
  const partes = [semIndice(corpo), semIndice(bordas)];
  const geo = mergeGeometries(partes, true);
  for (const g of [corpo, bordas, ...partes]) g.dispose();
  return geo;
}

export const ESTILO_CAIXA = {
  caixaMadeira: { espessura: 0.1, saliencia: 0.012, chanfro: 0.02 },
  caixaMetal: { espessura: 0.06, saliencia: 0.006, chanfro: 0.025 },
  caixaAco: { espessura: 0.14, saliencia: 0.01, chanfro: 0.03 },
};

/**
 * Tambor de 200 L em torno do eixo Y, centrado: corpo torneado com frisos de borda e dois aros
 * de rolagem (UV: u = volta, v = altura), tampas embutidas com as duas bocas rosqueadas.
 */
export function criarGeometriaTambor() {
  const r = TAMBOR.raio;
  const h = TAMBOR.altura / 2;
  const aro = TAMBOR.altura / 6;
  const perfil = [
    [r - 0.012, -h + 0.012],
    [r - 0.012, -h],
    [r + 0.002, -h],
    [r + 0.004, -h + 0.012],
    [r - 0.004, -h + 0.026],
    [r - 0.006, -aro - 0.022],
    [r + 0.006, -aro - 0.01],
    [r + 0.006, -aro + 0.01],
    [r - 0.006, -aro + 0.022],
    [r - 0.006, aro - 0.022],
    [r + 0.006, aro - 0.01],
    [r + 0.006, aro + 0.01],
    [r - 0.006, aro + 0.022],
    [r - 0.004, h - 0.026],
    [r + 0.004, h - 0.012],
    [r + 0.002, h],
    [r - 0.012, h],
    [r - 0.012, h - 0.012],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const corpo = new THREE.LatheGeometry(perfil, 40);
  const pos = corpo.attributes.position;
  const uv = corpo.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) uv.setY(i, (pos.getY(i) + h) / (h * 2));
  uv.needsUpdate = true;

  const tampaCima = new THREE.CircleGeometry(r - 0.012, 40);
  tampaCima.rotateX(-Math.PI / 2);
  tampaCima.translate(0, h - 0.012, 0);
  const tampaBaixo = new THREE.CircleGeometry(r - 0.012, 40);
  tampaBaixo.rotateX(Math.PI / 2);
  tampaBaixo.translate(0, -h + 0.012, 0);
  const bocas = [
    [0.17, 0, 0.032],
    [-0.15, 0.08, 0.02],
  ].map(([x, z, raio]) => {
    const b = new THREE.CylinderGeometry(raio, raio * 1.1, 0.016, 12);
    b.translate(x, h - 0.004, z);
    return b;
  });
  const pecasTampa = [tampaCima, tampaBaixo, ...bocas].map(semIndice);
  const tampas = mergeGeometries(pecasTampa);
  const corpoSemIndice = semIndice(corpo);
  const geo = mergeGeometries([corpoSemIndice, tampas], true);
  for (const g of [corpo, tampaCima, tampaBaixo, ...bocas, ...pecasTampa, corpoSemIndice, tampas]) g.dispose();
  return geo;
}

/** Destroço de tábua: cubo unitário (a instância escala para a medida da peça). */
export function criarGeometriaTabua() {
  return new THREE.BoxGeometry(1, 1, 1);
}

/** Medidas da chapa rasgada do tambor (casca de 1/6 da volta, meia altura). */
export const CHAPA = { abertura: Math.PI / 3, altura: TAMBOR.altura / 2, meias: { x: 0.15, y: TAMBOR.altura / 4, z: 0.035 } };

/** Chapa curva do tambor estourado, centrada na própria caixa envolvente (concavidade em -Z). */
export function criarGeometriaChapa() {
  const geo = new THREE.CylinderGeometry(TAMBOR.raio, TAMBOR.raio, CHAPA.altura, 8, 2, true, -CHAPA.abertura / 2, CHAPA.abertura);
  geo.translate(0, 0, -TAMBOR.raio * (1 + Math.cos(CHAPA.abertura / 2)) / 2);
  // Amassado: empurra vértices ao acaso para a chapa não parecer recortada à máquina.
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i);
    pos.setZ(i, pos.getZ(i) + Math.sin(y * 13 + pos.getX(i) * 21) * 0.018);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Tampa solta do tambor (disco grosso). */
export function criarGeometriaTampaSolta() {
  return new THREE.CylinderGeometry(TAMBOR.raio - 0.01, TAMBOR.raio - 0.01, 0.02, 24);
}

/**
 * Quadrado unitário no plano XY (normal +Z) com UV numa célula do atlas 2 × 2 de furos.
 * @param {number} celula 0..3
 */
export function criarGeometriaDecalque(celula) {
  const geo = new THREE.PlaneGeometry(1, 1);
  const uv = geo.attributes.uv;
  const u0 = (celula % 2) * 0.5;
  const v0 = 0.5 - Math.floor(celula / 2) * 0.5;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, u0 + uv.getX(i) * 0.5, v0 + uv.getY(i) * 0.5);
  uv.needsUpdate = true;
  return geo;
}

/** Poça: quadrado unitário deitado (normal +Y). */
export function criarGeometriaPoca() {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  return geo;
}
