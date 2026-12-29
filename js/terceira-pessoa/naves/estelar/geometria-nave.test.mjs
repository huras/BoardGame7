import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { asa, capota, densificarSecoes, engrenagem, loftSecoes, mancal, nacela, pernaTripe, pilono, segmentoEscada } from "./geometria-nave.js";

const SECOES = [
  { z: -3, y: 2, largura: 0.3, cima: 0.3, baixo: 0.3 },
  { z: 0, y: 2.2, largura: 1.2, cima: 0.8, baixo: 0.6 },
  { z: 3, y: 2, largura: 0.05, cima: 0.05, baixo: 0.05 },
];

/** Fração de triângulos cuja normal geométrica aponta para longe de `centro(c)`. */
function fracaoParaFora(geo, centro) {
  const pos = geo.attributes.position;
  const idx = geo.index;
  const total = idx ? idx.count / 3 : pos.count / 3;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  const meio = new THREE.Vector3();
  let fora = 0;
  let validos = 0;
  for (let t = 0; t < total; t += 1) {
    const i = (k) => (idx ? idx.getX(t * 3 + k) : t * 3 + k);
    a.fromBufferAttribute(pos, i(0));
    b.fromBufferAttribute(pos, i(1));
    c.fromBufferAttribute(pos, i(2));
    n.subVectors(b, a).cross(c.clone().sub(a));
    if (n.lengthSq() < 1e-12) continue;
    meio.copy(a).add(b).add(c).divideScalar(3);
    validos += 1;
    if (n.dot(meio.clone().sub(centro(meio))) > 0) fora += 1;
  }
  return fora / validos;
}

function semNaN(geo) {
  for (const nome of Object.keys(geo.attributes)) {
    for (const v of geo.attributes[nome].array) assert.ok(Number.isFinite(v), `${nome} com valor inválido`);
  }
}

test("densificarSecoes: passa pelas seções dadas e nunca gera meia-medida negativa", () => {
  const d = densificarSecoes(SECOES, 5);
  assert.equal(d.length, 11);
  assert.equal(d[0].z, -3);
  assert.equal(d[5].largura, 1.2);
  assert.equal(d.at(-1).z, 3);
  for (const s of d) assert.ok(s.largura > 0 && s.cima > 0 && s.baixo > 0);
});

test("loftSecoes: casco fechado, medidas das seções e faces para fora", () => {
  const geo = loftSecoes(SECOES, { lados: 32, porTrecho: 4 });
  semNaN(geo);
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  assert.ok(Math.abs(bb.min.z + 3) < 1e-6 && Math.abs(bb.max.z - 3) < 1e-6);
  assert.ok(Math.abs(bb.max.x - 1.2) < 0.02, `meia-largura ${bb.max.x}`);
  assert.ok(Math.abs(bb.max.y - 3) < 0.02, `topo ${bb.max.y}`);
  assert.ok(Math.abs(bb.min.y - 1.6) < 0.02, `fundo ${bb.min.y}`);
  const f = fracaoParaFora(geo, (p) => new THREE.Vector3(0, 2.1, THREE.MathUtils.clamp(p.z, -2.9, 2.9)));
  assert.ok(f > 0.97, `faces para fora: ${f}`);
  // Costura sem vinco: primeira e última coluna do anel com a mesma normal.
  const n = geo.attributes.normal;
  assert.ok(Math.abs(n.getX(33) - n.getX(33 + 32)) < 1e-6);
});

test("nacela: casca para fora, de z = 0 a z = comprimento, raio respeitado", () => {
  const n = nacela({ raio: 0.8, comprimento: 7 });
  semNaN(n.casca);
  n.casca.computeBoundingBox();
  const bb = n.casca.boundingBox;
  assert.ok(Math.abs(bb.min.z) < 1e-6 && Math.abs(bb.max.z - 7) < 1e-6);
  assert.ok(Math.abs(bb.max.x - 0.8) < 1e-3);
  // O lábio da entrada dobra para dentro: só ele aponta para o eixo.
  const f = fracaoParaFora(n.casca, (p) => new THREE.Vector3(0, 0, p.z));
  assert.ok(f > 0.85, `faces para fora: ${f}`);
  assert.equal(n.pas.length, 14);
});

test("asa: espelhada nos dois lados, enflechamento e faces para fora", () => {
  for (const lado of [1, -1]) {
    const { corpo, bordaAtaque } = asa({ raiz: 2.4, ponta: 0.9, envergadura: 3 * lado, enflechamento: 1.5, espessura: 0.14 });
    semNaN(corpo);
    corpo.computeBoundingBox();
    const bb = corpo.boundingBox;
    assert.ok(lado > 0 ? bb.max.x > 2.9 && bb.min.x > -0.1 : bb.min.x < -2.9 && bb.max.x < 0.1);
    assert.ok(bb.max.z < 0.1 && bb.min.z < -2.39, `planta z ${bb.min.z}..${bb.max.z}`);
    assert.ok(Math.abs(bb.max.y + bb.min.y) < 1e-6, "centrada em y");
    const meio = new THREE.Vector3();
    bb.getCenter(meio);
    // Planta convexa: toda face aponta para longe do centro da caixa.
    const f = fracaoParaFora(corpo, () => meio);
    assert.ok(f > 0.9, `faces para fora (${lado}): ${f}`);
    assert.ok(bordaAtaque.attributes.position.count > 0);
  }
});

