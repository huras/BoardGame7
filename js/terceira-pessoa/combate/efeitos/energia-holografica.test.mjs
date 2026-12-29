import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { HOLOGRAMA, criarTmpFita, orientarFita } from "./energia-holografica.js";

test("o brilho do holograma é o mesmo do anel ativo da estação", () => {
  assert.equal(HOLOGRAMA.brilho, 2.2);
  assert.equal(HOLOGRAMA.opacidade, 0.95);
});

test("a fita fica perpendicular à visão e cobre o trecho pedido", () => {
  const origem = new THREE.Vector3(0, 1, 0);
  const destino = new THREE.Vector3(0, 1, 10);
  const camera = new THREE.Vector3(4, 1, 2);
  const matriz = new THREE.Matrix4();
  const ok = orientarFita(origem, destino, camera, 0.2, 2, 6, matriz, criarTmpFita());
  assert.equal(ok, true);

  const eixo = new THREE.Vector3();
  const lado = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const pos = new THREE.Vector3();
  matriz.extractBasis(eixo, lado, normal);
  pos.setFromMatrixPosition(matriz);

  assert.ok(Math.abs(pos.z - 2) < 1e-5);
  assert.ok(Math.abs(eixo.length() - 6) < 1e-5);
  assert.ok(Math.abs(lado.length() - 0.2) < 1e-5);
  eixo.normalize();
  lado.normalize();
  normal.normalize();
  assert.ok(Math.abs(eixo.dot(lado)) < 1e-5);
  const vista = camera.clone().sub(pos).normalize();
  assert.ok(normal.dot(vista) > 0.99);
});

test("tiro na direção da câmera ainda ganha uma largura estável", () => {
  const origem = new THREE.Vector3(0, 0, 0);
  const destino = new THREE.Vector3(0, 0, -8);
  const camera = new THREE.Vector3(0, 0, 2);
  const matriz = new THREE.Matrix4();
  assert.equal(orientarFita(origem, destino, camera, 0.1, 0, 8, matriz, criarTmpFita()), true);
  const lado = new THREE.Vector3();
  matriz.extractBasis(new THREE.Vector3(), lado, new THREE.Vector3());
  assert.ok(lado.length() > 0.05);
});
