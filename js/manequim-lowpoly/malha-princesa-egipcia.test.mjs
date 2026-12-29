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

import * as THREE from "three";

const { criarPrincesaEgipcia } = await import("./malha-princesa-egipcia.js");
const { ITENS } = await import("../terceira-pessoa/inventario/itens.js");
const { criarInventario } = await import("../terceira-pessoa/inventario/inventario.js");
const { CORPOS } = await import("../terceira-pessoa/corpos.js");

const ENCAIXES = {
  "toucado-egipcio": "cabeca",
  "colar-usekh": "pescoco",
  "bracadeiras-egipcias": "bracos",
  "saia-egipcia": "pernas",
  "sandalias-egipcias": "pes",
};

const princesa = criarPrincesaEgipcia();
const { grupo } = princesa;
const corpo = grupo.getObjectByName("corpo-princesa");
const forma = (nome) => corpo.morphTargetInfluences[corpo.morphTargetDictionary[nome]];
const malhasDe = (id) => {
  const lista = [];
  grupo.traverse((o) => o.isMesh && o.name.startsWith(`${id}-`) && lista.push(o));
  return lista;
};

test("a princesa egípcia é um corpo selecionável", () => {
  assert.equal(CORPOS["princesa-egipcia"].rotulo, "Princesa Egípcia");
  assert.ok(!CORPOS["princesa-egipcia"].foraDoPatio);
  assert.equal(grupo.name, "princesa-egipcia");
  assert.ok(grupo.getObjectByName("trancas-egipcias"));
  assert.ok(grupo.getObjectByName("aneis-trancas-egipcias"));
  assert.equal(forma("semTop"), 1);
});

test("o rosto e os seios ficam na cor da pele e o resto do corpo é azul", () => {
  const { position, color, peleNua } = corpo.geometry.attributes;
  assert.equal(peleNua.count, position.count);
  assert.ok(peleNua.array.every(Number.isFinite));
  const corEm = (malha, i) => new THREE.Color().fromBufferAttribute(malha.geometry.attributes.color, i).multiply(malha.material.color);
  const [cabeca, ...tracos] = princesa.modelo.Head.children.filter(
    (o) => o.isMesh && (o.material === princesa.materialPele || o.material === corpo.material),
  );
  assert.equal(tracos.length, 3, "nariz e orelhas");
  for (const m of tracos) assert.equal(m.material, princesa.materialPele);
  for (const m of [cabeca, ...tracos]) {
    const c = corEm(m, 0);
    assert.ok(c.r > c.g && c.g > c.b, "pele natural no rosto");
  }

  assert.equal(cabeca.material, corpo.material);
  const cranio = cabeca.geometry.attributes;
  assert.equal(cranio.peleNua.count, cranio.position.count);
  for (let i = 0; i < cranio.position.count; i += 1) {
    const z = cranio.position.getZ(i);
    if (z < -0.08 || (z < -0.04 && cranio.position.getY(i) < 1.52)) assert.ok(cranio.peleNua.getX(i) < 0, "parte de trás da cabeça azul");
    if (z > 0.02) assert.ok(cranio.peleNua.getX(i) > 0, "rosto na pele natural");
  }

  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  corpo.material.onBeforeCompile(shader);
  assert.ok(shader.vertexShader.includes("vPeleNua = peleNua"));
  assert.ok(shader.fragmentShader.includes("mix( uTinta"));
  const azul = new THREE.Color().fromBufferAttribute(color, 0).multiply(corpo.material.color).multiply(shader.uniforms.uTinta.value);
  assert.ok(azul.b > azul.g && azul.g > azul.r, "pintura azul no corpo");

  const mamilos = corpo.geometry.morphAttributes.color[corpo.morphTargetDictionary.semTop];
  const maisPerto = (x, y, z) => {
    const alvo = new THREE.Vector3(x, y, z);
    const v = new THREE.Vector3();
    let melhor = 0;
    let dist = Infinity;
    for (let i = 0; i < position.count; i += 1) {
      const d = v.fromBufferAttribute(position, i).distanceToSquared(alvo);
      if (d < dist) [melhor, dist] = [i, d];
    }
    return peleNua.getX(melhor);
  };
  for (let i = 0; i < position.count; i += 1) {
    if (mamilos.getY(i) < -0.01) assert.ok(peleNua.getX(i) > 0, "mamilo na pele natural");
    if (position.getY(i) < 1.1 || position.getY(i) > 1.33 || position.getZ(i) < 0) assert.ok(peleNua.getX(i) < 0);
  }
  assert.ok(maisPerto(0.07, 1.21, 0.13) > 0 && maisPerto(-0.07, 1.21, 0.13) > 0);
  assert.ok(maisPerto(0, 1.21, 0.09) < 0, "faixa azul entre os seios");
});

