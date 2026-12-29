import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { equiparPropulsoresBotas } from "./propulsores-botas.js";

function corpoComColuna() {
  const spine = new THREE.Object3D();
  spine.name = "Spine";
  spine.position.set(0, 0.97, 0);
  const spine1 = new THREE.Object3D();
  spine1.name = "Spine1";
  spine1.position.set(0, 0.115, 0);
  const spine2 = new THREE.Object3D();
  spine2.name = "Spine2";
  spine2.position.set(0, 0.085, 0);
  spine.add(spine1);
  spine1.add(spine2);
  const pe = (nome) => {
    const no = new THREE.Object3D();
    no.name = nome;
    return no;
  };
  return {
    articulacoes: {
      Spine: spine,
      Spine1: spine1,
      Spine2: spine2,
      LeftFoot: pe("LeftFoot"),
      RightFoot: pe("RightFoot"),
    },
    disposaveis: [],
  };
}

test("o foguete coletado fica atrás da barriga, com o sino visível por dentro", () => {
  const personagem = corpoComColuna();
  equiparPropulsoresBotas(personagem);
  const bloco = personagem.articulacoes.Spine1.getObjectByName("bocal-costas");
  assert.ok(bloco);
  assert.equal(personagem.articulacoes.Spine2.getObjectByName("bocal-costas"), undefined);
  personagem.articulacoes.Spine.updateMatrixWorld(true);
  const mundo = new THREE.Vector3();
  bloco.getWorldPosition(mundo);
  assert.ok(mundo.y > 1.0 && mundo.y < 1.08, `altura ${mundo.y}`);
  assert.ok(mundo.z < -0.05, `recuo ${mundo.z}`);
  const sino = bloco.children.find((malha) => malha.geometry?.type === "CylinderGeometry" && malha.geometry.parameters.openEnded);
  assert.ok(sino);
  assert.equal(sino.material.side, THREE.DoubleSide);
  const fundo = bloco.children.find((malha) => malha.geometry?.type === "CircleGeometry");
  assert.ok(fundo);
  assert.equal(fundo.material.side, THREE.DoubleSide);
});
