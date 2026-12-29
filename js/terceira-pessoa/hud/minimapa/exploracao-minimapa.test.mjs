import test from "node:test";
import assert from "node:assert/strict";
import { LIGACOES } from "../../mapas/caverna/layout-caverna.js";
import { criarExploracao } from "./exploracao-minimapa.js";
import { vizinhasDe } from "./geometria-minimapa.js";

test("visitar revela a sala e as vizinhas; repetir não muda a versão", () => {
  const e = criarExploracao(vizinhasDe(LIGACOES));
  assert.equal(e.visitar("tubo2"), true);
  assert.deepEqual([...e.visitadas], ["tubo2"]);
  assert.deepEqual([...e.reveladas].sort(), ["arena1", "lago", "tubo2"]);
  const v = e.versao;
  assert.equal(e.visitar("tubo2"), false);
  assert.equal(e.visitar(null), false);
  assert.equal(e.versao, v);
  e.visitar("arena1");
  assert.ok(e.reveladas.has("tubo3"));
  assert.ok(e.versao > v);
});

test("reiniciar apaga a névoa e sobe a versão", () => {
  const e = criarExploracao(vizinhasDe(LIGACOES));
  e.visitar("lago");
  const v = e.versao;
  e.reiniciar();
  assert.equal(e.visitadas.size, 0);
  assert.equal(e.reveladas.size, 0);
  assert.ok(e.versao > v);
});
