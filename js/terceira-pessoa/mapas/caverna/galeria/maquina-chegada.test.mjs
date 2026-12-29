import test from "node:test";
import assert from "node:assert/strict";
import { CONFIG_CHEGADA, criarMaquinaChegada, curvaDescida } from "./maquina-chegada.js";
import { VOO } from "./voo-chegada.js";

const DT = 1 / 60;
const PAIRAR = 14;

function rodar(maquina, segundos, aoQuadro) {
  const eventos = [];
  for (let t = 0; t < segundos; t += DT) {
    const e = maquina.atualizar(DT);
    if (e) eventos.push(e);
    aoQuadro?.(maquina);
  }
  return eventos;
}

const total = CONFIG_CHEGADA.espera + CONFIG_CHEGADA.aproximacao + CONFIG_CHEGADA.pairando + CONFIG_CHEGADA.pousando + CONFIG_CHEGADA.travando;

test("chegada: sequência completa na ordem e no tempo previstos", () => {
  const m = criarMaquinaChegada({ pairar: PAIRAR });
  const eventos = rodar(m, total + 0.2);
  assert.deepEqual(eventos, ["aproximacao", "chegada", "descida", "toque", "pronta"]);
  assert.equal(m.estado, "pronta");
  assert.equal(m.altura, 0);
  assert.equal(m.giro, 1);
  assert.equal(m.barreira, 0);
  assert.equal(m.capota, 1);
  assert.equal(m.bloqueando, false);
  assert.equal(m.motor, CONFIG_CHEGADA.motor.ocioso);
});

test("chegada: o voo dura o mesmo que a aproximação", () => {
  assert.equal(CONFIG_CHEGADA.aproximacao, VOO.duracao);
  const m = criarMaquinaChegada({ pairar: PAIRAR });
  rodar(m, CONFIG_CHEGADA.espera + 5);
  assert.ok(Math.abs(m.tempoVoo - 5) < 0.05);
  rodar(m, CONFIG_CHEGADA.aproximacao);
  assert.equal(m.tempoVoo, VOO.duracao);
  assert.equal(m.voando, false);
});

test("chegada: gira pairando parado, depois desce sem subir, com barreira firme", () => {
  const m = criarMaquinaChegada({ pairar: PAIRAR });
  let giroAnterior = 0;
  let alturaAnterior = Infinity;
  rodar(m, total, (q) => {
    assert.ok(q.giro >= giroAnterior - 1e-9);
    giroAnterior = q.giro;
    if (q.estado === "pairando") assert.equal(q.altura, PAIRAR);
    if (q.estado === "pousando") {
      assert.equal(q.giro, 1);
      assert.ok(q.altura <= alturaAnterior + 1e-9);
      alturaAnterior = q.altura;
      assert.equal(q.barreira, 1);
      assert.equal(q.naveFirme, false);
    }
    if (q.estado !== "pronta") assert.ok(q.bloqueando);
  });
});

test("chegada: tripés abertos antes do toque e colisão da nave só no toque", () => {
  const m = criarMaquinaChegada({ pairar: PAIRAR });
  rodar(m, CONFIG_CHEGADA.espera + CONFIG_CHEGADA.aproximacao + CONFIG_CHEGADA.pairando + 0.05);
  assert.equal(m.estado, "pousando");
  assert.equal(m.tripe, 0);
  rodar(m, CONFIG_CHEGADA.pousando * 0.62);
  assert.equal(m.tripe, 1);
  rodar(m, CONFIG_CHEGADA.pousando * 0.4);
  assert.equal(m.estado, "travando");
  assert.ok(m.naveFirme);
});

test("chegada: nacelas em pé antes de parar e escada só com a nave travada", () => {
  const m = criarMaquinaChegada({ pairar: PAIRAR });
  rodar(m, CONFIG_CHEGADA.espera + 1);
  assert.equal(m.vertical, 0, "voando, a vetorização manda");
  rodar(m, CONFIG_CHEGADA.aproximacao - 1 - CONFIG_CHEGADA.vertical - 0.1);
  assert.ok(m.vertical < 0.01);
  let anterior = 0;
  rodar(m, CONFIG_CHEGADA.vertical + 0.2, (q) => {
    assert.ok(q.vertical >= anterior - 1e-9);
    anterior = q.vertical;
    if (q.estado !== "pronta") assert.equal(q.escada, 0);
  });
  assert.equal(m.estado, "pairando");
  assert.equal(m.vertical, 1);
  rodar(m, total);
  assert.equal(m.escada, 1);
});

test("chegada: pular leva direto à nave travada", () => {
  const m = criarMaquinaChegada({ pairar: PAIRAR });
  rodar(m, CONFIG_CHEGADA.espera + 4);
  m.pular();
  assert.equal(m.altura, 0);
  assert.equal(m.giro, 1);
  assert.ok(m.naveFirme);
  assert.equal(m.atualizar(DT), "pronta");
  assert.equal(m.travas, 1);
});

test("chegada: nascer pronta pula a sequência", () => {
  const m = criarMaquinaChegada({ pairar: PAIRAR, pronta: true });
  assert.equal(m.atualizar(1), null);
  assert.equal(m.altura, 0);
  assert.equal(m.bloqueando, false);
  assert.equal(m.voando, false);
});

test("curvaDescida: pontas paradas", () => {
  assert.equal(curvaDescida(0), 0);
  assert.equal(curvaDescida(1), 1);
  assert.ok(curvaDescida(0.01) < 0.0001);
});
