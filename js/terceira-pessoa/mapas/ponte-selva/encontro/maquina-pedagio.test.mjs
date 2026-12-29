import test from "node:test";
import assert from "node:assert/strict";
import { criarMaquinaPedagio } from "./maquina-pedagio.js";

test("pagar dez moedas libera a ponte", () => {
  const m = criarMaquinaPedagio();
  assert.ok(m.presenca(true, false));
  assert.equal(m.estado, "conversa");
  m.coletar(9);
  assert.equal(m.pagar(), false);
  m.coletar(2);
  assert.ok(m.pagar());
  assert.equal(m.estado, "liberada");
  assert.equal(m.moedas, 1);
  assert.equal(m.bloqueada, false);
});

test("sair volta à espera e só reabre depois de se afastar", () => {
  const m = criarMaquinaPedagio();
  m.presenca(true, false);
  m.sair();
  assert.equal(m.estado, "espera");
  assert.equal(m.presenca(true, false), false);
  m.presenca(false, true);
  assert.ok(m.presenca(true, false));
});

test("a luta começa pelo diálogo ou por um golpe", () => {
  const a = criarMaquinaPedagio();
  a.presenca(true, false);
  a.atacar();
  assert.equal(a.estado, "luta");
  a.perder();
  assert.equal(a.estado, "espera");
  a.golpeada();
  assert.equal(a.estado, "luta");
  a.vencer();
  assert.equal(a.estado, "liberada");
  assert.equal(a.golpeada(), false);
});

test("reiniciar zera moedas e estado", () => {
  const mudancas = [];
  const m = criarMaquinaPedagio({ aoMudar: (novo) => mudancas.push(novo) });
  m.coletar(10);
  m.chamar();
  m.pagar();
  m.reiniciar();
  assert.equal(m.moedas, 0);
  assert.deepEqual(mudancas, ["conversa", "liberada", "espera"]);
});
