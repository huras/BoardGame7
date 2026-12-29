import assert from "node:assert/strict";
import test from "node:test";
import { geometriaHorizonte } from "./horizonte.js";
import { BORDA_CHAO, INICIO_SERRAS, elevacaoHorizonte } from "./relevo-horizonte.js";

test("as serras ficam longe da aldeia e cercam o horizonte", () => {
  for (let g = 0; g < 360; g += 5) {
    const a = (g * Math.PI) / 180;
    let maior = 0;
    for (let r = 200; r <= 1200; r += 20) {
      const e = elevacaoHorizonte(Math.sin(a) * r, -Math.cos(a) * r);
      if (r <= INICIO_SERRAS) assert.ok(e < 25, `colina alta demais a ${r} m`);
      else maior = Math.max(maior, e);
    }
    assert.ok(maior > 25, `sem serra no rumo ${g}`);
  }
});

test("a malha do horizonte é fechada e virada para cima", () => {
  const { geo } = geometriaHorizonte(10, 20);
  const { position, normal } = geo.attributes;
  const idx = geo.index.array;
  const arestas = new Map();
  for (let i = 0; i < idx.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = idx[i + k];
      const b = idx[i + ((k + 1) % 3)];
      const chave = a < b ? `${a}-${b}` : `${b}-${a}`;
      arestas.set(chave, (arestas.get(chave) ?? 0) + 1);
    }
  }
  const porAnel = ((BORDA_CHAO * 2) / 10) * 4;
  const soltas = [...arestas.values()].filter((n) => n === 1).length;
  assert.equal(soltas, porAnel * 2, "só as bordas interna e externa ficam abertas");
  for (let i = 0; i < position.count; i += 1) assert.ok(normal.getY(i) > 0);
  for (let i = 0; i < porAnel; i += 1) {
    assert.equal(Math.max(Math.abs(position.getX(i)), Math.abs(position.getZ(i))), BORDA_CHAO);
  }
  geo.dispose();
});
