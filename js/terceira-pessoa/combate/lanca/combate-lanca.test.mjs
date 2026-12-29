import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { criarLanca } from "../../../manequim-lowpoly/lanca.js";
import { DURACAO_ARREMESSO, INSTANTE_SOLTURA, pesoDoArremesso } from "./animacao-arremesso.js";
import { VOO, velocidadeDeLancamento } from "./voo-lanca.js";
import { DURACAO_ESTOCADA, ESTOCADA, INSTANTE_IMPACTO, criarCombateLanca, faseDaEstocada } from "./combate-lanca.js";

test("a estocada recua, avança e volta", () => {
  const recuo = faseDaEstocada(ESTOCADA.recuo * 0.9);
  assert.equal(recuo.fase, "recuo");
  assert.ok(recuo.recuo > 0.8 && recuo.golpe === 0);
  const avanco = faseDaEstocada(ESTOCADA.recuo + ESTOCADA.avanco / 2);
  assert.equal(avanco.fase, "avanco");
  assert.ok(avanco.golpe > 0 && avanco.golpe < 1);
  const cheia = faseDaEstocada(INSTANTE_IMPACTO);
  assert.equal(cheia.fase, "extensao");
  assert.equal(cheia.golpe, 1);
  const volta = faseDaEstocada(DURACAO_ESTOCADA - ESTOCADA.volta / 2);
  assert.equal(volta.fase, "volta");
  assert.ok(volta.golpe > 0 && volta.golpe < 1);
  assert.equal(faseDaEstocada(DURACAO_ESTOCADA).fase, "pronta");
});

function montar(opcoes = {}) {
  const grupo = new THREE.Group();
  const no = (pai, x, y, z = 0) => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    pai.add(o);
    return o;
  };
  const Hips = no(grupo, 0, 0.93);
  const Spine1 = no(Hips, 0, 0.15);
  const Spine2 = no(Spine1, 0, 0.09);
  const RightArm = no(Spine2, -0.134, 0.158);
  const RightForeArm = no(RightArm, 0, -0.208);
  const RightHand = no(RightForeArm, 0, -0.205);
  const tronco = no(Spine2, 0, -1.17);
  const lanca = { ...criarLanca(), tronco };
  grupo.add(lanca.grupo);
  const personagem = { grupo, lanca, articulacoes: { Hips, Spine1, Spine2, RightArm, RightForeArm, RightHand } };
  const impactos = [];
  const colisor = { handle: 1 };
  const parte = { atingivel: true, centro: new THREE.Vector3(0, 1.2, 1.2) };
  const campo = {
    travaveis: [{ parte, colisor }],
    parteDoColisor: () => parte,
    registrarImpacto: (a) => {
      impactos.push(a);
      return { tipo: "acerto" };
    },
  };
  const fisica = {
    lancarRaio: opcoes.lancarRaio ?? ((o, d) => ({ distancia: 0.5, ponto: o.clone().addScaledVector(d, 0.5), normal: d.clone().negate(), colisor })),
  };
  if (opcoes.alvo) parte.centro.copy(opcoes.alvo);
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 1.5, -3);
  camera.lookAt(0, 1.2, 5);
  camera.updateMatrixWorld(true);
  const sons = [];
  const efeitosMundo = {
    vfx: { impacto() {} },
    audio: { estocadaLanca: () => sons.push("estocada"), impactoLanca: () => sons.push("impacto") },
    fumaca: { total: 0 },
    definirMarcador() {},
  };
  const combate = criarCombateLanca({ fisica, camera, personagem, efeitosMundo, alvos: () => campo });
  const quadro = (atirar = false, mirar = false, detonar = false) => {
    const d = combate.decidir(1 / 60, { atirar, mirar, detonar });
    Spine1.quaternion.identity();
    Spine2.quaternion.identity();
    RightArm.quaternion.identity();
    grupo.updateMatrixWorld(true);
    combate.posAnimacao(1 / 60);
    combate.atualizar(1 / 60, { rumo: 0 });
    return { ...d };
  };
  return { combate, quadro, impactos, sons, lanca, grupo, articulacoes: personagem.articulacoes };
}

test("um clique dá uma estocada que acerta na extensão máxima", () => {
  const { combate, quadro, impactos, sons } = montar();
  quadro();
  const d = quadro(true);
  assert.ok(d.forcarMira);
  assert.ok(Math.abs(d.rumoMira) < 1e-6);
  let quadros = 0;
  while (!impactos.length && quadros < 120) {
    quadro();
    quadros += 1;
  }
  assert.equal(impactos.length, 1);
  assert.equal(combate.depuracao.fase, "extensao");
  assert.ok(quadros / 60 >= INSTANTE_IMPACTO);
  for (let i = 0; i < 90; i += 1) quadro();
  assert.equal(impactos.length, 1);
  assert.deepEqual(sons, ["estocada", "impacto"]);
  assert.equal(combate.depuracao.fase, "pronta");
  combate.liberar();
});

