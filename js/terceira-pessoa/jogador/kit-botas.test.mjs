import test from "node:test";
import assert from "node:assert/strict";
import { PULO_FOGUETE, PULO_PADRAO } from "../pulo/perfis-pulo.js";
import { DASH_FOGUETE } from "../dash/perfis-dash.js";
import { aplicarKitFoguete, temKitFoguete } from "./kit-botas.js";

test("corpo sem foguete recebe o kit e a segunda coleta não reaplica", () => {
  const corpo = { movimento: { pulo: PULO_PADRAO } };
  assert.equal(temKitFoguete(corpo), false);
  assert.equal(aplicarKitFoguete(corpo), true);
  assert.equal(corpo.movimento.pulo, PULO_FOGUETE);
  assert.equal(corpo.movimento.dash, DASH_FOGUETE);
  assert.equal(aplicarKitFoguete(corpo), false);
  assert.equal(corpo.movimento.pulo, PULO_FOGUETE);
});

test("quem já tem o foguete permanece igual", () => {
  const foguete = { movimento: { pulo: PULO_FOGUETE, dash: DASH_FOGUETE } };
  assert.equal(temKitFoguete(foguete), true);
  assert.equal(aplicarKitFoguete(foguete), false);
  assert.equal(foguete.movimento.pulo, PULO_FOGUETE);
  assert.equal(foguete.movimento.dash, DASH_FOGUETE);
});
