import assert from "node:assert/strict";
import test from "node:test";
import { CORPOS, GRUPOS_CORPOS, corposPorGrupo } from "./corpos.js";

test("todo corpo pertence a um grupo conhecido", () => {
  for (const [id, { grupo }] of Object.entries(CORPOS)) assert.ok(GRUPOS_CORPOS[grupo], id);
});

test("o seletor agrupado mostra cada corpo uma vez, na ordem dos grupos", () => {
  const grupos = corposPorGrupo();
  assert.deepEqual(grupos.map((g) => g.id), Object.keys(GRUPOS_CORPOS));
  assert.deepEqual(grupos.flatMap((g) => g.corpos.map((c) => c.id)).sort(), Object.keys(CORPOS).sort());
  const princesas = grupos.find((g) => g.id === "princesas");
  assert.deepEqual(princesas.corpos.map((c) => c.id), ["princesa", "princesa-lilas", "princesa-egipcia"]);
});
