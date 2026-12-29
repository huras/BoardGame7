import assert from "node:assert/strict";
import { test } from "node:test";
import { DIFICULDADES } from "../dificuldade-inimigos.js";
import { ESQUADRAO, criarEsquadrao } from "./esquadrao.js";
import { criarPercepcao } from "./percepcao.js";

function membro(id, x, z, { combate = true } = {}) {
  const percepcao = criarPercepcao(DIFICULDADES.normal);
  return { id, vivo: true, emCombate: combate, x, z, percepcao, esquadrao: { temFicha: false, papel: "frente", flancoNovo: false } };
}

/** Faz a percepção "ver" o jogador neste quadro. */
function ver(m, jogador) {
  m.percepcao.atualizar(0.01, {
    visao: { noCone: true, distancia: 3, fator: 1 },
    linhaLivre: true,
    alvo: jogador,
    velocidadeAlvo: 0,
  });
}

const jogador = { x: 0, y: 0, z: 0, frenteX: 0, frenteZ: 1 };

test("rádio: quem vê avisa as outras em alcance depois do atraso", () => {
  const e = criarEsquadrao(DIFICULDADES.normal);
  const a = membro(1, 0, 5);
  const b = membro(2, 10, 5, { combate: false });
  const longe = membro(3, 200, 0, { combate: false });
  ver(a, jogador);
  e.atualizar(0.1, [a, b, longe], jogador);
  assert.equal(b.percepcao.conhecida.valida, false, "ainda no atraso");
  for (let t = 0; t < ESQUADRAO.atrasoRadio; t += 0.1) {
    a.percepcao.limparEventos();
    e.atualizar(0.1, [a, b, longe], jogador);
  }
  assert.equal(b.percepcao.conhecida.valida, true);
  assert.ok(b.percepcao.suspeita);
  assert.equal(longe.percepcao.conhecida.valida, false);
});

test("fichas: no máximo N atiram e quem vê tem prioridade; revezam por tempo", () => {
  const e = criarEsquadrao(DIFICULDADES.normal);
  const membros = [membro(1, 0, 5), membro(2, 2, 6), membro(3, 4, 7), membro(4, 6, 8)];
  for (const m of membros.slice(0, 3)) ver(m, jogador);
  e.atualizar(0.1, membros, jogador);
  assert.equal(e.fichasEmUso(membros), DIFICULDADES.normal.fichas);
  assert.equal(membros[3].esquadrao.temFicha, false, "quem não vê nem sabe não ganha ficha");
  const primeiras = membros.filter((m) => m.esquadrao.temFicha).map((m) => m.id);
  for (let t = 0; t < ESQUADRAO.duracaoFicha + 0.3; t += 0.1) {
    for (const m of membros.slice(0, 3)) ver(m, jogador);
    e.atualizar(0.1, membros, jogador);
  }
  const depois = membros.filter((m) => m.esquadrao.temFicha).map((m) => m.id);
  assert.ok(depois.some((id) => !primeiras.includes(id)), `revezou: ${primeiras} → ${depois}`);
  assert.ok(e.fichasEmUso(membros) <= DIFICULDADES.normal.fichas);
});

test("papéis: com 3+ em combate, a mais fora da vista do jogador vira flanco", () => {
  const e = criarEsquadrao(DIFICULDADES.normal);
  const frente = membro(1, 0, 10);
  const lado = membro(2, 10, 0);
  const atras = membro(3, 0, -10);
  const membros = [frente, lado, atras];
  for (let t = 0; t < ESQUADRAO.flanco.intervalo + 0.2; t += 0.1) e.atualizar(0.1, membros, jogador);
  assert.equal(atras.esquadrao.papel, "flanco");
  assert.equal(e.flanqueadora, atras);
});
