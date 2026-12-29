import assert from "node:assert/strict";
import test from "node:test";
import { ENQUADRAMENTO, paraTela } from "./enquadramento.js";
import { ACACIAS, CURSO, FOLGA_RIO, MOITAS, NIVEL_AGUA, alturaTerreno, espalharAcacias, espalharArbustos, espalharCapim, espalharFlores, margemRio } from "./layout-amanhecer.js";

test("leito do rio fica abaixo da água", () => {
  for (const [x, z] of CURSO) assert.ok(alturaTerreno(x, z) < NIVEL_AGUA);
});

test("marcos ficam em terra firme e no quadro", () => {
  for (const m of [...ACACIAS, ...MOITAS]) {
    assert.ok(m.altura > 0);
    assert.ok(margemRio(m.x, m.z) > 0);
    const [u, v] = paraTela(m.x, m.y, m.z);
    assert.ok(u > 0 && u < 1 && v > ENQUADRAMENTO.horizonte && v < 1);
  }
  const [u, topo] = paraTela(ACACIAS[0].x, ACACIAS[0].y + ACACIAS[0].altura, ACACIAS[0].z);
  assert.ok(Math.abs(u - 0.84) < 0.01 && Math.abs(topo - 0.43) < 0.02);
});

test("vegetação espalhada evita o rio e é determinística", () => {
  const { meio, longe } = espalharAcacias({ densidade: 0.4 });
  assert.ok(meio.length > 20 && longe.length > 50);
  for (const a of [...meio, ...longe]) assert.ok(margemRio(a.x, a.z) >= FOLGA_RIO);
  for (const a of espalharArbustos({ densidade: 0.4 })) assert.ok(margemRio(a.x, a.z) > 0);
  const capim = espalharCapim({ densidade: 0.05 });
  assert.deepEqual(capim, espalharCapim({ densidade: 0.05 }));
  assert.ok(capim.length > 100);
  assert.ok(espalharFlores({ densidade: 0.4 }).length > 50);
});
