import assert from "node:assert/strict";
import test from "node:test";
import { CHECKPOINTS, CHEGADA, PLATAFORMAS, PONTO_INICIAL, SECOES, TRILHA, centroDe } from "../layout/layout-fuga.js";
import { criarMaquinaDesaba, posicaoTrilho } from "../../caverna/plataformas-caverna.js";
import { criarPlantaFuga } from "./minimapa.js";
import { DESABA_TABUAS, sobrePlataforma } from "./plataformas.js";
import { criarMedidorTrilha, criarProgressoFuga } from "./progresso.js";

const ponto = ([x, y, z]) => ({ x, y, z });

test("progresso cresce ao longo da trilha", () => {
  const m = criarMedidorTrilha();
  let anterior = -1;
  for (const t of TRILHA) {
    const r = m.medir(ponto(t.posicao));
    assert.ok(r.distancia >= anterior - 1e-6, t.id);
    anterior = r.distancia;
  }
  assert.ok(Math.abs(m.medir(ponto(CHEGADA.posicao)).fracao - 1) < 1e-6);
});

test("checkpoints avançam e nunca voltam", () => {
  let retornos = 0;
  const p = criarProgressoFuga({ aoRetornar: () => (retornos += 1) });
  p.atualizar(ponto(PONTO_INICIAL));
  assert.equal(p.checkpointAtual.id, "inicio");
  p.atualizar(ponto(CHECKPOINTS[3].posicao));
  assert.equal(p.checkpointAtual.id, CHECKPOINTS[3].id);
  p.atualizar(ponto(CHECKPOINTS[1].posicao));
  assert.equal(p.checkpointAtual.id, CHECKPOINTS[3].id);
  const d = p.checkpoint.retornar();
  assert.deepEqual([d.posicao.x, d.posicao.y, d.posicao.z], CHECKPOINTS[3].posicao);
  assert.equal(retornos, 1);
});

test("queda só abaixo da rota", () => {
  const p = criarProgressoFuga();
  for (const t of TRILHA) assert.equal(p.perigo(ponto(t.posicao)), null, t.id);
  const [x, y, z] = centroDe("a4");
  assert.ok(p.perigo({ x, y: y - 12, z }));
  assert.ok(p.perigo({ x: 0, y: 0, z: 0 }));
});

test("eventos de seção e chegada", () => {
  const p = criarProgressoFuga();
  const vistas = [];
  let chegadas = 0;
  p.pontos.ouvir("secao", (e) => vistas.push(e.secao.id));
  p.pontos.ouvir("chegada", () => (chegadas += 1));
  for (const t of TRILHA) p.atualizar(ponto(t.posicao));
  p.atualizar(ponto(CHEGADA.posicao));
  assert.deepEqual(vistas, SECOES.map((s) => s.id));
  assert.equal(chegadas, 1);
  assert.ok(p.pontos.saltos.length > 10);
});

test("guincho e tábuas que desabam", () => {
  const g = PLATAFORMAS.find((q) => q.tipo === "elevador");
  assert.deepEqual(posicaoTrilho(g, 0), g.de);
  assert.deepEqual(posicaoTrilho(g, g.periodo / 2 + 0.1), g.ate);
  const d = PLATAFORMAS.find((q) => q.tipo === "desaba");
  assert.ok(sobrePlataforma({ x: d.x, y: d.topo, z: d.z }, d.x, d.topo, d.z, d.medidas));
  assert.ok(!sobrePlataforma({ x: d.x + 3, y: d.topo, z: d.z }, d.x, d.topo, d.z, d.medidas));
  const m = criarMaquinaDesaba(DESABA_TABUAS);
  assert.equal(m.atualizar(0.016, true), "tremendo");
  for (let i = 0; i < 120; i += 1) m.atualizar(0.016, false);
  assert.equal(m.solida, false);
});

test("minimapa mostra as seções e o checkpoint ativo", () => {
  const planta = criarPlantaFuga({ checkpointAtual: () => CHECKPOINTS[2] });
  assert.equal(planta.salas.length, SECOES.length);
  assert.equal(planta.salaEm(0, 0), "telhados");
  assert.deepEqual(planta.marcos().filter((m) => m.ativo).map((m) => m.id), [CHECKPOINTS[2].id]);
});

test("pulo do mapa só troca o pulo padrão", async () => {
  const { PULO_FOGUETE, PULO_PADRAO, PULO_PRINCESA, movimentoNoMapa } = await import("../../../pulo/perfis-pulo.js");
  assert.equal(movimentoNoMapa(undefined, PULO_PRINCESA).pulo, PULO_PRINCESA);
  assert.equal(movimentoNoMapa({ pulo: PULO_PADRAO }, PULO_PRINCESA).pulo, PULO_PRINCESA);
  assert.equal(movimentoNoMapa({ pulo: PULO_FOGUETE }, PULO_PRINCESA).pulo, PULO_FOGUETE);
  assert.equal(movimentoNoMapa(undefined, undefined), undefined);
});
