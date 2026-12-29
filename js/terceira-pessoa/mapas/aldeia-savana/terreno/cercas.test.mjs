import assert from "node:assert/strict";
import test from "node:test";
import { CERCAS, distanciaDasCercas } from "../layout/layout-aldeia.js";
import { ALTURAS_TRILHOS, geometriaTrilhos, postesDaCerca } from "./cercas.js";

test("os trilhos das cercas ligam um poste ao seguinte", () => {
  for (const cerca of CERCAS) {
    const postes = postesDaCerca(cerca);
    const geo = geometriaTrilhos(postes);
    const pos = geo.attributes.position;
    const porPeca = pos.count / ((postes.length - 1) * ALTURAS_TRILHOS.length);
    for (let k = 0; k < pos.count; k += porPeca) {
      const peca = k / porPeca;
      const i = Math.floor(peca / ALTURAS_TRILHOS.length);
      const h = ALTURAS_TRILHOS[peca % ALTURAS_TRILHOS.length];
      const c = [0, 0, 0];
      for (let v = k; v < k + porPeca; v += 1) {
        const p = [pos.getX(v), pos.getY(v), pos.getZ(v)];
        assert.ok(distanciaDasCercas(p[0], p[2]) < 0.05, "trilho fora da linha da cerca");
        const perto = Math.min(...[postes[i], postes[i + 1]].map((b) => Math.hypot(p[0] - b.x, p[1] - (b.y + h), p[2] - b.z)));
        assert.ok(perto < 0.06, "ponta do trilho solta do poste");
        for (let q = 0; q < 3; q += 1) c[q] += p[q] / porPeca;
      }
      assert.ok(Math.abs(c[0] - (postes[i].x + postes[i + 1].x) / 2) < 0.01);
      assert.ok(Math.abs(c[2] - (postes[i].z + postes[i + 1].z) / 2) < 0.01);
    }
    geo.dispose();
  }
});
