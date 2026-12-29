import assert from "node:assert/strict";
import { test } from "node:test";
import { CONFIG_BORDA_MAQUINA, criarMaquinaBorda } from "./maquina-borda.js";

const DT = 1 / 60;
const P = {
  duracaoAgarre: 1.5,
  tempoMaos: 0.4,
  duracaoPendurada: 4.7,
  duracaoSubida: 1.2,
  duracaoDeslocEsq: 1.17,
  duracaoDeslocDir: 1.17,
  duracaoDescida: 1.67,
  tempoSoltaDescida: 0.52,
  duracaoPulo: 1.27,
  tempoLancamento: 0.79,
};
const PARADA = { subir: 0, pular: false, descer: false, lado: 0 };

function rodar(maquina, entrada, segundos) {
  const vistos = new Set();
  for (let t = 0; t < segundos; t += DT) {
    const s = maquina.passo(DT, entrada);
    for (const [nome, valor] of Object.entries(s.eventos)) if (valor) vistos.add(nome);
  }
  return vistos;
}

function pendurar(maquina) {
  maquina.agarrar(P);
  rodar(maquina, PARADA, P.tempoMaos + 0.05);
}

test("agarra, termina o agarre e fica pendurada", () => {
  const maquina = criarMaquinaBorda();
  assert.ok(maquina.agarrar(P));
  assert.equal(maquina.estado, "agarrando");
  rodar(maquina, PARADA, P.tempoMaos + 0.05);
  assert.equal(maquina.estado, "pendurada");
});

test("W segurado não sobe; Espaço sobe e o fim solta em cima", () => {
  const maquina = criarMaquinaBorda();
  pendurar(maquina);
  rodar(maquina, { subir: 1, pular: false, descer: false, lado: 0 }, 0.3);
  assert.equal(maquina.estado, "pendurada");
  maquina.passo(DT, { subir: 0, pular: true, descer: false, lado: 0 });
  assert.equal(maquina.estado, "subindo");
  const eventos = rodar(maquina, PARADA, P.duracaoSubida + 0.1);
  assert.ok(eventos.has("subiu"));
  assert.equal(maquina.estado, "fora");
});

test("no agarre, W não sobe e um aperto novo de Espaço sobe na hora", () => {
  const comW = criarMaquinaBorda();
  comW.agarrar(P);
  rodar(comW, { subir: 1, pular: false, descer: false, lado: 0 }, P.tempoMaos + 0.05);
  assert.equal(comW.estado, "pendurada");

  const comPulo = criarMaquinaBorda();
  comPulo.agarrar(P);
  comPulo.passo(DT, { subir: 0, pular: true, descer: false, lado: 0 });
  assert.equal(comPulo.estado, "agarrando");
  comPulo.passo(DT, { subir: 0, pular: true, descer: false, lado: 0 });
  assert.equal(comPulo.estado, "subindo");
});

test("na pendurada, Espaço sobe sem esperar o ciclo do clipe", () => {
  const maquina = criarMaquinaBorda();
  pendurar(maquina);
  assert.equal(maquina.estado, "pendurada");
  assert.ok(maquina.saida.tempoClipe < P.duracaoPendurada * 0.5);
  maquina.passo(DT, { subir: 0, pular: true, descer: false, lado: 0 });
  assert.equal(maquina.estado, "subindo");
});

test("Espaço com S pula para trás", () => {
  const maquina = criarMaquinaBorda();
  pendurar(maquina);
  maquina.passo(DT, { subir: -1, pular: true, descer: false, lado: 0 });
  assert.equal(maquina.estado, "pulandoParede");
  const eventos = rodar(maquina, PARADA, P.tempoLancamento + 0.05);
  assert.ok(eventos.has("pulou"));
  assert.equal(maquina.estado, "fora");
});

test("S ou C desce com o clipe e depois solta", () => {
  const maquina = criarMaquinaBorda();
  pendurar(maquina);
  maquina.passo(DT, { subir: -1, pular: false, descer: false, lado: 0 });
  assert.equal(maquina.estado, "descendo");
  const eventos = rodar(maquina, PARADA, P.tempoSoltaDescida + 0.05);
  assert.ok(eventos.has("soltou"));
  assert.equal(maquina.estado, "fora");
});

test("A ou D desloca e soltar volta a pendurar", () => {
  const maquina = criarMaquinaBorda();
  pendurar(maquina);
  maquina.passo(DT, { subir: 0, pular: false, descer: false, lado: -1 });
  assert.equal(maquina.estado, "deslocando");
  assert.equal(maquina.saida.clipe, "deslocar-esq");
  maquina.passo(DT, PARADA);
  assert.equal(maquina.estado, "pendurada");
});

test("subir, descer e pular interrompem o deslocamento", () => {
  const sobe = criarMaquinaBorda();
  pendurar(sobe);
  sobe.passo(DT, { subir: 0, pular: false, descer: false, lado: 1 });
  sobe.passo(DT, { subir: 0, pular: true, descer: false, lado: 1 });
  assert.equal(sobe.estado, "subindo");

  const desce = criarMaquinaBorda();
  pendurar(desce);
  desce.passo(DT, { subir: 0, pular: false, descer: false, lado: 1 });
  desce.passo(DT, { subir: 0, pular: false, descer: true, lado: 0 });
  assert.equal(desce.estado, "descendo");

  const pula = criarMaquinaBorda();
  pendurar(pula);
  pula.passo(DT, { subir: 0, pular: false, descer: false, lado: -1 });
  pula.passo(DT, { subir: -1, pular: true, descer: false, lado: 0 });
  assert.equal(pula.estado, "pulandoParede");
});

test("depois de largar, o bloqueio impede agarrar de novo na hora", () => {
  const maquina = criarMaquinaBorda();
  pendurar(maquina);
  rodar(maquina, { subir: 0, pular: false, descer: true, lado: 0 }, P.tempoSoltaDescida + 0.05);
  assert.equal(maquina.agarrar(P), false);
  rodar(maquina, PARADA, CONFIG_BORDA_MAQUINA.bloqueio + 0.05);
  assert.ok(maquina.agarrar(P));
});

test("não agarra de novo enquanto já está na borda", () => {
  const maquina = criarMaquinaBorda();
  maquina.agarrar(P);
  assert.equal(maquina.agarrar(P), false);
});

test("o bloqueio corre mesmo sem passo, depois de largar", () => {
  const maquina = criarMaquinaBorda();
  pendurar(maquina);
  rodar(maquina, { subir: 0, pular: false, descer: true, lado: 0 }, P.tempoSoltaDescida + 0.05);
  maquina.soltar();
  assert.equal(maquina.agarrar(P), false);
  for (let t = 0; t < CONFIG_BORDA_MAQUINA.bloqueio + 0.05; t += DT) maquina.avancarBloqueio(DT);
  assert.ok(maquina.agarrar(P));
});
