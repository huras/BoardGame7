import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { CABANAS } from "../layout/layout-aldeia.js";
import { telhado } from "./cabana.js";

test("o teto da cabana tem uma única face vista de dentro", () => {
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const raio = new THREE.Raycaster();
  const cima = new THREE.Vector3(0, 1, 0);
  for (const { planta: p } of CABANAS) {
    for (const simples of [false, true]) {
      const g = telhado(p, mat, mat, simples);
      g.updateMatrixWorld(true);
      const forro = g.getObjectByName("forro-telhado");
      const cascas = g.children.filter((o) => o.name.endsWith("-telhado"));
      for (let i = 0; i < 12; i += 1) {
        const a = i * 0.53;
        const r = p.raio * (0.1 + (i / 12) * 0.85);
        raio.set(new THREE.Vector3(Math.sin(a) * r, 1, Math.cos(a) * r), cima);
        const toques = raio.intersectObjects(cascas);
        assert.equal(toques[0].object, forro);
        for (const t of toques) {
          if (t.object !== forro) assert.ok(t.distance - toques[0].distance > 0.03, "face colada no forro");
        }
        const cone = toques.find((t) => t.object.name === "cone-telhado");
        const capa = toques.find((t) => t.object.name === "capa-telhado");
        if (capa) assert.ok(capa.distance - cone.distance > 0.02, "capa cruzando o cone");
      }
      g.traverse((o) => o.geometry?.dispose());
    }
  }
});
