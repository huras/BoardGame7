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

function posicoesDaMalha(malha) {
  const pontos = [];
  const v = new THREE.Vector3();
  for (let i = 0; i < malha.geometry.attributes.position.count; i += 1) {
    malha.getVertexPosition(i, v);
    pontos.push(v.clone());
  }
  return pontos;
}

function maiorDeformacao(antes, depois) {
  let maior = 0;
  for (const lado of [1, -1]) {
    const indices = antes.map((_, i) => i).filter((i) => (lado > 0 ? antes[i].x >= 0 : antes[i].x < 0));
    const passo = Math.max(1, Math.floor(indices.length / 20));
    for (let a = 0; a < indices.length; a += passo) {
      for (let b = a + passo; b < indices.length; b += passo) {
        const i = indices[a];
        const j = indices[b];
        maior = Math.max(maior, Math.abs(depois[i].distanceTo(depois[j]) - antes[i].distanceTo(antes[j])));
      }
    }
  }
  return maior;
}

const { criarCacadora, CACADORAS } = await import("./malha-cacadoras.js");
const { tomEntalhe } = await import("./traje-cacadoras.js");
const { criarInventario } = await import("../terceira-pessoa/inventario/inventario.js");
const { CORPOS } = await import("../terceira-pessoa/corpos.js");
const { criarAldeiaGoblin, VITRINE } = await import("../terceira-pessoa/mapas/aldeia-goblin/criar-aldeia-goblin.js");

test("as quatro caçadoras ficam fora do pátio e a aldeia mostra as sete goblins", () => {
  assert.deepEqual(Object.keys(CACADORAS), ["rikka", "sarni", "vexa", "korba"]);
  for (const id of Object.keys(CACADORAS)) assert.equal(CORPOS[id]?.foraDoPatio, true, id);
  assert.deepEqual(VITRINE.corpos, ["brekka", "brika", "chefe-goblin", "rikka", "sarni", "vexa", "korba"]);
  assert.equal(CORPOS.brekka.foraDoPatio, undefined);
  assert.equal(CORPOS.brika.foraDoPatio, undefined);
  assert.equal(CORPOS["chefe-goblin"].foraDoPatio, undefined);
});

test("o entalhe das placas repete a mesma espiral", () => {
  assert.equal(tomEntalhe(0.01, 0.02), tomEntalhe(0.01, 0.02));
  assert.notEqual(tomEntalhe(0.01, 0.02), tomEntalhe(0.03, -0.01));
});

