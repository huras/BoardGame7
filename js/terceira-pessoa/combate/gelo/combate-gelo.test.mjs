import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { COM_ALVOS } from "../../fisica-personagem.js";
import { criarCombateGlacia } from "./combate-glacia.js";
import { GELO } from "./combate-gelo.js";

function montar(bloqueado = () => false) {
  const grupo = new THREE.Group();
  const articulacoes = {};
  const no = (nome, pai, x, y, z = 0) => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    pai.add(o);
    articulacoes[nome] = o;
    return o;
  };
  const Hips = no("Hips", grupo, 0, 0.93);
  const Spine = no("Spine", Hips, 0, 0.1);
  const Spine1 = no("Spine1", Spine, 0, 0.1);
  const Spine2 = no("Spine2", Spine1, 0, 0.1);
  for (const [lado, s] of [["Right", -1], ["Left", 1]]) {
    const braco = no(`${lado}Arm`, Spine2, 0.17 * s, 0.15);
    const ante = no(`${lado}ForeArm`, braco, 0, -0.27);
    no(`${lado}Hand`, ante, 0, -0.25);
  }
  const personagem = { grupo, articulacoes };
  const colisor = { handle: 1 };
  const dona = { congelada: 0 };
  const parte = { atingivel: true, centro: new THREE.Vector3(0, 1.2, 8), colisor, dona };
  const impactos = [];
  const campo = {
    travaveis: [{ parte, colisor }],
    parteDoColisor: (c) => (c === colisor ? parte : null),
    registrarTiro() {},
    registrarErro() {},
    registrarImpacto: (a) => {
      impactos.push({ ...a, ponto: a.ponto.clone() });
      dona.congelada = Math.max(dona.congelada, a.congelar ?? 0);
      return { tipo: "acerto" };
    },
  };
  const fisica = {
    lancarRaio(o, d, alcance, filtro) {
      if (filtro === COM_ALVOS) {
        const ate = parte.centro.clone().sub(o);
        const t = ate.dot(d);
        if (t > 0 && t <= alcance && ate.addScaledVector(d, -t).length() < 0.3) {
          return { distancia: t, ponto: o.clone().addScaledVector(d, t), normal: d.clone().negate(), colisor };
        }
      }
      if (d.y < -1e-6) {
        const t = -o.y / d.y;
        if (t >= 0 && t <= alcance) return { distancia: t, ponto: o.clone().addScaledVector(d, t), normal: new THREE.Vector3(0, 1, 0), colisor: { handle: 2 } };
      }
      return null;
    },
  };
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 1.5, -3);
  camera.lookAt(0, 1.2, 8);
  camera.updateMatrixWorld(true);
  const nada = () => {};
  const efeitosMundo = {
    vfx: { impacto: nada, clarao: nada, faiscas: nada, definirCarga: nada },
    audio: { estocadaLanca: nada, impactoLanca: nada },
    fumaca: { total: 0, emitir: nada },
    definirMarcador: nada,
  };
  const cena = new THREE.Scene();
  const combate = criarCombateGlacia({ cena, fisica, camera, personagem, efeitosMundo, alvos: () => campo, bloqueado });
  const quadro = (atirar = false, mirar = false) => {
    const d = { ...combate.decidir(1 / 60, { atirar, mirar, mover: { x: 0, y: 0 } }) };
    for (const o of Object.values(articulacoes)) o.quaternion.identity();
    grupo.updateMatrixWorld(true);
    combate.posAnimacao(1 / 60);
    combate.atualizar(1 / 60, { rumo: 0 });
    return d;
  };
  return { combate, quadro, impactos, dona, cena };
}

test("sem poderes Glacia luta no corpo a corpo e depois usa o gelo", () => {
  let aquecida = true;
  const { combate, quadro, impactos, cena } = montar(() => aquecida);
  assert.equal(combate.depuracao.arma, "Corpo a corpo");
  quadro(true);
  for (let i = 0; i < 60; i += 1) quadro();
  assert.equal(impactos.length, 0);
  aquecida = false;
  quadro();
  assert.equal(combate.depuracao.arma, "Poderes de gelo");
  assert.equal(cena.children.length, 1);
  combate.liberar();
  assert.equal(cena.children.length, 0);
});

test("um clique lança uma lança de gelo que acerta o alvo", () => {
  const { combate, quadro, impactos } = montar();
  quadro();
  assert.ok(quadro(true).forcarMira);
  for (let i = 0; i < 90; i += 1) quadro();
  assert.equal(impactos.length, 1);
  assert.equal(impactos[0].nivel, GELO.lanca.nivel);
  assert.ok(Math.abs(impactos[0].ponto.z - 8) < 0.6);
  combate.liberar();
});

test("segurar e soltar ergue a erupção que congela", () => {
  const { combate, quadro, impactos, dona } = montar();
  quadro();
  for (let i = 0; i < 80; i += 1) quadro(true);
  assert.equal(combate.depuracao.fase, "carregando");
  for (let i = 0; i < 90; i += 1) quadro();
  const erupcao = impactos.filter((a) => a.congelar > 0);
  assert.equal(erupcao.length, 1);
  assert.equal(dona.congelada, GELO.erupcao.congelar);
  combate.guardar(1 / 60);
  combate.liberar();
});
