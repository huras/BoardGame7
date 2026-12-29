import test from "node:test";
import assert from "node:assert/strict";
import { geometriaAcacia } from "./geometria-savana.js";

const OPCOES = { semente: 12, altura: 9, largura: 6.5, cartoes: 220, detalhe: 1 };

/** Distância do centro de cada cartão ao vértice de madeira mais próximo. */
function distanciasAteMadeira({ tronco, folhas }) {
  const m = tronco.attributes.position.array;
  const f = folhas.attributes.position.array;
  const ds = [];
  for (let i = 0; i < f.length; i += 12) {
    const c = [0, 1, 2].map((q) => (f[i + q] + f[i + 6 + q]) / 2);
    let menor = Infinity;
    for (let k = 0; k < m.length; k += 3) menor = Math.min(menor, Math.hypot(m[k] - c[0], m[k + 1] - c[1], m[k + 2] - c[2]));
    ds.push(menor);
  }
  return ds;
}
const media = (l) => l.reduce((a, b) => a + b, 0) / l.length;

test("copaPresa mantém as folhas da acácia junto dos galhos", () => {
  const solta = distanciasAteMadeira(geometriaAcacia(OPCOES));
  const presa = distanciasAteMadeira(geometriaAcacia({ ...OPCOES, copaPresa: true }));
  assert.equal(presa.length, OPCOES.cartoes);
  assert.ok(media(presa) < media(solta) * 0.6, `${media(presa)} vs ${media(solta)}`);
  assert.ok(Math.max(...presa) < 1.1, `cartão a ${Math.max(...presa)} m da madeira`);
});

test("copaPresa preserva a altura da copa", () => {
  const caixa = (g) => (g.computeBoundingBox(), g.boundingBox.max.y);
  const solta = caixa(geometriaAcacia(OPCOES).folhas);
  const presa = caixa(geometriaAcacia({ ...OPCOES, copaPresa: true }).folhas);
  assert.ok(Math.abs(solta - presa) < 0.8);
});
