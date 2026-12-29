import test from "node:test";
import assert from "node:assert/strict";
import { GOLPES, comboDe, duracaoGolpe, faseDoGolpe, instanteImpacto } from "./golpes.js";

test("cada golpe passa por preparo, impacto e volta", () => {
  for (const g of Object.values(GOLPES)) {
    assert.equal(faseDoGolpe(g, g.recuo / 2).fase, "preparo");
    const f = faseDoGolpe(g, instanteImpacto(g));
    assert.equal(f.fase, "impacto");
    assert.equal(f.impacto, 1);
    assert.equal(faseDoGolpe(g, duracaoGolpe(g) - 0.01).fase, "volta");
    assert.equal(faseDoGolpe(g, duracaoGolpe(g)).fase, "pronta");
  }
});

test("os combos usam golpes existentes", () => {
  for (const nome of [...comboDe(true), ...comboDe(false)]) assert.ok(GOLPES[nome], nome);
  assert.equal(comboDe(true)[0], "machadinha");
});
