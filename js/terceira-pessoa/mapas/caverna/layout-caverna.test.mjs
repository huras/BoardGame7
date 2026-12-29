import test from "node:test";
import assert from "node:assert/strict";
import { criarMaquinaPulo } from "../../pulo/maquina-pulo.js";
import { PULO_FOGUETE } from "../../pulo/perfis-pulo.js";
import { DASH_FOGUETE } from "../../dash/perfis-dash.js";
import {
  APOIOS,
  alturaSobCupula,
  CHECKPOINTS,
  ESCOTILHA,
  GEISERES,
  LIGACOES,
  PLATAFORMAS,
  PONTO_INICIAL,
  ROTA,
  ROTA_BOTAS,
  RUMO_INICIAL,
  SALAS,
  salaPorId,
} from "./layout-caverna.js";
import { BARREIRA, GALERIA, PLATAFORMA, baiaEm, centroBaia } from "./galeria/medidas-galeria.js";

/** Corrida conservadora da Foguete (m/s) e folga sobre o alcance simulado. */
const CORRIDA = 5;
const FOLGA = 0.85;
/** Vão mínimo da travessia das botas: o dobro da distância anterior de cada salto. */
const VAO_BOTAS = Object.freeze({
  "botasEntrada>botasP1": 3.36,
  "botasP1>botasP2": 3,
  "botasP2>botasC1": 3.12,
  "botasC1>botasTrilho": 3.16,
  "botasTrilho>botasAltar": 3,
});
const COS30 = Math.cos(Math.PI / 6);

/**
 * Distância horizontal percorrida até voltar à altura `dy` (relativa à decolagem), com a máquina de
 * pulo de verdade. `flutuar`: segura o botão o voo todo; sem isso, solta no ápice.
 * @returns {number | null} null se `dy` está acima do alcance vertical
 */
function alcanceSalto(dy, flutuar, perfil = PULO_FOGUETE) {
  const maquina = criarMaquinaPulo(perfil);
  const dt = 1 / 240;
  let y = 0;
  let vy = 0;
  let subiu = false;
  for (let t = 0, primeiro = true; t < 6; t += dt, primeiro = false) {
    const s = maquina.passo(dt, { apertou: primeiro, segurando: primeiro || flutuar || vy > 0.6 }, vy);
    vy = s.noChao ? 0 : s.vy;
    if (!s.noChao) y += s.dy;
    maquina.contato(false);
    if (y > dy) subiu = true;
    if (vy < 0 && y <= dy && (subiu || dy <= 0)) return (t + dt) * CORRIDA;
  }
  return null;
}

/** Arrancada do dash: velocidade cai em curva quadrática de `velocidadeInicial` a `velocidadeFinal`. */
const DISTANCIA_DASH = DASH_FOGUETE.duracao * (DASH_FOGUETE.velocidadeFinal + (DASH_FOGUETE.velocidadeInicial - DASH_FOGUETE.velocidadeFinal) / 3);

function alcance(mecanica, dy) {
  if (mecanica === "pulo") return alcanceSalto(dy, false);
  const flutuando = alcanceSalto(dy, true);
  if (flutuando === null) return null;
  return mecanica === "dash" ? flutuando + DISTANCIA_DASH : flutuando;
}

/** Formas no plano (retângulo ou círculo inscrito no hexágono) em cada pose possível. */
function poses(id) {
  const apoio = APOIOS.find((a) => a.id === id);
  if (apoio) {
    if (apoio.forma === "hex") return [{ c: [apoio.x, apoio.z], r: apoio.raio * COS30, topo: apoio.topo }];
    return [{ x: apoio.x, z: apoio.z, topo: apoio.topo }];
  }
  const p = PLATAFORMAS.find((q) => q.id === id);
  assert.ok(p, `apoio ou plataforma desconhecida: ${id}`);
  if (p.tipo === "desaba") return [{ c: [p.x, p.z], r: p.raio * COS30, topo: p.topo }];
  const saida = [];
  const [lx, , lz] = p.medidas;
  for (let k = 0; k <= 20; k += 1) {
    const t = k / 20;
    const x = p.de[0] + (p.ate[0] - p.de[0]) * t;
    const y = p.de[1] + (p.ate[1] - p.de[1]) * t;
    const z = p.de[2] + (p.ate[2] - p.de[2]) * t;
    saida.push({ x: [x - lx / 2, x + lx / 2], z: [z - lz / 2, z + lz / 2], topo: y });
  }
  return saida;
}