test("na guarda os dedos seguem o sentido do antebraço", () => {
  const { quadro, articulacoes: { RightForeArm, RightHand } } = montar();
  for (let i = 0; i < 60; i += 1) quadro(false, true);
  const antebraco = RightHand.getWorldPosition(new THREE.Vector3()).sub(RightForeArm.getWorldPosition(new THREE.Vector3())).normalize();
  const dedos = new THREE.Vector3(0, -1, 0).applyQuaternion(RightHand.getWorldQuaternion(new THREE.Quaternion()));
  assert.ok(dedos.dot(antebraco) > 0.5);
});

test("sem a lança equipada não há estocada", () => {
  const { combate, quadro, impactos, lanca } = montar();
  lanca.grupo.visible = false;
  const d = quadro(true, true);
  assert.equal(d.forcarMira, false);
  for (let i = 0; i < 90; i += 1) quadro(i % 2 === 0);
  assert.equal(impactos.length, 0);
  assert.equal(combate.depuracao.montada, "nenhuma");
});

test("a lança guardada fica nas costas", () => {
  const { combate, quadro, lanca } = montar();
  quadro();
  assert.ok(lanca.grupo.position.z > 0);
  for (let i = 0; i < 30; i += 1) combate.guardar(1 / 60);
  assert.equal(combate.depuracao.montada, "costas");
  assert.ok(lanca.grupo.position.z < -0.1);
});

/** Parede em z = 10. */
function parede(o, d, alcance) {
  if (d.z <= 1e-6 || o.z >= 10) return null;
  const distancia = (10 - o.z) / d.z;
  if (distancia > alcance) return null;
  return { distancia, ponto: o.clone().addScaledVector(d, distancia), normal: new THREE.Vector3(0, 0, -1), colisor: { handle: 1 } };
}

test("o lançamento passa pelo destino", () => {
  const origem = new THREE.Vector3(0, 1.6, 0);
  const destino = new THREE.Vector3(3, 1, 20);
  const v = velocidadeDeLancamento(origem, destino);
  const t = origem.distanceTo(destino) / VOO.velocidade;
  const p = origem.clone().addScaledVector(v, t);
  p.y -= 0.5 * VOO.gravidade * t * t;
  assert.ok(p.distanceTo(destino) < 1e-6);
  assert.equal(pesoDoArremesso(INSTANTE_SOLTURA), 1);
  assert.equal(pesoDoArremesso(DURACAO_ARREMESSO), 0);
});

test("o arremesso solta a lança, acerta e volta para a mão", () => {
  const { combate, quadro, impactos, lanca } = montar({ lancarRaio: parede, alvo: new THREE.Vector3(0, 1.2, 10) });
  quadro();
  const d = quadro(false, false, true);
  assert.ok(d.forcarMira);
  assert.equal(combate.depuracao.fase, "arremesso");
  for (let i = 0; i < Math.floor(INSTANTE_SOLTURA * 60) - 2; i += 1) quadro();
  assert.equal(combate.depuracao.montada, "mão");
  for (let i = 0; i < 4; i += 1) quadro();
  assert.equal(combate.depuracao.montada, "voando");
  for (let i = 0; i < 60 && !impactos.length; i += 1) quadro();
  assert.equal(impactos.length, 1);
  assert.ok(Math.abs(impactos[0].ponto.y - 1.2) < 0.2);
  assert.equal(combate.depuracao.montada, "cravada");
  assert.ok(lanca.grupo.position.z > 8);
  quadro(false, false, true);
  assert.equal(combate.depuracao.montada, "voltando");
  for (let i = 0; i < 120; i += 1) quadro();
  assert.equal(combate.depuracao.montada, "mão");
  assert.equal(combate.depuracao.fase, "pronta");
  assert.ok(lanca.grupo.position.z < 1);
  assert.equal(impactos.length, 1);
});

test("a lança cravada volta sozinha e guardar a recolhe", () => {
  const { combate, quadro, lanca } = montar({ lancarRaio: parede, alvo: new THREE.Vector3(0, 1.2, 10) });
  quadro(false, false, true);
  for (let i = 0; i < 60 * (VOO.espera + 3); i += 1) quadro();
  assert.equal(combate.depuracao.montada, "mão");
  quadro(false, false, true);
  for (let i = 0; i < 80; i += 1) quadro();
  assert.equal(combate.depuracao.montada, "cravada");
  for (let i = 0; i < 30; i += 1) combate.guardar(1 / 60);
  assert.equal(combate.depuracao.montada, "costas");
  assert.ok(lanca.grupo.position.z < -0.1);
  lanca.grupo.visible = false;
  quadro(false, false, true);
  assert.equal(combate.depuracao.fase, "pronta");
});