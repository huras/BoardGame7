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

const { criarDemoniaAmarela, criarDemoniaRoxa, criarDemoniaVerde } = await import("./malha-demonias.js");
const { criarInventario } = await import("../terceira-pessoa/inventario/inventario.js");

const RUNAS = ["gargantilha-demonia", "top-demonia", "bracadeiras-demonia", "braceletes-demonia", "biquini-demonia", "botas-demonia"];
const PRATA = ["gargantilha-prata", "top-demonia-prata", "bracadeiras-prata", "braceletes-prata", "biquini-demonia", "botas-demonia", "ombreiras-demonia"];

function conferirPesos(malha) {
  const { position, skinWeight } = malha.geometry.attributes;
  assert.ok(position.count > 20 && position.array.every(Number.isFinite), malha.name);
  for (let i = 0; i < skinWeight.count; i += 1) {
    const soma = skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i);
    assert.ok(Math.abs(soma - 1) < 1e-4, `${malha.name}: pesos do vértice ${i}`);
  }
}

for (const [nome, criar, cabelo, itens] of [
  ["demonia-amarela", criarDemoniaAmarela, "cabelo-espetado", RUNAS],
  ["demonia-verde", criarDemoniaVerde, "cabelo-longo", RUNAS],
  ["demonia-roxa", criarDemoniaRoxa, "cabelo-chanel", PRATA],
]) {
  test(`${nome} tem chifres, asas, cauda e traje preso ao esqueleto`, () => {
    const demonia = criar();
    const { grupo } = demonia;
    assert.equal(grupo.name, nome);
    const corpo = grupo.getObjectByName("corpo-princesa");
    assert.ok(corpo.isSkinnedMesh);
    assert.deepEqual(Object.keys(demonia.pecas).sort(), [...itens].sort());

    const traje = [];
    grupo.traverse((o) => {
      if (o.isMesh && itens.some((id) => ["couro", "metal", "runas"].some((p) => o.name === `${id}-${p}`))) traje.push(o);
    });
    for (const id of itens) assert.ok(traje.some((m) => m.name.startsWith(`${id}-`)), id);
    for (const malha of traje) {
      assert.equal(malha.skeleton, corpo.skeleton, malha.name);
      conferirPesos(malha);
      const { color } = malha.geometry.attributes;
      assert.ok(color.array.every(Number.isFinite), `${malha.name}: cores`);
    }

    for (const extra of ["chifres", "asa-esquerda", "asa-direita", "membrana-asa", "ossos-asa", "cauda-demonia", cabelo]) {
      const o = grupo.getObjectByName(extra);
      assert.ok(o, extra);
      o.traverse((m) => {
        if (m.isMesh) assert.ok(m.geometry.attributes.position.array.every(Number.isFinite), m.name);
      });
    }
    conferirPesos(grupo.getObjectByName("cauda-demonia"));
    for (let i = 0; i < 10; i += 1) for (const f of demonia.fisicas) f.atualizar(1 / 30);
    grupo.updateMatrixWorld(true);
    assert.ok(grupo.getObjectByName("cauda-demonia-9").matrixWorld.elements.every(Number.isFinite));

    const inv = criarInventario(demonia.pecas);
    assert.deepEqual(Object.values(inv.equipados).filter(Boolean).sort(), [...itens].sort());
    for (const encaixe of Object.keys(inv.equipados)) inv.desequipar(encaixe);
    assert.ok(traje.every((m) => !m.visible));
    assert.equal(corpo.morphTargetInfluences[corpo.morphTargetDictionary.semTop], 1);
    assert.equal(corpo.morphTargetInfluences[corpo.morphTargetDictionary.semCalca], 1);
    inv.mochila.forEach((id, i) => id && inv.equipar(i));
    assert.ok(traje.every((m) => m.visible));
    assert.equal(corpo.morphTargetInfluences[corpo.morphTargetDictionary.semTop], 0);
    assert.equal(corpo.morphTargetInfluences[corpo.morphTargetDictionary.semCalca], 0);
  });
}

