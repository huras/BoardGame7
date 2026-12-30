import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { ELENCO } from "../layout/layout-abrigo.js";
import { geometriaAnelPescoco, geometriaAro, geometriaQuepe, geometriaQuepeCabeca } from "./acessorios.js";
import { LIMITES, aplicarPose, criarComportamento, guardarRepouso } from "./animacao/comportamento.js";
import { VARIANTES } from "./variantes.js";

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

const { criarExploradora } = await import("./criar-personagem.js");

const JUNTAS = ["Hips", "Spine", "Spine1", "Spine2", "Neck", "Head", "LeftArm", "RightArm", "LeftUpLeg", "RightUpLeg", "LeftLeg", "RightLeg"];

test("as exploradoras usam o corpo contínuo da princesa", () => {
  for (const nome of Object.keys(VARIANTES)) {
    const personagem = criarExploradora(nome);
    for (const junta of JUNTAS) assert.ok(personagem.articulacoes[junta], `${nome}.${junta}`);
    const corpo = personagem.grupo.getObjectByName("corpo-princesa");
    assert.ok(corpo?.isSkinnedMesh, nome);
    assert.equal(corpo.userData.porte, "princesa");
    assert.ok(personagem.grupo.getObjectByName("macacao-traje"), `${nome} macacão`);
    assert.ok(personagem.grupo.getObjectByName("luvas-luva"), `${nome} luvas`);
    assert.ok(personagem.grupo.getObjectByName("botas-bota"), `${nome} botas`);
    assert.ok(personagem.grupo.getObjectByName("bico-botaLeft"), `${nome} bico esquerdo`);
    assert.ok(personagem.grupo.getObjectByName("bico-botaRight"), `${nome} bico direito`);
    assert.ok(personagem.grupo.getObjectByName("quepe"), `${nome} quepe`);
    for (const malha of [personagem.grupo.getObjectByName("macacao-traje"), personagem.grupo.getObjectByName("luvas-luva"), personagem.grupo.getObjectByName("botas-bota")]) {
      const { position, skinWeight, skinIndex } = malha.geometry.attributes;
      assert.ok(position.count > 20 && position.array.every(Number.isFinite), malha.name);
      const ossos = malha.skeleton.bones.length;
      for (let v = 0; v < skinWeight.count; v += 1) {
        const soma = skinWeight.getX(v) + skinWeight.getY(v) + skinWeight.getZ(v) + skinWeight.getW(v);
        assert.ok(Math.abs(soma - 1) < 1e-3, `${malha.name}: pesos`);
        assert.ok(skinIndex.getX(v) < ossos, `${malha.name}: osso`);
      }
    }
    for (const d of personagem.disposaveis) d.dispose?.();
  }
});

test("acessórios têm geometria válida", () => {
  for (const g of [geometriaAnelPescoco(), geometriaAro(), geometriaQuepe(), geometriaQuepeCabeca()]) {
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    assert.ok(g.attributes.normal.array.every(Number.isFinite));
    g.dispose();
  }
});

test("o quepe fica no alto da cabeça, acima da testa", () => {
  const g = geometriaQuepeCabeca();
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  assert.ok(min.y > 1.54, "a aba não desce até os olhos");
  assert.ok(max.y < 1.74, "o topo acompanha o crânio");
  assert.ok(max.x - min.x < 0.32, "a largura cabe na cabeça");
  assert.ok(max.z > 0.05, "a aba avança sobre a testa");
  g.dispose();
});

test("as botas fecham a ponta e escondem os dedos", () => {
  const personagem = criarExploradora("alta");
  const corpo = personagem.grupo.getObjectByName("corpo-princesa");
  const pos = corpo.geometry.attributes.position;
  const idx = corpo.geometry.index;
  for (let i = 0; i < idx.count; i += 3) {
    const ys = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)].map((v) => pos.getY(v));
    assert.ok(ys.some((y) => y >= 0.08), "a pele do pé ficou coberta");
  }
  for (const lado of ["Left", "Right"]) {
    const bico = personagem.grupo.getObjectByName(`bico-bota${lado}`);
    bico.geometry.computeBoundingBox();
    assert.ok(bico.geometry.boundingBox.max.z > 0.16, lado);
    assert.ok(bico.geometry.boundingBox.max.y > 0.05, `${lado} cano baixo`);
    assert.ok(bico.geometry.boundingBox.max.x - bico.geometry.boundingBox.min.x > 0.06, `${lado} largura`);
  }
  for (const d of personagem.disposaveis) d.dispose?.();
});

test("animação permanece dentro dos limites", () => {
  const c = criarComportamento({ semente: 17 });
  let piscou = false;
  for (let i = 0; i < 3000; i += 1) {
    if (i % 200 === 0) c.reagir();
    const p = c.atualizar(1 / 30, { x: Math.sin(i * 0.01) * 3, y: Math.cos(i * 0.013) * 3 }, 1);
    assert.ok(Math.abs(p.guinada) <= LIMITES.guinada);
    assert.ok(Math.abs(p.arfagem) <= LIMITES.arfagem);
    assert.ok(Math.abs(p.olhoX) <= LIMITES.olho && Math.abs(p.olhoY) <= LIMITES.olho);
    assert.ok(Math.abs(p.peso) <= LIMITES.peso + 1e-9);
    assert.ok(Math.abs(p.respiro) <= LIMITES.respiro);
    assert.ok(p.piscar >= 0 && p.piscar <= 1);
    piscou ||= p.piscar > 0.8;
  }
  assert.ok(piscou);
});

test("as duas personagens se movem fora de fase e olham para o ponteiro", () => {
  const [a, b] = ELENCO.map((e) => criarComportamento({ semente: e.semente }));
  let diferenca = 0;
  for (let i = 0; i < 60; i += 1) {
    diferenca += Math.abs(a.atualizar(1 / 30, { x: 1, y: 0 }).respiro - b.atualizar(1 / 30, { x: -1, y: 0 }).respiro);
  }
  assert.ok(diferenca > 1);
  assert.ok(a.pose.guinada > 0 && b.pose.guinada < 0);
});

test("os pés ficam plantados durante a troca de peso", () => {
  const personagem = criarExploradora("firme");
  const rest = guardarRepouso(personagem.articulacoes);
  const pose = { ...criarComportamento().pose, peso: LIMITES.peso };
  aplicarPose(pose, personagem.articulacoes, rest);
  personagem.grupo.updateMatrixWorld(true);
  for (const pe of ["LeftFoot", "RightFoot"]) {
    const o = personagem.articulacoes[pe];
    const agora = o.getWorldPosition(new THREE.Vector3());
    assert.ok(Math.abs(agora.y) < 0.12, pe);
  }
  for (const d of personagem.disposaveis) d.dispose?.();
});
