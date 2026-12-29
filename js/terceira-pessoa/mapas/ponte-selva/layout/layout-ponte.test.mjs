import assert from "node:assert/strict";
import test from "node:test";
import { criarBalanco } from "../ponte/balanco.js";
import {
  ALTURA_QUEDA, CANION, CHECKPOINTS, CHEGADA, GUARDA, MOEDAS, PEDAGIO, PONTE, PONTO_INICIAL, ROTA,
  alturaPonte, alturaTerreno, bordaEm, catenaria, foraDaArea, pisoEm, secaoEm, sobrePonte,
} from "./layout-ponte.js";

test("a ponte tem 3 m de largura e cai em catenária entre as margens", () => {
  assert.equal(PONTE.largura, 3);
  assert.ok(Math.abs(catenaria(0)) < 1e-9 && Math.abs(catenaria(1)) < 1e-9);
  assert.ok(Math.abs(catenaria(0.5) - 1) < 1e-9);
  assert.ok(Math.abs(alturaPonte(0) + PONTE.flecha) < 1e-9);
  assert.ok(PONTE.z0 > bordaEm(0, 1) && PONTE.z1 < bordaEm(0, -1));
  for (const z of [PONTE.z0, PONTE.z1, bordaEm(0, 1), bordaEm(0, -1)]) {
    const folga = alturaPonte(z) - alturaTerreno(0, z);
    assert.ok(folga > 0.15 && folga < 0.35, `ponta da ponte em ${z}: ${folga}`);
  }
  assert.ok(sobrePonte(GUARDA.x, GUARDA.z));
});

test("a rota inteira tem piso e inclinação caminhável", () => {
  for (let i = 0; i < ROTA.length - 1; i += 1) {
    const a = ROTA[i];
    const b = ROTA[i + 1];
    let anterior = pisoEm(a[0], a[2]);
    for (let k = 1; k <= 10; k += 1) {
      const t = k / 10;
      const x = a[0] + (b[0] - a[0]) * t;
      const z = a[2] + (b[2] - a[2]) * t;
      const y = pisoEm(x, z);
      assert.ok(y !== null, `sem piso em ${x}, ${z}`);
      const passo = Math.hypot(b[0] - a[0], b[2] - a[2]) / 10;
      assert.ok(Math.abs(y - anterior) / passo < 0.6, `rampa em ${x}, ${z}`);
      anterior = y;
    }
  }
});

test("há moedas suficientes e todas ficam na margem de cá", () => {
  assert.ok(MOEDAS.length >= PEDAGIO);
  for (const m of MOEDAS) {
    const [x, y, z] = m.posicao;
    assert.equal(secaoEm(x, z).id, "perto", m.id);
    assert.equal(foraDaArea(x, z), 0, m.id);
    assert.ok(z > bordaEm(x, 1) + 1, m.id);
    assert.ok(Math.abs(y - alturaTerreno(x, z) - 0.45) < 1e-6);
  }
});

test("checkpoints e chegada ficam em terra firme", () => {
  for (const p of [PONTO_INICIAL, CHEGADA.posicao, ...CHECKPOINTS.map((c) => c.posicao)]) {
    assert.equal(foraDaArea(p[0], p[2]), 0);
    assert.ok(pisoEm(p[0], p[2]) !== null);
  }
  assert.equal(pisoEm(10, 0), null);
  assert.ok(ALTURA_QUEDA < -PONTE.flecha - 5 && ALTURA_QUEDA > CANION.fundo);
});

test("o corpo sobre a ponte acompanha o balanço dela", () => {
  const balanco = criarBalanco();
  const pes = { x: 0, y: alturaPonte(0), z: 0 };
  balanco.atualizar(1, 2, pes);
  const ponte = balanco.deslocamento(0, { x: 0, y: 0 });
  const corpo = { x: 0, y: 0, z: 0 };
  assert.ok(balanco.noCorpo(pes, corpo));
  assert.equal(corpo.x, ponte.x);
  assert.equal(corpo.y, ponte.y);
  assert.equal(balanco.noCorpo({ x: 10, y: 0, z: 0 }, corpo), false);
  assert.equal(balanco.noCorpo({ x: 0, y: alturaPonte(0) + 2, z: 0 }, corpo), false);
});
