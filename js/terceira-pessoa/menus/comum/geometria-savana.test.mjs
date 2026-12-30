import test from "node:test";
import assert from "node:assert/strict";
import { geometriaAcacia } from "./geometria-savana.js";

const OPCOES = { semente: 12, altura: 9, largura: 6.5, cartoes: 220, detalhe: 1 };

/** Configurações usadas nos mapas e menus, da acácia de destaque à de média distância. */
const VARIANTES = [
  { semente: 300, altura: 10, largura: 7.5, cartoes: 900, galhos: 8, detalhe: 2 },
  { semente: 113, altura: 10, largura: 7.5, cartoes: 900, galhos: 8, detalhe: 2 },
  { semente: 334, altura: 10, largura: 6.5, cartoes: 350, galhos: 6, detalhe: 1 },
  { semente: 77, altura: 10, largura: 6.5, cartoes: 80, galhos: 5, detalhe: 1 },
  { semente: 20, altura: 8, largura: 6, cartoes: 140, galhos: 7, detalhe: 1 },
];

function centrosDosCartoes(folhas) {
  const f = folhas.attributes.position.array;
  const centros = [];
  for (let i = 0; i < f.length; i += 12) centros.push([0, 1, 2].map((q) => (f[i + q] + f[i + 6 + q]) / 2));
  return centros;
}

/** Distância do centro de cada cartão ao vértice de madeira mais próximo. */
function distanciasAteMadeira({ tronco, folhas }) {
  const m = tronco.attributes.position.array;
  return centrosDosCartoes(folhas).map((c) => {
    let menor = Infinity;
    for (let k = 0; k < m.length; k += 3) menor = Math.min(menor, Math.hypot(m[k] - c[0], m[k + 1] - c[1], m[k + 2] - c[2]));
    return menor;
  });
}
const media = (l) => l.reduce((a, b) => a + b, 0) / l.length;
const topo = (g) => (g.computeBoundingBox(), g.boundingBox.max.y);

test("os galhos da acácia entram em cada tufo da copa", () => {
  for (const o of VARIANTES) {
    const arvore = geometriaAcacia(o);
    const ds = distanciasAteMadeira(arvore);
    assert.equal(ds.length, o.cartoes);
    const tufos = o.galhos * (o.detalhe > 1 ? 4 : 3) + 1;
    const pontas = Math.max(...ds.slice(0, tufos));
    assert.ok(pontas < o.altura * 0.07, `semente ${o.semente}: tufo a ${pontas} m do galho`);
    assert.ok(media(ds) < o.altura * 0.09, `semente ${o.semente}: média de ${media(ds)} m até a madeira`);
    const meio = media(centrosDosCartoes(arvore.folhas).map((c) => c[1]));
    assert.ok(topo(arvore.tronco) > meio, `semente ${o.semente}: galhos terminam abaixo da copa`);
  }
});

test("copaPresa mantém as folhas da acácia junto dos galhos", () => {
  const presa = distanciasAteMadeira(geometriaAcacia({ ...OPCOES, copaPresa: true }));
  assert.equal(presa.length, OPCOES.cartoes);
  assert.ok(media(presa) < 0.5, `média de ${media(presa)} m até a madeira`);
  assert.ok(Math.max(...presa) < 1.1, `cartão a ${Math.max(...presa)} m da madeira`);
});

test("a altura da copa da acácia é preservada", () => {
  const padrao = topo(geometriaAcacia(OPCOES).folhas);
  const presa = topo(geometriaAcacia({ ...OPCOES, copaPresa: true }).folhas);
  assert.ok(Math.abs(padrao - presa) < 0.8);
});
