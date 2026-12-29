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


const { criarDamaVeu } = await import("./malha-dama-veu.js");
const { criarInventario } = await import("../terceira-pessoa/inventario/inventario.js");

test("dama de véu veste o vestido, o véu e as sandálias", () => {
  const dama = criarDamaVeu();
  const { grupo, articulacoes } = dama;
  assert.equal(grupo.name, "dama-veu");
  const corpo = grupo.getObjectByName("corpo-princesa");
  assert.ok(corpo.isSkinnedMesh);

  for (const nome of ["vestido", "frisos", "touca", "veu-rosto", "veu-rosto-solto", "faixa-veu", "faixa-veu-cabelo", "lenco", "forro-lenco", "solas-sandalia", "tiras-sandalia"]) {
    const malha = grupo.getObjectByName(nome);
    assert.ok(malha?.isSkinnedMesh, nome);
    const { position, skinWeight, skinIndex } = malha.geometry.attributes;
    assert.ok(position.count > 100 && position.array.every(Number.isFinite), nome);
    const ossos = malha.skeleton.bones.length;
    for (let i = 0; i < skinWeight.count; i += 1) {
      const soma = skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i);
      assert.ok(Math.abs(soma - 1) < 1e-4, `${nome}: pesos do vértice ${i}`);
      for (let k = 0; k < 4; k += 1) assert.ok(skinIndex.getComponent(i, k) < ossos, nome);
    }
  }

  const vestido = grupo.getObjectByName("vestido");
  vestido.geometry.computeBoundingBox();
  const caixa = vestido.geometry.boundingBox;
  assert.ok(caixa.min.y < 0.1 && caixa.max.y > 1.36);

  const painel = vestido.skeleton.bones.find((o) => o.name === "SaiaCoxa0");
  const canela = vestido.skeleton.bones.find((o) => o.name === "SaiaCanela0");
  dama.saia.atualizar();
  const antes = painel.quaternion.clone();
  articulacoes.LeftUpLeg.rotation.x = -0.6;
  articulacoes.LeftLeg.rotation.x = 0.5;
  dama.saia.atualizar();
  assert.ok(painel.quaternion.angleTo(antes) > 0.2);
  assert.ok(canela.quaternion.angleTo(canela.quaternion.clone().identity()) > 0.1);

  /* Cada camada da cabeça sai e volta pelo inventário. */
  const inv = criarInventario(dama.pecas);
  const visivel = (nome) => grupo.getObjectByName(nome).visible;
  const cabelo = () => dama.cabelo.malhas.every((m) => m.visible);
  const boca = dama.rosto.grupo.children[1];
  assert.equal(inv.equipados.cabeca, "hijab-branco");
  assert.equal(inv.equipados.touca, "touca-hijab");
  assert.equal(inv.equipados.rosto, "veu-rosto");
  assert.ok(!cabelo() && !boca.visible);

  assert.ok(inv.desequipar("cabeca", 0));
  assert.ok(!visivel("lenco") && visivel("touca") && visivel("veu-rosto-solto") && visivel("faixa-veu"));
  assert.ok(!cabelo());
  assert.ok(inv.desequipar("touca", 1));
  assert.ok(!visivel("touca") && cabelo() && visivel("faixa-veu-cabelo"));
  assert.ok(inv.desequipar("rosto", 2));
  assert.ok(!visivel("veu-rosto") && !visivel("veu-rosto-solto") && !visivel("faixa-veu-cabelo") && boca.visible);

  assert.ok(inv.equipar(0));
  assert.ok(visivel("lenco") && visivel("forro-lenco") && !cabelo());
  assert.ok(inv.equipar(1) && inv.equipar(2));
  assert.ok(visivel("touca") && visivel("veu-rosto") && !visivel("forro-lenco") && !boca.visible);
});