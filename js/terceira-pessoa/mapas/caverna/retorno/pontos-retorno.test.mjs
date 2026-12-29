import test from "node:test";
import assert from "node:assert/strict";
import { CONFIG_PERIGOS } from "../perigos-caverna.js";
import { LIGACOES, SALAS, salaPorId } from "../layout-caverna.js";
import { CONFIG_RETORNO, criarPontosRetorno, salaVizinha } from "./pontos-retorno.js";

const pontos = criarPontosRetorno(salaPorId);
const dentroDe = (sala, [x, , z]) => x >= sala.x[0] && x < sala.x[1] && z >= sala.z[0] && z < sala.z[1];
/** Para onde o rumo aponta no plano (0 = +Z, π/2 = +X). */
const frente = (rumo) => [Math.sin(rumo), Math.cos(rumo)];

test("entrada: dentro da sala certa, no piso da porta, acima da lava e olhando para dentro", () => {
  for (const l of LIGACOES) {
    for (const id of [l.a, l.b]) {
      const sala = salaPorId(id);
      const p = pontos.entrada(l, id);
      assert.ok(dentroDe(sala, p.posicao), `${l.id} → ${id}`);
      assert.equal(p.posicao[1], l.piso);
      if (sala.lava !== undefined) assert.ok(l.piso > sala.lava + CONFIG_PERIGOS.margemLava, `${l.id} → ${id} na lava`);
      const [fx, fz] = frente(p.rumo);
      const passo = [p.posicao[0] + fx * 2, 0, p.posicao[2] + fz * 2];
      assert.ok(dentroDe(sala, passo), `${l.id} → ${id} olha para fora`);
    }
  }
});

test("soleira: do outro lado do vão, ainda de frente para a sala", () => {
  for (const l of LIGACOES) {
    for (const id of [l.a, l.b]) {
      const p = pontos.soleira(l, id);
      assert.ok(dentroDe(salaPorId(salaVizinha(l, id)), p.posicao), `${l.id} soleira de ${id}`);
      assert.equal(p.rumo, pontos.entrada(l, id).rumo);
    }
  }
});

test("corredor das arenas: no tubo, a até 2,5 m do vão e olhando para a porta", () => {
  for (const arena of SALAS.filter((s) => s.tipo === "arena")) {
    const portas = LIGACOES.filter((l) => l.a === arena.id || l.b === arena.id);
    assert.ok(portas.length > 0, arena.id);
    for (const l of portas) {
      const tubo = salaPorId(salaVizinha(l, arena.id));
      assert.equal(tubo.tipo, "tubo");
      const p = pontos.corredor(l, arena.id);
      assert.ok(dentroDe(tubo, p.posicao), `${l.id} corredor`);
      const d = Math.hypot(p.posicao[0] - l.centro[0], p.posicao[2] - l.centro[2]);
      assert.ok(d > 0.5 && d <= CONFIG_RETORNO.recuoCorredor + 1e-9, `${l.id} distância ${d}`);
      const [fx, fz] = frente(p.rumo);
      const adiante = [p.posicao[0] + fx * (d + 1), 0, p.posicao[2] + fz * (d + 1)];
      assert.ok(dentroDe(arena, adiante), `${l.id} não olha para a arena`);
    }
  }
});

test("sala que não é da ligação é erro", () => {
  assert.throws(() => pontos.entrada(LIGACOES[0], "forja"));
});
