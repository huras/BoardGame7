import assert from "node:assert/strict";
import { test } from "node:test";
import { criarGradeNavegacao } from "./grade-navegacao.js";

/** Grade a partir de um desenho: '#' bloqueada, '.' livre. Célula de 1 m, canto em (0, 0). */
function gradeDe(desenho, opcoes = {}) {
  const linhas = desenho.trim().split("\n").map((l) => l.trim());
  const colunas = linhas[0].length;
  const bloqueada = new Uint8Array(colunas * linhas.length);
  linhas.forEach((l, j) => [...l].forEach((ch, i) => (bloqueada[j * colunas + i] = ch === "#" ? 1 : 0)));
  return criarGradeNavegacao({ x0: 0, z0: 0, colunas, linhas: linhas.length, celula: 1, bloqueada, ...opcoes });
}

/** Todo segmento do caminho (a partir da origem) tem que ser reto e livre. */
function caminhoValido(grade, ax, az, pontos) {
  let x = ax;
  let z = az;
  for (let k = 0; k < pontos.length; k += 2) {
    if (!grade.linhaLivre(x, z, pontos[k], pontos[k + 1])) return false;
    x = pontos[k];
    z = pontos[k + 1];
  }
  return true;
}

test("campo aberto: um segmento só, direto ao destino", () => {
  const grade = gradeDe(`
    ......
    ......
    ......`);
  const saida = [];
  assert.ok(grade.buscarCaminho(0.5, 0.5, 5.5, 2.5, saida));
  assert.deepEqual(saida, [5.5, 2.5]);
});

test("contorna a parede e só guarda as quinas", () => {
  const grade = gradeDe(`
    ........
    ...#....
    ...#....
    ...#....
    ........`);
  const saida = [];
  assert.ok(grade.buscarCaminho(1.5, 2.5, 6.5, 2.5, saida));
  assert.ok(caminhoValido(grade, 1.5, 2.5, saida), `caminho ${saida}`);
  assert.equal(saida.at(-2), 6.5);
  assert.equal(saida.at(-1), 2.5);
  assert.ok(saida.length <= 6, `quinas demais: ${saida.length / 2}`);
});

test("não corta quina na diagonal entre dois blocos", () => {
  const grade = gradeDe(`
    ..#
    .#.
    ...`, { manterSoMaiorRegiao: false });
  assert.equal(grade.linhaLivre(0.5, 0.5, 2.5, 2.5), false);
  assert.equal(grade.linhaLivre(1.5, 0.5, 2.5, 1.5), false);
});

test("sem caminho: destino isolado devolve false", () => {
  const grade = gradeDe(`
    ..#..
    ..#..
    ..#..`, { manterSoMaiorRegiao: false });
  const saida = [];
  assert.equal(grade.buscarCaminho(0.5, 0.5, 4.5, 0.5, saida), false);
  assert.equal(saida.length, 0);
});

test("bolsão isolado vira bloqueado e o destino nele é trocado pela célula livre mais próxima", () => {
  const grade = gradeDe(`
    ......###
    ......#.#
    ......###`);
  assert.equal(grade.livre(grade.celulaDe(7.5, 1.5)), false);
  const saida = [];
  assert.ok(grade.buscarCaminho(0.5, 1.5, 7.5, 1.5, saida));
  assert.deepEqual(saida.slice(-2), [5.5, 1.5]);
});

test("labirinto: caminho válido e custo extra desvia da faixa cara", () => {
  const grade = gradeDe(`
    ..........
    .########.
    ..........
    .########.
    ..........`);
  const saida = [];
  assert.ok(grade.buscarCaminho(0.5, 2.5, 9.5, 2.5, saida));
  assert.deepEqual(saida, [9.5, 2.5]);
  const caro = (i) => (Math.floor(i / grade.colunas) === 2 ? 50 : 0);
  assert.ok(grade.buscarCaminho(0.5, 0.5, 9.5, 0.5, saida, { custoExtra: caro }));
  assert.ok(caminhoValido(grade, 0.5, 0.5, saida));
});

test("célula livre mais próxima procura em anéis", () => {
  const grade = gradeDe(`
    #####
    #####
    ##.##
    #####`, { manterSoMaiorRegiao: false });
  const k = grade.celulaLivreMaisProxima(0.5, 0.5, 4);
  const c = grade.centro(k, { x: 0, z: 0 });
  assert.deepEqual(c, { x: 2.5, z: 2.5 });
  assert.equal(grade.celulaLivreMaisProxima(0.5, 0.5, 1), -1);
});

test("2.5D: rampa até o subsolo, piso por célula e caminho atravessando", () => {
  // Térreo (y 0) à esquerda, rampa descendo 4 m em 4 células, subsolo (y −4) à direita.
  const colunas = 10;
  const piso = new Float32Array(colunas * 3);
  for (let j = 0; j < 3; j += 1) {
    for (let i = 0; i < colunas; i += 1) piso[j * colunas + i] = i < 3 ? 0 : i < 7 ? -(i - 2) : -4;
  }
  const grade = gradeDe(
    `
    ..........
    ..........
    ..........`,
    { piso },
  );
  assert.equal(grade.pisoDe(grade.celulaDe(0.5, 1.5)), 0);
  assert.equal(grade.pisoDe(grade.celulaDe(4.5, 1.5)), -2);
  assert.equal(grade.pisoDe(grade.celulaDe(9.5, 1.5)), -4);
  assert.equal(grade.pisoDe(-1), 0);
  const saida = [];
  assert.ok(grade.buscarCaminho(0.5, 1.5, 9.5, 1.5, saida));
  assert.deepEqual(saida, [9.5, 1.5]);
  assert.throws(() => gradeDe("...", { piso: new Float32Array(2) }));
});

test("porta: vão trancado separa as salas; liberar devolve o caminho", () => {
  const grade = gradeDe(
    `
    ....#....
    .........
    ....#....`,
  );
  const vao = grade.celulasDaCaixa(4, 5, 1, 2).filter((i) => grade.livre(i));
  assert.deepEqual(vao, [grade.celulaDe(4.5, 1.5)]);
  const saida = [];
  grade.definirBloqueio(vao, true);
  assert.equal(grade.buscarCaminho(0.5, 1.5, 8.5, 1.5, saida), false);
  grade.definirBloqueio(vao, false);
  assert.ok(grade.buscarCaminho(0.5, 1.5, 8.5, 1.5, saida));
  assert.ok(caminhoValido(grade, 0.5, 1.5, saida));
});

test("celulasDaCaixa recorta à grade e pega só centros dentro", () => {
  const grade = gradeDe(`
    ....
    ....`, { manterSoMaiorRegiao: false });
  assert.deepEqual(grade.celulasDaCaixa(-5, 1, -5, 0.9), [0]);
  assert.equal(grade.celulasDaCaixa(-5, 50, -5, 50).length, 8);
  assert.deepEqual(grade.celulasDaCaixa(1.6, 1.9, 0, 2), []);
});
