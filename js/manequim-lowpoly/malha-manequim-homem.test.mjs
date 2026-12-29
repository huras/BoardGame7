import assert from "node:assert/strict";
import test from "node:test";
import { FORMA_FEMININA, SECOES_CORPO } from "./malha-manequim.js";
import { FORMA_MASCULINA } from "./malha-manequim-homem.js";

const maior = (secoes, chave) => Math.max(...secoes.map((s) => s[chave]));

test("o manequim masculino usa o mesmo esqueleto e uma silhueta mais larga em cima", () => {
  assert.equal(FORMA_FEMININA.secoes.TORAX, SECOES_CORPO.TORAX);
  assert.deepEqual(
    FORMA_MASCULINA.secoes.TORAX.map((s) => s.y),
    SECOES_CORPO.TORAX.map((s) => s.y),
  );
  assert.ok(maior(FORMA_MASCULINA.secoes.TORAX, "rx") > maior(SECOES_CORPO.TORAX, "rx"));
  assert.ok(maior(FORMA_MASCULINA.secoes.QUADRIL, "rx") < maior(SECOES_CORPO.QUADRIL, "rx"));
  assert.ok(maior(FORMA_MASCULINA.secoes.PESCOCO, "rx") > maior(SECOES_CORPO.PESCOCO, "rx"));
  assert.ok(maior(FORMA_MASCULINA.secoes.BRACO, "rx") > maior(SECOES_CORPO.BRACO, "rx"));
  assert.equal(FORMA_MASCULINA.peito, "peitoral");
  assert.equal(FORMA_MASCULINA.cabelo, "curto");
});

test("o rosto masculino mantém as alturas da faixa expressiva", () => {
  const alturas = FORMA_MASCULINA.perfilCabeca.map((s) => s.y);
  assert.equal(alturas[0], 1.63);
  assert.equal(alturas.at(-1), 1.394);
  const mandibula = FORMA_MASCULINA.perfilCabeca.find((s) => s.y === 1.42);
  assert.ok(mandibula.rx > 0.054);
});
