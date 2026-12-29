import assert from "node:assert/strict";
import { test } from "node:test";
import { CONFIG_AUTO_MIRA, criarEstadoSelecao, escolherAlvo, pontuarCandidato } from "./selecao-auto-mira.js";

const DT = 1 / 60;
const sempre = () => true;

/** Jogador na origem, peito a 1,1 m, câmera olhando para +z. */
function contexto(comando = { x: 0, z: 0 }) {
  return { origem: { x: 0, y: 1.1, z: 0 }, frente: { x: 0, z: 1 }, comando };
}

const candidato = (chave, x, z, y = 1.1) => ({ chave, x, y, z, pontuacao: 0, visto: false });

/** Roda `quadros` seleções seguidas e devolve a chave final. */
function rodar(estado, candidatos, quadros, ctx = contexto(), visivel = sempre) {
  let alvo = null;
  for (let i = 0; i < quadros; i += 1) alvo = escolherAlvo(estado, candidatos, ctx, DT, visivel);
  return alvo?.chave ?? null;
}

test("fora do alcance, do cone ou alto demais não pontua", () => {
  const ctx = contexto();
  assert.equal(pontuarCandidato(candidato("longe", 0, CONFIG_AUTO_MIRA.alcance + 1), ctx, false), -Infinity);
  assert.equal(pontuarCandidato(candidato("atras", 0, -5), ctx, false), -Infinity);
  assert.equal(pontuarCandidato(candidato("lado", 8, 1), ctx, false), -Infinity);
  assert.equal(pontuarCandidato(candidato("alto", 0, 3, 8), ctx, false), -Infinity);
  assert.ok(pontuarCandidato(candidato("ok", 1, 6), ctx, false) > -Infinity);
});

test("o atual se mantém num cone e alcance maiores", () => {
  const ctx = contexto();
  const c = candidato("a", 6, 3);
  assert.equal(pontuarCandidato(c, ctx, false), -Infinity);
  assert.ok(pontuarCandidato(c, ctx, true) > -Infinity);
});

test("prefere o alvo perto do centro da câmera", () => {
  const estado = criarEstadoSelecao();
  const candidatos = [candidato("lado", 4, 5), candidato("centro", 0.3, 7)];
  assert.equal(rodar(estado, candidatos, 1), "centro");
});

test("o direcional puxa a escolha entre dois parecidos", () => {
  const candidatos = [candidato("esquerda", -2, 6), candidato("direita", 2, 6)];
  assert.equal(rodar(criarEstadoSelecao(), candidatos, 1, contexto({ x: 1, z: 0 })), "direita");
  assert.equal(rodar(criarEstadoSelecao(), candidatos, 1, contexto({ x: -1, z: 0 })), "esquerda");
});

test("aderência: um vizinho só um pouco melhor não rouba o alvo", () => {
  const estado = criarEstadoSelecao();
  const a = candidato("a", 1, 6);
  const b = candidato("b", 3, 6);
  assert.equal(rodar(estado, [a, b], 30), "a");
  // O vizinho passa a ficar um pouco mais central que o atual.
  a.x = 1.2;
  b.x = 0.9;
  assert.equal(rodar(estado, [a, b], 30), "a");
  // Bem mais central e perto: troca.
  b.x = 0;
  b.z = 3;
  a.x = 4;
  assert.equal(rodar(estado, [a, b], 30), "b");
});

test("tempo mínimo de troca: logo depois de adquirir, não pula para outro", () => {
  const estado = criarEstadoSelecao();
  const a = candidato("a", 3, 6);
  const b = candidato("b", 5, 5);
  assert.equal(rodar(estado, [a, b], 1), "a");
  b.x = 0;
  b.z = 2;
  assert.equal(rodar(estado, [a, b], 2), "a");
  assert.equal(rodar(estado, [a, b], Math.ceil(CONFIG_AUTO_MIRA.trocaMinima / DT) + 1), "b");
});

test("alvo que some da lista (abatido) ou sai da visada é largado na hora", () => {
  const estado = criarEstadoSelecao();
  const a = candidato("a", 0, 6);
  const b = candidato("b", 3, 6);
  assert.equal(rodar(estado, [a, b], 2), "a");
  assert.equal(rodar(estado, [b], 1), "b");

  const escondido = criarEstadoSelecao();
  assert.equal(rodar(escondido, [a, b], 2), "a");
  assert.equal(rodar(escondido, [a, b], 1, contexto(), (c) => c.chave !== "a"), "b");
});

test("sem ninguém visível não escolhe nada e respeita o limite de tentativas", () => {
  const estado = criarEstadoSelecao();
  const candidatos = [candidato("a", 0, 4), candidato("b", 1, 5), candidato("c", -1, 6), candidato("d", 2, 7)];
  let consultas = 0;
  const nunca = () => {
    consultas += 1;
    return false;
  };
  assert.equal(rodar(estado, candidatos, 1, contexto(), nunca), null);
  assert.equal(consultas, CONFIG_AUTO_MIRA.tentativas);
  assert.equal(estado.atual, null);
});
