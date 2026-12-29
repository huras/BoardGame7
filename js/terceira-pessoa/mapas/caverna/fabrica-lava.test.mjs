import assert from "node:assert/strict";
import { test } from "node:test";
import { alturaBocaVazamento, alturaTronco, FAIXA_ROCHA, maiorTopoDaSala, raioDoTronco, trechosDaNervura } from "./fabrica-lava.js";
import { CASCATAS, ESCOTILHA, LIGACOES, SALAS, salaPorId } from "./layout-caverna.js";

test("toda sala com lava tem vazamento, e a boca fica entre a lava e a faixa de rocha", () => {
  const comLava = SALAS.filter((s) => s.lava !== undefined);
  assert.ok(comLava.length >= 5);
  for (const sala of comLava) {
    assert.ok(
      CASCATAS.some((c) => c.sala === sala.id),
      `${sala.id} sem vazamento`,
    );
    const boca = alturaBocaVazamento(sala);
    assert.ok(boca > sala.lava + 1.5, `${sala.id} boca baixa demais`);
    assert.ok(boca < sala.teto - FAIXA_ROCHA, `${sala.id} boca dentro da faixa de rocha`);
    assert.ok(boca > maiorTopoDaSala(sala) + 0.8, `${sala.id} boca abaixo da passarela`);
    const tronco = alturaTronco(sala);
    assert.ok(tronco > boca, `${sala.id} tronco abaixo da boca`);
    assert.ok(tronco < sala.teto - FAIXA_ROCHA, `${sala.id} tronco na faixa de rocha`);
  }
  for (const c of CASCATAS) assert.notEqual(salaPorId(c.sala).lava, undefined);
});

test("nervura da junta nao atravessa a escotilha", () => {
  const vaos = [{ u0: 84.15, u1: 87.85, v0: 17.95, v1: 21.5 }];
  const noVao = trechosDaNervura(vaos, 85.6, -3, 27.6);
  assert.ok(noVao.length >= 2);
  assert.ok(noVao.every(([a, b]) => b <= 17.95 || a >= 21.5));
  assert.deepEqual(trechosDaNervura(vaos, 80, -3, 27.6), [[-3, 27.6]]);
});

test("cano da parede da escotilha passa acima do colar", () => {
  for (const sala of SALAS.filter((s) => s.lava !== undefined)) {
    const aoLongoX = sala.x[1] - sala.x[0] >= sala.z[1] - sala.z[0];
    const tronco = aoLongoX ? "n" : "o";
    const paredes = new Set([tronco]);
    for (const c of CASCATAS) if (c.sala === sala.id) paredes.add(c.parede);
    const raio = raioDoTronco(sala);
    const raioMedio = Math.max(0.22, raio * 0.38);
    const y = alturaTronco(sala);
    for (const lig of LIGACOES) {
      if (lig.a !== sala.id && lig.b !== sala.id) continue;
      const parede = lig.eixo === "z" ? (lig.plano === sala.z[0] ? "n" : "s") : lig.plano === sala.x[0] ? "o" : "l";
      if (!paredes.has(parede)) continue;
      const fundo = parede === tronco ? y - raio - 0.42 - raioMedio : y - raio;
      const colar = lig.piso + ESCOTILHA.altura + 0.5;
      assert.ok(fundo >= colar + 0.2, `${lig.id}: cano em ${fundo.toFixed(2)} cruza o colar ${colar.toFixed(2)}`);
    }
  }
});