function distanciaRetangulos(a, b) {
  const dx = Math.max(0, a.x[0] - b.x[1], b.x[0] - a.x[1]);
  const dz = Math.max(0, a.z[0] - b.z[1], b.z[0] - a.z[1]);
  return Math.hypot(dx, dz);
}

function distanciaCirculoRetangulo(c, r, b) {
  const dx = Math.max(0, b.x[0] - c[0], c[0] - b.x[1]);
  const dz = Math.max(0, b.z[0] - c[1], c[1] - b.z[1]);
  return Math.max(0, Math.hypot(dx, dz) - r);
}

function vao(a, b) {
  if (a.c && b.c) return Math.max(0, Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1]) - a.r - b.r);
  if (a.c) return distanciaCirculoRetangulo(a.c, a.r, b);
  if (b.c) return distanciaCirculoRetangulo(b.c, b.r, a);
  return distanciaRetangulos(a, b);
}

const dentro = (sala, x, z) => x >= sala.x[0] && x <= sala.x[1] && z >= sala.z[0] && z <= sala.z[1];

test("salas não se sobrepõem em planta", () => {
  for (let i = 0; i < SALAS.length; i += 1) {
    for (let j = i + 1; j < SALAS.length; j += 1) {
      const a = SALAS[i];
      const b = SALAS[j];
      const sobrepoe = a.x[0] < b.x[1] && b.x[0] < a.x[1] && a.z[0] < b.z[1] && b.z[0] < a.z[1];
      assert.equal(sobrepoe, false, `${a.id} sobrepõe ${b.id}`);
    }
  }
});

test("toda ligação tem vão para a escotilha e liga um tubo", () => {
  for (const l of LIGACOES) {
    assert.ok(l.faixa[1] - l.faixa[0] >= ESCOTILHA.largura + 0.6, l.id);
    assert.ok(l.teto - l.piso >= ESCOTILHA.altura + 0.5, l.id);
    assert.ok([l.a, l.b].some((id) => salaPorId(id).tipo === "tubo"), `${l.id} sem tubo`);
    for (const id of [l.a, l.b]) {
      const s = salaPorId(id);
      if (s.lava === undefined) assert.equal(s.piso, l.piso, `${id}: piso fora do nível da escotilha ${l.id}`);
    }
  }
});

test("apoios, gêiseres e estações ficam dentro das suas salas", () => {
  for (const a of APOIOS) {
    const s = salaPorId(a.sala);
    const [x0, x1] = Array.isArray(a.x) ? a.x : [a.x, a.x];
    const [z0, z1] = Array.isArray(a.z) ? a.z : [a.z, a.z];
    assert.ok(dentro(s, x0, z0) && dentro(s, x1, z1), `${a.id} fora de ${s.id}`);
    assert.ok(a.topo <= s.teto, `${a.id} passa do teto`);
  }
  for (const g of GEISERES) assert.ok(dentro(salaPorId(g.sala), g.x, g.z), g.id);
  for (const c of CHECKPOINTS) {
    const s = salaPorId(c.sala);
    assert.ok(dentro(s, c.estacao[0], c.estacao[2]) && dentro(s, c.renascer[0], c.renascer[2]), c.id);
  }
});

