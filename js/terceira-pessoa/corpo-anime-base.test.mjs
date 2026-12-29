import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { ARQUIVO_CORPO_ANIME_BASE, montarCorpoAnimeBase } from "./corpo-anime-base.js";

globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
globalThis.document ??= {
  createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, set src(_) {} }),
};

const bytes = fs.readFileSync(new URL(`../../${ARQUIVO_CORPO_ANIME_BASE}`, import.meta.url));
const arquivo = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
const corpo = montarCorpoAnimeBase(new FBXLoader().parse(arquivo, ""));
const posicao = (nome) => corpo.articulacoes[nome].getWorldPosition(new THREE.Vector3());
const malha = (nome) => corpo.grupo.getObjectByName(nome);

test("o corpo anime base ganha o esqueleto do Mixamo em pose T", () => {
  const vistos = new Set();
  for (const [nome, osso] of Object.entries(corpo.articulacoes)) {
    if (nome !== "Hips") assert.ok(vistos.has(osso.parent), `${nome} veio antes do pai`);
    vistos.add(osso);
  }
  for (const nome of ["Hips", "Spine", "Spine1", "Spine2", "Neck", "Head", "LeftArm", "RightForeArm", "LeftHandPinky3", "RightToe_End"]) {
    assert.ok(corpo.articulacoes[nome], nome);
  }
  assert.ok(Math.abs(posicao("LeftArm").y - posicao("LeftHand").y) < 0.01);
  assert.ok(posicao("LeftToe_End").y >= 0);
});

test("o corpo anime base fica em metros, de pé no chão, com cada parte separada", () => {
  const caixa = new THREE.Box3().setFromBufferAttribute(corpo.corpo.geometry.attributes.position);
  assert.ok(Math.abs(caixa.min.y) < 0.01);
  const cabeca = new THREE.Box3().setFromBufferAttribute(malha("cabeca").geometry.attributes.position);
  assert.ok(Math.abs(cabeca.max.y - 1.65) < 0.01);
  for (const nome of ["body", "cabeca", "olhos", "cabelo", "peitoral", "calca"]) {
    const { position, skinWeight } = malha(nome).geometry.attributes;
    for (let i = 0; i < position.count; i += 1) {
      assert.ok(Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i)));
      const soma = skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i);
      assert.ok(Math.abs(soma - 1) < 1e-3, nome);
    }
  }
});

test("o peitoral e a calça começam vestidos e escondem a roupa íntima", () => {
  assert.ok(malha("peitoral").visible && malha("calca").visible);
  assert.ok(!malha("roupa-intima-cima").visible && !malha("roupa-intima-baixo").visible);
  corpo.pecas["peitoral-dourado"](false);
  assert.ok(!malha("peitoral").visible && malha("roupa-intima-cima").visible);
  corpo.pecas["calca-branca"](false);
  assert.ok(!malha("calca").visible && malha("roupa-intima-baixo").visible);
  corpo.pecas["peitoral-dourado"](true);
  corpo.pecas["calca-branca"](true);
  assert.ok(malha("peitoral").visible && malha("calca").visible);
});
