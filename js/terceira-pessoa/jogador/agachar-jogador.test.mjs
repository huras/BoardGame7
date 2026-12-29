import assert from "node:assert/strict";
import { test } from "node:test";
import { passoAgachar } from "./agachar-jogador.js";

function entrada(extra = {}) {
  return { alternar: false, correr: false, movendo: false, pular: false, apoiado: true, cabe: () => true, ...extra };
}

test("a tecla alterna agachar e levantar", () => {
  const s = { pedido: false, agachado: false, travado: false };
  passoAgachar(s, entrada({ alternar: true }));
  assert.equal(s.agachado, true);
  passoAgachar(s, entrada());
  assert.equal(s.agachado, true);
  passoAgachar(s, entrada({ alternar: true }));
  assert.equal(s.agachado, false);
});

test("sob um teto baixo não levanta e fica travada até sair dele", () => {
  const s = { pedido: false, agachado: false, travado: false };
  passoAgachar(s, entrada({ alternar: true }));
  passoAgachar(s, entrada({ alternar: true, cabe: () => false }));
  assert.equal(s.agachado, true);
  assert.equal(s.travado, true);
  passoAgachar(s, entrada({ cabe: () => false }));
  assert.equal(s.agachado, true);
  passoAgachar(s, entrada({ cabe: () => true }));
  assert.equal(s.agachado, false);
  assert.equal(s.travado, false);
});

test("correr andando levanta; correr parada não", () => {
  const s = { pedido: true, agachado: true, travado: false };
  passoAgachar(s, entrada({ correr: true }));
  assert.equal(s.agachado, true);
  passoAgachar(s, entrada({ correr: true, movendo: true }));
  assert.equal(s.agachado, false);
});

test("pular agachada só levanta (o pulo é engolido)", () => {
  const s = { pedido: true, agachado: true, travado: false };
  const r = passoAgachar(s, entrada({ pular: true }));
  assert.equal(r.pularConsumido, true);
  assert.equal(s.agachado, false);
  const r2 = passoAgachar(s, entrada({ pular: true }));
  assert.equal(r2.pularConsumido, false);
});

test("perder o apoio por um quadro não levanta (emenda de piso)", () => {
  const s = { pedido: true, agachado: true, travado: false };
  passoAgachar(s, entrada({ apoiado: false }));
  assert.equal(s.agachado, true);
  passoAgachar(s, entrada());
  assert.equal(s.agachado, true);
});

test("no ar o pedido de agachar espera o chão", () => {
  const s = { pedido: false, agachado: false, travado: false };
  passoAgachar(s, entrada({ alternar: true, apoiado: false }));
  assert.equal(s.agachado, false);
  passoAgachar(s, entrada());
  assert.equal(s.agachado, true);
});

test("a consulta de teto só roda quando vai levantar", () => {
  const s = { pedido: false, agachado: false, travado: false };
  let consultas = 0;
  const cabe = () => {
    consultas += 1;
    return true;
  };
  passoAgachar(s, entrada({ cabe }));
  passoAgachar(s, entrada({ alternar: true, cabe }));
  passoAgachar(s, entrada({ cabe }));
  assert.equal(consultas, 0);
  passoAgachar(s, entrada({ alternar: true, cabe }));
  assert.equal(consultas, 1);
});
