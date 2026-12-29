import test from "node:test";
import assert from "node:assert/strict";
import { LIGACOES } from "../layout-caverna.js";
import { criarRastreadorSalas } from "./rastreador-salas.js";

const ligacao = (id) => LIGACOES.find((l) => l.id === id);

test("seguindo a rota, cada sala guarda a porta por onde entrou", () => {
  const r = criarRastreadorSalas(LIGACOES);
  r.reiniciar("galeria");
  for (const s of ["tubo1", "tubo1b", "lago", "tubo2", "arena1"]) r.observar(s);
  assert.equal(r.salaAtual, "arena1");
  assert.equal(r.entradaDe("lago"), ligacao("tubo1b-lago"));
  assert.equal(r.entradaDe("arena1"), ligacao("tubo2-arena1"));
  assert.equal(r.entradaDe("galeria"), null);
});

test("voltando pela porta oposta, a entrada da sala troca", () => {
  const r = criarRastreadorSalas(LIGACOES);
  r.reiniciar("tubo1b");
  r.observar("lago");
  r.observar("tubo2");
  r.observar("arena1");
  r.observar("tubo2");
  r.observar("lago");
  assert.equal(r.entradaDe("lago"), ligacao("lago-tubo2"));
  assert.equal(r.entradaDe("tubo2"), ligacao("tubo2-arena1"));
});

test("fora de sala (null) mantém o estado; salto sem porta não inventa entrada", () => {
  const r = criarRastreadorSalas(LIGACOES);
  r.reiniciar("tubo1b");
  r.observar("lago");
  r.observar(null);
  assert.equal(r.salaAtual, "lago");
  r.observar("forja");
  assert.equal(r.salaAtual, "forja");
  assert.equal(r.entradaDe("forja"), null);
  assert.equal(r.entradaDe("lago"), ligacao("tubo1b-lago"));
});

test("reiniciar esquece as entradas; posicionar troca a sala sem porta", () => {
  const r = criarRastreadorSalas(LIGACOES);
  r.reiniciar("tubo2");
  r.observar("arena1");
  r.posicionar("tubo2");
  r.observar("arena1");
  assert.equal(r.entradaDe("arena1"), ligacao("tubo2-arena1"));
  r.reiniciar("galeria");
  assert.equal(r.entradaDe("arena1"), null);
  assert.equal(r.salaAtual, "galeria");
});
