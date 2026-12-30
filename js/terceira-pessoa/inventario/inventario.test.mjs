import assert from "node:assert/strict";
import test from "node:test";
import { existsSync } from "node:fs";
import { criarInventario } from "./inventario.js";
import { ENCAIXES, ITENS } from "./itens.js";

test("desequipar guarda na mochila e equipar devolve ao corpo", () => {
  const vestidas = { "armadura-bronze": true, "calca-branca": true };
  const pecas = Object.fromEntries(Object.keys(vestidas).map((id) => [id, (v) => (vestidas[id] = v)]));
  const inv = criarInventario(pecas);
  assert.equal(inv.equipados.torso, "armadura-bronze");
  assert.equal(inv.equipados.pernas, "calca-branca");

  assert.ok(inv.desequipar("torso", 5));
  assert.equal(inv.equipados.torso, null);
  assert.equal(inv.mochila[5], "armadura-bronze");
  assert.equal(vestidas["armadura-bronze"], false);
  assert.equal(vestidas["calca-branca"], true);

  assert.ok(inv.mover(5, 2));
  assert.ok(inv.equipar(2));
  assert.equal(inv.equipados.torso, "armadura-bronze");
  assert.equal(inv.mochila[2], null);
  assert.equal(vestidas["armadura-bronze"], true);
});

test("todo item tem um encaixe e um ícone", () => {
  for (const [id, item] of Object.entries(ITENS)) {
    assert.ok(ENCAIXES[item.encaixe], id);
    assert.ok(item.emoji, id);
    if (item.imagem) assert.ok(existsSync(new URL(`../../../${item.imagem}`, import.meta.url)), item.imagem);
  }
});

test("encaixes extras só aparecem para quem tem item neles", () => {
  assert.equal(criarInventario({ "armadura-bronze": () => {} }).encaixes.has("orelhas"), false);
  const inv = criarInventario({ "brincos-osso": () => {} });
  assert.ok(inv.encaixes.has("orelhas"));
  assert.ok(inv.desequipar("orelhas"));
  assert.ok(inv.encaixes.has("orelhas"));
});

test("corpo sem peças tem inventário vazio", () => {
  const inv = criarInventario();
  assert.ok(inv.vazio);
  assert.equal(inv.desequipar("torso"), false);
  assert.equal(inv.equipar(0), false);
});

test("espada e escudo nascem na mochila e ocupam encaixes distintos", () => {
  const vestidas = { "espada-aco": false, "escudo-aco": false };
  const pecas = Object.fromEntries(Object.keys(vestidas).map((id) => [id, (v) => (vestidas[id] = v)]));
  const inv = criarInventario(pecas, { naMochila: ["espada-aco", "escudo-aco"] });
  assert.equal(inv.equipados.arma, null);
  assert.equal(inv.equipados.escudo, null);
  assert.equal(inv.mochila[0], "espada-aco");
  assert.equal(inv.mochila[1], "escudo-aco");
  assert.equal(vestidas["espada-aco"], false);
  assert.equal(vestidas["escudo-aco"], false);
  assert.ok(inv.equipar(0));
  assert.ok(inv.equipar(1));
  assert.equal(inv.equipados.arma, "espada-aco");
  assert.equal(inv.equipados.escudo, "escudo-aco");
  assert.equal(vestidas["espada-aco"], true);
  assert.equal(vestidas["escudo-aco"], true);
  assert.ok(inv.desequipar("arma"));
  assert.equal(inv.equipados.arma, null);
  assert.equal(inv.equipados.escudo, "escudo-aco");
});

test("a espada de aço troca a arma já vestida", () => {
  const pecas = { "espada-osso": () => {}, "espada-aco": () => {}, "escudo-aco": () => {} };
  const inv = criarInventario(pecas, { naMochila: ["espada-aco", "escudo-aco"] });
  assert.equal(inv.equipados.arma, "espada-osso");
  const lugar = inv.mochila.indexOf("espada-aco");
  assert.ok(lugar >= 0);
  assert.ok(inv.equipar(lugar));
  assert.equal(inv.equipados.arma, "espada-aco");
  assert.ok(inv.mochila.includes("espada-osso"));
});
