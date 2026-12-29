import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { criarPoseCauda, valorNoPerfil } from "./pose-cauda.js";

const DT = 1 / 60;
const COMPRIMENTOS = [0.1, 0.098, 0.096, 0.094, 0.092, 0.09, 0.088, 0.085, 0.082, 0.079, 0.076, 0.085];

/** Corpo olhando para +Z com a cauda saindo das costas, como na androide escarlate. */
function montar(rumo = 0) {
  const corpo = new THREE.Group();
  corpo.rotation.y = rumo;
  const raiz = new THREE.Group();
  raiz.position.set(0, 0.945, -0.092);
  raiz.rotation.x = -2;
  corpo.add(raiz);
  const juntas = [];
  let pai = raiz;
  let deslocamento = 0;
  for (const c of COMPRIMENTOS) {
    const junta = new THREE.Group();
    junta.position.set(0, deslocamento, 0);
    pai.add(junta);
    juntas.push(junta);
    pai = junta;
    deslocamento = c;
  }
  const ponta = new THREE.Object3D();
  ponta.position.set(0, COMPRIMENTOS.at(-1) * 0.98, 0);
  pai.add(ponta);
  corpo.updateMatrixWorld(true);
  return { corpo, pose: criarPoseCauda({ raiz, juntas, comprimentos: COMPRIMENTOS, ponta }, corpo) };
}

const graus = (a, b) => THREE.MathUtils.radToDeg(a.angleTo(b));

test("perfil interpola por trechos e segura nas pontas", () => {
  const tabela = [[0, 1], [0.5, 3], [1, 2]];
  assert.equal(valorNoPerfil(tabela, -1), 1);
  assert.equal(valorNoPerfil(tabela, 0.25), 2);
  assert.equal(valorNoPerfil(tabela, 0.75), 2.5);
  assert.equal(valorNoPerfil(tabela, 2), 2);
});

test("parada, a cauda pende atrás dela sem tocar o chão", () => {
  const { pose } = montar();
  for (let i = 0; i < 60; i += 1) pose.atualizar(DT, { peso: 0 });
  assert.ok(pose.boca.z < -0.4, `ponta atrás (z ${pose.boca.z.toFixed(2)})`);
  assert.ok(pose.boca.y > 0.15 && pose.boca.y < 0.8, `ponta baixa sem tocar o chão (y ${pose.boca.y.toFixed(2)})`);
});

test("mirando, a ponta sobe por cima do ombro direito e aponta para o alvo", () => {
  for (const rumo of [0, 1.2, -2.4]) {
    const { corpo, pose } = montar(rumo);
    const frente = new THREE.Vector3(0, 0, 1).applyQuaternion(corpo.quaternion);
    const direita = new THREE.Vector3(-1, 0, 0).applyQuaternion(corpo.quaternion);
    const alvo = frente.clone().multiplyScalar(15).add(direita.clone().multiplyScalar(-0.4)).setY(1.2);
    for (let i = 0; i < 5; i += 1) pose.atualizar(DT, { peso: 1, alvo, rumo });
    assert.ok(pose.boca.y > 1.45, `ponta acima do ombro (y ${pose.boca.y.toFixed(2)})`);
    assert.ok(pose.boca.dot(direita) > 0.12, "ponta do lado direito dela");
    const paraAlvo = alvo.clone().sub(pose.boca).normalize();
    assert.ok(graus(pose.direcao, paraAlvo) < 3, `desvio ${graus(pose.direcao, paraAlvo).toFixed(1)}°`);
  }
});

test("o coice levanta a ponta", () => {
  const { pose } = montar();
  const alvo = new THREE.Vector3(0, 1.4, 20);
  pose.atualizar(DT, { peso: 1, alvo });
  const yAntes = pose.direcao.y;
  pose.atualizar(DT, { peso: 1, alvo, recuo: 0.5 });
  assert.ok(pose.direcao.y > yAntes + 0.1);
});
