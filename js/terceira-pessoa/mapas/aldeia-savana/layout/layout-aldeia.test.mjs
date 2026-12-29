import assert from "node:assert/strict";
import test from "node:test";
import { caixasDaCabana, paraMundo } from "../cabanas/planta-cabana.js";
import {
  AREA, CABANAS, CERCAS, PONTO_INICIAL, TRILHAS, alturaTerreno, areaEm, cabanaEm, distanciaDasCabanas,
  foraDaArea, pesoTrilha, soloEm,
} from "./layout-aldeia.js";

test("o chão fica plano sob cada cabana e na porta", () => {
  for (const c of CABANAS) {
    for (const [x, z] of [[0, 0], [c.planta.raio, 0], [0, c.planta.raio], [0, c.planta.raio + 1.2]]) {
      const [mx, mz] = paraMundo(c, x, z);
      assert.ok(Math.abs(alturaTerreno(mx, mz) - c.y) < 0.05, `${c.id} em ${x}, ${z}`);
    }
  }
});

test("as trilhas são caminháveis e a entrada começa nelas", () => {
  assert.equal(foraDaArea(PONTO_INICIAL[0], PONTO_INICIAL[2]), 0);
  assert.ok(pesoTrilha(PONTO_INICIAL[0], PONTO_INICIAL[2]) > 0.7);
  assert.equal(areaEm(PONTO_INICIAL[0], PONTO_INICIAL[2]).id, "entrada");
  for (const t of TRILHAS.slice(0, 3)) {
    for (let i = 0; i < t.length - 1; i += 1) {
      for (let k = 0; k < 8; k += 1) {
        const x = t[i][0] + ((t[i + 1][0] - t[i][0]) * k) / 8;
        const z = t[i][1] + ((t[i + 1][1] - t[i][1]) * k) / 8;
        if (foraDaArea(x, z) > 0) continue;
        assert.ok(distanciaDasCabanas(x, z) > 0.15, `trilha atravessa cabana em ${x}, ${z}`);
        const y = alturaTerreno(x, z);
        const inclinacao = Math.max(Math.abs(alturaTerreno(x + 0.5, z) - y), Math.abs(alturaTerreno(x, z + 0.5) - y)) / 0.5;
        assert.ok(inclinacao < 0.85, `trilha íngreme em ${x}, ${z}: ${inclinacao}`);
      }
    }
  }
});

test("as cabanas não se sobrepõem", () => {
  for (let i = 0; i < CABANAS.length; i += 1) {
    for (let j = i + 1; j < CABANAS.length; j += 1) {
      const a = CABANAS[i];
      const b = CABANAS[j];
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      assert.ok(d > a.planta.raioTelhado + b.planta.raioTelhado + 0.6, `${a.id} e ${b.id}`);
    }
  }
});

test("o solo soma três camadas e a área tem cercas", () => {
  const s = soloEm(0, 12.5);
  assert.ok(Math.abs(s[0] + s[1] + s[2] - 1) < 1e-6);
  assert.ok(CERCAS.length >= 8);
  assert.ok(AREA.x[1] - AREA.x[0] > 120);
  assert.ok(AREA.z[1] - AREA.z[0] > 140);
});

test("a porta deixa o jogador entrar e o meio fica livre", () => {
  const c = CABANAS[0];
  const dentro = { x: c.x, y: c.y + 0.2, z: c.z };
  assert.equal(cabanaEm(dentro), c);
  const caixas = caixasDaCabana(c.planta);
  assert.ok(caixas.length > 8);
  const portaLivre = caixas.every((cx) => Math.hypot(cx.c[0], cx.c[2] - c.planta.raio) > 0.55 || cx.c[1] < 0.2);
  assert.ok(portaLivre);
});
