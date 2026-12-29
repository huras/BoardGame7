import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";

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

const { criarGlacia } = await import("./malha-glacia.js");
const { MACACAO_PRISAO, TRAJE_GLACIA } = await import("./traje-glacia.js");
const { ITENS } = await import("../terceira-pessoa/inventario/itens.js");
const { criarInventario } = await import("../terceira-pessoa/inventario/inventario.js");
const { CORPOS } = await import("../terceira-pessoa/corpos.js");

const glacia = criarGlacia();
const malhas = (id) => {
  const lista = [];
  glacia.grupo.traverse((o) => o.isSkinnedMesh && o.name.startsWith(`${id}-`) && lista.push(o));
  return lista;
};
const pele = glacia.grupo.getObjectByName("corpo-princesa");
const visivel = (id) => malhas(id).every((m) => m.visible);

test("Glacia está registrada e tem cabelo curto azul", () => {
  assert.equal(CORPOS.glacia.rotulo, "Glacia");
  const cabelo = glacia.grupo.getObjectByName("cabelo-glacia");
  assert.ok(cabelo);
  cabelo.geometry.computeBoundingBox();
  const { min, max } = cabelo.geometry.boundingBox;
  assert.ok(max.y - min.y < 0.4, "cabelo curto");
});

test("os dois trajes têm geometria válida e ocupam o torso", () => {
  assert.deepEqual(Object.keys(glacia.pecas), [MACACAO_PRISAO, TRAJE_GLACIA]);
  for (const id of [MACACAO_PRISAO, TRAJE_GLACIA]) {
    assert.equal(ITENS[id].encaixe, "torso");
    assert.ok(malhas(id).length >= 2);
    for (const m of malhas(id)) {
      const p = m.geometry.attributes.position.array;
      assert.ok(p.length > 0 && p.every(Number.isFinite), m.name);
      const w = m.geometry.attributes.skinWeight;
      for (let i = 0; i < w.count; i += 97) {
        const soma = w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i);
        assert.ok(Math.abs(soma - 1) < 0.02, `${m.name} peso ${soma}`);
      }
    }
  }
  assert.ok(glacia.grupo.getObjectByName(`${MACACAO_PRISAO}-estampa-costas`).geometry.attributes.uv);
});

test("trocar de traje muda a pele e a cobertura", () => {
  const inventario = criarInventario(glacia.pecas);
  assert.equal(inventario.equipados.torso, MACACAO_PRISAO);
  assert.ok(visivel(MACACAO_PRISAO));
  assert.ok(malhas(TRAJE_GLACIA).every((m) => !m.visible));
  const presa = pele.geometry.index.count;
  const tom = pele.material.color;
  const antes = tom.clone();
  inventario.equipar(inventario.mochila.indexOf(TRAJE_GLACIA));
  assert.equal(inventario.equipados.torso, TRAJE_GLACIA);
  assert.ok(visivel(TRAJE_GLACIA));
  assert.ok(malhas(MACACAO_PRISAO).every((m) => !m.visible));
  assert.ok(tom.b > antes.b && tom.r < antes.r, "a pele fica azulada");
  assert.ok(pele.geometry.index.count > presa, "o body mostra mais pele que o macacão");
});

test("o calçado dos dois trajes apoia no chão", () => {
  glacia.grupo.updateMatrixWorld(true);
  for (const id of [MACACAO_PRISAO, TRAJE_GLACIA]) {
    let minimo = Infinity;
    const v = new THREE.Vector3();
    for (const m of malhas(id)) {
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 1) minimo = Math.min(minimo, v.fromBufferAttribute(p, i).y);
    }
    assert.ok(minimo > -0.01 && minimo < 0.015, `${id} ${minimo}`);
  }
});