import test from "node:test";
import assert from "node:assert/strict";
import { LIGACOES, SALAS } from "../../mapas/caverna/layout-caverna.js";
import { SALAS as SALAS_FABRICA } from "../../mapas/fabrica/layout-fabrica.js";
import {
  LIMITES_RAIO,
  contornoSala,
  enquadrar,
  matrizMundoTela,
  paraTela,
  passagensEntre,
  plantaDeCaixas,
  vizinhasDe,
} from "./geometria-minimapa.js";

const perto = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);

test("a frente da câmera fica para cima e a direita dela para +x", () => {
  const s = { x: 0, y: 0 };
  // Câmera olhando para +Z: a direita dela é −X.
  paraTela(0, 5, 0, 1, 2, s);
  perto(s.x, 0);
  perto(s.y, -10);
  paraTela(-1, 0, 0, 1, 2, s);
  perto(s.x, 2);
  perto(s.y, 0);
  // Câmera olhando para +X: a direita é +Z.
  paraTela(0, 3, 1, 0, 1, s);
  perto(s.x, 3);
  perto(s.y, 0);
});

test("a matriz do canvas leva o mundo ao mesmo ponto de paraTela, com a jogadora no centro", () => {
  const m = [];
  const s = { x: 0, y: 0 };
  const fx = Math.sin(0.7);
  const fz = Math.cos(0.7);
  matrizMundoTela(10, -4, fx, fz, 3, 80, 80, m);
  for (const [x, z] of [[10, -4], [12, 1], [-3, 7]]) {
    paraTela(x - 10, z + 4, fx, fz, 3, s);
    perto(m[0] * x + m[2] * z + m[4], 80 + s.x);
    perto(m[1] * x + m[3] * z + m[5], 80 + s.y);
  }
});

test("o enquadramento segue a sala dentro dos limites", () => {
  assert.equal(enquadrar({ x: [0, 4], z: [0, 10] }), LIMITES_RAIO.min);
  perto(enquadrar({ x: [20, 64], z: [-16, 16] }), 22 * 1.15);
  assert.equal(enquadrar({ x: [-1000, 1400], z: [0, 50] }), LIMITES_RAIO.max);
  assert.equal(enquadrar(null), LIMITES_RAIO.min);
});

test("as vizinhas da caverna seguem as ligações", () => {
  const v = vizinhasDe(LIGACOES);
  assert.deepEqual([...v.get("tubo2")].sort(), ["arena1", "lago"]);
  assert.deepEqual([...v.get("galeria")], ["tubo1"]);
  assert.equal(v.size, SALAS.length);
});

test("as passagens da fábrica saem das salas que se encostam", () => {
  const portas = passagensEntre(SALAS_FABRICA);
  const oeste = portas.find((p) => p.id === "salao-oeste");
  assert.deepEqual({ eixo: oeste.eixo, plano: oeste.plano, faixa: oeste.faixa }, { eixo: "x", plano: -20, faixa: [-3, 3] });
  assert.ok(portas.some((p) => p.id === "salao-aCurto"));
  assert.ok(portas.some((p) => p.id === "controle-acessoLab"));
  // Salas que não se encostam não viram passagem.
  assert.ok(!portas.some((p) => p.id === "patio-salao"));
  // Cada sala da fábrica tem ao menos uma saída.
  const v = vizinhasDe(portas);
  for (const s of SALAS_FABRICA) assert.ok(v.has(s.id), s.id);
});

test("o contorno recorta só o vão da escotilha (3 m) no tubo de 4 m", () => {
  const tubo2 = SALAS.find((s) => s.id === "tubo2");
  const portas = LIGACOES.map((l) => ({ ...l, largura: 3 }));
  const segs = contornoSala(tubo2, portas);
  // Paredes norte e sul inteiras; leste e oeste com dois toquinhos de 0,5 m cada.
  const leste = segs.filter((s) => s[0] === 72 && s[2] === 72);
  assert.deepEqual(leste, [[72, -2, 72, -1.5], [72, 1.5, 72, 2]]);
  assert.equal(segs.length, 6);
  const comprimento = segs.reduce((t, [x0, z0, x1, z1]) => t + Math.hypot(x1 - x0, z1 - z0), 0);
  perto(comprimento, 2 * 8 + 2 * 4 - 2 * 3);
});

test("passagem do tamanho da parede some com a parede inteira", () => {
  const a = { id: "a", x: [0, 4], z: [0, 4] };
  const b = { id: "b", x: [4, 8], z: [0, 4] };
  const segs = contornoSala(a, passagensEntre([a, b]));
  assert.equal(segs.length, 3);
  assert.ok(!segs.some((s) => s[0] === 4 && s[2] === 4));
});

test("a planta dos mapas de caixas é o piso", () => {
  const caixas = [
    { tipo: "piso", centro: [0, -0.1, 0], medidas: [40, 0.2, 30] },
    { tipo: "caixa", centro: [30, 1, 0], medidas: [2, 2, 2] },
  ];
  const p = plantaDeCaixas(caixas, "Pátio de testes");
  assert.deepEqual(p.salas[0], { id: "area", nome: "Pátio de testes", x: [-20, 20], z: [-15, 15] });
  assert.equal(p.salaEm(0, 0), "area");
  assert.equal(p.salaEm(25, 0), null);
  assert.equal(plantaDeCaixas([], "x"), null);
});
