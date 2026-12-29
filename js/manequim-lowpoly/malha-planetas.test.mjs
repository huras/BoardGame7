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

const { criarPlaneta, PLANETAS } = await import("./malha-planetas.js");
const { criarInventario } = await import("../terceira-pessoa/inventario/inventario.js");
const { CORPOS } = await import("../terceira-pessoa/corpos.js");
const { criarEspaco, VITRINE } = await import("../terceira-pessoa/mapas/espaco/criar-espaco.js");

test("há uma personagem para cada planeta, fora do pátio de testes", () => {
  assert.deepEqual(Object.keys(PLANETAS), ["mercurio", "venus", "terra", "marte", "jupiter", "saturno", "urano", "netuno", "plutao"]);
  for (const id of Object.keys(PLANETAS)) assert.equal(CORPOS[`planeta-${id}`]?.foraDoPatio, true, id);
  assert.deepEqual(VITRINE.corpos, Object.keys(PLANETAS).map((id) => `planeta-${id}`));
});

for (const id of Object.keys(PLANETAS)) {
  test(`${PLANETAS[id].nome} veste o traje preso ao esqueleto`, () => {
    const planeta = criarPlaneta(id);
    const { grupo } = planeta;
    assert.equal(grupo.name, `planeta-${id}`);
    const corpo = grupo.getObjectByName("corpo-princesa");
    assert.equal(corpo.userData.porte, PLANETAS[id].porte ?? "curvas");
    const itens = Object.keys(planeta.pecas);
    assert.ok(itens.length >= 2);

    const traje = [];
    grupo.traverse((o) => {
      if (o.isSkinnedMesh && itens.some((i) => o.name.startsWith(`${i}-`))) traje.push(o);
    });
    for (const i of itens) assert.ok(traje.some((m) => m.name.startsWith(`${i}-`)), i);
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

    assert.ok(grupo.getObjectByName("trancas-planeta"));
    for (let i = 0; i < 5; i += 1) for (const f of planeta.fisicas) f.atualizar(1 / 30);

    const vestido = corpo.geometry.index;
    const inv = criarInventario(planeta.pecas);
    assert.deepEqual(Object.values(inv.equipados).filter(Boolean).sort(), [...itens].sort());
    for (const encaixe of Object.keys(inv.equipados)) inv.desequipar(encaixe);
    assert.ok(traje.every((m) => !m.visible));
    assert.equal(corpo.morphTargetInfluences[corpo.morphTargetDictionary.semTop], 1);
    assert.equal(corpo.morphTargetInfluences[corpo.morphTargetDictionary.semCalca], 1);
    assert.ok(corpo.geometry.index.count >= vestido.count);
    inv.mochila.forEach((i, k) => i && inv.equipar(k));
    assert.ok(traje.every((m) => m.visible));
    assert.equal(corpo.geometry.index, vestido);
    for (const d of planeta.disposaveis) d.dispose();
  });
}

test("o cenário do espaço tem um astro para cada planeta", () => {
  const colisores = [];
  const fisica = { adicionarCaixa: (c) => colisores.push(c), removerColisor: () => colisores.pop() };
  const cenario = criarEspaco(fisica, {});
  for (const id of Object.keys(PLANETAS)) assert.ok(cenario.grupo.getObjectByName(`astro-${id}`), id);
  assert.ok(cenario.ambiente.neblina);
  cenario.atualizar(1 / 30, { camera: { position: cenario.pontoInicial }, foco: cenario.pontoInicial });
  cenario.seguirSombra(cenario.pontoInicial);
  cenario.liberar();
  assert.equal(colisores.length, 0);
});
