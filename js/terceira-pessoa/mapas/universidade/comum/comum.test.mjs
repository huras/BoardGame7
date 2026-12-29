import assert from "node:assert/strict";
import test from "node:test";
import { criarConexao, criarInterior, plantaNoMundo, validarPredio } from "./contrato-predio.js";
import { formaChanfrada } from "./kit/formas.js";
import { medirEscada, recortarVaos, subtrairFaixas } from "./kit/medidas.js";
import { assarGradeLuz, emissor } from "./luz/grade-luz.js";
import { criarPosicionamento, rumoDe } from "./posicionamento.js";

const perto = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`);

test("posicionamento leva e traz pontos", () => {
  const p = criarPosicionamento([10, 2, -5], 0.7);
  const m = p.paraMundo([3, 1, 4]);
  const l = p.paraLocal(m);
  perto(l.x, 3); perto(l.y, 1); perto(l.z, 4);
  const q = criarPosicionamento([0, 0, 0], Math.PI / 2).paraMundo([0, 0, 1]);
  perto(q.x, 1); perto(q.z, 0);
  const d = p.direcaoParaMundo([Math.sin(0.3), 0, Math.cos(0.3)]);
  perto(rumoDe(d.x, d.z), p.rumoParaMundo(0.3));
});

test("contrato transforma interior, conexões e planta", () => {
  const p = criarPosicionamento([100, 0, 50], Math.PI / 2);
  const i = criarInterior(p, { min: [-2, 0, -6], max: [2, 4, 6] });
  assert.ok(i.contem({ x: 105, y: 1, z: 50 }));
  assert.ok(!i.contem({ x: 100, y: 1, z: 55 }));
  const c = criarConexao(p, { id: "a", nome: "A", posicao: [0, 0, 6], rumo: 0, largura: 2, altura: 2.4 }, null);
  perto(c.posicao.x, 106);
  perto(c.rumo, Math.PI / 2);
  const pl = plantaNoMundo(p, { salas: [{ id: "s", nome: "S", x: [-2, 2], z: [-6, 6] }], portas: [{ id: "d", a: "s", b: "t", eixo: "z", plano: 6, faixa: [-1, 1] }], salaEm: (x, z) => (z > 0 ? "s" : null) });
  perto(pl.salas[0].x[1], 106);
  assert.equal(pl.portas[0].eixo, "x");
  perto(pl.portas[0].plano, 106);
  assert.equal(pl.salaEm(103, 50), "s");
  assert.throws(() => validarPredio({ id: "x" }));
});

test("recorte de vãos preserva a área cheia", () => {
  const vaos = [{ u: [1, 3], v: [1, 2] }, { u: [5, 6], v: [0, 2] }];
  const area = recortarVaos([0, 10], [0, 4], vaos).reduce((s, t) => s + (t.u[1] - t.u[0]) * (t.v[1] - t.v[0]), 0);
  perto(area, 36);
  assert.deepEqual(subtrairFaixas([0, 10], [[2, 3], [9, 12]]), [[0, 2], [3, 9]]);
  assert.equal(medirEscada(3.6, 6).degraus, 20);
});

test("caixa chanfrada tem faces voltadas para fora", () => {
  const f = formaChanfrada(2, 1, 0.5, 0.05);
  const P = (i) => f.pos.slice(i * 3, i * 3 + 3);
  for (let i = 0; i < f.idx.length; i += 3) {
    const [a, b, c] = [P(f.idx[i]), P(f.idx[i + 1]), P(f.idx[i + 2])];
    const u = b.map((v, k) => v - a[k]), v = c.map((w, k) => w - a[k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    assert.ok(n[0] * a[0] + n[1] * a[1] + n[2] * a[2] > 0);
  }
});

test("grade de luz respeita direção e obstáculos", () => {
  const g = assarGradeLuz({
    caixa: { min: [0, 0, 0], max: [10, 4, 10] },
    resolucao: [10, 4, 10],
    obstaculos: [{ min: [5, 0, 0], max: [5.5, 4, 5] }],
    emissores: [emissor([0, 2, 5], [0, 2, 0], [0, 0, 5], [1, 0, 0], [2, 2, 2])],
  });
  assert.ok(g.amostrar([2, 2, 7], 1).cor[0] > g.amostrar([2, 2, 7], 0).cor[0]);
  assert.ok(g.amostrar([8, 2, 8], 1).cor[0] > g.amostrar([8, 2, 1], 1).cor[0]);
});
