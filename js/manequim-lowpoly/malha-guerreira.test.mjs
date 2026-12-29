import assert from "node:assert/strict";
import test from "node:test";

function contextoFalso() {
  const noop = () => {};
  return new Proxy(
    {
      measureText: () => ({ width: 0 }),
      createLinearGradient: () => ({ addColorStop: noop }),
      createRadialGradient: () => ({ addColorStop: noop }),
      getImageData: () => ({ data: new Uint8ClampedArray(4) }),
    },
    { get: (alvo, chave) => alvo[chave] ?? noop },
  );
}

globalThis.Path2D ??= class {
  constructor() {
    return new Proxy(this, { get: () => () => {} });
  }
};

if (!globalThis.document) {
  globalThis.document = {
    createElement(tag) {
      if (tag === "canvas") return { width: 0, height: 0, getContext: () => contextoFalso() };
      return { style: {}, appendChild() {}, setAttribute() {} };
    },
  };
}


const { criarGuerreira } = await import("./malha-guerreira.js");
const { criarInventario } = await import("../terceira-pessoa/inventario/inventario.js");

test("guerreira da savana veste o traje e carrega a lança", () => {
  const g = criarGuerreira();
  const { grupo } = g;
  assert.equal(grupo.name, "guerreira-savana");
  const corpo = grupo.getObjectByName("corpo-princesa");
  assert.ok(corpo.isSkinnedMesh);
  const traje = ["colar-savana", "top-savana", "pulseiras-savana", "cinto-savana"];
  const itens = [...traje, "lanca-savana"];
  assert.deepEqual(Object.keys(g.pecas).sort(), [...itens].sort());

  const malhas = [];
  grupo.traverse((o) => {
    if (traje.some((id) => o.name.startsWith(`${id}-`))) malhas.push(o);
  });
  for (const id of traje) assert.ok(malhas.some((m) => m.name.startsWith(`${id}-`)), id);
  for (const malha of malhas) {
    assert.equal(malha.skeleton, corpo.skeleton, malha.name);
    const { position, skinWeight } = malha.geometry.attributes;
    assert.ok(position.count > 100 && position.array.every(Number.isFinite), malha.name);
    for (let i = 0; i < skinWeight.count; i += 1) {
      const soma = skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i);
      assert.ok(Math.abs(soma - 1) < 1e-4, `${malha.name}: pesos do vértice ${i}`);
    }
  }
  assert.ok(grupo.getObjectByName("dreads-guerreira"));
  for (const parte of ["lanca-haste", "lanca-ponta", "lanca-amarracao"]) assert.ok(g.lanca.grupo.getObjectByName(parte), parte);

  const inv = criarInventario(g.pecas);
  assert.equal(inv.equipados.arma, "lanca-savana");
  assert.deepEqual(Object.values(inv.equipados).filter(Boolean).sort(), [...itens].sort());
  const forma = (nome) => corpo.morphTargetInfluences[corpo.morphTargetDictionary[nome]];
  for (const encaixe of Object.keys(inv.equipados)) inv.desequipar(encaixe);
  assert.ok(malhas.every((m) => !m.visible));
  assert.equal(g.lanca.grupo.visible, false);
  assert.equal(forma("semTop"), 1);
  assert.equal(forma("semCalca"), 1);
  inv.mochila.forEach((id, i) => id && inv.equipar(i));
  assert.ok(malhas.every((m) => m.visible));
  assert.equal(g.lanca.grupo.visible, true);
  assert.equal(forma("semTop"), 0);
  assert.equal(forma("semCalca"), 0);
});