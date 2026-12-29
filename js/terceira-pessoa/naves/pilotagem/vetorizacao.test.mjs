import test from "node:test";
import assert from "node:assert/strict";
import { CONFIG_VETOR, NACELA_VERTICAL, criarServoNacelas, empuxoNave } from "./vetorizacao.js";

const ZERO = { x: 0, y: 0, z: 0 };

test("vetorização: pairando parada aponta o bocal para baixo", () => {
  const e = empuxoNave({ aceleracao: ZERO, velocidade: ZERO, rumo: 0.7 });
  assert.ok(Math.abs(e.angulo - NACELA_VERTICAL) < 1e-9);
  assert.ok(Math.abs(e.intensidade - 1) < 1e-9);
});

test("vetorização: acelerando para a frente o bocal vai para trás e para baixo", () => {
  // Rumo π: nariz para −z.
  const e = empuxoNave({ aceleracao: { x: 0, y: 0, z: -8 }, velocidade: ZERO, rumo: Math.PI });
  assert.ok(e.angulo > 0 && e.angulo < NACELA_VERTICAL - 0.3);
});

test("vetorização: freando forte o bocal passa para a frente", () => {
  const e = empuxoNave({ aceleracao: { x: 0, y: 0, z: -15 }, velocidade: ZERO, rumo: 0 });
  assert.ok(e.angulo > NACELA_VERTICAL + 0.5);
});

test("vetorização: em alta velocidade as asas sustentam e a nacela deita", () => {
  const v = CONFIG_VETOR.sustentacaoPlena * 2;
  const e = empuxoNave({ aceleracao: ZERO, velocidade: { x: v, y: 0, z: 0 }, rumo: Math.PI / 2 });
  assert.ok(Math.abs(e.angulo) < 0.05, `ângulo ${e.angulo}`);
});

test("vetorização: giro do nariz vira diferencial de sinais opostos", () => {
  const e = empuxoNave({ aceleracao: ZERO, velocidade: ZERO, rumo: 0, giro: 1 });
  assert.ok(e.alvos[0] > e.angulo && e.alvos[1] < e.angulo);
  assert.ok(Math.abs(e.alvos[0] - e.angulo - (e.angulo - e.alvos[1])) < 1e-9);
  const limite = empuxoNave({ aceleracao: ZERO, velocidade: ZERO, rumo: 0, giro: 50 });
  assert.ok(limite.alvos[0] - limite.angulo <= CONFIG_VETOR.diferencialMaximo + 1e-9);
});

test("servo: respeita a velocidade máxima, chega no alvo e acumula voltas sem saltar", () => {
  const servo = criarServoNacelas();
  servo.colocar(0);
  const dt = 1 / 60;
  let anterior = 0;
  for (let i = 0; i < 240; i += 1) {
    servo.atualizar(dt, [3, 3]);
    assert.ok(Math.abs(servo.angulos[0] - anterior) <= CONFIG_VETOR.servo.velocidadeMaxima * dt + 1e-9);
    anterior = servo.angulos[0];
  }
  assert.ok(Math.abs(servo.angulos[0] - 3) < 0.01);
  // Alvo logo depois de π (−π + 0,2 no atan2): segue pelo caminho curto, passando de π.
  for (let i = 0; i < 240; i += 1) servo.atualizar(dt, [-Math.PI + 0.2, -Math.PI + 0.2]);
  assert.ok(Math.abs(servo.angulos[0] - (Math.PI + 0.2)) < 0.01);
});
