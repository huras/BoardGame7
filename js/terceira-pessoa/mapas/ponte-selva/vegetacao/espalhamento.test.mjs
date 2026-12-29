import test from "node:test";
import assert from "node:assert/strict";
import { MOEDAS, distanciaDasTrilhas, sobrePonte } from "../layout/layout-ponte.js";
import { espalharVegetacao, pendurarCipos } from "./espalhamento.js";

test("a vegetação deixa trilhas, moedas e a ponte livres", () => {
  const d = espalharVegetacao();
  for (const [nome, lista] of Object.entries(d)) assert.ok(lista.length > 20, nome);
  for (const a of [...d.arvores, ...d.palmeiras]) {
    assert.ok(distanciaDasTrilhas(a.x, a.z) >= 3);
    for (const m of MOEDAS) assert.ok(Math.hypot(a.x - m.posicao[0], a.z - m.posicao[2]) > 2.5);
  }
  for (const c of d.cipos) assert.ok(!sobrePonte(c.x, c.z, 0.5));
  assert.ok(pendurarCipos(d.arvores, [[0, 12, 0], [3, 11, 0], [-3, 11, 0]]).length > 0);
});
