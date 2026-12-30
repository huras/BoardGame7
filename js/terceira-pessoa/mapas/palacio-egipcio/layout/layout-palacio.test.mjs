import assert from "node:assert/strict";
import test from "node:test";
import { criarMisterio } from "../sistemas/misterio.js";
import { criarNavegacao } from "./navegacao.js";
import * as L from "./layout-palacio.js";

const cruza = (a, b) => a.x[0] < b.x[1] - 0.05 && a.x[1] > b.x[0] + 0.05 && a.z[0] < b.z[1] - 0.05 && a.z[1] > b.z[0] + 0.05;

test("salas do térreo não se sobrepõem", () => {
  const terreo = L.SALAS.filter((s) => s.id !== "terraco");
  for (let i = 0; i < terreo.length; i += 1) {
    for (let j = i + 1; j < terreo.length; j += 1) {
      assert.ok(!cruza(terreo[i], terreo[j]), `${terreo[i].id} × ${terreo[j].id}`);
    }
  }
});

test("portas encostam nas salas que ligam", () => {
  for (const p of L.PORTAS) {
    const a = L.SALAS.find((s) => s.id === p.a);
    assert.ok(a, p.id);
    const plano = p.eixo === "z" ? a.z : a.x;
    assert.ok(Math.abs(plano[0] - p.plano) < 0.05 || Math.abs(plano[1] - p.plano) < 0.05, `${p.id} fora de ${a.id}`);
    if (!p.b) continue;
    const b = L.SALAS.find((s) => s.id === p.b);
    const planoB = p.eixo === "z" ? b.z : b.x;
    assert.ok(Math.abs(planoB[0] - p.plano) < 0.05 || Math.abs(planoB[1] - p.plano) < 0.05, `${p.id} fora de ${b.id}`);
  }
});

test("móveis ficam dentro das salas", () => {
  for (const m of L.MOVEIS) {
    const s = L.SALAS.find((x) => x.id === m.sala);
    assert.ok(s, m.id);
    assert.ok(m.x > s.x[0] && m.x < s.x[1] && m.z > s.z[0] && m.z < s.z[1], m.id);
  }
});

test("rota pública alcança pátio, trono e depósitos", () => {
  const nav = criarNavegacao(0.3);
  const chega = nav.alcancaveis(L.PONTO_INICIAL);
  for (const p of L.ROTA_PUBLICA) assert.ok(chega(p), `rota ${p}`);
  assert.ok(chega([-17.0, L.PODIO, -0.4]), "pé da escada do terraço");
  assert.ok(chega(L.PONTOS.terraco.posicao), "terraço");
  assert.ok(chega([0, 0, 59.0]), "pé da escadaria da fachada");
  assert.ok(chega([0, L.PODIO, 41.0]), "patamar da entrada");
  assert.ok(chega([0, L.PODIO, 24.0]), "corredor do vestíbulo");
  assert.ok(L.SALAS.find((s) => s.id === "vestibulo").z[1] - L.SALAS.find((s) => s.id === "vestibulo").z[0] >= 20, "vestíbulo longo");
  assert.ok(L.SALAS.find((s) => s.id === "passagem").x[1] - L.SALAS.find((s) => s.id === "passagem").x[0] >= 10, "passagem longa");
  const pocoNoEixo = L.POCOS.some((p) => p.x[0] < 34.2 && p.z[0] < 8.8 && p.z[1] > 6.2);
  assert.equal(pocoNoEixo, false, "pátio de chegada do jardim livre");
  assert.equal(chega(L.PONTOS.jardim.posicao), false);
  assert.equal(chega(L.PONTOS.quarto.posicao), false);
  assert.equal(chega(L.PONTOS.tesouro.posicao), false);
});

test("mistério segue a ordem das pistas", () => {
  const m = criarMisterio();
  assert.equal(m.pegarSelo(), false);
  assert.equal(m.lerMesa(), true);
  assert.equal(m.trancaLivre("apartamentos"), false);
  assert.equal(m.pegarSelo(), true);
  assert.equal(m.trancaLivre("apartamentos"), true);
  assert.equal(m.abrirApartamentos(), true);
  assert.equal(m.lerEstela(), true);
  assert.equal(m.trancaLivre("capela"), true);
  assert.equal(m.ofertarCapela(), true);
  assert.equal(m.trancaLivre("tesouro"), true);
  assert.equal(m.entrarTesouro(), true);
  assert.equal(m.passo, m.total);
});
