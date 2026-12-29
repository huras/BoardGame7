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

const { criarPrincesaLilas } = await import("./malha-princesa-lilas.js");
const { criarInventario } = await import("../terceira-pessoa/inventario/inventario.js");

const ITENS = ["tiara-lilas", "gola-lilas", "top-lilas", "bracadeiras-lilas", "braceletes-lilas", "calcinha-lilas", "botas-lilas"];

test("princesa lilás veste a armadura presa ao esqueleto do corpo", () => {
  const princesa = criarPrincesaLilas();
  const { grupo } = princesa;
  assert.equal(grupo.name, "princesa-lilas");
  const corpo = grupo.getObjectByName("corpo-princesa");
  assert.ok(corpo.isSkinnedMesh);
  assert.deepEqual(Object.keys(princesa.pecas).sort(), [...ITENS].sort());

  const traje = [];
  grupo.traverse((o) => {
    if (o.isMesh && ITENS.some((id) => ["branco", "lilas", "ouro"].some((p) => o.name === `${id}-${p}`))) traje.push(o);
  });
  for (const id of ITENS) assert.ok(traje.some((m) => m.name.startsWith(`${id}-`)), id);
  for (const malha of traje) {
    assert.equal(malha.skeleton, corpo.skeleton, malha.name);
    const { position, skinWeight, color } = malha.geometry.attributes;
    assert.ok(position.count > 20 && position.array.every(Number.isFinite), malha.name);
    assert.ok(color.array.every(Number.isFinite), `${malha.name}: cores`);
    for (let i = 0; i < skinWeight.count; i += 1) {
      const soma = skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i);
      assert.ok(Math.abs(soma - 1) < 1e-4, `${malha.name}: pesos do vértice ${i}`);
    }
  }

  assert.ok(grupo.getObjectByName("cabelo-princesa-lilas"));
  for (let i = 0; i < 10; i += 1) princesa.cabelo.atualizar(1 / 30);

  const inv = criarInventario(princesa.pecas);
  assert.deepEqual(Object.values(inv.equipados).filter(Boolean).sort(), [...ITENS].sort());
  for (const encaixe of Object.keys(inv.equipados)) inv.desequipar(encaixe);
  assert.ok(traje.every((m) => !m.visible));
  assert.equal(corpo.morphTargetInfluences[corpo.morphTargetDictionary.semTop], 1);
  assert.equal(corpo.morphTargetInfluences[corpo.morphTargetDictionary.semCalca], 1);
  inv.mochila.forEach((id, i) => id && inv.equipar(i));
  assert.ok(traje.every((m) => m.visible));
  assert.equal(corpo.morphTargetInfluences[corpo.morphTargetDictionary.semTop], 0);
  assert.equal(corpo.morphTargetInfluences[corpo.morphTargetDictionary.semCalca], 0);
});
