import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { CENTRO_CALOTA, superficieDaCalota } from "./cabelo.js";
import { criarMechaEnraizada } from "./cabelo-enraizado.js";
import { criarSorteio } from "./geometria.js";

test("a origem da mecha fica escondida dentro da calota", () => {
  for (const volume of [1.06, 1.16, 1.38]) {
    for (const az of [1.6, 2.4, Math.PI, -1.6]) {
      const inicio = 0.4;
      const { geo, pontos, soltaDesde } = criarMechaEnraizada({
        az, volume, inicio, largura: 0.03, espessura: 0.012, sorteio: criarSorteio(3),
        controles: [[Math.sin(az) * 0.12, 1.24, -0.14], [Math.sin(az) * 0.12, 0.9, -0.11]],
      });
      const { position, fio } = geo.attributes;
      assert.ok(position.array.every(Number.isFinite));
      assert.ok(soltaDesde > 0 && soltaDesde < pontos.length - 1);
      const limite = superficieDaCalota(az, inicio, volume).distanceTo(CENTRO_CALOTA);
      const p = new THREE.Vector3();
      let naRaiz = 0;
      for (let i = 0; i < position.count; i += 1) {
        if (fio.getY(i) !== 0) continue;
        naRaiz += 1;
        assert.ok(p.fromBufferAttribute(position, i).distanceTo(CENTRO_CALOTA) < limite, `volume ${volume}, az ${az}`);
      }
      assert.ok(naRaiz > 0);
      geo.dispose();
    }
  }
});
