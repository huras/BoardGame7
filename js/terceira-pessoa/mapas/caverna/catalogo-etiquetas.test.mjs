import test from "node:test";
import assert from "node:assert/strict";
import { montarCatalogoEtiquetas, textoEtiqueta } from "./catalogo-etiquetas.js";
import { APOIOS, CASCATAS, GEISERES, PLATAFORMAS, SALAS } from "./layout-caverna.js";

test("cada apoio, plataforma móvel e perigo tem uma etiqueta com id único", () => {
  const pecas = montarCatalogoEtiquetas();
  const ids = pecas.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);

  for (const a of APOIOS) assert.ok(ids.includes(a.id), a.id);
  for (const p of PLATAFORMAS) assert.ok(ids.includes(p.id), p.id);
  for (const g of GEISERES) assert.ok(ids.includes(g.id), g.id);
  for (const sala of SALAS) {
    if (sala.lava === undefined) continue;
    assert.ok(ids.includes(`lava:${sala.id}`), sala.id);
  }
  for (const c of CASCATAS) assert.ok(ids.includes(`cascata:${c.sala}:${c.parede}:${c.centro}`), `${c.sala} ${c.centro}`);

  const esperado = APOIOS.length + PLATAFORMAS.length + GEISERES.length + CASCATAS.length + SALAS.filter((s) => s.lava !== undefined).length;
  assert.equal(pecas.length, esperado);

  for (const p of pecas) {
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z), p.id);
    assert.ok(p.alcance > 0, p.id);
    assert.match(textoEtiqueta(p), new RegExp(`^${p.id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} · `));
  }
});
