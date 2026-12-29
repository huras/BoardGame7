import assert from "node:assert/strict";
import test from "node:test";
import { criarEstadoMapa, limitesDasSalas } from "./estado-mapa.js";
import { criarVistaMapa, reguaDeEscala } from "./vista-mapa.js";

const TOTAL = { x0: -100, x1: 100, z0: -100, z1: 100 };
const novaVista = () => {
  const v = criarVistaMapa();
  v.redimensionar(1000, 600);
  v.abrir(TOTAL, TOTAL, { x: 0, z: 0 }, true);
  return v;
};
const assentar = (v) => {
  for (let i = 0; i < 200 && v.atualizar(1 / 60); i += 1);
  return v;
};

test("a vista enquadra a área e converte tela e mundo", () => {
  const v = novaVista();
  const t = v.paraTela(100, -100, { x: 0, y: 0 });
  assert.ok(t.x < 1000 && t.y > 0);
  const m = v.paraMundo(t.x, t.y, { x: 0, z: 0 });
  assert.ok(Math.abs(m.x - 100) < 1e-9 && Math.abs(m.z + 100) < 1e-9);
});

test("zoom mantém o ponto sob o cursor e respeita os limites", () => {
  const v = novaVista();
  const antes = v.paraMundo(600, 250, { x: 0, z: 0 });
  v.ampliar(2, 600, 250);
  assentar(v);
  const depois = v.paraMundo(600, 250, { x: 0, z: 0 });
  assert.ok(Math.hypot(antes.x - depois.x, antes.z - depois.z) < 1e-6);
  v.ampliar(1e6);
  assentar(v);
  assert.ok(Math.abs(v.nivel - 1) < 1e-6);
  v.ampliar(1e-9);
  assentar(v);
  assert.ok(v.nivel < 1e-6);
});

test("arrastar não sai do mapa", () => {
  const v = novaVista();
  v.arrastar(1e6, -1e6);
  assert.equal(v.atual.x, TOTAL.x0);
  assert.equal(v.atual.z, TOTAL.z1);
});

test("a régua usa valores redondos que cabem", () => {
  for (const escala of [0.3, 1, 2.7, 12, 50]) {
    const r = reguaDeEscala(escala);
    assert.ok(r.px <= 120 && r.px > 24, JSON.stringify(r));
  }
});

test("estado do mapa explora salas e solta o ponto ao chegar", () => {
  const salas = [{ id: "a", nome: "A", x: [0, 10], z: [0, 10] }, { id: "b", nome: "B", x: [10, 20], z: [0, 10] }];
  const planta = {
    salas,
    portas: [{ id: "p", a: "a", b: "b", eixo: "x", plano: 10, faixa: [0, 10] }],
    salaEm: (x) => (x < 10 ? "a" : "b"),
  };
  const e = criarEstadoMapa();
  e.definirPlanta(planta, "Teste");
  assert.deepEqual(e.limites, limitesDasSalas(salas));
  const elements = new Float32Array(16);
  elements[10] = 1;
  const quadro = {
    camera: { matrixWorld: { elements } },
    posicao: { x: 5, y: 0, z: 5 },
    rumo: 0,
    inimigas: [{ vivo: true, capsula: { posicao: { x: 15, z: 5 } } }, { vivo: true, capsula: { posicao: { x: 2, z: 2 } } }],
    ativo: true,
  };
  assert.equal(e.atualizar(0.1, quadro), true);
  assert.ok(e.exploracao.reveladas.has("b"));
  assert.equal(e.inimigas.total, 1);
  e.marcar(15, 5);
  e.atualizar(0.1, quadro);
  assert.ok(e.alfinete);
  quadro.posicao.x = 14;
  assert.equal(e.atualizar(0.1, quadro), true);
  assert.equal(e.salaAtual, "b");
  assert.equal(e.alfinete, null);
});
