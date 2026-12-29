import assert from "node:assert/strict";
import test from "node:test";
import { EMOCAO_REPOUSO, PERSONALIDADES } from "./emocoes.js";
import { criarMotorRosto } from "./motor-rosto.js";

test("o rosto de repouso já nasce sorrindo e ainda pode voltar ao neutro", () => {
  const rosto = criarMotorRosto({ emocaoInicial: EMOCAO_REPOUSO });
  assert.equal(rosto.emocao, EMOCAO_REPOUSO);
  assert.ok(rosto.atualizar(0).pose.boca.cantos > 0.7);

  rosto.definirEmocao("neutra");
  for (let i = 0; i < 120; i += 1) rosto.atualizar(1 / 60);
  assert.ok(Math.abs(rosto.estado.pose.boca.cantos) < 0.05);
});

test("cada personalidade vira a expressão de repouso do rosto", () => {
  for (const [nome, { pose }] of Object.entries(PERSONALIDADES)) {
    const rosto = criarMotorRosto({ emocaoInicial: nome });
    const { boca } = rosto.atualizar(0).pose;
    assert.equal(rosto.emocao, nome);
    assert.ok(Math.abs(boca.cantos - pose.boca.cantos) < 0.03);
  }
});

test("sem emoção inicial o motor continua neutro", () => {
  assert.equal(criarMotorRosto().emocao, "neutra");
});
