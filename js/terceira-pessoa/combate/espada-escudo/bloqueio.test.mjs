import assert from "node:assert/strict";
import test from "node:test";
import { CONE_BLOQUEIO, REDUCAO_BLOQUEIO, danoAposBloqueio } from "./bloqueio.js";

const frente = { bloqueando: true, frenteX: 0, frenteZ: 1, corpoX: 0, corpoZ: 0 };

test("sem bloquear o dano passa inteiro", () => {
  assert.equal(danoAposBloqueio(40, { ...frente, bloqueando: false, origemX: 0, origemZ: 2 }), 40);
});

test("bloqueio de frente reduz o dano", () => {
  assert.equal(danoAposBloqueio(50, { ...frente, origemX: 0, origemZ: 3 }), 50 * REDUCAO_BLOQUEIO);
});

test("golpe pelas costas ignora o escudo", () => {
  assert.equal(danoAposBloqueio(50, { ...frente, origemX: 0, origemZ: -3 }), 50);
});

test("sem origem o bloqueio ainda corta o golpe", () => {
  assert.equal(danoAposBloqueio(20, { ...frente, origemX: null, origemZ: null }), 20 * REDUCAO_BLOQUEIO);
});

test("o cone frontal decide se o bloqueio vale", () => {
  const quaseLado = Math.acos(CONE_BLOQUEIO) + 0.2;
  const origemX = Math.sin(quaseLado) * 2;
  const origemZ = Math.cos(quaseLado) * 2;
  assert.equal(danoAposBloqueio(10, { ...frente, origemX, origemZ }), 10);
});
