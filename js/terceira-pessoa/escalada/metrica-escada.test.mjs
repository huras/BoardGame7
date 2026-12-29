import assert from "node:assert/strict";
import { test } from "node:test";
import { DEGRAUS_POR_CICLO, FOLGA_PUNHO, METRICA_REFERENCIA, alturaDegrau, paraLocal, pegadasDoCorpo, projetarDegraus, rumoDaEscada } from "./metrica-escada.js";

function escada(chao, topo) {
  return { id: "t", base: { x: 0, y: chao, z: 0 }, normal: { x: 0, z: 1 }, largura: 0.8, chao, topo, saidaTopo: true, ...projetarDegraus({ chao, topo }) };
}

test("o passo fica perto do da animação e fecha um número inteiro de ciclos", () => {
  for (const [chao, topo] of [[0, 8.09], [0, 4], [1, 3.6]]) {
    const e = escada(chao, topo);
    assert.ok(Math.abs(e.passo - METRICA_REFERENCIA.passo) / METRICA_REFERENCIA.passo < 0.1, `passo ${e.passo}`);
    const { montar, topo: kTopo, ciclos } = pegadasDoCorpo(e, METRICA_REFERENCIA);
    assert.equal(kTopo - montar, ciclos * DEGRAUS_POR_CICLO);
    assert.ok(Number.isInteger(ciclos) && ciclos >= 1);
    const maoMontar = alturaDegrau(e, montar) + FOLGA_PUNHO.altura - chao;
    const maoTopo = topo - alturaDegrau(e, kTopo) - FOLGA_PUNHO.altura;
    assert.ok(Math.abs(maoMontar - METRICA_REFERENCIA.maoMontar) < 1e-6, `montar ${maoMontar}`);
    assert.ok(Math.abs(maoTopo - METRICA_REFERENCIA.maoTopo) < 1e-6, `topo ${maoTopo}`);
  }
});

test("degraus ficam entre a folga do chão e o piso de cima", () => {
  const e = escada(0, 8.09);
  assert.ok(e.primeiro >= 0.12 && e.primeiro < 0.12 + e.passo);
  const ultimo = alturaDegrau(e, e.quantidade - 1);
  assert.ok(ultimo <= 8.09 + 0.01 && ultimo > 8.09 - e.passo);
});

test("corpo de outra escala acha pegadas com diferença de ciclos inteiros", () => {
  const e = escada(0, 8.09);
  const maior = { maoMontar: METRICA_REFERENCIA.maoMontar * 1.12, maoTopo: METRICA_REFERENCIA.maoTopo * 1.12 };
  const p = pegadasDoCorpo(e, maior);
  assert.equal((p.topo - p.montar) % DEGRAUS_POR_CICLO, 0);
  assert.ok(p.montar >= 0 && p.topo < e.quantidade);
});

test("referencial local: frente pela normal, lado perpendicular, altura do chão", () => {
  const e = { ...escada(2, 6), base: { x: 10, y: 2, z: 5 }, normal: { x: 1, z: 0 } };
  const l = paraLocal(e, { x: 10.5, y: 3, z: 4 });
  assert.ok(Math.abs(l.frente - 0.5) < 1e-9);
  assert.ok(Math.abs(Math.abs(l.lado) - 1) < 1e-9);
  assert.ok(Math.abs(l.altura - 1) < 1e-9);
  assert.ok(Math.abs(rumoDaEscada(e) - -Math.PI / 2) < 1e-9);
});