test("capota: base em y = 0 e meias-medidas pedidas", () => {
  const c = capota({ largura: 0.6, altura: 0.5, comprimento: 1.1 });
  c.vidro.computeBoundingBox();
  const bb = c.vidro.boundingBox;
  assert.ok(Math.abs(bb.min.y) < 1e-6 && Math.abs(bb.max.y - 0.5) < 1e-6);
  assert.ok(Math.abs(bb.max.z - 1.1) < 1e-6 && Math.abs(bb.max.x - 0.6) < 1e-3);
});

test("capotas: base assentada no casco ao longo de toda a borda do recorte", async () => {
  const { CABINES, FOLGA_RECORTE, SECOES_FUSELAGEM } = await import("./medidas-nave.js");
  const malha = new THREE.Mesh(loftSecoes(SECOES_FUSELAGEM, { lados: 56, porTrecho: 8 }), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  malha.updateMatrixWorld();
  const raio = new THREE.Raycaster();
  const baixo = new THREE.Vector3(0, -1, 0);
  for (const [nome, c] of Object.entries(CABINES)) {
    for (let i = 0; i < 32; i += 1) {
      const ang = (i / 32) * Math.PI * 2;
      const x = Math.cos(ang) * (c.largura + FOLGA_RECORTE);
      const lz = Math.sin(ang) * (c.comprimento + FOLGA_RECORTE);
      const z = c.z + lz * Math.cos(c.inclinacao);
      const yBase = c.y - lz * Math.sin(c.inclinacao);
      raio.set(new THREE.Vector3(x, 10, z), baixo);
      const yCasco = raio.intersectObject(malha)[0].point.y;
      // O aro da capota (tubo de 6 cm) cobre a diferença.
      assert.ok(Math.abs(yCasco - yBase) < 0.05, `${nome}: borda a ${(yCasco - yBase).toFixed(3)} m do casco`);
    }
  }
});

const caixaDe = (geo) => {
  geo.computeBoundingBox();
  return geo.boundingBox;
};

test("pilono: de x = 0 a x = comprimento, corda em Z, espessura em Y e faces para fora", () => {
  const geo = pilono({ comprimento: 0.7, corda: 2.5, espessura: 0.42 });
  semNaN(geo);
  const bb = caixaDe(geo);
  assert.ok(Math.abs(bb.min.x) < 1e-6 && Math.abs(bb.max.x - 0.7) < 1e-6, `x ${bb.min.x}..${bb.max.x}`);
  assert.ok(Math.abs(bb.max.z - 1.25) < 0.05 && Math.abs(bb.min.z + 1.25) < 0.05, `z ${bb.min.z}..${bb.max.z}`);
  assert.ok(bb.max.y < 0.24 && bb.max.y > 0.18, `espessura ${bb.max.y}`);
  const f = fracaoParaFora(geo, (p) => new THREE.Vector3(THREE.MathUtils.clamp(p.x, 0.05, 0.65), 0, THREE.MathUtils.clamp(p.z, -0.8, 0.8)));
  assert.ok(f > 0.9, `faces para fora: ${f}`);
});

test("mancal e engrenagem: eixo em X, raios pedidos", () => {
  const m = mancal({ raio: 0.5, raioCubo: 0.38, largura: 0.17 });
  const bb = caixaDe(m.pista);
  assert.ok(Math.abs(bb.max.y - 0.5) < 1e-3 && Math.abs(bb.max.x - 0.085) < 1e-6);
  assert.equal(m.parafusos.length, 12);
  assert.ok(caixaDe(m.tampa).max.x > 0.1, "tampa para +X");
  const g = engrenagem({ raio: 0.46, dentes: 40, largura: 0.08, furo: 0.3 });
  semNaN(g);
  const bg = caixaDe(g);
  assert.ok(Math.abs(bg.max.x - 0.04) < 1e-6 && Math.abs(bg.min.x + 0.04) < 1e-6);
  const modulo = (2 * 0.46) / 40;
  assert.ok(bg.max.y <= 0.46 + modulo + 1e-6 && bg.max.y > 0.46, `externo ${bg.max.y}`);
});

test("perna do tripé: da articulação (y = 0) à sapata (y = comprimento)", () => {
  const p = pernaTripe({ comprimento: 1.9, sapata: 0.24 });
  let topo = -Infinity;
  for (const g of [...p.estrutura, ...p.cromo]) {
    semNaN(g);
    topo = Math.max(topo, caixaDe(g).max.y);
  }
  assert.ok(Math.abs(topo - 1.975) < 0.01, `ponta ${topo}`);
  const s = caixaDe(p.sapata[0]);
  assert.ok(Math.abs(s.min.y) < 1e-6 && Math.abs(s.max.x - 0.24) < 1e-6, "sapata apoia em y = 0");
});

test("segmento da escada: trilhos no comprimento e degraus espaçados", () => {
  const s = segmentoEscada({ comprimento: 2.95, largura: 0.5, degrau: 0.3, recuo: 0.04 });
  const bt = caixaDe(s.trilhos[0]);
  assert.ok(Math.abs(bt.max.y - 2.95) < 1e-6 && Math.abs(bt.min.y) < 1e-6);
  assert.ok(Math.abs(Math.abs((bt.max.x + bt.min.x) / 2) - 0.21) < 1e-6, "recuo estreita");
  assert.equal(s.degraus.length, Math.floor((2.95 - 0.12) / 0.3) + 1);
  const ultimo = caixaDe(s.degraus.at(-1));
  assert.ok(ultimo.max.y < 2.95);
});
