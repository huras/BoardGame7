import assert from "node:assert/strict";
import test from "node:test";
import { ENQUADRAMENTO, direcaoTela, fovPara, noPlano, paraTela, pontoTela } from "./enquadramento.js";
import { FAIXAS, FOLGA_RIO, espalharFloresta } from "./espalhamento.js";
import { CURSOS, NIVEL_AGUA, PICO, alturaTerreno, margemRio } from "./layout-vale.js";
import { ARVORE_SOLITARIA } from "./primeiro-plano.js";

test("projeção de tela ida e volta", () => {
  for (const [u, v] of [[0, 0], [0.5, 0.5], [0.8, 0.9], [0.2, 0.3]]) {
    const [a, b] = paraTela(...pontoTela(u, v, 100));
    assert.ok(Math.abs(a - u) < 1e-9 && Math.abs(b - v) < 1e-9);
  }
  assert.ok(Math.abs(direcaoTela(0.5, ENQUADRAMENTO.horizonte)[1]) < 1e-9);
});

test("fov se adapta a telas estreitas", () => {
  assert.equal(fovPara(2.4), ENQUADRAMENTO.fov);
  assert.ok(fovPara(1.3) > ENQUADRAMENTO.fov);
});

test("leito do rio fica abaixo da água", () => {
  for (const curso of CURSOS) {
    for (const [x, z] of curso) assert.ok(alturaTerreno(x, z) < NIVEL_AGUA);
  }
});

test("árvores ficam fora do rio e dentro da sua faixa", () => {
  const floresta = espalharFloresta({ densidade: 0.3 });
  for (const faixa of FAIXAS) {
    const lista = floresta[faixa.id];
    assert.ok(lista.length > 10, faixa.id);
    for (const a of lista) {
      assert.ok(margemRio(a.x, a.z) >= FOLGA_RIO);
      const d = Math.hypot(a.x, a.z);
      assert.ok(d >= faixa.de && d < faixa.ate);
    }
  }
});

test("espalhamento é determinístico", () => {
  const a = espalharFloresta({ densidade: 0.2 }).perto;
  const b = espalharFloresta({ densidade: 0.2 }).perto;
  assert.deepEqual(a, b);
});

test("marcos caem nos lugares da composição", () => {
  const [u, v] = paraTela(PICO.x, PICO.altura, PICO.z);
  assert.ok(u > 0.65 && u < 0.8 && v < ENQUADRAMENTO.horizonte);
  const [au, av] = paraTela(ARVORE_SOLITARIA.x, ARVORE_SOLITARIA.y, ARVORE_SOLITARIA.z);
  assert.ok(Math.abs(au - 0.76) < 0.01 && Math.abs(av - 0.84) < 0.02);
  assert.ok(noPlano(0.5, 0.5)[2] < 0);
});
