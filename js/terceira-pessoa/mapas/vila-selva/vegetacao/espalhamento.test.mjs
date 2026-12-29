import assert from "node:assert/strict";
import test from "node:test";
import { paraMundo } from "../cabanas/planta-cabana.js";
import { CABANAS, RIACHO, TRILHAS, distanciaDasCabanas, distanciaDasTrilhas, distanciaRiacho } from "../layout/layout-vila.js";
import { FOLGAS, espalharVegetacaoVila, naVista, podePlantar } from "./espalhamento.js";

const TIPOS = { arvores: "arvore", medias: "arvore", palmeiras: "arvore", largas: "planta", samambaias: "planta", moitas: "moita", capim: "capim" };

test("nenhuma planta nasce nas cabanas, escadas, trilhas ou no riacho", () => {
  const d = espalharVegetacaoVila();
  for (const [nome, tipo] of Object.entries(TIPOS)) {
    const f = FOLGAS[tipo];
    assert.ok(d[nome].length > 0, nome);
    for (const p of d[nome]) {
      assert.ok(distanciaDasCabanas(p.x, p.z) >= f.cabana, `${nome} na cabana`);
      assert.ok(distanciaDasTrilhas(p.x, p.z) >= f.trilha, `${nome} na trilha`);
      assert.ok(distanciaRiacho(p.x, p.z) >= RIACHO.largura + f.riacho, `${nome} no riacho`);
    }
  }
  assert.ok(d.capim.length > 3000);
  for (const a of [...d.arvores, ...d.medias, ...d.distantes]) assert.ok(!naVista(a.x, a.z));
});

test("as exclusões recusam os pontos ocupados", () => {
  for (const tipo of Object.keys(FOLGAS)) {
    for (const c of CABANAS) {
      assert.equal(podePlantar(c.x, c.z, tipo), false);
      const e = c.planta.escada;
      assert.equal(podePlantar(...paraMundo(c, e.x, e.z0 + 0.4), tipo), false);
    }
    assert.equal(podePlantar(...TRILHAS[0][1], tipo), false);
    assert.equal(podePlantar(...RIACHO.pontos[5], tipo), false);
  }
});
