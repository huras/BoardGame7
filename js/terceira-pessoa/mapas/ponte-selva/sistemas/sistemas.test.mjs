import test from "node:test";
import assert from "node:assert/strict";
import { ALTURA_QUEDA, CHECKPOINTS, CHEGADA } from "../layout/layout-ponte.js";
import { criarPlantaPonte } from "./minimapa.js";
import { criarProgressoPonte } from "./progresso.js";

const em = ([x, y, z]) => ({ x, y, z });

test("checkpoints avançam e a queda volta ao último", () => {
  let voltas = 0;
  const p = criarProgressoPonte({ aoRetornar: () => { voltas += 1; } });
  const eventos = [];
  p.pontos.ouvir("checkpoint", (c) => eventos.push(c.id));
  p.pontos.ouvir("chegada", () => eventos.push("fim"));
  p.atualizar(em(CHECKPOINTS[0].posicao));
  assert.equal(p.perigo(em(CHECKPOINTS[0].posicao)), null);
  p.atualizar(em(CHECKPOINTS[1].posicao));
  p.atualizar(em(CHECKPOINTS[0].posicao));
  assert.equal(p.perigo({ x: 0, y: ALTURA_QUEDA - 1, z: 0 }).motivo, "queda");
  assert.ok(p.checkpoint.marcarQueda("perigo").texto);
  assert.equal(p.checkpoint.retornar().posicao.z, CHECKPOINTS[1].posicao[2]);
  assert.equal(voltas, 1);
  p.atualizar(em(CHEGADA.posicao));
  assert.deepEqual(eventos, ["cabeceira", "fim"]);
});

test("o minimapa mostra o pedágio trancado até ser liberado", () => {
  let livre = false;
  const planta = criarPlantaPonte({ checkpointAtual: () => CHECKPOINTS[0], liberada: () => livre });
  assert.equal(planta.estadoPorta("pedagio"), "trancada");
  livre = true;
  assert.equal(planta.estadoPorta("pedagio"), "livre");
  assert.equal(planta.salaEm(0, 0), "ponte");
  assert.equal(planta.marcos().filter((m) => m.ativo).length, 1);
});
