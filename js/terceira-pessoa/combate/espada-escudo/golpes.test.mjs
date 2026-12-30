import assert from "node:assert/strict";
import test from "node:test";
import { COMBO_AGACHADO, COMBO_ESPADA, golpeDe, instanteImpacto, podeEncadear } from "./golpes.js";

test("o combo em pé percorre os cortes e recomeça", () => {
  assert.equal(golpeDe(false, 0), COMBO_ESPADA[0]);
  assert.equal(golpeDe(false, 3), COMBO_ESPADA[3]);
  assert.equal(golpeDe(false, 4), COMBO_ESPADA[0]);
});

test("agachada o combo usa o corte baixo", () => {
  assert.equal(golpeDe(true, 0), COMBO_AGACHADO[0]);
  assert.equal(golpeDe(true, 2), COMBO_AGACHADO[0]);
});

test("o próximo golpe só entra depois do impacto e antes do fim", () => {
  const info = { slash: { impacto: 0.4, duracao: 1 } };
  const impacto = instanteImpacto(info, "slash");
  assert.equal(impacto, 0.4);
  assert.equal(podeEncadear(0.2, impacto, 1), false);
  assert.equal(podeEncadear(0.4, impacto, 1), true);
  assert.equal(podeEncadear(0.99, impacto, 1), true);
  assert.equal(podeEncadear(1, impacto, 1), false);
});

test("o impacto também lê o clipe prefixado do grafo", () => {
  const info = { "espada-chute": { impacto: 0.5, duracao: 0.8 } };
  assert.equal(instanteImpacto(info, "chute"), 0.4);
});
