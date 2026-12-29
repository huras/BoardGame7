import test from "node:test";
import assert from "node:assert/strict";
import { LIGACOES, salaPorId } from "../layout-caverna.js";
import { criarCheckpointCaverna } from "./checkpoint-caverna.js";
import { criarPontosRetorno } from "./pontos-retorno.js";
import { criarRastreadorSalas } from "./rastreador-salas.js";

const ESTACAO = { posicao: { x: 16, y: 0, z: 40 }, rumo: 0, sala: "galeria" };

function montar({ arenaEmCombate = null } = {}) {
  const rastreador = criarRastreadorSalas(LIGACOES);
  const pontos = criarPontosRetorno(salaPorId);
  const reiniciadas = [];
  const defesa = {
    arenaEmCombate: () => arenaEmCombate,
    reiniciarArena: (id) => reiniciadas.push(id),
  };
  const checkpoint = criarCheckpointCaverna({
    rastreador,
    pontos,
    ligacoes: LIGACOES,
    salaPorId,
    entradaSegura: (l, sala) => ({ ...pontos.entrada(l, sala), sala }),
    defesa,
    estacao: () => ESTACAO,
  });
  return { rastreador, pontos, checkpoint, reiniciadas, defesa };
}

const ligacao = (id) => LIGACOES.find((l) => l.id === id);
const comoArray = (p) => [p.x, p.y, p.z];

test("lava: volta logo depois da porta por onde entrou na sala", () => {
  const { rastreador, pontos, checkpoint } = montar();
  checkpoint.reiniciar("tubo1b");
  rastreador.observar("lago");
  const { texto } = checkpoint.marcarQueda("perigo");
  assert.match(texto, /Lago de lava/);
  const r = checkpoint.retornar();
  const esperado = pontos.entrada(ligacao("tubo1b-lago"), "lago");
  assert.deepEqual(comoArray(r.posicao), esperado.posicao);
  assert.equal(r.rumo, esperado.rumo);
});

test("lava entrando pelo outro lado usa a outra porta", () => {
  const { rastreador, pontos, checkpoint } = montar();
  checkpoint.reiniciar("tubo2");
  rastreador.observar("lago");
  checkpoint.marcarQueda("perigo");
  assert.deepEqual(comoArray(checkpoint.retornar().posicao), pontos.entrada(ligacao("lago-tubo2"), "lago").posicao);
});

test("sem porta conhecida volta à estação ativa", () => {
  const { checkpoint } = montar();
  checkpoint.reiniciar("galeria");
  assert.match(checkpoint.marcarQueda("perigo").texto, /estação/);
  const r = checkpoint.retornar();
  assert.deepEqual(r.posicao, ESTACAO.posicao);
});

test("batalha: corredor antes da arena, e a arena só recomeça no retornar", () => {
  const { rastreador, pontos, checkpoint, reiniciadas } = montar({ arenaEmCombate: "arena1" });
  checkpoint.reiniciar("tubo2");
  rastreador.observar("arena1");
  const { texto } = checkpoint.marcarQueda("batalha");
  assert.match(texto, /Câmara de basalto/);
  assert.deepEqual(reiniciadas, []);
  const r = checkpoint.retornar();
  assert.deepEqual(reiniciadas, ["arena1"]);
  assert.deepEqual(comoArray(r.posicao), pontos.corredor(ligacao("tubo2-arena1"), "arena1").posicao);
  assert.equal(rastreador.salaAtual, "tubo2");
});

test("batalha entrando pela porta de trás volta ao corredor de trás", () => {
  const { rastreador, pontos, checkpoint } = montar({ arenaEmCombate: "arena1" });
  checkpoint.reiniciar("tubo3");
  rastreador.observar("arena1");
  checkpoint.marcarQueda("batalha");
  assert.deepEqual(comoArray(checkpoint.retornar().posicao), pontos.corredor(ligacao("arena1-tubo3"), "arena1").posicao);
});

test("batalha sem arena em combate cai na regra da sala", () => {
  const { rastreador, pontos, checkpoint, reiniciadas } = montar();
  checkpoint.reiniciar("tubo1b");
  rastreador.observar("lago");
  checkpoint.marcarQueda("batalha");
  assert.deepEqual(comoArray(checkpoint.retornar().posicao), pontos.entrada(ligacao("tubo1b-lago"), "lago").posicao);
  assert.deepEqual(reiniciadas, []);
});

test("o destino fica congelado na queda, mesmo que ela mude de sala antes de renascer", () => {
  const { rastreador, pontos, checkpoint } = montar();
  checkpoint.reiniciar("tubo1b");
  rastreador.observar("lago");
  checkpoint.marcarQueda("perigo");
  rastreador.observar("tubo2");
  assert.deepEqual(comoArray(checkpoint.retornar().posicao), pontos.entrada(ligacao("tubo1b-lago"), "lago").posicao);
  assert.equal(checkpoint.pendente, null);
});
