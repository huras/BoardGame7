import assert from "node:assert/strict";
import test from "node:test";
import { LIMITES, aplicarPose, criarComportamento } from "./animacao/comportamento.js";
import { criarEsqueleto } from "./animacao/esqueleto.js";
import { O, OSSOS, VARIANTES, criarAnatomia } from "./escultura/anatomia.js";
import { gerarLeao, transferiveis } from "./escultura/gerar-leao.js";
import { eixoGraduado } from "../../comum/escultura/malhador.js";
import { corteSuave, uniaoSuave } from "../../comum/escultura/sdf.js";

const opcoes = { fino: 0.014, grosso: 0.04, mechas: 300 };
const gerados = Object.fromEntries(Object.keys(VARIANTES).map((nome) => [nome, gerarLeao(nome, opcoes)]));

function conferirMalha(m, rotulo) {
  const n = m.posicao.length / 3;
  assert.ok(n > 0 && m.indice.length > 0 && m.indice.length % 3 === 0, rotulo);
  for (const [chave, a] of Object.entries(m)) {
    if (!ArrayBuffer.isView(a)) continue;
    assert.ok(a.every(Number.isFinite), `${rotulo}.${chave} tem valor inválido`);
    if (chave !== "indice") assert.equal(a.length % n, 0, `${rotulo}.${chave}`);
  }
  assert.ok(m.indice.every((i) => i < n), `${rotulo}: índice fora da malha`);
  for (let i = 0; i < n; i += 1) {
    const soma = m.pesos[i * 4] + m.pesos[i * 4 + 1] + m.pesos[i * 4 + 2] + m.pesos[i * 4 + 3];
    if (Math.abs(soma - 1) > 1e-4) assert.fail(`${rotulo}: pesos somam ${soma} no vértice ${i}`);
  }
  assert.ok(m.pesos.every((w) => w >= 0 && w <= 1.0001), rotulo);
  assert.ok(m.ossos.every((b) => b < OSSOS.length), `${rotulo}: osso inexistente`);
}

test("combinações suaves de SDF preservam os extremos", () => {
  assert.ok(Math.abs(uniaoSuave(0.1, 5, 0.05) - 0.1) < 1e-9);
  assert.ok(uniaoSuave(0.1, 0.1, 0.05) < 0.1);
  assert.ok(corteSuave(-0.1, -0.05, 0.01) > 0);
});

test("eixo graduado cresce e adensa na faixa fina", () => {
  const e = eixoGraduado(-1, 1, 0, 0.3, 0.01, 0.04);
  for (let i = 1; i < e.length; i += 1) assert.ok(e[i] > e[i - 1]);
  const dentro = e.filter((v) => v >= 0 && v <= 0.3).length;
  const fora = e.filter((v) => v >= -0.9 && v <= -0.6).length;
  assert.ok(dentro > fora * 2.5);
});

test("esqueleto tem uma junta para cada osso, com pais antes dos filhos", () => {
  for (const nome of Object.keys(VARIANTES)) {
    const { juntas } = criarAnatomia(nome);
    assert.equal(juntas.length, OSSOS.length);
    juntas.forEach((j, i) => {
      assert.ok(j?.length === 3 && j.every(Number.isFinite), OSSOS[i][0]);
      const pai = OSSOS[i][1];
      if (pai) assert.ok(O[pai] < i);
    });
  }
});

for (const [nome, d] of Object.entries(gerados)) {
  test(`${nome}: malhas válidas e pesos normalizados`, () => {
    conferirMalha(d.corpo, "corpo");
    conferirMalha(d.casca, "casca");
    conferirMalha(d.penteado, "penteado");
    assert.ok(d.casca.indice.length < d.corpo.indice.length);
    assert.ok(d.corpo.oclusao.every((a) => a > 0 && a <= 1));
    const buffers = transferiveis(d);
    assert.equal(new Set(buffers).size, buffers.length);
  });

  test(`${nome}: corpo é fechado, com normais e faces para fora`, () => {
    const { posicao: p, normal: nr, indice } = d.corpo;
    for (let i = 0; i < nr.length; i += 3) {
      if (Math.abs(Math.hypot(nr[i], nr[i + 1], nr[i + 2]) - 1) > 1e-3) assert.fail(`normal inválida em ${i / 3}`);
    }
    let volume = 0, alinhadas = 0;
    for (let i = 0; i < indice.length; i += 3) {
      const a = indice[i] * 3, b = indice[i + 1] * 3, c = indice[i + 2] * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
      const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
      volume += (fx * p[a] + fy * p[a + 1] + fz * p[a + 2]) / 6;
      if (fx * nr[a] + fy * nr[a + 1] + fz * nr[a + 2] > 0) alinhadas += 1;
    }
    assert.ok(volume > 0.1 && volume < 1, `volume ${volume}`);
    assert.ok(alinhadas / (indice.length / 3) > 0.97);
  });

  test(`${nome}: os ossos principais movem alguma parte da pele`, () => {
    const usados = new Set();
    d.corpo.ossos.forEach((b, i) => d.corpo.pesos[i] > 0.3 && usados.add(b));
    for (const osso of ["quadril", "coluna", "peito", "pescoco", "cabeca", "mandibula", "orelhaE", "orelhaD", "bracoE", "canelaD", "cauda3"]) {
      assert.ok(usados.has(O[osso]), osso);
    }
  });
}

