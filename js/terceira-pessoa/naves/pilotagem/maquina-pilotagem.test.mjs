import test from "node:test";
import assert from "node:assert/strict";
import { CONFIG_PILOTAGEM, criarMaquinaPilotagem } from "./maquina-pilotagem.js";

const DT = 1 / 60;

function rodar(m, segundos, entrada = {}, aoQuadro) {
  const eventos = [];
  for (let t = 0; t < segundos; t += DT) {
    const e = m.atualizar(DT, entrada);
    if (e) eventos.push(e);
    aoQuadro?.(m);
  }
  return eventos;
}

test("pilotagem: embarque senta no escuro, fecha a capota e fica pousada", () => {
  const m = criarMaquinaPilotagem();
  assert.equal(m.controlando, false);
  assert.equal(m.capota, 1);
  assert.ok(m.embarcar());
  assert.equal(m.embarcar(), false);
  let sentouNoEscuro = false;
  const eventos = rodar(m, CONFIG_PILOTAGEM.embarque.duracao + 0.1, {}, (q) => {
    if (q.sentada && !sentouNoEscuro) sentouNoEscuro = q.escuro > 0.95;
  });
  assert.deepEqual(eventos, ["sentou", "embarcou"]);
  assert.ok(sentouNoEscuro);
  assert.equal(m.estado, "pousada");
  assert.equal(m.capota, 0);
  assert.equal(m.escuro, 0);
  assert.ok(m.controlando && m.sentada && m.pilotavel);
});

test("pilotagem: decola subindo, colisão some no ar e volta no toque", () => {
  const m = criarMaquinaPilotagem();
  m.embarcar();
  rodar(m, CONFIG_PILOTAGEM.embarque.duracao + 0.1);
  assert.ok(m.colisoresFirmes);
  assert.deepEqual(rodar(m, 0.1, { subir: 1 }), ["decolou"]);
  assert.equal(m.colisoresFirmes, false);
  assert.equal(m.tripe(20), 0);
  assert.equal(m.tripe(3), 1);
  assert.equal(m.escada, 0, "escada guardada voando");
  // E longe do chão não pousa.
  assert.deepEqual(rodar(m, 0.1, { interagir: true, podePousar: false }), []);
  assert.deepEqual(rodar(m, DT, { interagir: true, podePousar: true }), ["pousando"]);
  assert.deepEqual(rodar(m, 0.5, { noChao: true }), ["toque"]);
  assert.equal(m.estado, "pousada");
  assert.ok(m.colisoresFirmes);
});

test("pilotagem: subir cancela o pouso automático", () => {
  const m = criarMaquinaPilotagem();
  m.embarcar();
  rodar(m, CONFIG_PILOTAGEM.embarque.duracao + 0.1);
  rodar(m, 0.1, { subir: 1 });
  rodar(m, DT, { interagir: true, podePousar: true });
  assert.deepEqual(rodar(m, DT, { subir: 1 }), ["cancelouPouso"]);
  assert.equal(m.estado, "voando");
});

test("pilotagem: descer até o chão na mão também pousa", () => {
  const m = criarMaquinaPilotagem();
  m.embarcar();
  rodar(m, CONFIG_PILOTAGEM.embarque.duracao + 0.1);
  rodar(m, 1, { subir: 1 });
  assert.deepEqual(rodar(m, DT, { subir: -1, noChao: true }), ["toque"]);
});

test("pilotagem: desembarque abre a capota, desce a escada e só então escurece", () => {
  const m = criarMaquinaPilotagem();
  m.embarcar();
  rodar(m, CONFIG_PILOTAGEM.embarque.duracao + 0.1);
  assert.equal(m.escada, 0, "escada recolhe depois que ela senta");
  let capotaAbertaAntesDoEscuro = true;
  const eventos = rodar(m, 2, {}, (q) => {
    if (q.escuro > 0 && q.capota < 1) capotaAbertaAntesDoEscuro = false;
  });
  // O primeiro quadro (com interagir) fica fora: pede a saída num quadro só.
  assert.deepEqual(eventos, []);
  assert.equal(m.estado, "pousada");
  assert.deepEqual(rodar(m, DT, { interagir: true }), ["saindo"]);
  // Escada descendo: espera, sem escurecer.
  assert.deepEqual(rodar(m, 3, { escadaAberta: false }), []);
  assert.equal(m.escada, 1);
  assert.equal(m.escuro, 0);
  const resto = rodar(m, CONFIG_PILOTAGEM.desembarque.duracao + 0.1, { escadaAberta: true }, (q) => {
    if (q.escuro > 0 && q.capota < 1) capotaAbertaAntesDoEscuro = false;
  });
  assert.deepEqual(resto, ["saiu", "desembarcou"]);
  assert.ok(capotaAbertaAntesDoEscuro);
  assert.equal(m.estado, "aPe");
  assert.equal(m.controlando, false);
  assert.equal(m.sentada, false);
  assert.equal(m.escada, 1, "escada fica no chão para embarcar de novo");
});

test("pilotagem: chegada sentada, sem comandos, e desembarque automático ao travar", () => {
  const m = criarMaquinaPilotagem();
  m.chegar();
  assert.equal(m.estado, "chegando");
  assert.ok(m.controlando && m.sentada);
  assert.equal(m.pilotavel, false);
  assert.equal(m.colisoresFirmes, false);
  assert.equal(m.escada, 0);
  assert.deepEqual(rodar(m, 2, { interagir: true, subir: 1 }), []);
  assert.deepEqual(rodar(m, DT, { chegou: true }), ["saindo"]);
  const resto = rodar(m, 4, { escadaAberta: true });
  assert.deepEqual(resto, ["saiu", "desembarcou"]);
  assert.equal(m.estado, "aPe");
});

test("pilotagem: motor ocioso fora, ligado na cabine, mais forte no ar e no turbo", () => {
  const m = criarMaquinaPilotagem();
  const { motor } = CONFIG_PILOTAGEM;
  assert.equal(m.motor(), motor.ocioso);
  m.embarcar();
  rodar(m, CONFIG_PILOTAGEM.embarque.duracao + 0.1);
  assert.equal(m.motor(), motor.ligado);
  rodar(m, 0.1, { subir: 1 });
  assert.equal(m.motor(), motor.pairando);
  assert.equal(m.motor({ turbo: 1 }), 1);
});
