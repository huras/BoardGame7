import assert from "node:assert/strict";
import test from "node:test";
import { eixoUniforme, malhar } from "./malhador.js";
import { criarCampo, criarEscultura, distanciaPeca } from "./sdf.js";

const SECOES = [[0, 0.1, 0.06, 0.08], [0.5, 0.08, 0.05, 0.05], [1, 0.12, 0.07, 0.06]];

test("perfil respeita os raios de cada seção", () => {
  const p = criarEscultura().perfil([0, 0, 0], [0, 1, 0], SECOES);
  assert.ok(distanciaPeca(p, 0, 0.5, 0) < -0.04);
  assert.ok(Math.abs(distanciaPeca(p, 0.08, 0.5, 0)) < 1e-3);
  assert.ok(Math.abs(distanciaPeca(p, 0, 0, 0.06)) < 1e-3);
  assert.ok(Math.abs(distanciaPeca(p, 0, 0, -0.08)) < 1e-3);
  assert.ok(Math.abs(distanciaPeca(p, 0, 1.02, 0)) < 1e-3);
  assert.ok(distanciaPeca(p, 0, -0.1, 0) > 0.05);
});

test("perfil inclinado gera malha fechada dentro dos limites", () => {
  const e = criarEscultura();
  const p = e.perfil([0.1, 1, 0], [0.3, 0.4, 0.2], SECOES);
  const campo = criarCampo(e.pecas, 0.06, 0.05);
  const m = malhar(campo, [0, 1, 2].map((i) => eixoUniforme(campo.min[i], campo.max[i], 0.015)));
  assert.ok(m.indice.length > 300);
  for (let i = 0; i < m.posicao.length; i += 3) {
    assert.ok(Math.abs(distanciaPeca(p, m.posicao[i], m.posicao[i + 1], m.posicao[i + 2])) < 0.01);
  }
});