test("galeria: escotilha no fundo da baía da Estrela, começo dentro da galeria e longe da barreira", () => {
  const g = salaPorId("galeria");
  const lig = LIGACOES.find((l) => l.id === "galeria-tubo1");
  assert.ok(lig, "a galeria liga no tubo 1");
  assert.equal(lig.plano, GALERIA.fundo);
  const meio = (lig.faixa[0] + lig.faixa[1]) / 2;
  assert.equal(baiaEm(meio), GALERIA.baiaEstrela);
  assert.equal(meio, centroBaia(GALERIA.baiaEstrela), "a escotilha usa o vão central da baía");
  const [px, , pz] = PONTO_INICIAL;
  assert.ok(px > g.x[0] && px < g.x[1] && pz > g.z[0] && pz < g.z[1]);
  assert.ok(pz > GALERIA.fundo + GALERIA.fachada.profundidade, "começo fora da projeção da fachada");
  const [cx, cz] = PLATAFORMA.centro;
  assert.ok(Math.hypot(px - cx, pz - cz) > BARREIRA.raio + 4, "começo longe da barreira");
  assert.ok(RUMO_INICIAL > -Math.PI / 2 && RUMO_INICIAL < Math.PI / 2, "começo olhando para o cânion");
  const pouso = CHECKPOINTS.find((c) => c.id === "pouso");
  assert.equal(pouso.sala, "galeria");
});

test("todo vão da rota cabe no alcance da Androide Foguete (com folga) e pede a mecânica anunciada", () => {
  const anterior = { flutuar: "pulo", dash: "flutuar" };
  for (const [de, para, mecanica] of ROTA) {
    let melhor = null;
    for (const a of poses(de)) {
      for (const b of poses(para)) {
        const dy = b.topo - a.topo;
        const max = alcance(mecanica, dy);
        if (max === null) continue;
        const v = vao(a, b);
        const sobra = max * FOLGA - v;
        if (!melhor || sobra > melhor.sobra) melhor = { v, dy, max, sobra };
      }
    }
    assert.ok(melhor, `${de} → ${para}: desnível acima do pulo`);
    assert.ok(melhor.sobra >= 0, `${de} → ${para}: vão ${melhor.v.toFixed(2)} m > ${(melhor.max * FOLGA).toFixed(2)} m (${mecanica})`);
    if (anterior[mecanica]) {
      const menor = alcance(anterior[mecanica], melhor.dy);
      assert.ok(menor === null || melhor.v > menor * FOLGA, `${de} → ${para}: dá para fazer só com ${anterior[mecanica]}`);
    }
  }
});

test("os vãos da travessia das botas têm o dobro da distância anterior", () => {
  for (const [de, para] of ROTA_BOTAS) {
    let menor = Infinity;
    for (const a of poses(de)) {
      for (const b of poses(para)) menor = Math.min(menor, vao(a, b));
    }
    const chave = VAO_BOTAS[`${de}>${para}`] !== undefined ? `${de}>${para}` : `${para}>${de}`;
    const minimo = VAO_BOTAS[chave];
    assert.ok(minimo !== undefined, `${de} → ${para}: salto fora da tabela de vãos`);
    assert.ok(menor + 1e-6 >= minimo, `${de} → ${para}: vão ${menor.toFixed(2)} m < ${minimo.toFixed(2)} m`);
  }
});

test("os pilares da cúpula param abaixo da casca curva", () => {
  const sala = salaPorId("cupulaBotas");
  for (const id of ["cbPilar1", "cbPilar2", "cbPilar3"]) {
    const pilar = APOIOS.find((a) => a.id === id);
    assert.ok(pilar);
    const teto = alturaSobCupula(sala, pilar.x, pilar.z);
    assert.ok(teto !== null && pilar.topo < teto - 0.1, `${id} atravessa a cúpula`);
  }
});

test("a boca do ramal no poço cai em cima da quarta laje", () => {
  const lig = LIGACOES.find((l) => l.id === "poco-tuboRamal");
  const laje = APOIOS.find((a) => a.id === "pocoL4");
  assert.ok(lig && laje);
  assert.equal(lig.piso, laje.topo);
  const [cx, , cz] = lig.centro;
  assert.ok(cx >= laje.x[0] && cx <= laje.x[1]);
  const dentro = cz + 1.6;
  assert.ok(dentro >= laje.z[0] && dentro <= laje.z[1], "a entrada do poço fica na laje");
});
