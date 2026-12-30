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

const { criarNaya } = await import("./malha-naya.js");
const { criarInventario } = await import("../terceira-pessoa/inventario/inventario.js");
const { CORPOS } = await import("../terceira-pessoa/corpos.js");

test("Naya é um corpo selecionável", () => {
  assert.equal(CORPOS.naya.rotulo, "Naya");
});

test("Naya veste o traje de juta preso ao esqueleto e guarda a machadinha", () => {
  const naya = criarNaya();
  const { grupo } = naya;
  assert.equal(grupo.name, "naya");
  const corpo = grupo.getObjectByName("corpo-princesa");
  assert.equal(corpo.userData.porte, "naya");
  assert.ok(grupo.getObjectByName("trancas-naya"));
  assert.ok(grupo.getObjectByName("contas-naya"));

  const roupas = ["top-naya", "cinto-naya"];
  const traje = [];
  grupo.traverse((o) => {
    if (o.isSkinnedMesh && roupas.some((i) => o.name.startsWith(`${i}-`))) traje.push(o);
  });
  for (const i of roupas) assert.ok(traje.some((m) => m.name.startsWith(`${i}-`)), i);
  for (const malha of traje) {
    const { position, skinWeight, skinIndex, color } = malha.geometry.attributes;
    assert.ok(position.count > 10 && position.array.every(Number.isFinite), malha.name);
    assert.ok(color.array.every(Number.isFinite), `${malha.name}: cores`);
    const ossos = malha.skeleton.bones.length;
    for (let v = 0; v < skinWeight.count; v += 1) {
      const soma = skinWeight.getX(v) + skinWeight.getY(v) + skinWeight.getZ(v) + skinWeight.getW(v);
      assert.ok(Math.abs(soma - 1) < 1e-3, `${malha.name}: pesos do vértice ${v}`);
      assert.ok(skinIndex.getX(v) < ossos, `${malha.name}: osso do vértice ${v}`);
    }
  }

  const { machadinha } = naya;
  assert.equal(machadinha.naMao, false);
  assert.equal(machadinha.grupo.parent, naya.modelo.Hips);
  machadinha.sacar();
  assert.equal(machadinha.grupo.parent, naya.articulacoes.RightHand);
  machadinha.guardar();
  assert.equal(machadinha.grupo.parent, naya.modelo.Hips);

  for (let i = 0; i < 5; i += 1) for (const f of naya.fisicas) f.atualizar(1 / 30);

  const inv = criarInventario(naya.pecas);
  assert.deepEqual(Object.values(inv.equipados).filter(Boolean).sort(), Object.keys(naya.pecas).sort());
  const usados = new Set(corpo.geometry.index.array);
  const pos = corpo.geometry.attributes.position;
  let decote = 0;
  let decotePresente = 0;
  for (let i = 0; i < pos.count; i += 1) {
    if (Math.abs(pos.getX(i)) > 0.04 || pos.getY(i) < 1.19 || pos.getY(i) > 1.27 || pos.getZ(i) < 0.08) continue;
    decote += 1;
    if (usados.has(i)) decotePresente += 1;
  }
  assert.ok(decote > 30 && decotePresente === decote, "pele do decote continua fechada");
  for (const encaixe of Object.keys(inv.equipados)) inv.desequipar(encaixe);
  assert.ok(traje.every((m) => !m.visible));
  assert.equal(machadinha.grupo.visible, false);
  inv.mochila.forEach((i, k) => i && inv.equipar(k));
  assert.ok(traje.every((m) => m.visible));
  for (const d of naya.disposaveis) d.dispose();
});