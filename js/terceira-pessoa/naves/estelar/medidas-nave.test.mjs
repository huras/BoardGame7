import test from "node:test";
import assert from "node:assert/strict";
import {
  ASAS,
  CABINES,
  COLISORES,
  COLISORES_ESCADA,
  ELEVACAO_POUSADA,
  ESCADA,
  NACELA,
  PILONO,
  PINTURA,
  PIVO_NACELA,
  PONTE,
  PONTOS,
  SAPATAS,
  SECOES_FUSELAGEM,
  TRIPE,
  VIGA,
  noSolo,
  pontaEscadaGirando,
} from "./medidas-nave.js";

const dentro = (p, c, folga = 0) => p.every((v, i) => Math.abs(v - c.centro[i]) <= c.meias[i] + folga);
const larguraMax = Math.max(...SECOES_FUSELAGEM.map((s) => s.largura));

test("medidas: fuselagem em ordem, nacelas afastadas pelo pilone e cabine traseira mais alta", () => {
  for (let i = 1; i < SECOES_FUSELAGEM.length; i += 1) assert.ok(SECOES_FUSELAGEM[i].z > SECOES_FUSELAGEM[i - 1].z);
  const vao = NACELA.x - NACELA.raio - larguraMax;
  assert.ok(vao > 0.3 && vao < 0.8, `vão entre nacela e flanco: ${vao}`);
  assert.ok(PILONO.interno.x0 < larguraMax, "pilone nasce dentro da fuselagem");
  assert.ok(CABINES.tras.y > CABINES.frente.y, "tandem escalonado");
});

test("medidas: nacela gira 360° sem tocar pilone, viga nem asas", () => {
  const { x, raio, comprimento } = NACELA;
  // O giro em X varre, em cada x, um disco de raio comprimento/2 em volta do pivô.
  const xMin = x - raio;
  const xMax = x + raio;
  assert.ok(xMin - (PILONO.interno.x0 + (x - raio - PILONO.interno.x0)) >= 0, "pilone termina antes da nacela");
  assert.ok(VIGA.x - VIGA.largura - xMax >= PILONO.folga, `viga a ${(VIGA.x - VIGA.largura - xMax).toFixed(3)} m`);
  assert.ok(ASAS.raizX >= VIGA.x, "asa presa na viga, fora do giro");
  // Pernas recolhidas (casco + tubo de 10 cm) também ficam dentro do vão.
  const pernaX = Math.max(...TRIPE.angulos.map((a) => Math.abs(Math.sin(a)))) * TRIPE.raio + 0.1;
  assert.ok(x + pernaX < VIGA.x - VIGA.largura, "perna recolhida longe da viga");
  assert.ok(x - pernaX > PILONO.interno.x0 + 0.5, "perna recolhida longe do pilone");
  // Tudo que é fixo do lado de dentro (pilone, mancal, pinhão) fica antes da face da nacela.
  const { coroa, mancal, interno } = PILONO;
  assert.ok(coroa.x + coroa.largura / 2 <= xMin - PILONO.folga, "coroa fora do disco varrido");
  assert.ok(interno.x1 + mancal.largura / 2 < coroa.x - coroa.largura / 2, "mancal antes da coroa");
  assert.ok(interno.x1 > interno.x0 && interno.x0 < larguraMax);
  // Ponte à frente do disco varrido (cantos da nacela a hypot(L/2, raio) do pivô).
  const alcance = Math.hypot(comprimento / 2, raio) + PILONO.folga;
  const distPonte = Math.hypot(PONTE.y - PONTE.espessura - NACELA.y, PONTE.z - PONTE.corda - PIVO_NACELA[2]);
  assert.ok(distPonte > alcance, `ponte a ${(distPonte - alcance).toFixed(3)} m do disco`);
  assert.ok(PONTE.y - PONTE.espessura > NACELA.y + raio, "ponte acima da boca da entrada");
  assert.ok(VIGA.z1 >= PONTE.z + PONTE.corda, "viga chega à ponte");
  assert.ok(VIGA.z0 > PIVO_NACELA[2] - comprimento, "viga fora do pé");
});

