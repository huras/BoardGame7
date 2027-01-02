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

const { criarChaves } = await import("./malha-chaves.js");
const { criarInventario } = await import("../terceira-pessoa/inventario/inventario.js");
const { CORPOS } = await import("../terceira-pessoa/corpos.js");

test("Chaves é um corpo selecionável", () => {
  assert.equal(CORPOS.chaves.rotulo, "Chaves");
  assert.equal(CORPOS.chaves.grupo, "protagonista");
});

test("Chaves veste camiseta, jeans e tênis presos ao esqueleto", () => {
  const chaves = criarChaves();
  const { grupo } = chaves;
  assert.equal(grupo.name, "chaves");
  assert.ok(grupo.getObjectByName("cabelo-chaves"));
  assert.deepEqual(Object.keys(chaves.pecas).sort(), ["calca-chaves", "camiseta-chaves", "tenis-chaves"]);

  const roupas = [];
  grupo.traverse((o) => {
    if (o.isMesh && /^(camiseta|calca|tenis)-chaves/.test(o.name)) roupas.push(o);
  });
  assert.ok(roupas.length >= 10);
  for (const malha of roupas) {
    const { position } = malha.geometry.attributes;
    assert.ok(position.count > 20 && position.array.every(Number.isFinite), malha.name);
  }

  const peito = grupo.getObjectByName("camiseta-chaves-peito");
  assert.ok(peito);
  const ys = peito.geometry.attributes.position;
  let ymin = Infinity;
  let ymax = -Infinity;
  for (let i = 0; i < ys.count; i += 1) {
    ymin = Math.min(ymin, ys.getY(i));
    ymax = Math.max(ymax, ys.getY(i));
  }
  assert.ok(ymax > 1.34, "camiseta cobre o peito");
  assert.ok(ymin < 1.2, "camiseta desce pelo tórax");

  const tenis = grupo.getObjectByName("tenis-chaves-left");
  assert.ok(tenis);
  const pe = tenis.geometry.attributes.position;
  let zmax = -Infinity;
  for (let i = 0; i < pe.count; i += 1) zmax = Math.max(zmax, pe.getZ(i));
  assert.ok(zmax > 0.15, "tênis cobre os dedos");

  const inv = criarInventario(chaves.pecas);
  assert.deepEqual(Object.values(inv.equipados).filter(Boolean).sort(), Object.keys(chaves.pecas).sort());
  for (const encaixe of Object.keys(inv.equipados)) inv.desequipar(encaixe);
  assert.ok(roupas.every((m) => !m.visible));
  inv.mochila.forEach((id, i) => id && inv.equipar(i));
  assert.ok(roupas.every((m) => m.visible));
  for (const d of chaves.disposaveis) d.dispose();
});
