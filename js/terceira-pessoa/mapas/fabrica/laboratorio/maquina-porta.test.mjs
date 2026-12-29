import test from "node:test";
import assert from "node:assert/strict";
import { criarMaquinaPorta, curvaPorta, CONFIG_PORTA } from "./maquina-porta.js";

const DT = 1 / 60;

function rodar(porta, segundos, sinais) {
  const eventos = [];
  for (let t = 0; t < segundos; t += DT) {
    const ev = porta.atualizar(DT, sinais);
    if (ev) eventos.push(ev);
  }
  return eventos;
}

const LONGE = { perto: false, naSoleira: false };
const PERTO = { perto: true, naSoleira: false };

test("trancada não abre com ninguém perto", () => {
  const porta = criarMaquinaPorta();
  assert.deepEqual(rodar(porta, 3, PERTO), []);
  assert.equal(porta.estado, "trancada");
  assert.equal(porta.abertura, 0);
});

test("invadida, solta as travas, abre ao chegar perto e fecha depois de esvaziar", () => {
  const porta = criarMaquinaPorta();
  assert.equal(porta.liberar(), true);
  assert.equal(porta.trancada, true);
  assert.deepEqual(rodar(porta, CONFIG_PORTA.liberar + 0.1, LONGE), ["liberou"]);
  assert.equal(porta.estado, "fechada");
  assert.deepEqual(rodar(porta, 1.2, PERTO), ["abrindo", "abriu"]);
  assert.equal(porta.abertura, 1);
  const eventos = rodar(porta, CONFIG_PORTA.esperaFechar + CONFIG_PORTA.fechar + 0.2, LONGE);
  assert.deepEqual(eventos, ["fechando", "fechou"]);
  assert.equal(porta.abertura, 0);
});

test("não fecha em cima de quem está na soleira: reabre", () => {
  const porta = criarMaquinaPorta({ liberada: true });
  rodar(porta, 1.2, PERTO);
  rodar(porta, CONFIG_PORTA.esperaFechar + 0.3, LONGE);
  assert.equal(porta.estado, "fechando");
  const eventos = rodar(porta, 0.2, { perto: false, naSoleira: true });
  assert.deepEqual(eventos, ["abrindo"]);
});

test("liberar só vale uma vez", () => {
  const porta = criarMaquinaPorta({ liberada: true });
  assert.equal(porta.liberar(), false);
});

test("trancar fechada tranca na hora e liberar devolve à proximidade", () => {
  const porta = criarMaquinaPorta({ liberada: true });
  porta.trancar();
  assert.deepEqual(rodar(porta, 0.1, PERTO), ["trancou"]);
  assert.equal(porta.trancada, true);
  assert.deepEqual(rodar(porta, 2, PERTO), []);
  assert.equal(porta.liberar(), true);
  rodar(porta, CONFIG_PORTA.liberar + 0.1, LONGE);
  assert.deepEqual(rodar(porta, 1.2, PERTO), ["abrindo", "abriu"]);
});

test("trancar aberta fecha mesmo com alguém perto e tranca ao terminar", () => {
  const porta = criarMaquinaPorta({ liberada: true });
  rodar(porta, 1.2, PERTO);
  porta.trancar();
  const eventos = rodar(porta, CONFIG_PORTA.fechar + 0.3, PERTO);
  assert.deepEqual(eventos, ["fechando", "fechou", "trancou"]);
  assert.equal(porta.abertura, 0);
  assert.equal(porta.estado, "trancada");
});

test("trancar não fecha em cima de quem está na soleira", () => {
  const porta = criarMaquinaPorta({ liberada: true });
  rodar(porta, 1.2, PERTO);
  porta.trancar();
  assert.deepEqual(rodar(porta, 2, { perto: true, naSoleira: true }), []);
  assert.equal(porta.estado, "aberta");
  assert.deepEqual(rodar(porta, CONFIG_PORTA.fechar + 0.3, LONGE), ["fechando", "fechou", "trancou"]);
});

test("liberar antes de terminar de trancar cancela o pedido", () => {
  const porta = criarMaquinaPorta({ liberada: true });
  rodar(porta, 1.2, PERTO);
  porta.trancar();
  rodar(porta, 0.3, LONGE);
  assert.equal(porta.liberar(), true);
  rodar(porta, 2, PERTO);
  assert.equal(porta.estado, "aberta");
});

test("curvaPorta vai de 0 a 1 sem passar e é simétrica", () => {
  assert.equal(curvaPorta(0), 0);
  assert.equal(curvaPorta(1), 1);
  assert.ok(Math.abs(curvaPorta(0.5) - 0.5) < 1e-9);
  assert.ok(Math.abs(curvaPorta(0.2) + curvaPorta(0.8) - 1) < 1e-9);
  assert.equal(curvaPorta(2), 1);
});
