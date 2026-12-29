import assert from "node:assert/strict";
import test from "node:test";
import { paraMundo } from "../cabanas/planta-cabana.js";
import {
  AFLORAMENTO, AREA, AREAS, ARVORE_MESTRA, CABANAS, PEDRAS, PONTO_INICIAL, RIACHO, TRILHAS, TRONCO_DIREITO,
  alturaTerreno, areaEm, cabanaEm, dequeEm, distanciaDaCabana, distanciaDasCabanas, distanciaRiacho, foraDaArea,
  nivelAgua, permiteBordaNaVila, pesoTrilha, soloEm, umidadeEm,
} from "./layout-vila.js";

const mundo = (c, x, y, z) => {
  const [mx, mz] = paraMundo(c, x, z);
  return { x: mx, y: c.y + y, z: mz };
};

test("o chão fica plano sob cada cabana e no pé da escada", () => {
  for (const c of CABANAS) {
    const { plataforma: pl, escada: e } = c.planta;
    for (const [x, z] of [[0, 0], [-pl.x, pl.z0], [pl.x, pl.z0], [-pl.x, pl.z1], [pl.x, pl.z1], [e.x, e.z1 + 0.8]]) {
      const [mx, mz] = paraMundo(c, x, z);
      assert.ok(Math.abs(alturaTerreno(mx, mz) - c.y) < 0.04, `${c.id} em ${x}, ${z}`);
    }
  }
});

test("as trilhas são caminháveis e a entrada começa nelas", () => {
  assert.equal(foraDaArea(PONTO_INICIAL[0], PONTO_INICIAL[2]), 0);
  assert.ok(pesoTrilha(PONTO_INICIAL[0], PONTO_INICIAL[2]) > 0.8);
  assert.equal(areaEm(PONTO_INICIAL[0], PONTO_INICIAL[2]).id, "entrada");
  for (const t of TRILHAS.slice(0, 3)) {
    for (let i = 0; i < t.length - 1; i += 1) {
      for (let k = 0; k < 10; k += 1) {
        const x = t[i][0] + ((t[i + 1][0] - t[i][0]) * k) / 10;
        const z = t[i][1] + ((t[i + 1][1] - t[i][1]) * k) / 10;
        if (foraDaArea(x, z) > 0) continue;
        assert.ok(distanciaDasCabanas(x, z) > 0.3, `trilha atravessa cabana em ${x}, ${z}`);
        const y = alturaTerreno(x, z);
        const inclinacao = Math.max(Math.abs(alturaTerreno(x + 0.5, z) - y), Math.abs(alturaTerreno(x, z + 0.5) - y)) / 0.5;
        assert.ok(inclinacao < 0.8, `trilha íngreme em ${x}, ${z}: ${inclinacao}`);
      }
    }
  }
});

test("o riacho tem leito abaixo da água e margens úmidas", () => {
  for (const [x, z] of RIACHO.pontos) {
    if (foraDaArea(x, z) > 0) continue;
    assert.ok(alturaTerreno(x, z) < nivelAgua(z) - 0.15);
    assert.ok(umidadeEm(x, z) > 0.9);
    assert.ok(distanciaDasCabanas(x, z) > RIACHO.largura);
  }
  assert.equal(AREAS.length, 3);
  assert.equal(areaEm(0, -45).id, "riacho");
  assert.ok(distanciaRiacho(PONTO_INICIAL[0], PONTO_INICIAL[2]) > 20);
});

test("pedras e árvores da entrada não invadem as cabanas", () => {
  for (const p of [...PEDRAS, { ...ARVORE_MESTRA, raio: 2.5 }, { ...TRONCO_DIREITO, raio: 1 }, AFLORAMENTO]) {
    assert.ok(distanciaDasCabanas(p.x, p.z) > p.raio * 0.8, `${p.x}, ${p.z}`);
    assert.ok(Math.hypot(p.x - PONTO_INICIAL[0], p.z - PONTO_INICIAL[2]) > p.raio + 3);
  }
  for (const c of CABANAS) {
    assert.equal(foraDaArea(...c.pe), 0);
    assert.ok(c.x > AREA.x[0] && c.x < AREA.x[1]);
    assert.ok(distanciaDaCabana(c, c.x, c.z) === 0);
  }
});

test("o solo soma três camadas", () => {
  const s = soloEm(5, 0);
  assert.ok(Math.abs(s[0] + s[1] + s[2] - 1) < 1e-6);
  assert.ok(soloEm(PONTO_INICIAL[0], PONTO_INICIAL[2])[0] > 0.8);
});

test("cômodo, deque e bordas das cabanas", () => {
  for (const c of CABANAS) {
    const p = c.planta;
    assert.equal(cabanaEm(mundo(c, 0, p.pisoY, 0)), c);
    assert.equal(cabanaEm(mundo(c, 0, p.pisoY, p.casa.z + 0.8)), null);
    assert.equal(dequeEm(mundo(c, 0, p.pisoY, p.casa.z + 0.8)), c);
    assert.equal(dequeEm(mundo(c, p.escada.x, 0.4, p.escada.z0 + 0.4)), c);
    assert.equal(dequeEm({ x: c.pe[0], y: c.y, z: c.pe[1] }), null);
    assert.equal(permiteBordaNaVila(mundo(c, 0, p.telhado.beiralY, p.telhado.z)), false);
    assert.equal(permiteBordaNaVila(mundo(c, p.plataforma.x - 0.1, p.pisoY + 1, p.plataforma.z1 - 0.1)), false);
  }
  assert.equal(permiteBordaNaVila({ x: PEDRAS[0].x, y: 1, z: PEDRAS[0].z }), true);
});
