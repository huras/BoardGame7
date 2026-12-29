import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import * as THREE from "three";
import { criarFisicaPersonagem } from "../../../fisica-personagem.js";
import { criarRecursosUniversidade } from "../comum/materiais/materiais.js";
import { ENTRADAS, GRADES, ROTA } from "./layout/layout-ginasio.js";
import { montarGinasio } from "./predio-ginasio.js";

let fisica, recursos, predio, colisoresAntes;
before(async () => {
  fisica = await criarFisicaPersonagem();
  colisoresAntes = fisica.mundo.colliders.len();
  recursos = criarRecursosUniversidade({ qualidade: 0.5 });
  predio = montarGinasio({ fisica, recursos, origem: [120, 5, -40], giro: 0.6 });
});
after(() => {
  predio.liberar();
  assert.equal(fisica.mundo.colliders.len(), colisoresAntes);
  recursos.liberar();
});

function andar(cap, alvo) {
  for (let i = 0; i < 1500; i += 1) {
    const dx = alvo.x - cap.posicao.x, dz = alvo.z - cap.posicao.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.15) {
      for (let k = 0; k < 10; k += 1) cap.mover(0, -0.05, 0);
      return true;
    }
    const p = Math.min(d, 0.07);
    cap.mover((dx / d) * p, -0.05, (dz / d) * p);
  }
  return false;
}

test("o grupo e os colisores seguem o posicionamento", () => {
  const P = predio.posicionamento;
  const m = new THREE.Vector3(3, 1, -7).applyMatrix4(predio.grupo.matrixWorld);
  const e = P.paraMundo([3, 1, -7]);
  assert.ok(m.distanceTo(new THREE.Vector3(e.x, e.y, e.z)) < 1e-6);
  const alvo = predio.pontos["patamar-no"].posicao;
  const hit = fisica.lancarRaio({ x: alvo.x, y: alvo.y + 2, z: alvo.z }, { x: 0, y: -1, z: 0 }, 5);
  assert.ok(Math.abs(hit.ponto.y - alvo.y) < 0.01);
  assert.ok(predio.interior.contem(alvo));
  assert.equal(predio.superficieEm(predio.pontos.quadra.posicao), "madeira");
  assert.equal(predio.superficieEm(alvo), "concreto");
  assert.equal(predio.planta.salaEm(alvo.x, alvo.z), "norte");
});

test("a cápsula percorre a rota entre quadra e arquibancadas", () => {
  const cap = fisica.criarCapsula();
  const rota = ROTA.map((p) => predio.posicionamento.paraMundo(p));
  cap.teleportar(rota[0].x, rota[0].y + 0.05, rota[0].z);
  rota.forEach((p, i) => {
    assert.ok(andar(cap, p), `parou antes do ponto ${i} ${ROTA[i]} em ${JSON.stringify(predio.posicionamento.paraLocal(cap.posicao))}`);
    assert.ok(Math.abs(cap.posicao.y - p.y) < 0.2, `altura no ponto ${i}: ${cap.posicao.y - p.y}`);
  });
  cap.liberar();
});

test("conexões nas entradas, com portas que abrem", () => {
  assert.equal(predio.conexoes.length, ENTRADAS.length);
  for (const c of predio.conexoes) {
    assert.equal(predio.conexao(c.id), c);
    assert.equal(c.porta.aberta, false);
    const f = { x: Math.sin(c.rumo), y: 0, z: Math.cos(c.rumo) };
    const de = { x: c.posicao.x - f.x * 1.5, y: c.posicao.y + 1.2, z: c.posicao.z - f.z * 1.5 };
    assert.ok(predio.interior.contem(de), c.id);
    assert.ok(fisica.lancarRaio(de, f, 3), `${c.id} fechada bloqueia`);
    c.porta.abrir(true);
    assert.equal(fisica.lancarRaio(de, f, 3), null, `${c.id} aberta libera`);
    c.porta.fechar();
    for (let i = 0; i < 20; i += 1) predio.atualizar(0.1, { foco: de });
    assert.equal(c.porta.abertura, 0);
  }
});

test("guarda-corpos não aceitam escalada", () => {
  for (const g of GRADES) assert.equal(predio.permiteBorda(predio.posicionamento.paraMundo([g.a[0], g.a[1] + g.altura, g.a[2]])), false);
});
