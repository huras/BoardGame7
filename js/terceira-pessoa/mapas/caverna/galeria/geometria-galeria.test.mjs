import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { criarLote } from "../../fabrica/kit-modular.js";
import {
  deslocarPolilinha,
  faixaExtrudada,
  fitaInterna,
  geometriaCostela,
  geometriaPortico,
  montarBerco,
  montarFachada,
  trechosFita,
} from "./geometria-galeria.js";
import { BERCOS, GALERIA, perfilInterno } from "./medidas-galeria.js";

const caixa = (geo) => {
  geo.computeBoundingBox();
  return geo.boundingBox;
};

/** Distância de um ponto à reta que passa por a e b (plano z, y). */
function distanciaReta(p, a, b) {
  const dz = b[0] - a[0];
  const dy = b[1] - a[1];
  return Math.abs(dz * (a[1] - p[1]) - dy * (a[0] - p[0])) / Math.hypot(dz, dy);
}

/** Materiais de mentira: o lote só usa o material como chave (e `userData.metrosUv`). */
function materiaisFalsos() {
  return new Proxy({}, { get: (alvo, nome) => (alvo[nome] ??= new THREE.MeshBasicMaterial({ name: String(nome) })) });
}

test("deslocamento: cada trecho deslocado fica paralelo e à distância pedida, para fora do perfil", () => {
  const p = perfilInterno();
  const d = 3;
  const fora = deslocarPolilinha(p, d);
  for (let i = 0; i < p.length - 1; i += 1) {
    assert.ok(Math.abs(distanciaReta(fora[i], p[i], p[i + 1]) - d) < 1e-9);
    assert.ok(Math.abs(distanciaReta(fora[i + 1], p[i], p[i + 1]) - d) < 1e-9);
  }
  assert.ok(fora[0][0] < p[0][0], "perna do fundo engrossa para trás");
  assert.ok(fora[5][0] > p[5][0], "perna da frente engrossa para fora");
  assert.ok(fora[2][1] > p[2][1] && fora[3][1] > p[3][1], "teto engrossa para cima");
});

test("pórtico e costela: por dentro da casca, do chão ao teto, sem passar do perfil", () => {
  const portico = caixa(geometriaPortico());
  const { largura } = GALERIA.portico;
  assert.ok(Math.abs(portico.max.x - portico.min.x - largura) < 1e-6);
  // O bisel alarga o contorno em até 0,4 m (entra na casca e no piso).
  assert.ok(Math.abs(portico.min.z - GALERIA.fundo) < 0.45 && Math.abs(portico.max.z - GALERIA.frente) < 0.45);
  assert.ok(Math.abs(portico.max.y - GALERIA.topo) < 0.45 && Math.abs(portico.min.y - GALERIA.piso) < 0.45);

  const geo = geometriaCostela();
  const costela = caixa(geo);
  assert.ok(costela.max.y <= GALERIA.topo + 0.3 && costela.min.z >= GALERIA.fundo - 0.3);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    assert.ok(Number.isFinite(pos.getX(i) + pos.getY(i) + pos.getZ(i)));
    // Sem perna na frente: nada da costela desce perto da abertura.
    if (pos.getZ(i) > GALERIA.frente - 10) assert.ok(pos.getY(i) > GALERIA.pe - GALERIA.costela.espessura * 2);
  }
});

test("faixa extrudada: normais saem do volume (faces viradas para fora)", () => {
  const geo = faixaExtrudada([[0, 0], [0, 10], [10, 10]], 2, 4).toNonIndexed();
  const pos = geo.attributes.position;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  const centro = new THREE.Vector3();
  let fora = 0;
  let total = 0;
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);
    n.subVectors(b, a).cross(c.clone().sub(a));
    if (n.lengthSq() < 1e-12) continue;
    centro.copy(a).add(b).add(c).divideScalar(3);
    // Ponto do miolo da faixa mais perto: um pouco para dentro da face na direção oposta à normal.
    const teste = centro.clone().addScaledVector(n.normalize(), 0.05);
    const z = teste.z;
    const y = teste.y;
    const x = teste.x;
    const dentro = Math.abs(x) < 2 && ((z >= -2 && z <= 0 && y >= 0 && y <= 12) || (y >= 10 && y <= 12 && z >= -2 && z <= 10));
    total += 1;
    if (!dentro) fora += 1;
  }
  assert.ok(fora / total > 0.98, `${fora}/${total} faces viradas para fora`);
});

test("fita de luz: virada para dentro da galeria (para baixo no teto)", () => {
  const trechos = trechosFita();
  const yTeto = trechos[1][1];
  assert.ok(Math.abs(yTeto - (GALERIA.topo - GALERIA.costela.espessura)) < 1e-6, "fita na face de baixo da costela");
  const geo = fitaInterna(trechos, 0.6);
  const normal = geo.attributes.normal;
  const pos = geo.attributes.position;
  const idx = geo.index.array;
  let noTeto = 0;
  for (let f = 0; f < idx.length; f += 3) {
    const ys = [0, 1, 2].map((k) => pos.getY(idx[f + k]));
    if (!ys.every((y) => Math.abs(y - yTeto) < 0.2)) continue;
    noTeto += 1;
    assert.ok(normal.getY(idx[f]) < -0.99, "fita do teto olha para baixo");
  }
  assert.ok(noTeto > 0);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ref = new THREE.Vector3();
  for (let f = 0; f < idx.length; f += 3) {
    a.fromBufferAttribute(pos, idx[f]);
    b.fromBufferAttribute(pos, idx[f + 1]);
    c.fromBufferAttribute(pos, idx[f + 2]);
    const face = b.clone().sub(a).cross(c.clone().sub(a));
    ref.fromBufferAttribute(normal, idx[f]);
    assert.ok(face.dot(ref) > 0, "enrolamento bate com a normal");
  }
});

test("berço e fachada montam dentro da baía, com colisões e janelas", () => {
  const m = materiaisFalsos();
  const l = criarLote("teste");
  const colisoes = montarBerco(l, m);
  assert.equal(colisoes.length, BERCOS.selas.length * 3);
  for (const c of colisoes) assert.ok(Math.abs(c.centro[0]) + c.medidas[0] / 2 < GALERIA.largura / 2 - GALERIA.portico.largura);
  const fachada = montarFachada(l, m);
  assert.ok(fachada.janelas.length > 40);
  for (const j of fachada.janelas) {
    assert.ok(Math.abs(j.x) < GALERIA.largura / 2);
    assert.ok(j.z > GALERIA.fundo && j.z < GALERIA.fundo + GALERIA.fachada.profundidade);
  }
  assert.ok(fachada.colunas.every((c) => Math.abs(c.x) > GALERIA.porta.largura));
  const grupo = new THREE.Group();
  const geos = l.finalizar(grupo);
  assert.ok(geos.length > 5);
  const limites = new THREE.Box3().setFromObject(grupo);
  assert.ok(limites.max.x <= GALERIA.largura / 2 + 0.5 && limites.min.x >= -GALERIA.largura / 2 - 0.5);
  assert.ok(limites.min.z >= GALERIA.fundo - 0.5);
});
