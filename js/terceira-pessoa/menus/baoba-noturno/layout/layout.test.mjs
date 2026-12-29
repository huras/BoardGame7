import assert from "node:assert/strict";
import test from "node:test";
import { ENQUADRAMENTO, POSICAO_CAMERA, paraTela } from "./enquadramento.js";
import { ACACIAS, ALDEIA, BAOBA, INICIO_SERRA, CABANAS, DIRECAO_LUA, FOGUEIRAS, PEDRAS, alturaTerreno, espalharAcaciasDistantes, espalharArbustos, espalharCapim, naAldeia } from "./layout-baoba.js";

test("lua fica no alto à esquerda do centro", () => {
  const [u, v] = paraTela(DIRECAO_LUA[0] * 100, POSICAO_CAMERA[1] + DIRECAO_LUA[1] * 100, DIRECAO_LUA[2] * 100);
  assert.ok(Math.abs(u - 0.33) < 1e-6 && Math.abs(v - 0.17) < 1e-6);
});

test("baobá e acácias se apoiam na planície", () => {
  for (const m of [BAOBA, ...ACACIAS]) {
    assert.ok(m.altura > 0);
    assert.equal(m.y, alturaTerreno(m.x, m.z));
    const [u, v] = paraTela(m.x, m.y, m.z);
    assert.ok(u > 0 && u < 1 && v > ENQUADRAMENTO.horizonte);
  }
  const [u, topo] = paraTela(BAOBA.x, BAOBA.y + BAOBA.altura, BAOBA.z);
  assert.ok(Math.abs(u - 0.58) < 0.01 && Math.abs(topo - 0.27) < 0.02);
});

test("aldeia fica longe, rente ao horizonte, sem cabanas sobrepostas", () => {
  assert.ok(CABANAS.length > 40);
  assert.ok(FOGUEIRAS.length > 0);
  CABANAS.forEach((c, i) => {
    const [u, v] = paraTela(c.x, c.y, c.z);
    assert.ok(u > ALDEIA.u0 - 0.02 && u < ALDEIA.u1 + 0.02);
    assert.ok(Math.abs(v - ENQUADRAMENTO.horizonte) < 0.03);
    assert.ok(naAldeia(c.x, c.z));
    for (const o of CABANAS.slice(i + 1)) assert.ok(Math.hypot(c.x - o.x, c.z - o.z) >= 2.4 * (c.tamanho + o.tamanho));
  });
});

test("serra fica bem atrás da aldeia", () => {
  assert.ok(INICIO_SERRA > ALDEIA.distancia * 3);
  for (let d = ALDEIA.distancia + 100; d < INICIO_SERRA; d += 50) assert.ok(Math.abs(alturaTerreno(0, -d)) < 5);
});

test("vegetação espalhada é determinística e respeita pedras e aldeia", () => {
  const a = espalharCapim({ densidade: 0.1 });
  assert.deepEqual(a, espalharCapim({ densidade: 0.1 }));
  assert.ok(a.length > 100);
  for (const c of a) {
    assert.ok(c.altura > 0);
    for (const p of PEDRAS) assert.ok(Math.hypot(p.x - c.x, p.z - c.z) >= p.raio * 0.7);
  }
  assert.ok(espalharArbustos({ densidade: 0.4 }).length > 20);
  const distantes = espalharAcaciasDistantes({ densidade: 0.4 });
  assert.ok(distantes.length > 10);
  for (const t of distantes) assert.ok(!naAldeia(t.x, t.z));
});