test("o traje tem geometria válida presa ao esqueleto", () => {
  assert.deepEqual(Object.keys(princesa.pecas), Object.keys(ENCAIXES));
  for (const [id, encaixe] of Object.entries(ENCAIXES)) {
    assert.equal(ITENS[id].encaixe, encaixe);
    const malhas = malhasDe(id);
    assert.ok(malhas.length > 0, id);
    for (const malha of malhas) {
      assert.ok(malha.isSkinnedMesh, malha.name);
      const { position, normal, skinWeight, skinIndex, color, uv } = malha.geometry.attributes;
      assert.ok(position.count > 10 && position.array.every(Number.isFinite), malha.name);
      assert.ok(normal.array.every(Number.isFinite), `${malha.name}: normais`);
      assert.ok(color.array.every(Number.isFinite), `${malha.name}: cores`);
      if (malha.material.map) assert.ok(uv && uv.count === position.count, `${malha.name}: uv`);
      const ossos = malha.skeleton.bones.length;
      for (let v = 0; v < skinWeight.count; v += 1) {
        const soma = skinWeight.getX(v) + skinWeight.getY(v) + skinWeight.getZ(v) + skinWeight.getW(v);
        assert.ok(Math.abs(soma - 1) < 1e-3, `${malha.name}: pesos do vértice ${v}`);
        assert.ok(skinIndex.getX(v) < ossos, `${malha.name}: osso do vértice ${v}`);
      }
    }
  }
});

test("o véu desce da cabeça até perto do chão e balança", () => {
  const veu = grupo.getObjectByName("toucado-egipcio-veu");
  assert.ok(veu.material.transparent && veu.userData.semSombra);
  veu.geometry.computeBoundingBox();
  const { min, max } = veu.geometry.boundingBox;
  assert.ok(max.y > 1.6 && min.y < 0.1);
  const osso = grupo.getObjectByName("VeuCima");
  const fisica = princesa.fisicas[1];
  for (let i = 0; i < 10; i += 1) fisica.atualizar(1 / 30);
  const parado = osso.quaternion.clone();
  for (let i = 0; i < 15; i += 1) {
    grupo.position.z += 0.1;
    fisica.atualizar(1 / 30);
  }
  assert.ok(parado.angleTo(osso.quaternion) > 0.05);
  grupo.position.set(0, 0, 0);
  grupo.updateMatrixWorld(true);
});

test("a saia acompanha a perna dobrada", () => {
  const saia = grupo.getObjectByName("saia-egipcia-linho");
  const pos = saia.geometry.attributes.position;
  let alvo = 0;
  for (let i = 0; i < pos.count; i += 1) {
    if (pos.getX(i) > 0 && pos.getZ(i) > 0 && pos.getY(i) < pos.getY(alvo)) alvo = i;
  }
  const fisica = princesa.fisicas[2];
  const medir = () => {
    fisica.atualizar(1 / 30);
    grupo.updateMatrixWorld(true);
    saia.skeleton.update();
    return saia.getVertexPosition(alvo, new THREE.Vector3());
  };
  const antes = medir();
  princesa.articulacoes.LeftUpLeg.rotation.x = -0.6;
  const depois = medir();
  princesa.articulacoes.LeftUpLeg.rotation.x = 0;
  medir();
  assert.ok(depois.z - antes.z > 0.1, `andou ${depois.z - antes.z}`);
});

test("cada peça sai e volta pelo inventário, e as tranças ficam", () => {
  for (let i = 0; i < 5; i += 1) for (const f of princesa.fisicas) f.atualizar(1 / 30);
  const inv = criarInventario(princesa.pecas);
  for (const [id, encaixe] of Object.entries(ENCAIXES)) {
    assert.equal(inv.equipados[encaixe], id);
    assert.ok(inv.desequipar(encaixe));
    assert.ok(malhasDe(id).every((m) => !m.visible), id);
  }
  assert.ok(princesa.cabelo.malhas.every((m) => m.visible));
  assert.equal(forma("semCalca"), 1);
  inv.mochila.forEach((id, k) => id && inv.equipar(k));
  for (const id of Object.keys(ENCAIXES)) assert.ok(malhasDe(id).every((m) => m.visible), id);
  assert.equal(forma("semCalca"), 0);
  assert.equal(forma("semTop"), 1);
  for (const d of princesa.disposaveis) d.dispose();
});