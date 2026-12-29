import assert from "node:assert/strict";
import test from "node:test";
import { ENQUADRAMENTO, POSICAO_CAMERA, paraTela } from "./enquadramento.js";
import { ACACIAS, ANIMAIS, DIRECAO_LUA, PEDRAS, alturaTerreno, espalharAcaciasDistantes, espalharArbustos, espalharCapim } from "./layout-savana.js";

test("lua fica no alto à direita", () => {
  const [u, v] = paraTela(DIRECAO_LUA[0] * 100, POSICAO_CAMERA[1] + DIRECAO_LUA[1] * 100, DIRECAO_LUA[2] * 100);
  assert.ok(Math.abs(u - 0.672) < 1e-6 && Math.abs(v - 0.16) < 1e-6);
});

test("acácias e animais se apoiam na planície", () => {
  for (const m of [...ACACIAS, ...ANIMAIS]) {
    assert.ok(m.altura > 0);
    assert.equal(m.y, alturaTerreno(m.x, m.z));
    const [u, v] = paraTela(m.x, m.y, m.z);
    assert.ok(u > 0 && u < 1 && v > ENQUADRAMENTO.horizonte);
  }
  const [u, topo] = paraTela(ACACIAS[0].x, ACACIAS[0].y + ACACIAS[0].altura, ACACIAS[0].z);
  assert.ok(Math.abs(u - 0.815) < 0.01 && Math.abs(topo - 0.28) < 0.02);
});

test("vegetação espalhada é determinística e respeita as pedras", () => {
  const a = espalharCapim({ densidade: 0.1 });
  assert.deepEqual(a, espalharCapim({ densidade: 0.1 }));
  assert.ok(a.length > 100);
  for (const c of a) {
    assert.ok(c.altura > 0);
    for (const p of PEDRAS) assert.ok(Math.hypot(p.x - c.x, p.z - c.z) >= p.raio * 0.7);
  }
  assert.ok(espalharArbustos({ densidade: 0.4 }).length > 20);
  assert.ok(espalharAcaciasDistantes({ densidade: 0.4 }).length > 20);
});
