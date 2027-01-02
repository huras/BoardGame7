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

const { criarBrekka, criarBrika, criarChefeGoblin } = await import("./malha-goblins.js");
const { criarInventario } = await import("../terceira-pessoa/inventario/inventario.js");

for (const [nome, criar, extras, itens] of [
  ["brekka", criarBrekka, ["tatuagens", "brincos"],
    ["brincos-osso", "top-ossos-leque", "bracadeiras-osso", "pulseiras-corda", "tanga-ossos-v", "cintas-coxa-osso", "perneiras-osso"]],
  ["brika", criarBrika, ["dreads-brika", "penas", "contas", "brincos"],
    ["penas-cabelo", "brincos-pena", "colar-osso", "top-ossos-fileiras", "tanga-ossos-diagonal"]],
  ["chefe-goblin", criarChefeGoblin, ["cachos-chefe", "brincos"],
    ["brincos-madeira", "colar-contas", "top-contas", "tanga-contas"]],
]) {
  test(`${nome} veste o traje preso ao esqueleto do corpo`, () => {
    const goblin = criar();
    const { grupo } = goblin;
    assert.equal(grupo.name, nome);
    const corpo = grupo.getObjectByName("corpo-princesa");
    assert.ok(corpo.isSkinnedMesh);
    assert.deepEqual(Object.keys(goblin.pecas).sort(), [...itens].sort());
    const traje = [];
    grupo.traverse((o) => {
      if (itens.some((id) => o.name.startsWith(`${id}-`))) traje.push(o);
    });
    assert.ok(traje.length >= 6);
    for (const malha of traje) {
      const peca = malha.name;
      assert.equal(malha.skeleton, corpo.skeleton, peca);
      const { position, skinWeight } = malha.geometry.attributes;
      assert.ok(position.count > 100 && position.array.every(Number.isFinite), peca);
      for (let i = 0; i < skinWeight.count; i += 1) {
        const soma = skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i);
        assert.ok(Math.abs(soma - 1) < 1e-4, `${peca}: pesos do vértice ${i}`);
      }
    }
    for (const extra of ["orelha-goblin", ...extras]) assert.ok(grupo.getObjectByName(extra), extra);

    /* A tanga passa por baixo da virilha, ligando a frente às costas. */
    const tanga = traje.find((m) => /^tanga-.*-(forro|painel)$/.test(m.name));
    const pele = corpo.geometry.attributes.position;
    let fundo = Infinity;
    for (let i = 0; i < pele.count; i += 1) {
      if (Math.abs(pele.getX(i)) < 0.002 && Math.abs(pele.getZ(i) + 0.01) < 0.01 && pele.getY(i) > 0.7) fundo = Math.min(fundo, pele.getY(i));
    }
    const tecido = tanga.geometry.attributes.position;
    let cobre = false;
    for (let i = 0; i < tecido.count; i += 1) {
      if (Math.abs(tecido.getX(i)) < 0.004 && Math.abs(tecido.getZ(i) + 0.01) < 0.01 && tecido.getY(i) < fundo && tecido.getY(i) > fundo - 0.02) cobre = true;
    }
    assert.ok(cobre, "tanga sob a virilha");

    const inv = criarInventario(goblin.pecas);
    assert.deepEqual(Object.values(inv.equipados).filter(Boolean).sort(), [...itens].sort());
    for (const encaixe of Object.keys(inv.equipados)) inv.desequipar(encaixe);
    assert.ok(traje.every((m) => !m.visible));
    assert.equal(grupo.getObjectByName("brincos").visible, false);
    assert.equal(corpo.morphTargetInfluences[corpo.morphTargetDictionary.semTop], 1);
    assert.equal(corpo.morphTargetInfluences[corpo.morphTargetDictionary.semCalca], 1);
    inv.mochila.forEach((id, i) => id && inv.equipar(i));
    assert.ok(traje.every((m) => m.visible));
    assert.equal(grupo.getObjectByName("brincos").visible, true);
    assert.equal(corpo.morphTargetInfluences[corpo.morphTargetDictionary.semTop], 0);
    assert.equal(corpo.morphTargetInfluences[corpo.morphTargetDictionary.semCalca], 0);
  });
}

