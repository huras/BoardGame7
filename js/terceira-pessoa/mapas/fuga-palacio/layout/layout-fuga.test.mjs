import test from "node:test";
import assert from "node:assert/strict";
import { BORDA, FOLGA, SOBRA_BORDA, alcanceSalto } from "./alcance.js";
import {
  ANTESSALA,
  APOIOS,
  CHECKPOINTS,
  CHEGADA,
  ESCADAS,
  FACHADA,
  PERSEGUICAO,
  PLATAFORMAS,
  PONTO_INICIAL,
  ROTA,
  SECOES,
  TRILHA,
  apoioPorId,
  formaDe,
  permiteBorda,
  secaoEm,
} from "./layout-fuga.js";

const vao = (a, b) => Math.hypot(Math.max(0, a.x[0] - b.x[1], b.x[0] - a.x[1]), Math.max(0, a.z[0] - b.z[1], b.z[0] - a.z[1]));
const sobre = (f, [x, y, z]) => x > f.x[0] && x < f.x[1] && z > f.z[0] && z < f.z[1] && Math.abs(y - f.topo) < 1e-6;

test("a rota é contínua do início à antessala", () => {
  assert.equal(ROTA[0].de, "t1");
  assert.equal(ROTA.at(-1).para, "sala");
  for (let i = 1; i < ROTA.length; i += 1) assert.equal(ROTA[i].de, ROTA[i - 1].para);
  for (const e of [...APOIOS, ...ESCADAS, ...PLATAFORMAS]) {
    assert.ok(ROTA.some((p) => p.de === e.id || p.para === e.id), `${e.id} fora da rota`);
  }
});

test("cada passagem cabe no pulo da princesa com folga", () => {
  for (const { de, para, mecanica } of ROTA) {
    const a = formaDe(de);
    const b = formaDe(para);
    const dy = b.topo - a.topoNorte;
    const v = vao(a, b);
    const nome = `${de} → ${para}`;
    const faixa = Math.min(a.x[1], b.x[1]) - Math.max(a.x[0], b.x[0]);
    assert.ok(faixa >= 1.2 - 1e-6, `${nome}: faixa estreita`);
    if (mecanica === "pulo") {
      const max = alcanceSalto(dy);
      assert.ok(max !== null, `${nome}: desnível acima do pulo`);
      assert.ok(v <= max * FOLGA + 1e-6, `${nome}: vão ${v.toFixed(2)} > ${(max * FOLGA).toFixed(2)}`);
      assert.ok(v > alcanceSalto(dy, { disparada: false }) + SOBRA_BORDA, `${nome}: dá para cruzar sem disparada`);
      assert.ok(v > alcanceSalto(dy, { segurar: 0.3 }), `${nome}: dá para cruzar soltando o pulo cedo`);
      assert.ok(dy <= 1.2, `${nome}: subida alta demais para pousar direto`);
    } else if (mecanica === "borda") {
      assert.ok(v < 0.5, `${nome}: borda longe`);
      assert.ok(dy > BORDA.pesAbaixo + 0.3 && dy < 3, `${nome}: altura da borda ${dy}`);
      assert.equal(alcanceSalto(dy), null, `${nome}: dá para pular direto`);
    } else if (mecanica === "elevador") {
      assert.ok(Math.abs(dy) < 1e-6 && v <= 0.35, nome);
    } else {
      assert.ok(Math.abs(dy) < 1e-6 && v < 1e-6, `${nome}: passagem a pé descontínua`);
    }
  }
});

test("só as bordas da rota podem ser agarradas", () => {
  for (const { para, mecanica } of ROTA) {
    const f = formaDe(para);
    const labio = { x: (f.x[0] + f.x[1]) / 2, y: f.topo, z: f.z[1] + 0.02 };
    assert.equal(permiteBorda(labio), mecanica === "borda", para);
  }
});

test("as escadas sobem numa rampa andável", () => {
  for (const e of ESCADAS) assert.ok((e.y1 - e.y0) / (e.z[1] - e.z[0]) < 0.6, e.id);
});

test("checkpoints e âncoras ficam em piso firme", () => {
  assert.deepEqual(CHECKPOINTS[0].posicao, PONTO_INICIAL);
  let z = Infinity;
  for (const c of CHECKPOINTS) {
    assert.ok(sobre(apoioPorId(c.apoio), c.posicao), c.id);
    assert.ok(c.posicao[2] < z, `${c.id} fora de ordem`);
    z = c.posicao[2];
  }
  for (const g of [...PERSEGUICAO.surgimentos, ...PERSEGUICAO.interceptacoes]) {
    assert.ok(APOIOS.some((a) => sobre(a, g.posicao)), g.id);
    assert.equal(secaoEm(g.posicao[0], g.posicao[2]).id, g.secao, g.id);
  }
});

test("seções se encostam e a trilha avança para o norte", () => {
  for (let i = 1; i < SECOES.length; i += 1) assert.equal(SECOES[i].z[1], SECOES[i - 1].z[0]);
  for (let i = 1; i < TRILHA.length; i += 1) assert.ok(TRILHA[i].posicao[2] <= TRILHA[i - 1].posicao[2], TRILHA[i].id);
  assert.equal(TRILHA.at(-1).posicao, CHEGADA.posicao);
  assert.equal(secaoEm(CHEGADA.posicao[0], CHEGADA.posicao[2]).id, "antessala");
});

test("os andaimes ficam do lado de fora da fachada", () => {
  for (const p of ROTA) {
    const f = formaDe(p.para);
    if (f.secao === "andaimes") assert.ok(f.x[0] >= FACHADA.x, p.para);
  }
  assert.ok(ANTESSALA.raio > 10);
});
