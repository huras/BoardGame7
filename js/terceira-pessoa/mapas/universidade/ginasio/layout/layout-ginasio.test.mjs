import assert from "node:assert/strict";
import test from "node:test";
import { INCLINACAO_MAXIMA_ESCADA } from "../../comum/kit/medidas.js";
import * as L from "./layout-ginasio.js";
import { criarNavegacao } from "./navegacao.js";
import { CESTAS, FIBA, QUADRA, QUADRAS_TREINO, areaDaQuadra, pontoDaQuadra } from "./quadra.js";

const cruza = (a, b) => a.x[0] < b.x[1] && a.x[1] > b.x[0] && a.z[0] < b.z[1] && a.z[1] > b.z[0];
const nav = criarNavegacao(0.2);

test("quadra oficial com faixa de escape livre", () => {
  assert.equal(QUADRA.comprimento, 28);
  assert.equal(QUADRA.largura, 15);
  const segura = areaDaQuadra(QUADRA, FIBA.escape);
  assert.ok(segura.x[1] <= L.PISO.x && segura.z[1] <= L.PISO.z);
  for (const r of [...L.LAJES, ...L.RAMPAS, ...L.BARREIRAS]) assert.ok(!cruza(r, segura), JSON.stringify(r));
  assert.equal(QUADRAS_TREINO.length, 2);
  for (const q of QUADRAS_TREINO) {
    const a = areaDaQuadra(q);
    assert.ok(a.x[0] > -L.PISO.x && a.x[1] < L.PISO.x && a.z[0] > -L.PISO.z && a.z[1] < L.PISO.z);
    for (const r of [...L.LAJES, ...L.RAMPAS, ...L.BARREIRAS]) assert.ok(!cruza(r, a));
  }
});

test("cestas alinhadas aos garrafões", () => {
  assert.equal(CESTAS.filter((c) => c.tipo === "teto").length, 2);
  assert.equal(CESTAS.filter((c) => c.tipo === "parede").length, 2);
  for (const c of CESTAS) {
    const q = [QUADRA, ...QUADRAS_TREINO].find((k) => k.id === c.quadra);
    const [x, z] = pontoDaQuadra(q, c.lado * (q.comprimento / 2 - 1.575), 0);
    assert.ok(Math.hypot(c.aro[0] - x, c.aro[2] - z) < 1e-9);
    assert.equal(c.aro[1], 3.05);
    const fx = Math.sin(c.rumo), fz = Math.cos(c.rumo);
    assert.ok(fx * (q.centro[0] - x) + fz * (q.centro[1] - z) > 0);
  }
});

test("portas longe das cestas e proteção atrás delas", () => {
  assert.equal(L.PROTECOES.length, CESTAS.length);
  for (const c of L.CORREDORES) {
    const [x, z] = L.LADOS[c.lado].ponto(c.s, 0);
    for (const p of L.PROTECOES) {
      assert.ok(!cruza(c, { x: [p.x[0] - 0.2, p.x[1] + 0.2], z: [p.z[0] - 0.2, p.z[1] + 0.2] }));
      assert.ok(Math.hypot(x - p.centro[0], z - p.centro[1]) > 3);
    }
  }
});

test("escadas com inclinação caminhável", () => {
  for (const e of L.ESCADAS) {
    assert.ok(e.inclinacao <= INCLINACAO_MAXIMA_ESCADA, e.id);
    assert.ok(e.espelho <= 0.25 && e.largura >= 1.2, e.id);
  }
  for (const a of L.ARQUIBANCADAS) {
    assert.ok(a.corredores.length >= 2);
    for (const [s0, s1] of a.corredores) {
      const r = a.ref.ret(s0, s1, 0, a.fundo);
      for (const c of L.CORREDORES) assert.ok(!cruza(r, c), `${a.id} sobre ${c.id}`);
    }
  }
});

test("toda área é alcançável a partir da quadra", () => {
  const chega = nav.alcancaveis([0, 0, 0]);
  assert.ok(chega(L.PONTO_INICIAL));
  for (const [id, p] of Object.entries(L.PONTOS)) assert.ok(chega(p.posicao), `${id} ${p.posicao}`);
  for (const p of L.ROTA) assert.ok(chega(p), `rota ${p}`);
});

test("nenhuma beirada alta sem guarda-corpo", () => {
  const livres = nav.beiradasLivres([0, 0, 0]);
  assert.deepEqual(livres.slice(0, 8), []);
});
