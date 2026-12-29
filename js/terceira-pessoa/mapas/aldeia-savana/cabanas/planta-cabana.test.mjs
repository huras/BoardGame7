import assert from "node:assert/strict";
import test from "node:test";
import { ACESSO, cascoTelhado, criarPlantaCabana } from "./planta-cabana.js";

test("a porta cabe na parede e o degrau fica abaixo do passo", () => {
  const p = criarPlantaCabana({ id: "t", porte: "grande", semente: 3 });
  assert.ok(p.porta.largura >= 1.4);
  assert.ok(p.porta.altura >= 2.1);
  assert.ok(ACESSO.degrau < 0.35);
  assert.ok(p.raio > 2.6);
  assert.ok(p.parede > 2.2);
});

test("o telhado cobre a parede e deixa folga no beiral", () => {
  const p = criarPlantaCabana({ id: "t", porte: "media", semente: 9 });
  assert.ok(p.raioTelhado > p.raio + 0.6);
  assert.ok(p.cume > p.parede + 2.4);
  const casco = cascoTelhado(p);
  assert.ok(casco.length > 12);
});

test("os móveis deixam o meio do cômodo livre", () => {
  for (const mobiliar of [0, 1, 2]) {
    const p = criarPlantaCabana({ id: "t", porte: "media", semente: 11 + mobiliar, mobiliar });
    for (const m of p.moveis) {
      if (m.tipo === "fogo") continue;
      assert.ok(Math.hypot(m.x, m.z) > 0.7, m.tipo);
    }
  }
});
