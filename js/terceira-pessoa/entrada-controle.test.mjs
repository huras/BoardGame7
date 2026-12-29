import assert from "node:assert/strict";
import test from "node:test";
import { criarGatilho } from "./entrada-controle.js";

test("gatilho gasto em repouso não dispara sozinho", () => {
  const gatilho = criarGatilho();
  assert.equal(gatilho(0.27), false);
  assert.equal(gatilho(0.3), false);
  assert.equal(gatilho(0.8), true);
  assert.equal(gatilho(0.27), false);
});

test("gatilho normal dispara e solta", () => {
  const gatilho = criarGatilho();
  assert.equal(gatilho(0), false);
  assert.equal(gatilho(0.27), false);
  assert.equal(gatilho(1), true);
  assert.equal(gatilho(0.35), true);
  assert.equal(gatilho(0), false);
});
