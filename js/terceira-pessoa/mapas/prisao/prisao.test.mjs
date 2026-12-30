import assert from "node:assert/strict";
import test from "node:test";
import { ALVOS, BLOCOS, CELAS_ESPECIAIS, DETENTAS, ESCADAS, FIM_CORREDOR, GUARDAS, PISO, PONTO_ASSALTO, PONTO_INICIAL, PORTAS, PORTAS_CELA, RETORNOS, SABOTAGENS, SALA, SALAS, pontoNaArea, salaEm } from "./layout-prisao.js";
import { criarDialogoAssalto } from "./dialogo-assalto.js";
import { criarMaquinaAssalto } from "./maquina-assalto.js";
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
      if ((a.y ?? 0) !== (b.y ?? 0)) continue;
      const cruza = a.x[0] < b.x[1] && b.x[0] < a.x[1] && a.z[0] < b.z[1] && b.z[0] < a.z[1];
      assert.equal(cruza, false, `${a.id} e ${b.id}`);
    }
  }
  for (const p of PORTAS) {
    assert.equal(SALA[p.a].z[0], p.z);
    assert.equal(SALA[p.b].z[1], p.z);
    if (p.etapa) assert.ok(ETAPAS.some((e) => e.id === p.etapa));
  }
  for (const p of PORTAS_CELA) {
    const cela = SALA[p.a];
    const vest = SALA[p.b];
    assert.equal(cela.x[0] === p.plano || cela.x[1] === p.plano, true, p.id);
    assert.equal(vest.x[0] === p.plano || vest.x[1] === p.plano, true, p.id);
  }
  assert.equal(CELAS_ESPECIAIS.length, 4);
  assert.equal(DETENTAS.length, 4);
  for (const d of DETENTAS) {
    assert.equal(salaEm(d.x, d.z), d.cela, d.id);
    assert.equal(pontoNaArea(d.area, d.x, d.z), true, `${d.id} começa no chão livre`);
    if (d.id === "fenda") assert.equal(d.y, 0.36, "fenda anda sobre a base do campo");
  }
  const centros = BLOCOS.map((b) => b.zc);
  for (let i = 1; i < centros.length; i += 1) assert.ok(Math.abs(centros[i] - centros[i - 1]) >= 28, "celas afastadas");
});

test("cada cela tem estudo, manutenção e escadas entre os andares", () => {
  assert.equal(ESCADAS.length, 8);
  for (const b of BLOCOS) {
    assert.ok(SALA[`estudo-${b.id}`]);
    assert.ok(SALA[`manutencao-${b.id}`]);
    const estudo = SALA[`estudo-${b.id}`];
    const manut = SALA[`manutencao-${b.id}`];
    assert.equal(salaEm((estudo.x[0] + estudo.x[1]) / 2, b.zc, PISO.estudo + 1), estudo.id);
    assert.equal(salaEm((manut.x[0] + manut.x[1]) / 2, b.zc, PISO.servico + 1), manut.id);
    const sobe = ESCADAS.find((e) => e.id === `escada-estudo-${b.id}`);
    const desce = ESCADAS.find((e) => e.id === `escada-servico-${b.id}`);
    assert.equal(sobe.de, `acesso-${b.id}`);
    assert.equal(sobe.para, estudo.id);
    assert.equal(desce.de, manut.id);
    assert.equal(desce.para, `acesso-${b.id}`);
    assert.ok(Math.atan2(sobe.altura, sobe.comprimento) < Math.PI / 4);
    assert.ok(Math.atan2(desce.altura, desce.comprimento) < Math.PI / 4);
  }
});

test("o diálogo escolhe uma missão e só ela avança", () => {
  for (const alvo of BLOCOS.map((b) => b.id)) {
    const maquina = criarMaquinaAssalto();
    const dialogo = criarDialogoAssalto(maquina);
    while (dialogo.fala && !dialogo.fala.escolhas) dialogo.avancar();
    dialogo.escolher(alvo);
    while (dialogo.fala && !dialogo.fala.escolhas) dialogo.avancar();
    dialogo.escolher(alvo);
    dialogo.escolher(alvo);
    assert.equal(maquina.missao, alvo);
    assert.equal(maquina.etapa, "infiltracao");
    assert.equal(maquina.avancar("sabotar", alvo === "fogo" ? "forca" : "fogo"), false);
    assert.equal(maquina.avancar("chegar"), true);
    assert.equal(maquina.avancar("sabotar", alvo), true);
    assert.equal(maquina.etapa, "extracao");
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
  assert.equal(salaEm(PONTO_ASSALTO[0], PONTO_ASSALTO[2]), "patio");
  for (const b of BLOCOS) assert.equal(salaEm(SABOTAGENS[b.id].x, SABOTAGENS[b.id].z, SABOTAGENS[b.id].y), `manutencao-${b.id}`);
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