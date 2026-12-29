import assert from "node:assert/strict";
import test from "node:test";
import { CABANAS, PONTO_INICIAL, distanciaDasCabanas, distanciaDasTrilhas } from "../layout/layout-aldeia.js";
import { espalharVegetacaoAldeia, podePlantar } from "./espalhamento.js";

test("nenhuma planta nasce nas cabanas, trilhas ou na porta", () => {
  const d = espalharVegetacaoAldeia();
  for (const a of d.arvores) {
    assert.ok(distanciaDasCabanas(a.x, a.z) >= 6, "árvore junto da cabana");
    assert.ok(distanciaDasTrilhas(a.x, a.z) >= 3.2, "árvore na trilha");
  }
  for (const c of d.capim) {
    assert.ok(distanciaDasCabanas(c.x, c.z) >= 0.6);
    assert.ok(distanciaDasTrilhas(c.x, c.z) >= 1.1);
  }
  assert.ok(d.arvores.length > 4);
  assert.ok(d.capim.length > 40);
});

test("as exclusões recusam os pontos ocupados", () => {
  const c = CABANAS[0];
  assert.equal(podePlantar(c.x, c.z, "arvore"), false);
  assert.equal(podePlantar(PONTO_INICIAL[0], PONTO_INICIAL[2], "arbusto"), false);
  assert.equal(podePlantar(0, 8, "capim"), false);
});
