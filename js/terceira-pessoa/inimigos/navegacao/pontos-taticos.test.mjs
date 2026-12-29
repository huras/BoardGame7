import assert from "node:assert/strict";
import { test } from "node:test";
import { criarGradeNavegacao } from "./grade-navegacao.js";
import { criarPontosTaticos } from "./pontos-taticos.js";

function gradeAberta(lado = 40) {
  return criarGradeNavegacao({ x0: 0, z0: 0, colunas: lado, linhas: lado, celula: 1, bloqueada: new Uint8Array(lado * lado) });
}

const ponto = (x, z, nx, nz, alta = false) => ({ x, z, nx, nz, alta, ocupante: -1 });
const sempre = () => true;

test("só escolhe cobertura com o obstáculo entre ela e a ameaça", () => {
  // Ameaça a leste (x = 30). Normal −x: o obstáculo fica a leste do ponto (protege).
  const protege = ponto(15, 10, -1, 0);
  const exposto = ponto(14, 10, 1, 0);
  const tatica = criarPontosTaticos(gradeAberta(), [exposto, protege]);
  const p = tatica.escolherCobertura({
    quem: 0, deX: 12, deZ: 10, ameacaX: 30, ameacaZ: 10, faixa: [8, 20], raioBusca: 15, protegido: sempre,
  });
  assert.equal(p, protege);
});

test("respeita a faixa de distância e prefere o mais perto de andar", () => {
  const perto = ponto(12, 12, -1, 0);
  const longe = ponto(4, 30, -1, 0);
  const colado = ponto(28, 10, -1, 0);
  const tatica = criarPontosTaticos(gradeAberta(), [longe, colado, perto]);
  const p = tatica.escolherCobertura({
    quem: 0, deX: 10, deZ: 10, ameacaX: 30, ameacaZ: 10, faixa: [8, 22], raioBusca: 30, protegido: sempre,
  });
  assert.equal(p, perto);
});

test("reserva: ponto de outra inimiga (e o vizinho colado nele) fica fora", () => {
  const a = ponto(12, 10, -1, 0);
  const b = ponto(12, 11, -1, 0);
  const c = ponto(12, 16, -1, 0);
  const tatica = criarPontosTaticos(gradeAberta(), [a, b, c]);
  tatica.reservar(a, 1);
  const p = tatica.escolherCobertura({
    quem: 2, deX: 10, deZ: 10, ameacaX: 30, ameacaZ: 10, faixa: [8, 25], raioBusca: 20, protegido: sempre,
  });
  assert.equal(p, c);
  tatica.soltar(1);
  assert.equal(a.ocupante, -1);
});

test("o teste de visão descarta candidatos e passa para o seguinte", () => {
  const a = ponto(12, 10, -1, 0);
  const b = ponto(12, 14, -1, 0);
  const tatica = criarPontosTaticos(gradeAberta(), [a, b]);
  const p = tatica.escolherCobertura({
    quem: 0, deX: 12, deZ: 10, ameacaX: 30, ameacaZ: 10, faixa: [8, 25], raioBusca: 20,
    protegido: (q) => q !== a,
  });
  assert.equal(p, b);
});

test("espiar: baixa atira do lugar; alta dá um passo para o lado que enxerga", () => {
  const tatica = criarPontosTaticos(gradeAberta(), []);
  const saida = { x: 0, z: 0 };
  assert.ok(tatica.pontoDeEspiar(ponto(10, 10, -1, 0, false), 30, 10, sempre, saida));
  assert.deepEqual(saida, { x: 10, z: 10 });
  assert.ok(tatica.pontoDeEspiar(ponto(10, 10, -1, 0, true), 30, 14, sempre, saida));
  assert.ok(saida.z > 10.5, `deveria espiar para +z: ${saida.z}`);
  assert.equal(tatica.pontoDeEspiar(ponto(10, 10, -1, 0, true), 30, 14, () => false, saida), false);
});

test("flanco: só pontos do lado ou atrás de para onde o jogador olha", () => {
  // Jogador em (20, 20) olhando para −x: o ponto a oeste fica na frente dele; o do norte é flanco.
  const naFrente = ponto(10, 20, -1, 0);
  const aoLado = ponto(20, 30, 0, 1);
  const tatica = criarPontosTaticos(gradeAberta(), [naFrente, aoLado]);
  const p = tatica.escolherFlanco({
    quem: 0, deX: 10, deZ: 22, ameacaX: 20, ameacaZ: 20, frenteX: -1, frenteZ: 0,
    faixa: [5, 16], raioBusca: 30, protegido: sempre,
  });
  assert.equal(p, aoLado);
});

