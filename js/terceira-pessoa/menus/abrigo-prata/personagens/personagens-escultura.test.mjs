import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { ELENCO } from "../layout/layout-abrigo.js";
import { geometriaAnelPescoco, geometriaAro, geometriaQuepe } from "./acessorios.js";
import { LIMITES, aplicarPoseEscultura, criarComportamento } from "./animacao/comportamento.js";
import { criarEsqueleto } from "./animacao/esqueleto.js";
import { gerarPersonagem, transferiveis } from "./escultura/gerar-personagem.js";
import { OSSOS, VARIANTES, criarJuntas } from "./escultura/variantes.js";

// Resolução reduzida para manter a suíte rápida.
const dados = Object.keys(VARIANTES).map((n) => gerarPersonagem(n, { corpo: 0.014, cabeca: 0.0045, mao: 0.005 }));

test("malhas esculpidas são válidas", () => {
  for (const d of dados) {
    for (const parte of ["corpo", "cabeca", "cabelo", "maoE", "maoD"]) {
      const { posicao, normal, indice } = d[parte];
      const n = posicao.length / 3;
      assert.ok(n > 200 && indice.length % 3 === 0, `${d.nome}.${parte}`);
      assert.ok(posicao.every(Number.isFinite));
      assert.ok(indice.every((i) => i < n));
      for (let i = 0; i < normal.length; i += 3) assert.ok(Math.abs(Math.hypot(normal[i], normal[i + 1], normal[i + 2]) - 1) < 1e-3);
    }
    assert.ok(transferiveis(d).length > 15);
  }
});

test("pesos de pele somam 1 e apontam para ossos existentes", () => {
  for (const { corpo } of dados) {
    const usados = new Set();
    for (let i = 0; i < corpo.pesos.length; i += 4) {
      let soma = 0;
      for (let k = 0; k < 4; k += 1) {
        const w = corpo.pesos[i + k];
        assert.ok(w >= 0 && corpo.ossos[i + k] < OSSOS.length);
        if (w > 0) usados.add(corpo.ossos[i + k]);
        soma += w;
      }
      assert.ok(Math.abs(soma - 1) < 1e-4);
    }
    assert.ok(usados.size >= 12);
  }
});

test("máscaras de bota e luva ficam restritas às suas peças", () => {
  for (const { corpo: { posicao, regiao, extra } } of dados) {
    let botas = 0, luvas = 0;
    for (let i = 0; i < posicao.length / 3; i += 1) {
      const y = posicao[i * 3 + 1];
      if (regiao[i * 4 + 2] > 0.5) { botas += 1; assert.ok(y < 0.35); }
      if (regiao[i * 4 + 3] > 0.5) { luvas += 1; assert.ok(y > 0.8 && y < 1.1 && Math.abs(posicao[i * 3]) > 0.14); }
      if (extra[i * 2 + 1] > 0.5) assert.ok(y > 1.15);
    }
    assert.ok(botas > 50 && luvas > 50);
  }
});

test("acessórios da escultura têm geometria válida", () => {
  for (const g of [geometriaAnelPescoco(), geometriaAro(), geometriaQuepe()]) {
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    assert.ok(g.attributes.normal.array.every(Number.isFinite));
    g.dispose();
  }
});

test("os pés esculpidos ficam plantados durante a troca de peso", () => {
  const J = criarJuntas("firme");
  const rig = criarEsqueleto(OSSOS.map(([o]) => J[o]));
  const pose = { ...criarComportamento().pose, peso: LIMITES.peso };
  aplicarPoseEscultura(pose, rig.porNome);
  rig.raiz.updateMatrixWorld(true);
  for (const pe of ["peE", "peD"]) {
    const o = rig.porNome[pe];
    assert.ok(o.getWorldPosition(new THREE.Vector3()).distanceTo(o.userData.repouso) < 0.002);
  }
});

test("o elenco esculpido continua com as duas variantes", () => {
  assert.deepEqual(ELENCO.map((e) => e.variante), ["alta", "firme"]);
  assert.deepEqual(Object.keys(VARIANTES), ["alta", "firme"]);
});
