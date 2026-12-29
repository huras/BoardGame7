import test from "node:test";
import assert from "node:assert/strict";
import { criarCircuito, girarMascara, formaDaPeca, montar, passosSolucao, NIVEIS_HACK, N, L, S, O } from "./circuito.js";

/** Gerador determinístico (mulberry32) para os testes repetirem. */
function semente(s) {
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function aplicarSolucao(circuito) {
  for (const c of circuito.celulas) c.giro = c.solucao;
}

test("girarMascara roda no sentido horário e volta em 4 giros", () => {
  assert.equal(girarMascara(N), L);
  assert.equal(girarMascara(N | L, 1), L | S);
  assert.equal(girarMascara(O, 1), N);
  assert.equal(girarMascara(N | S, 2), N | S);
  assert.equal(girarMascara(N | L | S, 4), N | L | S);
  assert.equal(girarMascara(N, -1), O);
});

test("formaDaPeca reconhece as peças em qualquer giro", () => {
  assert.equal(formaDaPeca(L | O), "reta");
  assert.equal(formaDaPeca(S | O), "curva");
  assert.equal(formaDaPeca(O), "ponta");
  assert.equal(formaDaPeca(N | S | O), "te");
  assert.equal(formaDaPeca(15), "cruz");
});

test("todo circuito gerado começa quebrado e tem solução, nos três níveis", () => {
  for (const nivel of [1, 2, 3]) {
    for (let s = 1; s <= 60; s += 1) {
      const c = criarCircuito(nivel, semente(s * 97 + nivel));
      assert.equal(c.lado, NIVEIS_HACK[nivel].lado);
      assert.equal(c.linhasSaida.length, NIVEIS_HACK[nivel].saidas);
      assert.equal(c.resolvido, false, `nível ${nivel} semente ${s} já nasceu resolvido`);
      aplicarSolucao(c);
      assert.equal(c.resolvido, true, `nível ${nivel} semente ${s} sem solução`);
    }
  }
});

test("passosSolucao resolve girando só o caminho, da entrada para as saídas", () => {
  for (const nivel of [1, 2, 3]) {
    for (let s = 1; s <= 60; s += 1) {
      const c = criarCircuito(nivel, semente(s * 31 + nivel));
      const passos = passosSolucao(c);
      assert.ok(passos.length > 0);
      for (const p of passos) {
        const k = p.j * c.lado + p.i;
        assert.ok(c.celulas[k].caminho && !c.celulas[k].fixa);
        assert.ok(c.girar(p.i, p.j, p.sentido).girou);
      }
      assert.equal(c.resolvido, true, `nível ${nivel} semente ${s} não resolveu`);
      assert.ok(passos.length <= c.celulas.filter((x) => x.caminho).length * 2);
    }
  }
});

test("firewalls não giram e já ficam no giro da solução", () => {
  const c = criarCircuito(3, semente(42));
  const fixas = c.celulas.filter((x) => x.fixa);
  assert.equal(fixas.length, NIVEIS_HACK[3].firewalls);
  for (const f of fixas) assert.equal(f.giro, f.solucao);
  const k = c.celulas.indexOf(fixas[0]);
  const resposta = c.girar(k % c.lado, Math.floor(k / c.lado));
  assert.deepEqual(resposta, { girou: false, firewall: true });
});

test("energia só passa quando as ligações casam dos dois lados", () => {
  // Linha única 2×2: entrada em (0,0), saída em (1,0).
  const reta = { forma: "reta", base: N | S, solucao: 1, fixa: false, caminho: true };
  const celulas = [
    { ...reta, giro: 1 },
    { ...reta, giro: 0 },
    { forma: "ponta", base: N, giro: 0, solucao: 0, fixa: false, caminho: false },
    { forma: "ponta", base: N, giro: 0, solucao: 0, fixa: false, caminho: false },
  ];
  const c = montar(2, celulas, 0, [0], NIVEIS_HACK[1]);
  assert.equal(c.resolvido, false);
  assert.deepEqual(c.saidasAcesas(), [false]);
  c.girar(1, 0);
  assert.equal(c.resolvido, true);
  c.girar(1, 0, -1);
  assert.equal(c.resolvido, false);
});

test("nível 3 exige as duas saídas acesas", () => {
  const c = criarCircuito(3, semente(7));
  aplicarSolucao(c);
  assert.deepEqual(c.saidasAcesas(), [true, true]);
  // Quebra a célula de uma das saídas: o circuito deixa de estar resolvido.
  const j = c.linhasSaida[1];
  const k = j * c.lado + c.lado - 1;
  if (!c.celulas[k].fixa && c.celulas[k].forma !== "cruz") {
    c.girar(c.lado - 1, j);
    assert.equal(c.resolvido, false);
  }
});
