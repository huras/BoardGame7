import assert from "node:assert/strict";
import { test } from "node:test";
import { ERRO_MIRA, pontoMirado, raioEspalhamento } from "./erro-mira.js";
import { GATILHO_INIMIGO, criarGatilhoInimigo } from "./gatilho-inimigo.js";

function sorteioFixo(valores) {
  let i = 0;
  return () => valores[i++ % valores.length];
}

test("espalhamento cresce com distância e velocidade e cai com o tempo no alvo", () => {
  const perto = raioEspalhamento({ distancia: 10, velocidadeAlvo: 0, tempoNoAlvo: 0 });
  const longe = raioEspalhamento({ distancia: 30, velocidadeAlvo: 0, tempoNoAlvo: 0 });
  const correndo = raioEspalhamento({ distancia: 10, velocidadeAlvo: 5, tempoNoAlvo: 0 });
  const focada = raioEspalhamento({ distancia: 10, velocidadeAlvo: 0, tempoNoAlvo: 10 });
  assert.ok(longe > perto);
  assert.ok(correndo > perto);
  assert.ok(focada < perto);
  assert.ok(focada >= perto * ERRO_MIRA.focoMinimo - 1e-9);
});

test("primeiros tiros do contato passam de raspão, de lado", () => {
  const saida = { x: 0, y: 0, z: 0 };
  const e = {
    atirador: { x: 0, y: 1.4, z: 0 },
    alvo: { x: 0, y: 1.2, z: 15 },
    velocidade: { x: 0, y: 0, z: 0 },
    velocidadeTiro: 30,
    tempoNoAlvo: 0,
    tiroNoContato: 0,
    sorteio: sorteioFixo([0.9, 0.5, 0.5]),
  };
  const r = pontoMirado(e, saida);
  assert.equal(r.raspao, true);
  const lateral = Math.abs(saida.x - e.alvo.x);
  assert.ok(lateral >= ERRO_MIRA.raspao[0] - 1e-9 && lateral <= ERRO_MIRA.raspao[1] + 1e-9, `lateral ${lateral}`);

  e.tiroNoContato = ERRO_MIRA.tirosDeAviso;
  e.sorteio = sorteioFixo([0, 0]);
  assert.equal(pontoMirado(e, saida).raspao, false);
  // Sorteio zero no raio: no centro (só o adiantamento, nulo com o alvo parado).
  assert.ok(Math.hypot(saida.x - e.alvo.x, saida.z - e.alvo.z) < 1e-9);
});

test("adianta parcialmente o alvo em movimento", () => {
  const saida = { x: 0, y: 0, z: 0 };
  pontoMirado(
    {
      atirador: { x: 0, y: 1.2, z: 0 },
      alvo: { x: 0, y: 1.2, z: 30 },
      velocidade: { x: 6, y: 0, z: 0 },
      velocidadeTiro: 30,
      tempoNoAlvo: 0,
      tiroNoContato: 5,
      sorteio: () => 0,
    },
    saida,
  );
  const ideal = 6 * (30 / 30);
  assert.ok(Math.abs(saida.x - ideal * ERRO_MIRA.adiantamento) < 1e-6);
});

test("gatilho: rajada com cadência e pausa, parando quando perde a liberação", () => {
  const g = criarGatilhoInimigo({ sorteio: sorteioFixo([0.99, 0]), chanceCarregado: 0.2, multiplicadorPausa: 1 });
  let tiros = 0;
  for (let t = 0; t < 0.6; t += 0.01) {
    for (const ev of g.atualizar(0.01, true)) if (ev.tipo === "disparou") tiros += 1;
  }
  assert.equal(tiros, GATILHO_INIMIGO.tirosPorRajada[0]);
  assert.equal(g.estado, "pausa");

  const h = criarGatilhoInimigo({ sorteio: sorteioFixo([0.99, 1]), chanceCarregado: 0, multiplicadorPausa: 1 });
  h.atualizar(0.01, true);
  h.atualizar(0.01, true);
  assert.equal(h.estado, "rajada");
  h.atualizar(0.01, false);
  assert.equal(h.estado, "pausa");
});

test("gatilho: carregado avisa, dispara nível 2 e cancela se perder o alvo", () => {
  const g = criarGatilhoInimigo({ sorteio: () => 0, chanceCarregado: 1, multiplicadorPausa: 1 });
  const tipos = [];
  for (let t = 0; t < GATILHO_INIMIGO.carga + 0.1; t += 0.01) {
    for (const ev of g.atualizar(0.01, true)) tipos.push(ev.nivel !== undefined ? `${ev.tipo}:${ev.nivel}` : ev.tipo);
  }
  assert.deepEqual(tipos, ["iniciouCarga", `disparou:${GATILHO_INIMIGO.nivelCarregado}`]);

  const h = criarGatilhoInimigo({ sorteio: () => 0, chanceCarregado: 1, multiplicadorPausa: 1 });
  h.atualizar(0.01, true);
  assert.ok(h.fracaoCarga >= 0);
  const ev = h.atualizar(0.01, false);
  assert.equal(ev[0].tipo, "cancelouCarga");
});