test("macho tem bem mais mechas que a fêmea", () => {
  assert.ok(gerados.macho.penteado.indice.length > gerados.femea.penteado.indice.length * 3);
});

test("animação fica dentro dos limites, mesmo com alvos extremos", () => {
  for (const macho of [true, false]) {
    const olhar = macho ? 0 : 0.6;
    const c = criarComportamento({ semente: 7, macho, olhar });
    let piscou = false, mexeuOrelha = false;
    for (let i = 0; i < 2400; i += 1) {
      if (i % 200 === 0) c.reagir();
      if (i === 1800) c.rugir();
      const p = c.atualizar(1 / 30, { x: Math.sin(i * 0.01) * 3, y: Math.cos(i * 0.013) * 3 }, i % 600 < 100 ? 0.2 : 1);
      for (const v of Object.values(p).flat()) assert.ok(Number.isFinite(v));
      assert.ok(Math.abs(p.guinada - olhar) <= LIMITES.guinada + 1e-9);
      assert.ok(Math.abs(p.arfagem) <= LIMITES.arfagem);
      assert.ok(p.mandibula >= -0.05 && p.mandibula <= LIMITES.mandibula);
      assert.ok(Math.abs(p.orelhaE) <= LIMITES.orelha && Math.abs(p.orelhaD) <= LIMITES.orelha && Math.abs(p.orelhasTras) <= LIMITES.orelha);
      assert.ok(Math.abs(p.peso) <= LIMITES.peso);
      assert.ok(p.palpebra >= 0 && p.palpebra <= 1 && Math.abs(p.respiracao) <= 1);
      piscou ||= p.palpebra > 0.8;
      mexeuOrelha ||= Math.abs(p.orelhaE) + Math.abs(p.orelhaD) > 0.1;
    }
    assert.ok(piscou && mexeuOrelha);
  }
});

test("cabeça segue o alvo e o rugido levanta a cabeça e abre a boca", () => {
  const c = criarComportamento({ semente: 3, macho: true });
  const rodar = (alvo, n = 60) => {
    for (let i = 0; i < n; i += 1) c.atualizar(1 / 30, alvo);
    return { ...c.pose };
  };
  assert.ok(rodar({ x: 1, y: 0 }).guinada > 0.05);
  const antes = rodar({ x: 0, y: 0 });
  c.rugir();
  const depois = rodar({ x: 0, y: 0 }, 30);
  assert.ok(depois.mandibula > antes.mandibula + 0.1);
  assert.ok(depois.arfagem < antes.arfagem - 0.1);
});

test("leões com sementes diferentes respiram fora de fase", () => {
  const a = criarComportamento({ semente: 23 }).atualizar(0.5, { x: 0, y: 0 });
  const b = criarComportamento({ semente: 37 }).atualizar(0.5, { x: 0, y: 0 });
  assert.ok(Math.abs(a.respiracao - b.respiracao) > 0.01);
});

test("pose chega aos ossos do esqueleto", () => {
  const { porNome } = criarEsqueleto(gerados.macho.juntas);
  const c = criarComportamento({ macho: true });
  c.rugir();
  const pose = c.atualizar(1, { x: 0, y: 0 });
  aplicarPose(pose, porNome);
  assert.equal(porNome.mandibula.rotation.x, pose.mandibula);
  assert.ok(Math.abs(porNome.pescoco.rotation.x + porNome.cabeca.rotation.x - pose.arfagem) < 1e-9);
});
