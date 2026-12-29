import assert from "node:assert/strict";
import { test } from "node:test";
import { VIDA_JOGADOR, criarVidaJogador } from "./vida-jogador.js";

const DT = 1 / 60;

function avancar(v, segundos) {
  const eventos = { renasceu: false, escudoVoltando: false };
  for (let t = 0; t < segundos; t += DT) {
    v.limparEventos();
    const e = v.atualizar(DT);
    eventos.renasceu ||= e.renasceu;
    eventos.escudoVoltando ||= e.escudoVoltando;
  }
  return eventos;
}

test("o escudo absorve primeiro e quebra; o resto vai para a vida", () => {
  const v = criarVidaJogador();
  const r = v.receberDano(70);
  assert.equal(r.noEscudo, 50);
  assert.equal(r.naVida, 20);
  assert.equal(v.escudo, 0);
  assert.equal(v.vida, 80);
  assert.ok(v.eventos.escudoQuebrou);
});

test("escudo só volta depois da espera; a vida só depois do escudo cheio", () => {
  const v = criarVidaJogador();
  v.receberDano(90);
  avancar(v, VIDA_JOGADOR.esperaRegen - 0.2);
  assert.equal(v.escudo, 0);
  const e = avancar(v, 0.4);
  assert.ok(e.escudoVoltando);
  assert.ok(v.escudo > 0);
  assert.equal(v.vida, 60);
  avancar(v, VIDA_JOGADOR.escudo / VIDA_JOGADOR.regenEscudo + 0.5);
  assert.equal(v.escudo, VIDA_JOGADOR.escudo);
  assert.ok(v.vida > 60);
});

test("dano no meio da regeneração reinicia a espera", () => {
  const v = criarVidaJogador();
  v.receberDano(40);
  avancar(v, VIDA_JOGADOR.esperaRegen + 0.1);
  const antes = v.escudo;
  v.receberDano(1);
  avancar(v, 1);
  assert.equal(v.escudo, antes - 1);
});

test("abatido: ignora dano, renasce cheio e fica invulnerável por um tempo", () => {
  const v = criarVidaJogador();
  assert.ok(v.receberDano(500).morreu);
  assert.equal(v.estado, "abatido");
  assert.equal(v.receberDano(10).aplicado, false);
  avancar(v, VIDA_JOGADOR.abatido / 2);
  assert.ok(v.progressoAbatido > 0.4 && v.progressoAbatido < 0.6);
  const e = avancar(v, VIDA_JOGADOR.abatido / 2 + 0.1);
  assert.ok(e.renasceu);
  assert.equal(v.vida, VIDA_JOGADOR.vida);
  assert.equal(v.escudo, VIDA_JOGADOR.escudo);
  assert.ok(v.invulneravel);
  assert.equal(v.receberDano(30).aplicado, false);
  avancar(v, VIDA_JOGADOR.invulneravel + 0.1);
  assert.equal(v.receberDano(30).aplicado, true);
});
