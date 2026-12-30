import assert from "node:assert/strict";
import test from "node:test";
import { ALVOS, CELAS_ESPECIAIS, DETENTAS, FIM_CORREDOR, GUARDAS, PONTO_INICIAL, PORTAS, RETORNOS, SALA, SALAS, pontoNaArea, salaEm } from "./layout-prisao.js";
import { criarPasseioCela } from "./passeio-detenta.js";
import { ETAPAS, TEMPERATURA, criarMaquinaFuga } from "./maquina-fuga.js";

test("a fuga segue as etapas em ordem", () => {
  const fuga = criarMaquinaFuga();
  const vistas = [];
  fuga.ouvir((etapa) => vistas.push(etapa));
  assert.equal(fuga.etapa, "aquecimento");
  assert.equal(fuga.executar("quebrar"), false);
  assert.equal(fuga.aquecida, true);
  for (const e of ETAPAS.slice(0, -1)) assert.equal(fuga.executar(e.acao), true);
  assert.deepEqual(vistas, ETAPAS.slice(1).map((e) => e.id));
  assert.equal(fuga.etapa, "livre");
  assert.equal(fuga.executar(null), false);
});

test("sabotar o aquecimento esfria a cela", () => {
  const fuga = criarMaquinaFuga();
  fuga.atualizar(5);
  assert.equal(fuga.temperatura, TEMPERATURA.quente);
  fuga.executar("sabotar");
  fuga.atualizar(1);
  assert.ok(fuga.temperatura < TEMPERATURA.quente && fuga.frio > 0);
  fuga.atualizar(100);
  assert.equal(fuga.temperatura, TEMPERATURA.fria);
  assert.equal(fuga.frio, 1);
});

test("o traje só muda depois de recuperar os pertences", () => {
  const fuga = criarMaquinaFuga();
  for (const a of ["sabotar", "quebrar", "atravessar"]) fuga.executar(a);
  assert.equal(fuga.vestida, false);
  assert.equal(fuga.alarme, true);
  fuga.executar("recuperar");
  assert.equal(fuga.vestida, true);
});

test("as salas da prisão não se sobrepõem e as portas ligam salas vizinhas", () => {
  for (const a of SALAS) {
    for (const b of SALAS) {
      if (a === b) continue;
      const cruza = a.x[0] < b.x[1] && b.x[0] < a.x[1] && a.z[0] < b.z[1] && b.z[0] < a.z[1];
      assert.equal(cruza, false, `${a.id} e ${b.id}`);
    }
  }
  for (const p of PORTAS) {
    assert.equal(SALA[p.a].z[0], p.z);
    assert.equal(SALA[p.b].z[1], p.z);
    if (p.etapa) assert.ok(ETAPAS.some((e) => e.id === p.etapa));
  }
  assert.equal(CELAS_ESPECIAIS.length, 4);
  assert.equal(DETENTAS.length, 4);
  for (const d of DETENTAS) {
    assert.equal(salaEm(d.x, d.z), d.cela, d.id);
    assert.equal(pontoNaArea(d.area, d.x, d.z), true, `${d.id} começa no chão livre`);
    if (d.id === "fenda") assert.equal(d.y, 0.36, "fenda anda sobre a base do campo");
  }
});

test("cada detenta anda e para só no chão livre da própria cela", () => {
  for (const d of DETENTAS) {
    const passeio = criarPasseioCela(d.area, d, 9);
    let andou = false;
    let parou = false;
    let saiu = false;
    for (let i = 0; i < 900; i += 1) {
      passeio.atualizar(1 / 30);
      if (!pontoNaArea(d.area, passeio.x, passeio.z, 0.12)) saiu = true;
      if (passeio.andando) andou = true;
      else if (i > 40) parou = true;
    }
    assert.equal(saiu, false, d.id);
    assert.equal(andou, true, `${d.id} anda`);
    assert.equal(parou, true, `${d.id} para`);
    assert.equal(salaEm(passeio.x, passeio.z), d.cela, d.id);
  }
});

test("objetivos, retornos e guardas ficam dentro das salas", () => {
  assert.equal(salaEm(PONTO_INICIAL[0], PONTO_INICIAL[2]), "cela-gelo");
  assert.equal(salaEm(ALVOS.grade.x, ALVOS.grade.z), "cela-gelo");
  assert.equal(salaEm(ALVOS.trava.x, ALVOS.trava.z), "cela-gelo");
  assert.equal(salaEm(0, FIM_CORREDOR), "corredor");
  assert.equal(salaEm(ALVOS.pertences.x, ALVOS.pertences.z), "pertences");
  assert.equal(salaEm(ALVOS.console.x, ALVOS.console.z), "controle");
  assert.equal(salaEm(ALVOS.saida.x, ALVOS.saida.z), "patio");
  for (const e of ETAPAS) {
    const r = RETORNOS[e.id];
    assert.ok(salaEm(r.x, r.z), e.id);
    if (e.alvo) assert.ok(ALVOS[e.alvo]);
  }
  for (const g of GUARDAS) assert.ok(["pertences", "controle", "patio"].includes(salaEm(g.posto.x, g.posto.z)));
});

test("cada retorno fica antes da próxima porta trancada", () => {
  ETAPAS.forEach((e, i) => {
    const r = RETORNOS[e.id];
    for (const p of PORTAS) {
      if (!p.etapa) continue;
      const abre = ETAPAS.findIndex((x) => x.id === p.etapa);
      if (i < abre) assert.ok(r.z > p.z, `${e.id} antes de ${p.id}`);
    }
  });
});

test("a estrutura da prisão é montada sem bloquear o caminho da fuga", async () => {
  const noop = () => {};
  const ctx = new Proxy({ measureText: () => ({ width: 0 }) }, { get: (a, k) => a[k] ?? noop });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
  const THREE = await import("three");
  const { criarMateriaisPrisao, criarObra } = await import("./kit-prisao.js");
  const { montarPrisao } = await import("./estrutura-prisao.js");
  const base = new THREE.MeshStandardMaterial();
  const m = new Proxy(criarMateriaisPrisao({}, {}), { get: (a, k) => a[k] ?? base });
  const grupo = new THREE.Group();
  const obra = criarObra({ grupo, m });
  const pecas = montarPrisao(obra);
  obra.finalizar();
  assert.ok(pecas.gelo.grade && pecas.gelo.trava && pecas.pertences.roupa && pecas.controle.tela);
  const bloqueia = (x, z) => obra.col.some(({ centro: c, medidas: s }) =>
    Math.abs(x - c[0]) < s[0] / 2 + 0.3 && Math.abs(z - c[2]) < s[2] / 2 + 0.3 && c[1] + s[1] / 2 > 0.3 && c[1] - s[1] / 2 < 1.7);
  for (let z = PONTO_INICIAL[2]; z > ALVOS.saida.z; z -= 0.25) assert.equal(bloqueia(0, z), false, `caminho em z=${z}`);
  for (const r of Object.values(RETORNOS)) assert.equal(bloqueia(r.x, r.z), false);
  obra.liberar();
  m.liberarPrisao();
});