function mundoDaMalha(malha, i, destino) {
  malha.getVertexPosition(i, destino);
  return malha.localToWorld(destino);
}

function contarTecidoDentro(corpo, forro) {
  const faixa = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const t = new THREE.Vector3();
  const nor = corpo.geometry.attributes.normal;
  const bind = corpo.geometry.attributes.position;
  for (let i = 0; i < bind.count; i += 1) {
    if (bind.getY(i) < 0.7 || bind.getY(i) > 0.93 || Math.abs(bind.getX(i)) > 0.14) continue;
    mundoDaMalha(corpo, i, p);
    t.fromBufferAttribute(bind, i);
    t.x += nor.getX(i) * 0.01;
    t.y += nor.getY(i) * 0.01;
    t.z += nor.getZ(i) * 0.01;
    corpo.applyBoneTransform(i, t);
    corpo.localToWorld(t);
    faixa.push({ p: p.clone(), n: t.sub(p).normalize().clone() });
  }
  const pos = forro.geometry.attributes.position;
  let dentro = 0;
  for (let i = 0; i < pos.count; i += 1) {
    if (pos.getY(i) < 0.71 || pos.getY(i) > 0.88 || Math.abs(pos.getX(i)) > 0.07) continue;
    mundoDaMalha(forro, i, p);
    let melhor = faixa[0];
    let dist = Infinity;
    for (const q of faixa) {
      const d = q.p.distanceToSquared(p);
      if (d < dist) {
        dist = d;
        melhor = q;
      }
    }
    if (Math.sqrt(dist) > 0.012) continue;
    if (p.clone().sub(melhor.p).dot(melhor.n) < -0.0015) dentro += 1;
  }
  return dentro;
}

for (const [nome, criar, peca] of [
  ["brika", criarBrika, "tanga-ossos-diagonal-forro"],
  ["brekka", criarBrekka, "tanga-ossos-v-forro"],
]) {
  test(`${nome} mantém a tanga fora da pele no agachar`, () => {
    const goblin = criar();
    const corpo = goblin.grupo.getObjectByName("corpo-princesa");
    const forro = goblin.grupo.getObjectByName(peca);
    goblin.grupo.updateMatrixWorld(true);
    goblin.grupo.traverse((o) => o.userData.assentarNoCorpo?.());
    const morph = forro.geometry.morphAttributes.position[0];
    let morphPe = 0;
    for (let i = 0; i < morph.count; i += 1) morphPe = Math.max(morphPe, Math.hypot(morph.getX(i), morph.getY(i), morph.getZ(i)));
    assert.equal(morphPe, 0);

    goblin.articulacoes.LeftUpLeg.rotation.x = -1.45;
    goblin.articulacoes.RightUpLeg.rotation.x = -0.8;
    goblin.articulacoes.LeftLeg.rotation.x = 1.76;
    goblin.articulacoes.RightLeg.rotation.x = 1.79;
    goblin.grupo.updateMatrixWorld(true);
    corpo.skeleton.update();
    forro.skeleton.update();
    const antes = contarTecidoDentro(corpo, forro);
    if (corpo.userData.peleQuadril) corpo.userData.peleQuadril.selo = "";
    goblin.grupo.traverse((o) => o.userData.assentarNoCorpo?.());
    const depois = contarTecidoDentro(corpo, forro);
    assert.ok(antes > 20, `${nome} afunda no agachar: ${antes}`);
    assert.ok(depois < antes * 0.45, `${nome} tecido ainda dentro: ${depois} de ${antes}`);
  });
}

test("a boca da goblin abre quando ela fala", () => {
  const brika = criarBrika();
  brika.rosto.definirEmocao("pensativa");
  brika.rosto.falar("Brekka left before the sun cleared the ridge.");
  let abertura = 0;
  for (let i = 0; i < 45; i += 1) {
    abertura = Math.max(abertura, brika.rosto.atualizar(1 / 30).pose.boca.abertura);
  }
  assert.equal(brika.rosto.emocao, "pensativa");
  assert.ok(abertura > 0.28, `abertura ${abertura}`);
});
