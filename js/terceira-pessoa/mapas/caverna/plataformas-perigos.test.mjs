import test from "node:test";
import assert from "node:assert/strict";
import { CONFIG_DESABA, criarMaquinaDesaba, fracaoTrilho, posicaoTrilho } from "./plataformas-caverna.js";
import { CONFIG_PERIGOS, criarPerigos, estadoGeiser } from "./perigos-caverna.js";
import { CHECKPOINTS, GEISERES, PLATAFORMAS, SALAS } from "./layout-caverna.js";

const DT = 1 / 60;
const perto = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

test("trilho para nas pontas, vai e volta suave e é contínuo", () => {
  const p = { de: [0, 1, 0], ate: [10, 1, 0], periodo: 8, pausa: 1 };
  assert.equal(fracaoTrilho(p, 0.5), 0);
  assert.equal(fracaoTrilho(p, 4.5), 1);
  assert.ok(perto(fracaoTrilho(p, 2.5), 0.5));
  assert.ok(perto(fracaoTrilho(p, 6.5), 0.5));
  assert.ok(perto(fracaoTrilho(p, 8.5), 0));
  let anterior = fracaoTrilho(p, 0);
  for (let t = DT; t < 16; t += DT) {
    const f = fracaoTrilho(p, t);
    assert.ok(Math.abs(f - anterior) < 0.02, `salto em t=${t.toFixed(2)}`);
    anterior = f;
  }
  const saida = posicaoTrilho(p, 2.5);
  assert.deepEqual(saida.map((v) => Math.round(v * 1000) / 1000), [5, 1, 0]);
});

test("plataformas móveis do mapa têm período maior que as pausas", () => {
  for (const p of PLATAFORMAS) {
    if (p.tipo === "desaba") continue;
    assert.ok(p.periodo / 2 - (p.pausa ?? 0) > 1, p.id);
  }
});

test("desaba: firme até pisar, treme, cai, some e volta", () => {
  const d = criarMaquinaDesaba();
  for (let t = 0; t < 2; t += DT) d.atualizar(DT, false);
  assert.equal(d.estado, "firme");
  assert.equal(d.atualizar(DT, true), "tremendo");
  assert.equal(d.solida, true);
  assert.ok(d.tremor > 0);
  const eventos = [];
  const total = CONFIG_DESABA.tremer + CONFIG_DESABA.cair + CONFIG_DESABA.sumida + CONFIG_DESABA.voltar + 0.2;
  for (let t = 0; t < total; t += DT) {
    const ev = d.atualizar(DT, false);
    if (ev) eventos.push(ev);
    if (d.estado === "sumida") {
      assert.equal(d.solida, false);
      assert.equal(d.queda, -CONFIG_DESABA.descida);
    }
  }
  assert.deepEqual(eventos, ["caindo", "sumida", "voltando", "firme"]);
  assert.equal(d.queda, 0);
});

test("gêiser: repouso, aviso e erupção com jato subindo e descendo", () => {
  const g = { periodo: 6, fase: 0, altura: 10 };
  assert.equal(estadoGeiser(g, 1).fase, "repouso");
  assert.equal(estadoGeiser(g, 6 - CONFIG_PERIGOS.erupcao - 0.5).fase, "aviso");
  const e = estadoGeiser(g, 6 - CONFIG_PERIGOS.erupcao / 2);
  assert.equal(e.fase, "erupcao");
  assert.ok(perto(e.altura, 10));
  assert.ok(estadoGeiser(g, 6 - CONFIG_PERIGOS.erupcao + 0.05).altura < 10);
  assert.ok(estadoGeiser(g, 6 - 0.05).altura < 2);
});

test("todo gêiser do mapa tem repouso", () => {
  for (const g of GEISERES) assert.ok(g.periodo > CONFIG_PERIGOS.aviso + CONFIG_PERIGOS.erupcao + 1, g.id);
});

test("perigos: lava machuca, margem segura acima dela, jato só em erupção", () => {
  const perigos = criarPerigos({ salas: SALAS, geiseres: GEISERES, checkpoints: CHECKPOINTS });
  const lago = SALAS.find((s) => s.id === "lago");
  assert.equal(perigos.perigo({ x: 45, y: lago.lava - 0.2, z: 0 })?.motivo, "lava");
  assert.equal(perigos.perigo({ x: 45, y: lago.lava + 0.5, z: 0 }), null);
  assert.equal(perigos.perigo({ x: 0, y: 0, z: 0 }), null);
  assert.equal(perigos.perigo({ x: 0, y: -30, z: 0 })?.motivo, "queda");

  const g = GEISERES.find((q) => q.id === "rioG1");
  const rio = SALAS.find((s) => s.id === "rio");
  const acima = { x: g.x, y: rio.lava + 3, z: g.z };
  let viuJato = false;
  let viuCalmo = false;
  for (let t = 0; t < g.periodo + 0.5; t += DT) {
    perigos.atualizar(DT);
    const r = perigos.perigo(acima);
    if (r?.motivo === "geiser") viuJato = true;
    if (!r) viuCalmo = true;
  }
  assert.ok(viuJato && viuCalmo);
});

test("estações: a primeira nasce ativa e chegar perto troca", () => {
  const perigos = criarPerigos({ salas: SALAS, geiseres: GEISERES, checkpoints: CHECKPOINTS });
  assert.equal(perigos.checkpoint.id, "pouso");
  const alvo = CHECKPOINTS.find((c) => c.id === "tubo4");
  assert.equal(perigos.tocarEstacao({ x: alvo.estacao[0] + 5, y: alvo.estacao[1], z: alvo.estacao[2] }), null);
  assert.equal(perigos.tocarEstacao({ x: alvo.estacao[0] + 1, y: alvo.estacao[1], z: alvo.estacao[2] })?.id, "tubo4");
  assert.equal(perigos.checkpoint.id, "tubo4");
  assert.equal(perigos.tocarEstacao({ x: alvo.estacao[0], y: alvo.estacao[1], z: alvo.estacao[2] }), null);
  assert.ok(perigos.ativados.has("pouso") && perigos.ativados.has("tubo4"));
});

test("estações e pontos de renascer ficam fora da lava", () => {
  const perigos = criarPerigos({ salas: SALAS, geiseres: [], checkpoints: CHECKPOINTS });
  for (const c of CHECKPOINTS) {
    const [x, y, z] = c.renascer;
    assert.equal(perigos.perigo({ x, y, z }), null, c.id);
  }
});
