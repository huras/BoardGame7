import assert from "node:assert/strict";
import test from "node:test";
import { criarZebraLowPoly } from "../../../zebra-lowpoly/malha-zebra.js";
import { criarSorteio } from "../../menus/comum/ruido.js";
import { criarAtmosfera } from "../../menus/savana-amanhecer/materiais/atmosfera.js";
import { criarCampoZebras } from "./campo-zebras.js";
import { BANDOS, FOLGA_AGUA, PONTO_INICIAL, chaoLivre, dentroDaArea, margemRio } from "./layout-cacada.js";
import { ZEBRA, alcancePercepcao, criarRebanho, sortearLonge } from "./rebanho-zebras.js";

const LONGE = { x: 1000, z: 1000, velocidade: 0, agachado: 0 };
const correr = (r, s, c = LONGE) => {
  for (let t = 0; t < s; t += 0.05) r.atualizar(0.05, c);
};
const perto = (z, d, extra = {}) => ({ x: z.posicao.x + d, z: z.posicao.z, velocidade: 0, agachado: 0, ...extra });
const noChao = (p) => {
  assert.ok(dentroDaArea(p.x, p.z), `fora da área: ${p.x}, ${p.z}`);
  assert.ok(margemRio(p.x, p.z) > FOLGA_AGUA * 0.5, `na água: ${p.x}, ${p.z}`);
};

test("pontos iniciais e bandos ficam em chão seco e livre", () => {
  assert.ok(chaoLivre(PONTO_INICIAL[0], PONTO_INICIAL[2]));
  for (const b of BANDOS) assert.ok(chaoLivre(b.x, b.z, 4));
  const r = criarRebanho();
  for (const z of r.zebras) assert.ok(chaoLivre(z.posicao.x, z.posicao.z, 1.2));
  const s = criarSorteio(5);
  for (let i = 0; i < 50; i += 1) {
    const p = sortearLonge({ x: -80, z: -150 }, s);
    assert.ok(chaoLivre(p.x, p.z, 2));
  }
});

test("agachada chega mais perto e correr alerta de longe", () => {
  const agachada = alcancePercepcao({ velocidade: 1, agachado: 1 });
  const parada = alcancePercepcao({ velocidade: 0, agachado: 0 });
  const correndo = alcancePercepcao({ velocidade: 5, agachado: 0 });
  assert.ok(agachada < parada && parada < correndo);
  const r = criarRebanho();
  const z = r.zebras[0];
  correr(r, 1, perto(z, 20, { velocidade: 1, agachado: 1 }));
  assert.equal(z.estado, "pastar");
  correr(r, 0.5, perto(z, 30, { velocidade: 3.3 }));
  assert.equal(z.estado, "fugir");
});

test("o alerta vira fuga ou passa", () => {
  const r = criarRebanho();
  const z = r.zebras[0];
  for (const o of r.zebras) if (o !== z) o.estado = "caida";
  r.atualizar(0.05, perto(z, ZEBRA.percepcao.parada * 0.8));
  assert.equal(z.estado, "alerta");
  r.atualizar(0.05, LONGE);
  assert.equal(z.estado, "pastar");
  const c = perto(z, ZEBRA.percepcao.parada * 0.8);
  correr(r, ZEBRA.paciencia + 0.2, c);
  assert.equal(z.estado, "fugir");
});

test("o susto se espalha pelo bando e depois acalma", () => {
  const r = criarRebanho();
  const bando = r.bandos[0];
  r.assustar(bando.membros[0], perto(bando.membros[0], 5));
  for (const z of bando.membros) assert.equal(z.estado, "fugir");
  for (const z of r.bandos[4].membros) assert.equal(z.estado, "pastar");
  correr(r, ZEBRA.tempoFuga + 1);
  for (const z of r.zebras) {
    assert.equal(z.estado, "pastar");
    noChao(z.posicao);
  }
});

test("as zebras não saem da área nem entram no rio", () => {
  const r = criarRebanho();
  for (let i = 0; i < 6; i += 1) {
    for (const b of r.bandos) r.assustar(b.membros[0], { x: b.membros[0].posicao.x - 10, z: b.membros[0].posicao.z });
    correr(r, 8);
    for (const z of r.zebras) noChao(z.posicao);
  }
});

test("contador soma, a zebra renasce longe e reiniciar zera tudo", () => {
  const r = criarRebanho();
  const z = r.zebras[0];
  const c = perto(z, 3);
  assert.ok(r.abater(z));
  assert.equal(r.abater(z), false);
  assert.equal(r.cacadas, 1);
  assert.equal(z.estado, "caida");
  correr(r, ZEBRA.tempoCaida + 0.1, { ...c, agachado: 1 });
  assert.notEqual(z.estado, "caida");
  assert.ok(Math.hypot(z.posicao.x - c.x, z.posicao.z - c.z) > ZEBRA.distanciaRenascer - ZEBRA.raioPasto);
  noChao(z.posicao);
  r.reiniciar();
  assert.equal(r.cacadas, 0);
  for (const o of r.zebras) assert.equal(o.estado, "pastar");
});

test("o campo de zebras recebe a lança e assusta com o erro", () => {
  let h = 0;
  const fisica = { adicionarHitbox: () => ({ handle: h++ }), posicionarColisor() {}, ativarColisor() {}, removerColisor() {} };
  const jogador = { posicao: { x: 1000, y: 0, z: 1000 }, velocidade: { x: 0, y: 0, z: 0 }, agachado: false };
  const campo = criarCampoZebras({ fisica, jogador, atmosfera: criarAtmosfera() });
  const [a, b] = campo.rebanho.zebras;
  assert.equal(campo.ativo, false);
  assert.equal(campo.registrarImpacto({ colisor: { handle: -1 }, ponto: { x: a.posicao.x + 3, y: 0, z: a.posicao.z }, nivel: 2 }), null);
  assert.equal(a.estado, "fugir");
  campo.reiniciar();
  const { parte, colisor } = campo.travaveis[0];
  const r = campo.registrarImpacto({ colisor, ponto: parte.centro, nivel: 2, direcao: { x: 1, y: 0, z: 0 } });
  assert.equal(r.tipo, "abate");
  assert.equal(campo.cacadas, 1);
  assert.equal(parte.atingivel, false);
  assert.equal(b.estado, "fugir");
  campo.atualizar(ZEBRA.tempoCaida + 0.1);
  assert.equal(parte.atingivel, true);
  campo.reiniciar();
  assert.equal(campo.cacadas, 0);
  campo.liberar();
});

test("a caçada livre mantém os cinco bandos de quatro zebras", () => {
  const r = criarRebanho();
  assert.equal(r.bandos.length, BANDOS.length);
  assert.equal(r.zebras.length, BANDOS.length * ZEBRA.porBando);
  assert.equal(r.ignorandoCacadora, false);
});

test("a zebra expõe os pivôs", () => {
  const { pivos, disposaveis } = criarZebraLowPoly();
  assert.equal(pivos.pernas.length, 4);
  for (const p of [pivos.pescoco, pivos.cabeca, pivos.cauda]) assert.ok(p.children.length > 0);
  assert.equal(pivos.cabeca.parent, pivos.pescoco);
  for (const d of disposaveis) d.dispose();
});
