import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { categorias, demos } from "./catalogo.js";
import { demosMapas } from "./catalogo-mapas.js";
import { demosMenus } from "./catalogo-menus.js";
import { MENUS } from "../terceira-pessoa/menus/registro-menus.js";

const raiz = new URL("../../", import.meta.url);
const paginas = fs.readdirSync(raiz).filter((f) => f.endsWith(".html") && f !== "index.html" && f !== "demos.html");
const listadas = [...new Set(demos.map((d) => d.arquivo.split("?")[0]))];

test("o índice aponta todas as páginas do projeto", () => {
  assert.deepEqual(paginas.filter((p) => !listadas.includes(p)), []);
  assert.deepEqual(listadas.filter((p) => !paginas.includes(p)), []);
  assert.equal(new Set(demos.map((d) => d.arquivo)).size, demos.length);
});

test("todo menu 3D tem um atalho", () => {
  assert.deepEqual(demosMenus.map((d) => d.menu).sort(), Object.keys(MENUS).sort());
});

test("toda demo tem uma categoria válida", () => {
  const ids = new Set(categorias.map((c) => c.id));
  assert.deepEqual(demos.filter((d) => !ids.has(d.categoria)).map((d) => d.arquivo), []);
});

test("todo mapa da terceira pessoa tem um atalho", () => {
  // mapas.js importa áudio, então as chaves de MAPAS são lidas do texto.
  const fonte = fs.readFileSync(new URL("../terceira-pessoa/mapas.js", import.meta.url), "utf8");
  const bloco = fonte.slice(fonte.indexOf("export const MAPAS"), fonte.indexOf("export const MAPA_PADRAO"));
  const mapas = [...bloco.matchAll(/^ {2}"?([\w-]+)"?: \{/gm)].map((m) => m[1]);
  assert.ok(mapas.length > 0);
  assert.deepEqual([...new Set(demosMapas.map((d) => d.mapa))].sort(), mapas.sort());
  assert.ok(demosMapas.some((d) => d.arquivo === "terceira-pessoa.html?mapa=savana-cacada&cena=licao&corpo=brika"));
  assert.ok(demosMapas.some((d) => d.titulo === "Lição de Caça · Brika e Brekka"));
});

test("toda capa declarada existe", () => {
  const comCapa = demos.filter((d) => d.capa || d.mapa || d.menu || d.categoria === "torres");
  assert.deepEqual(comCapa.filter((d) => !d.capa || !fs.existsSync(new URL(d.capa, raiz))).map((d) => d.arquivo), []);
});
