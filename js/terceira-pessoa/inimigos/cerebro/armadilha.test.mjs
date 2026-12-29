import assert from "node:assert/strict";
import { test } from "node:test";
import { ARMADILHA, anguloDaVista, criarArmadilha } from "./armadilha.js";

const DT = 1 / 30;
const quieto = { distancia: 20, anguloVista: 0, atingida: false, combatePerto: false };

/** Roda até acordar ou estourar o tempo; devolve quanto levou (s) ou Infinity. */
function rodar(a, segundos, entrada) {
  for (let t = 0; t < segundos; t += DT) {
    const e = typeof entrada === "function" ? entrada(t) : entrada;
    if (a.atualizar(DT, e).despertou) return t;
  }
  return Infinity;
}

test("ângulo da vista: na frente 0, atrás π", () => {
  const j = { x: 0, z: 0 };
  const f = { x: 0, z: 1 };
  assert.ok(anguloDaVista(j, f, { x: 0, z: 5 }) < 1e-6);
  assert.ok(Math.abs(anguloDaVista(j, f, { x: 0, z: -5 }) - Math.PI) < 1e-6);
});

test("longe e sem armar, nunca levanta", () => {
  const a = criarArmadilha({ sorteio: () => 0.5 });
  assert.equal(rodar(a, 10, quieto), Infinity);
  assert.equal(a.estado, "desligada");
  assert.equal(a.armada, false);
});

test("arma perto; olhando para ela não levanta; de costas e se afastando, levanta com atraso", () => {
  const a = criarArmadilha({ sorteio: () => 0 });
  rodar(a, 0.5, { ...quieto, distancia: 4, anguloVista: 0.2 });
  assert.equal(a.armada, true);
  // Recuando de frente para ela (vigiando): não dispara.
  assert.equal(rodar(a, 2, (t) => ({ ...quieto, distancia: 4 + t, anguloVista: 0.2 })), Infinity);
  // Vira de costas e segue andando.
  const t = rodar(a, 3, (s) => ({ ...quieto, distancia: 6 + s, anguloVista: 2.5 }));
  assert.ok(t >= ARMADILHA.atraso[0] - DT && t < ARMADILHA.atraso[0] + 0.1, `levantou em ${t}`);
  assert.equal(a.estado, "despertando");
  a.concluir();
  assert.equal(a.estado, "ativa");
});

test("parado de costas perto não dispara (ainda não passou)", () => {
  const a = criarArmadilha({ sorteio: () => 0 });
  assert.equal(rodar(a, 3, { ...quieto, distancia: 2, anguloVista: 2.5 }), Infinity);
});

test("armada e já longe levanta mesmo sem estar de costas", () => {
  const a = criarArmadilha({ sorteio: () => 1 });
  rodar(a, 0.2, { ...quieto, distancia: 5 });
  const t = rodar(a, 3, { ...quieto, distancia: ARMADILHA.longe + 1, anguloVista: 0 });
  assert.ok(Number.isFinite(t) && t >= ARMADILHA.atraso[1] - DT);
});

test("tiro acorda na hora, mesmo desarmada", () => {
  const a = criarArmadilha({ sorteio: () => 0.5 });
  const t = rodar(a, 1, { ...quieto, atingida: true });
  assert.ok(t < DT * 1.5);
  assert.equal(a.motivo, "atingida");
});

test("combate perto acorda com atraso curto", () => {
  const a = criarArmadilha({ sorteio: () => 1 });
  const t = rodar(a, 2, { ...quieto, combatePerto: true });
  assert.ok(Math.abs(t - ARMADILHA.atrasoAlarme[1]) < 0.05);
  assert.equal(a.motivo, "alarme");
});

test("rearmar volta ao chão e desarmada", () => {
  const a = criarArmadilha({ sorteio: () => 0 });
  rodar(a, 1, { ...quieto, atingida: true });
  a.concluir();
  a.rearmar();
  assert.equal(a.estado, "desligada");
  assert.equal(a.armada, false);
  assert.equal(rodar(a, 3, quieto), Infinity);
});

test("jogador abatido não arma nem dispara pelas costas", () => {
  const a = criarArmadilha({ sorteio: () => 0 });
  assert.equal(rodar(a, 3, (t) => ({ ...quieto, distancia: 2 + t * 3, anguloVista: 3, jogadorVivo: false })), Infinity);
});
