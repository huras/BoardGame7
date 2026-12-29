import assert from "node:assert/strict";
import test from "node:test";
import { CABANAS, distanciaRiacho, RIACHO } from "../layout/layout-vila.js";
import { ACESSO, alturaTelhado, caixasDaCabana, paraLocal, paraMundo } from "./planta-cabana.js";

const contem = (b, x, y, z, r = 0) =>
  Math.abs(x - b.c[0]) < b.m[0] + r && Math.abs(y - b.c[1]) < b.m[1] && Math.abs(z - b.c[2]) < b.m[2] + r;

test("os degraus da escada têm 0,2 m e chegam ao deque", () => {
  for (const { planta: p } of CABANAS) {
    const topos = caixasDaCabana(p).filter((b) => b.tipo === "escada").map((b) => b.c[1] + b.m[1]).sort((a, b) => a - b);
    let anterior = 0;
    for (const t of [...topos, p.pisoY]) {
      assert.ok(Math.abs(t - anterior - 0.2) < 1e-9);
      anterior = t;
    }
    assert.ok(ACESSO.degrau < 0.35);
  }
});

test("a porta deixa o jogador passar e o meio do cômodo fica livre", () => {
  for (const { id, planta: p } of CABANAS) {
    const caixas = caixasDaCabana(p);
    assert.ok(p.porta.largura >= 1.3 && p.porta.altura >= 2.1);
    const livre = (x, z) => {
      for (const b of caixas) {
        if (b.tipo === "piso" || b.tipo === "escada" || b.tipo === "forro") continue;
        for (const h of [0.3, 1, 1.6]) assert.ok(!contem(b, x, p.pisoY + h, z, 0.28), `${id}: ${b.tipo} em ${x}, ${z}`);
      }
    };
    for (let z = p.escada.z0 + 0.2; z >= p.casa.z - 0.6; z -= 0.1) livre(p.porta.x, z);
    for (let x = -0.6; x <= 0.6; x += 0.3) for (let z = 0.6; z <= p.casa.z - 0.5; z += 0.3) livre(x, z);
    for (let x = -0.6; x <= 0.6; x += 0.3) assert.ok(!p.moveis.some((m) => m.colide && Math.abs(m.x - x) < m.mx + 0.3 && Math.abs(m.z) < m.mz + 0.3), `${id}: centro`);
    assert.ok(p.casa.x * 2 > 5.4 && p.casa.z * 2 > 4.6);
  }
});

test("as aberturas cabem nas paredes sem se cruzar", () => {
  for (const { planta: p } of CABANAS) {
    for (const pd of p.paredes) {
      const vaos = [...pd.vaos].sort((a, b) => a.c - b.c);
      let fim = -pd.meia + 0.3;
      for (const v of vaos) {
        assert.ok(v.c - v.l / 2 > fim);
        fim = v.c + v.l / 2 + 0.3;
      }
      assert.ok(fim < pd.meia);
    }
    for (const mv of p.moveis) {
      assert.ok(Math.abs(mv.x) + mv.mx <= p.casa.x && Math.abs(mv.z) + mv.mz <= p.casa.z, mv.tipo);
    }
  }
});

test("o telhado cobre as paredes", () => {
  for (const { planta: p } of CABANAS) {
    assert.ok(alturaTelhado(p, p.casa.x, p.casa.z) > p.topoParede);
    assert.ok(Math.abs(alturaTelhado(p, 0, p.telhado.z) - p.telhado.beiralY) < 1e-9);
  }
});

function cantos(c) {
  const l = c.limites;
  return [[l.x0, l.z0], [l.x1, l.z0], [l.x1, l.z1], [l.x0, l.z1]].map(([x, z]) => paraMundo(c, x, z));
}

function cruzam(a, b) {
  for (const pol of [a, b]) {
    for (let i = 0; i < 4; i += 1) {
      const p0 = pol[i];
      const p1 = pol[(i + 1) % 4];
      const n = [-(p1[1] - p0[1]), p1[0] - p0[0]];
      const proj = (q) => q.map((v) => v[0] * n[0] + v[1] * n[1]);
      const pa = proj(a);
      const pb = proj(b);
      if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) return false;
    }
  }
  return true;
}

test("as cabanas não se sobrepõem e ficam longe do riacho", () => {
  assert.equal(CABANAS.length, 10);
  assert.equal(CABANAS.filter((c) => c.planta.porte === "grande").length, 2);
  for (let i = 0; i < CABANAS.length; i += 1) {
    const c = CABANAS[i];
    const [x, z] = paraMundo(c, 1.5, -2);
    const [lx, lz] = paraLocal(c, x, z);
    assert.ok(Math.abs(lx - 1.5) < 1e-9 && Math.abs(lz + 2) < 1e-9);
    for (const k of cantos(c)) assert.ok(distanciaRiacho(...k) > RIACHO.largura + 1, c.id);
    for (let j = i + 1; j < CABANAS.length; j += 1) {
      assert.ok(!cruzam(cantos(c), cantos(CABANAS[j])), `${c.id} cruza ${CABANAS[j].id}`);
    }
  }
});
