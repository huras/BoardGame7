import test from "node:test";
import assert from "node:assert/strict";
import { criarMaquinaDrone, CONFIG_DRONE } from "./maquina-drone.js";

const DT = 1 / 60;
const dono = { x: 0, y: 0, z: 0 };

function rodar(maquina, segundos, ctx = { dono }) {
  const eventos = [];
  let maiorVel = 0;
  let maiorAcel = 0;
  for (let t = 0; t < segundos; t += DT) {
    const ev = maquina.atualizar(DT, ctx);
    if (ev) eventos.push(ev);
    const { velocidade: v, aceleracao: a } = maquina;
    maiorVel = Math.max(maiorVel, Math.hypot(v.x, v.y, v.z));
    maiorAcel = Math.max(maiorAcel, Math.hypot(a.x, a.y, a.z));
  }
  return { eventos, maiorVel, maiorAcel };
}

test("orbitando, fica perto do ponto de órbita em volta da dona", () => {
  const m = criarMaquinaDrone({ x: 0, y: 2, z: 0 });
  rodar(m, 4);
  const { x, y, z } = m.posicao;
  const raio = Math.hypot(x, z);
  assert.ok(Math.abs(raio - CONFIG_DRONE.orbita.raio) < 0.25, `raio ${raio}`);
  assert.ok(Math.abs(y - CONFIG_DRONE.orbita.altura) < 0.25, `altura ${y}`);
  assert.equal(m.estado, "orbitar");
});

test("voa até o painel respeitando velocidade e aceleração máximas, chega e passa a hackear", () => {
  const m = criarMaquinaDrone({ x: 0, y: 2, z: 0 });
  assert.equal(m.mandarHackear({ x: 8, y: 1.4, z: 3 }), true);
  assert.equal(m.estado, "voarAte");
  const { eventos, maiorVel, maiorAcel } = rodar(m, 6);
  assert.deepEqual(eventos, ["chegou"]);
  assert.equal(m.estado, "hackear");
  assert.ok(maiorVel <= CONFIG_DRONE.voo.velocidadeHack + 1e-6, `vel ${maiorVel}`);
  assert.ok(maiorAcel <= CONFIG_DRONE.voo.aceleracaoMax + 1e-6, `acel ${maiorAcel}`);
  assert.ok(Math.hypot(m.posicao.x - 8, m.posicao.y - 1.4, m.posicao.z - 3) < 0.1);
});

test("não aceita outro painel enquanto está invadindo", () => {
  const m = criarMaquinaDrone({ x: 0, y: 2, z: 0 });
  m.mandarHackear({ x: 2, y: 2, z: 0 });
  assert.equal(m.mandarHackear({ x: -5, y: 2, z: 0 }), false);
  assert.deepEqual(m.alvo, { x: 2, y: 2, z: 0 });
});

test("ao encerrar a invasão volta para a dona e avisa", () => {
  const m = criarMaquinaDrone({ x: 0, y: 2, z: 0 });
  m.mandarHackear({ x: 6, y: 1.5, z: 0 });
  rodar(m, 4);
  m.encerrarHack();
  assert.equal(m.estado, "voltar");
  const { eventos } = rodar(m, 4);
  assert.deepEqual(eventos, ["voltou"]);
  assert.equal(m.estado, "orbitar");
});

test("com ponto fixo (mirando) paira nele em vez de orbitar", () => {
  const m = criarMaquinaDrone({ x: 0, y: 2, z: 0 });
  const fixo = { x: 0.6, y: 2.1, z: -0.3 };
  rodar(m, 3, { dono, fixo });
  assert.ok(Math.hypot(m.posicao.x - fixo.x, m.posicao.y - fixo.y, m.posicao.z - fixo.z) < 0.05);
});

test("longe demais da dona, reaparece junto dela", () => {
  const m = criarMaquinaDrone({ x: 0, y: 2, z: 0 });
  rodar(m, DT * 2, { dono: { x: 100, y: 0, z: 0 } });
  assert.ok(Math.abs(m.posicao.x - 100) < 2);
});
