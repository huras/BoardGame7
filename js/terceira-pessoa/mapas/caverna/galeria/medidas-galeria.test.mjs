import test from "node:test";
import assert from "node:assert/strict";
import {
  BARREIRA,
  BERCOS,
  GALERIA,
  PLATAFORMA,
  X_FIM,
  X_INICIO,
  baiaEm,
  centroBaia,
  perfilInterno,
  visibilidadeCeu,
  xCostelas,
  xPorticos,
} from "./medidas-galeria.js";

/** Nave grande de referência: dez vezes a Estrela de Fogo (~13 × 11 × 5 m). */
const NAVE_GRANDE = { comprimento: 130, envergadura: 110, altura: 50 };

test("quinze baías de 160 m, a da Estrela no centro do tubo 1", () => {
  assert.equal(X_FIM - X_INICIO, GALERIA.baias * GALERIA.largura);
  assert.equal(centroBaia(GALERIA.baiaEstrela), GALERIA.centroEstrela);
  for (let k = 1; k <= GALERIA.baias; k += 1) assert.equal(baiaEm(centroBaia(k)), k);
  assert.equal(baiaEm(X_INICIO - 50), 1);
  assert.equal(baiaEm(X_FIM + 50), GALERIA.baias);
});

test("costelas e pórticos: pórtico em toda divisa, costela nunca em cima de pórtico", () => {
  const porticos = xPorticos();
  assert.equal(porticos.length, GALERIA.baias + 1);
  const costelas = xCostelas();
  assert.equal(costelas.length, GALERIA.baias * (GALERIA.largura / GALERIA.costela.passo));
  for (const x of costelas) for (const p of porticos) assert.ok(Math.abs(x - p) > GALERIA.portico.largura, `costela em ${x} encosta no pórtico ${p}`);
  for (let k = 1; k <= GALERIA.baias; k += 1) {
    for (const x of costelas) assert.ok(Math.abs(x - centroBaia(k)) > GALERIA.porta.largura, "o vão central da baía fica livre");
  }
});

test("cabe uma nave de ~130 m: vão livre na frente e profundidade", () => {
  const vao = GALERIA.largura - GALERIA.portico.largura;
  assert.ok(vao > NAVE_GRANDE.envergadura + 20, "vão entre pórticos");
  assert.ok(GALERIA.pe - GALERIA.verga.altura > NAVE_GRANDE.altura + 8, "altura livre sob a verga");
  assert.ok(GALERIA.frente - GALERIA.fundo - GALERIA.fachada.profundidade > NAVE_GRANDE.comprimento, "profundidade");
  const ultimaSela = Math.max(...BERCOS.selas) + BERCOS.profundidade / 2;
  assert.ok(ultimaSela < GALERIA.frente, "selas dentro da baía");
});

test("perfil octogonal fechado em cima e aberto embaixo, chanfros a 45°", () => {
  const p = perfilInterno();
  assert.equal(p.length, 6);
  assert.deepEqual(p[0], [GALERIA.fundo, GALERIA.piso]);
  assert.deepEqual(p[5], [GALERIA.frente, GALERIA.piso]);
  for (const [a, b] of [[1, 2], [3, 4]]) {
    const dz = Math.abs(p[b][0] - p[a][0]);
    const dy = Math.abs(p[b][1] - p[a][1]);
    assert.equal(dz, dy, "chanfro a 45°");
  }
});

test("plataforma da Estrela inteira na baía 7, longe dos pórticos e da borda", () => {
  const [cx, cz] = PLATAFORMA.centro;
  assert.equal(baiaEm(cx - BARREIRA.raio), GALERIA.baiaEstrela);
  assert.equal(baiaEm(cx + BARREIRA.raio), GALERIA.baiaEstrela);
  for (const p of xPorticos()) assert.ok(Math.abs(cx - p) > 40);
  assert.ok(cz + BARREIRA.raio < GALERIA.frente - 30);
  assert.ok(cz - BARREIRA.raio > GALERIA.fundo + GALERIA.fachada.profundidade + 10);
});

test("céu visto pela abertura: cheio fora, cai em direção ao fundo", () => {
  assert.equal(visibilidadeCeu(0, 10, GALERIA.frente + 5), 1);
  assert.equal(visibilidadeCeu(0, GALERIA.topo + 10, 100), 1);
  const frente = visibilidadeCeu(0, 0, GALERIA.frente - 1);
  const meio = visibilidadeCeu(0, 0, 100);
  const fundo = visibilidadeCeu(0, 0, GALERIA.fundo + 1);
  assert.ok(frente > 0.9);
  assert.ok(frente > meio && meio > fundo);
  assert.ok(fundo > 0.1 && fundo < 0.4);
});