for (const id of Object.keys(CACADORAS)) {
  test(`${CACADORAS[id].nome} veste o traje preso ao esqueleto e segura a arma`, () => {
    const cacadora = criarCacadora(id);
    const { grupo } = cacadora;
    assert.equal(grupo.name, id);
    const corpo = grupo.getObjectByName("corpo-princesa");
    assert.equal(corpo.userData.porte, "cacadora");
    const pele = new THREE.Vector3();
    let frente = -Infinity;
    let esterno = -Infinity;
    for (let i = 0; i < corpo.geometry.attributes.position.count; i += 1) {
      corpo.getVertexPosition(i, pele);
      if (pele.y < 1.17 || pele.y > 1.26 || pele.z < 0.03) continue;
      if (pele.x > 0.028 && pele.x < 0.08) frente = Math.max(frente, pele.z);
      if (Math.abs(pele.x) < 0.01) esterno = Math.max(esterno, pele.z);
    }
    assert.ok(frente - esterno > 0.008, `${id}: o peito mantém seios pequenos`);
    assert.ok(frente - esterno < 0.022, `${id}: os seios ficam menores que o busto anterior`);
    assert.ok(frente < 0.12, `${id}: o peito não avança como o busto anterior`);
    const placaTop = grupo.getObjectByName("top-osso-cacadora-osso");
    const alcaTop = grupo.getObjectByName("top-osso-cacadora-corda");
    placaTop.skeleton.update();
    alcaTop.skeleton.update();
    const vertice = new THREE.Vector3();
    for (const lado of [1, -1]) {
      let topo = null;
      for (let i = 0; i < placaTop.geometry.attributes.position.count; i += 1) {
        placaTop.getVertexPosition(i, vertice);
        if (lado > 0 ? vertice.x < 0.01 : vertice.x > -0.01) continue;
        if (!topo || vertice.y > topo.y) topo = vertice.clone();
      }
      let perto = Infinity;
      for (let i = 0; i < alcaTop.geometry.attributes.position.count; i += 1) {
        alcaTop.getVertexPosition(i, vertice);
        if (vertice.z < 0.04) continue;
        perto = Math.min(perto, vertice.distanceTo(topo));
      }
      assert.ok(perto < 0.016, `${id}: a alça do top encosta na placa do peito`);
    }
    const sandalia = grupo.getObjectByName("sandalias-couro-forro");
    sandalia.skeleton.update();
    const peOsso = cacadora.articulacoes.LeftFoot;
    grupo.updateMatrixWorld(true);
    const invPe = peOsso.matrixWorld.clone().invert();
    let solaPe = Infinity;
    let solaSandalia = Infinity;
    let topoSandalia = -Infinity;
    for (let i = 0; i < corpo.geometry.attributes.position.count; i += 1) {
      corpo.getVertexPosition(i, vertice);
      vertice.applyMatrix4(corpo.matrixWorld).applyMatrix4(invPe);
      if (vertice.x < 0 || vertice.z < -0.04 || vertice.z > 0.14) continue;
      solaPe = Math.min(solaPe, vertice.y);
    }
    for (let i = 0; i < sandalia.geometry.attributes.position.count; i += 1) {
      sandalia.getVertexPosition(i, vertice);
      vertice.applyMatrix4(sandalia.matrixWorld).applyMatrix4(invPe);
      if (vertice.x < 0) continue;
      solaSandalia = Math.min(solaSandalia, vertice.y);
      topoSandalia = Math.max(topoSandalia, vertice.y);
    }
    assert.ok(solaSandalia < solaPe + 0.012, `${id}: a sola da sandália fica debaixo do pé`);
    assert.ok(solaSandalia > solaPe - 0.001, `${id}: a sola da sandália não afunda abaixo do pé`);
    assert.ok(topoSandalia > solaPe + 0.02, `${id}: a tira passa por cima do peito do pé`);
    let fundoSandalia = Infinity;
    for (let i = 0; i < sandalia.geometry.attributes.position.count; i += 1) {
      sandalia.getVertexPosition(i, vertice);
      vertice.applyMatrix4(sandalia.matrixWorld);
      fundoSandalia = Math.min(fundoSandalia, vertice.y);
    }
    assert.ok(fundoSandalia > 0.003, `${id}: a sandália fica no chão, sem entrar nele`);
    assert.ok(fundoSandalia < 0.01, `${id}: a sandália não flutua acima do chão`);
    assert.ok(grupo.getObjectByName("cabeca-goblin"));
    assert.ok(grupo.getObjectByName("cabelo-cacadora"));

    const itens = Object.keys(cacadora.pecas);
    assert.ok(itens.includes(CACADORAS[id].itemArma));
    const traje = [];
    grupo.traverse((o) => {
      if (o.isSkinnedMesh && itens.some((i) => o.name.startsWith(`${i}-`))) traje.push(o);
    });
    for (const i of itens) {
      if (i === CACADORAS[id].itemArma || i === "faixa-conchas" || i === "cocar-penas") continue;
      assert.ok(traje.some((m) => m.name.startsWith(`${i}-`)), i);
    }
    for (const malha of traje) {
      const { position, skinWeight, skinIndex } = malha.geometry.attributes;
      assert.ok(position.count > 10 && position.array.every(Number.isFinite), malha.name);
      const ossos = malha.skeleton.bones.length;
      for (let v = 0; v < skinWeight.count; v += 1) {
        const soma = skinWeight.getX(v) + skinWeight.getY(v) + skinWeight.getZ(v) + skinWeight.getW(v);
        assert.ok(Math.abs(soma - 1) < 1e-3, `${malha.name}: pesos do vértice ${v}`);
        assert.ok(skinIndex.getX(v) < ossos, `${malha.name}: osso do vértice ${v}`);
      }
    }

    const armas = cacadora.armas;
    assert.ok(armas.length >= 1);
    assert.ok(armas.every((a) => a.grupo.visible));
    const meio = cacadora.base?.articulacoes ?? null;
    void meio;
    cacadora.pega.aplicar();
    const dedo = grupo.getObjectByName("RightHandIndex1") ?? cacadora;
    void dedo;

    if (cacadora.cabelo) for (let i = 0; i < 4; i += 1) cacadora.cabelo.atualizar(1 / 30);

    const quadril = grupo.getObjectByName("placas-quadril-osso");
    const corpoPts = [];
    const ponto = new THREE.Vector3();
    for (let i = 0; i < corpo.geometry.attributes.position.count; i += 1) {
      corpo.getVertexPosition(i, ponto);
      corpoPts.push(ponto.clone());
    }
    for (const lado of [1, -1]) {
      let centro = null;
      let melhor = Infinity;
      for (let i = 0; i < quadril.geometry.attributes.position.count; i += 1) {
        quadril.getVertexPosition(i, ponto);
        if (lado > 0 ? ponto.x < 0 : ponto.x >= 0) continue;
        const d = Math.abs(ponto.y - 0.74) + Math.abs(ponto.z);
        if (d < melhor) {
          melhor = d;
          centro = ponto.clone();
        }
      }
      let coxa = 0;
      for (const q of corpoPts) {
        if (Math.abs(q.y - centro.y) > 0.02 || Math.abs(q.z - centro.z) > 0.03) continue;
        if (lado > 0 ? q.x < 0.05 || q.x > 0.25 : q.x > -0.05 || q.x < -0.25) continue;
        coxa = Math.max(coxa, Math.abs(q.x));
      }
      assert.ok(Math.abs(centro.x) > coxa + 0.004, `${id}: o centro da placa do quadril fica fora da coxa`);
      assert.ok(Math.abs(centro.x) < coxa + 0.03, `${id}: a placa do quadril fica junto da coxa`);
    }

    const placas = traje.filter((m) => m.name.startsWith("placas-quadril-") || m.name.startsWith("perneiras-osso-cacadora-"));
    const antes = placas.map((m) => posicoesDaMalha(m));
    cacadora.articulacoes.LeftUpLeg.rotation.x = 0.7;
    cacadora.articulacoes.LeftLeg.rotation.x = -0.85;
    cacadora.articulacoes.RightUpLeg.rotation.x = -0.4;
    grupo.updateMatrixWorld(true);
    for (const m of placas) m.skeleton.update();
    placas.forEach((m, i) => {
      const depois = posicoesDaMalha(m);
      let deslocou = 0;
      for (let k = 0; k < antes[i].length; k += 1) deslocou = Math.max(deslocou, antes[i][k].distanceTo(depois[k]));
      assert.ok(deslocou > 0.05, `${m.name}: a peça dura acompanhou a perna`);
      assert.ok(maiorDeformacao(antes[i], depois) < 1e-4, `${m.name}: a peça dura acompanhou a perna sem deformar`);
    });

    const inv = criarInventario(cacadora.pecas);
    assert.ok(Object.values(inv.equipados).includes(CACADORAS[id].itemArma));
    inv.desequipar("arma");
    assert.ok(armas.every((a) => !a.grupo.visible));
    inv.desequipar("torso");
    assert.equal(corpo.morphTargetInfluences[corpo.morphTargetDictionary.semTop], 1);
    inv.desequipar("pernas");
    assert.equal(corpo.morphTargetInfluences[corpo.morphTargetDictionary.semCalca], 1);
    for (const d of cacadora.disposaveis) d.dispose();
  });
}

test("a aldeia tem paliçada, cabanas, fogueira e chão", () => {
  const colisores = [];
  const fisica = { adicionarCaixa: (c) => colisores.push(c), removerColisor: () => colisores.pop() };
  const cenario = criarAldeiaGoblin(fisica, {});
  assert.ok(cenario.grupo.getObjectByName("portao"));
  assert.ok(cenario.grupo.getObjectByName("cabana-chefe"));
  assert.ok(cenario.grupo.getObjectByName("fogueira"));
  assert.ok(cenario.grupo.getObjectByName("tocha"));
  assert.ok(cenario.ambiente.neblina);
  assert.ok(colisores.length > 10);
  cenario.atualizar(1 / 30, { camera: { position: cenario.pontoInicial } });
  cenario.sincronizarVista({ camera: { position: cenario.pontoInicial } });
  cenario.atualizar(1 / 30, { camera: { position: { x: 0, y: 2, z: 40 } } });
  cenario.sincronizarVista({ camera: { position: { x: 0, y: 2, z: 40 } } });
  cenario.seguirSombra(cenario.pontoInicial);
  cenario.liberar();
  assert.equal(colisores.length, 0);
});
