import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { ARQUIVO_CORPO_ANIME, montarCorpoAnime } from "./corpo-anime.js";
import { ITENS } from "./inventario/itens.js";

globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
globalThis.document ??= {
  createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, set src(_) {} }),
};

const bytes = fs.readFileSync(new URL(`../../${ARQUIVO_CORPO_ANIME}`, import.meta.url));
const arquivo = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
const corpo = montarCorpoAnime(new FBXLoader().parse(arquivo, ""));

test("o corpo anime tem o esqueleto do Mixamo com os pais antes dos filhos", () => {
  const vistos = new Set();
  for (const [nome, osso] of Object.entries(corpo.articulacoes)) {
    if (nome !== "Hips") assert.ok(vistos.has(osso.parent), `${nome} veio antes do pai`);
    vistos.add(osso);
  }
  for (const nome of ["Hips", "Spine", "Spine1", "Spine2", "Neck", "Head", "LeftArm", "RightHand", "LeftFoot", "RightToeBase"]) {
    assert.ok(corpo.articulacoes[nome], nome);
  }
  assert.ok(!Object.keys(corpo.articulacoes).some((nome) => nome.startsWith("Ctrl")));
});

test("o corpo anime fica em metros, de pé no chão", () => {
  corpo.grupo.updateMatrixWorld(true);
  const caixa = new THREE.Box3().setFromObject(corpo.corpo, true);
  assert.ok(Math.abs(caixa.min.y) < 0.01);
  assert.ok(caixa.max.y > 1.6 && caixa.max.y < 1.8);
  const quadril = corpo.articulacoes.Hips.getWorldPosition(new THREE.Vector3());
  assert.ok(quadril.y > 0.9 && quadril.y < 1.1);
});

test("as normais da cabeça acompanham a malha sem blocos", () => {
  const { position, normal } = corpo.corpo.geometry.attributes;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  let soma = 0;
  let total = 0;
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    if (a.y < 1.58 || Math.abs(a.x) > 0.1) continue;
    b.fromBufferAttribute(position, i + 1).sub(a);
    c.fromBufferAttribute(position, i + 2).sub(a);
    b.cross(c).normalize();
    soma += b.dot(n.fromBufferAttribute(normal, i));
    total += 1;
  }
  assert.ok(total > 0);
  assert.ok(soma / total > 0.9);
});

test("o peitoral dourado começa vestido e pode ser tirado", () => {
  assert.equal(ITENS["peitoral-dourado"].encaixe, "torso");
  const peitoral = corpo.grupo.getObjectByName("peitoral");
  assert.ok(peitoral.visible);
  const caixa = new THREE.Box3().setFromObject(peitoral, true);
  const centro = caixa.getCenter(new THREE.Vector3());
  assert.ok(centro.y > 1.15 && centro.y < 1.35);
  assert.ok(caixa.max.x - caixa.min.x < 0.4);
  corpo.pecas["peitoral-dourado"](false);
  assert.equal(peitoral.visible, false);
  corpo.pecas["peitoral-dourado"](true);
  assert.ok(peitoral.visible);
});

test("a calça branca veste as pernas e devolve a pele quando sai", () => {
  const calca = corpo.grupo.getObjectByName("calca");
  assert.ok(calca.visible);
  const { position, skinWeight } = calca.geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    assert.ok(Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i)));
    const soma = skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i);
    assert.ok(Math.abs(soma - 1) < 1e-3);
  }
  const caixa = new THREE.Box3().setFromBufferAttribute(position);
  assert.ok(caixa.min.y > 0.05 && caixa.min.y < 0.15);
  assert.ok(caixa.max.y > 1.0 && caixa.max.y < 1.12);
  const pele = corpo.corpo.geometry;
  const coberta = pele.drawRange.count;
  corpo.pecas["calca-branca"](false);
  assert.equal(calca.visible, false);
  assert.ok(pele.drawRange.count > coberta);
  corpo.pecas["calca-branca"](true);
  assert.equal(pele.drawRange.count, coberta);
});
