import test from "node:test";
import assert from "node:assert/strict";
import { ATAQUES_NAYA, LUTA_NAYA, criarCerebroNaya, golpeAlcanca } from "./cerebro-naya.js";

const rodar = (c, segundos, d) => {
  const vistos = [];
  for (let t = 0; t < segundos; t += 1 / 60) {
    const s = c.atualizar(1 / 60, d);
    if (s.iniciou) vistos.push(["iniciou", s.ataque.nome]);
    if (s.impactou) vistos.push(["impactou", s.ataque.nome]);
  }
  return vistos;
};

test("de perto a Naya golpeia e de longe investe", () => {
  const perto = rodar(criarCerebroNaya({ sorteio: () => 0.1 }), 3, 1.4);
  assert.ok(perto.some(([e]) => e === "impactou"));
  assert.ok(perto.every(([, n]) => n !== "investida"));
  const longe = rodar(criarCerebroNaya({ sorteio: () => 0 }), 2, 6);
  assert.equal(longe[0][1], "investida");
});

test("dano acumulado interrompe o preparo", () => {
  const c = criarCerebroNaya({ sorteio: () => 0.1 });
  while (c.estado !== "ataque") c.atualizar(1 / 60, 1.4);
  assert.equal(c.apanhar(10), false);
  assert.ok(c.apanhar(LUTA_NAYA.firmeza));
  assert.equal(c.estado, "atordoada");
});

test("a rasteira erra quem está no ar", () => {
  assert.ok(golpeAlcanca(ATAQUES_NAYA.rasteira, 1.5, 1, 0));
  assert.equal(golpeAlcanca(ATAQUES_NAYA.rasteira, 1.5, 1, 0.8), false);
  assert.equal(golpeAlcanca(ATAQUES_NAYA.chute, 3, 1, 0), false);
});
