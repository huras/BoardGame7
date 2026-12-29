import assert from "node:assert/strict";
import test from "node:test";
import { criarEstadoMenu } from "./estado-menu.js";
import { TELAS_PADRAO, proximoAjuste, textoAjuste } from "./itens-menu.js";
import { CHAVE_OPCOES, OPCOES_PADRAO, criarOpcoes, normalizarOpcoes } from "./opcoes.js";
import { criarRepetidor } from "./repetidor.js";

function armazenamentoFalso(inicial = {}) {
  const dados = new Map(Object.entries(inicial));
  return { getItem: (k) => dados.get(k) ?? null, setItem: (k, v) => dados.set(k, v), dados };
}

test("navegação dá a volta na lista", () => {
  const e = criarEstadoMenu(TELAS_PADRAO);
  assert.equal(e.item.id, "comecar");
  e.comando("cima");
  assert.equal(e.item.id, "sair");
  e.comando("baixo");
  assert.equal(e.item.id, "comecar");
});

test("subtelas empilham e voltam à seleção anterior", () => {
  const e = criarEstadoMenu(TELAS_PADRAO);
  e.selecionar(1);
  assert.equal(e.comando("confirmar").tela, "configuracoes");
  assert.equal(e.comando("direita").tipo, "ajuste");
  assert.equal(e.comando("voltar").tela, "principal");
  assert.equal(e.item.id, "configuracoes");
  assert.equal(e.comando("voltar"), null);
});

test("sair pede confirmação e começa em cancelar", () => {
  const e = criarEstadoMenu(TELAS_PADRAO);
  e.selecionar(3);
  e.comando("confirmar");
  assert.equal(e.item.id, "nao");
  e.comando("cima");
  assert.equal(e.comando("confirmar").acao, "sair");
  assert.equal(e.comando("baixo"), null);
});

test("menu oculto volta com qualquer comando sem ativar o item", () => {
  const e = criarEstadoMenu(TELAS_PADRAO);
  e.selecionar(2);
  assert.equal(e.comando("confirmar").tipo, "oculto");
  assert.equal(e.comando("confirmar").tipo, "visivel");
  assert.equal(e.modo, "ativo");
  assert.equal(e.item.id, "ocultar");
});

test("ajustes respeitam limites e dão a volta quando pedido", () => {
  const volume = TELAS_PADRAO.configuracoes.itens.find((i) => i.id === "volume").ajuste;
  assert.equal(proximoAjuste(volume, 1, 1), 1);
  assert.equal(proximoAjuste(volume, 1, 1, true), 0);
  assert.equal(textoAjuste(volume, 0.7), "70%");
});

test("opções persistem e ignoram dados inválidos", () => {
  const a = armazenamentoFalso({ [CHAVE_OPCOES]: "{quebrado" });
  const o = criarOpcoes(a);
  assert.deepEqual(o.valores, OPCOES_PADRAO);
  const mudancas = [];
  o.ouvir((_, k) => mudancas.push(k));
  o.definir("qualidade", "baixa");
  o.definir("qualidade", "baixa");
  o.definir("volume", 0.3);
  assert.deepEqual(mudancas, ["qualidade", "volume"]);
  assert.equal(criarOpcoes(a).valores.qualidade, "baixa");
  assert.equal(normalizarOpcoes({ qualidade: "ultra", volume: 9 }).volume, 1);
  assert.equal(normalizarOpcoes({ qualidade: "ultra" }).qualidade, "alta");
  assert.deepEqual(criarOpcoes(null).valores, OPCOES_PADRAO);
});

test("repetidor dispara na hora e repete depois do atraso", () => {
  const r = criarRepetidor({ atraso: 0.4, intervalo: 0.1 });
  assert.equal(r.atualizar("baixo", 0.016), "baixo");
  assert.equal(r.atualizar("baixo", 0.3), null);
  assert.equal(r.atualizar("baixo", 0.15), "baixo");
  assert.equal(r.atualizar("baixo", 0.05), null);
  assert.equal(r.atualizar("baixo", 0.06), "baixo");
  assert.equal(r.atualizar(null, 0.016), null);
  assert.equal(r.atualizar("baixo", 0.016), "baixo");
});