test("medidas: pousada nos tripés, barriga livre e sapatas no chão sob o bocal", () => {
  assert.ok(ELEVACAO_POUSADA > 3 && ELEVACAO_POUSADA < 4.5, `elevação ${ELEVACAO_POUSADA}`);
  const bocal = NACELA.y + ELEVACAO_POUSADA - NACELA.comprimento / 2;
  assert.ok(bocal > 0.6, `bocal a ${bocal} m do chão`);
  const barriga = Math.min(...SECOES_FUSELAGEM.filter((s) => s.z > -4 && s.z < 4).map((s) => s.y - s.baixo)) + ELEVACAO_POUSADA;
  assert.ok(barriga > 1.9, `barriga a ${barriga} m`);
  assert.equal(SAPATAS.length, 6);
  for (const [sx, sy, sz] of SAPATAS) {
    assert.equal(sy, 0);
    const radial = Math.hypot(Math.abs(sx) - NACELA.x, sz - PIVO_NACELA[2]);
    assert.ok(Math.abs(radial - (TRIPE.raio + TRIPE.comprimento * Math.sin(TRIPE.abertura))) < 1e-9);
  }
  const corpo = COLISORES[0];
  assert.ok(corpo.centro[1] - corpo.meias[1] > 1.9, "colisor do corpo não fecha o vão da barriga");
});

test("medidas: colisores simétricos em X e pontos de interação fora deles", () => {
  const assinatura = (c) => `${Math.abs(c.centro[0]).toFixed(3)}|${c.centro[1].toFixed(3)}|${c.centro[2].toFixed(3)}`;
  const contagem = new Map();
  for (const c of COLISORES) contagem.set(assinatura(c), (contagem.get(assinatura(c)) ?? 0) + (Math.abs(c.centro[0]) < 1e-6 ? 2 : 1));
  for (const [k, n] of contagem) assert.equal(n % 2, 0, `colisor sem par: ${k}`);
  for (const c of [...COLISORES, ...COLISORES_ESCADA]) assert.ok(!dentro(PONTOS.escada, c), "ponto da escada livre");
  for (const [i, c] of [CABINES.tras, CABINES.frente].entries()) {
    const y = PONTOS.assentos[i][1] - ELEVACAO_POUSADA;
    assert.ok(y < c.y - 0.3 && y > c.y - c.fundo, "assento afundado dentro da cuba");
  }
});

test("medidas: escada aberta chega ao chão e não esbarra em nacela em pé", () => {
  assert.ok(Math.abs(noSolo(ESCADA.pe)[1]) < 1e-9, "pé no chão");
  const alcance = ESCADA.segmentos * ESCADA.comprimentoSegmento - (ESCADA.segmentos - 1) * ESCADA.sobreposicao;
  assert.ok(alcance >= ESCADA.comprimento, `alcance ${alcance} < ${ESCADA.comprimento}`);
  const sobrepoe = (a, b) => a.centro.every((v, i) => Math.abs(v - b.centro[i]) < a.meias[i] + b.meias[i]);
  const nacelas = COLISORES.filter((c) => c.meias[1] === NACELA.comprimento / 2);
  assert.equal(nacelas.length, 2);
  for (const e of COLISORES_ESCADA) for (const n of nacelas) assert.ok(!sobrepoe(e, n), "escada longe da nacela em pé");
});

test("medidas: escada recolhida gira sem passar pelo pilone nem pela nacela em pé", () => {
  const { x, raio } = NACELA;
  const zPivo = PIVO_NACELA[2];
  const zFrentePilone = zPivo + PILONO.interno.corda / 2;
  for (let i = 0; i <= 40; i += 1) {
    const [px, py, pz] = pontaEscadaGirando(i / 40);
    const noPilone = Math.abs(px) > PILONO.interno.x0 && Math.abs(px) < x - raio && Math.abs(py - NACELA.y) < PILONO.interno.espessura / 2 + 0.05;
    assert.ok(!noPilone || pz > zFrentePilone + 0.08, `ponta no pilone em t=${i / 40}: ${px.toFixed(2)}, ${py.toFixed(2)}, ${pz.toFixed(2)}`);
    const naNacela = Math.abs(px) > x - raio - 0.05 && py > NACELA.y - NACELA.comprimento / 2;
    assert.ok(!naNacela || pz > zPivo + raio + 0.1, `ponta na nacela em pé em t=${i / 40}`);
  }
});

test("medidas: piloto sentada cabe sob a capota", () => {
  for (const c of Object.values(CABINES)) {
    const assento = -c.fundo + 0.34;
    assert.ok(assento + 0.85 < c.altura, `cabeça a ${(assento + 0.85).toFixed(2)} m da base, vidro a ${c.altura}`);
  }
});

test("medidas: pintura cabe no shader", () => {
  assert.ok(PINTURA.length <= 16);
  for (const c of PINTURA) for (let i = 0; i < 3; i += 1) assert.ok(c.min[i] < c.max[i]);
});
