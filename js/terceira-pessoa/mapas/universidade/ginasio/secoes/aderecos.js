import * as THREE from "three";
import { deGeometria } from "../../comum/kit/formas.js";
import { CORREDORES, GALERIA, LADOS, MOVEIS, PISO, SALAO } from "../layout/layout-ginasio.js";
import { COR, noLado } from "./comum.js";

/* Cada adereço é montado com a frente para +Z. */

function cadeira(kit, x, z, cor) {
  const o = { cor: 0x2c3036 };
  kit.bloco("estofado", x - 0.22, 0.42, z - 0.21, x + 0.22, 0.48, z + 0.21, { cor, chanfro: 0.02 });
  kit.bloco("estofado", x - 0.21, 0.58, z - 0.25, x + 0.21, 0.88, z - 0.2, { cor, chanfro: 0.02 });
  for (const sx of [-0.19, 0.19]) {
    kit.haste("aco", [x + sx, 0, z + 0.18], [x + sx, 0.42, z + 0.18], 0.013, o);
    kit.haste("aco", [x + sx, 0, z - 0.22], [x + sx, 0.8, z - 0.23], 0.013, o);
  }
}

function banco(kit, m) {
  const cor = m.z < 0 ? COR.time : 0x8e2a26;
  const n = 10;
  for (let i = 0; i < n; i += 1) cadeira(kit, -m.largura / 2 + ((i + 0.5) * m.largura) / n, 0, cor);
  kit.bloco("fosco", -1.6, 0.48, -0.15, -1.3, 0.5, 0.2, { cor: 0xeeeeea });
  kit.bloco("fosco", 1.4, 0.48, -0.12, 1.7, 0.5, 0.22, { cor: 0xeeeeea });
}

function mesa(kit, m) {
  const w = m.largura / 2, d = m.fundo / 2;
  kit.bloco("lambri", -w, 0.76, -d, w, 0.8, d, { chanfro: 0.01 });
  kit.bloco("aco", -w + 0.02, 0, d - 0.06, w - 0.02, 0.76, d - 0.02, { cor: COR.time });
  for (const s of [-1, 1]) kit.bloco("aco", s * (w - 0.04) - 0.02, 0, -d + 0.02, s * (w - 0.04) + 0.02, 0.76, d - 0.06, { cor: COR.time });
  kit.painel("faixa", 0, 0.42, d - 0.015, 3.2, 0.5);
  kit.bloco("fosco", -0.25, 0.8, -0.2, 0.25, 0.86, 0.1, { cor: 0x1c1f24, chanfro: 0.01 });
  kit.bloco("brilho", -0.15, 0.86, -0.12, 0.15, 0.865, -0.02, { cor: 0x803020 });
  for (const x of [-1.1, 1.1]) {
    kit.bloco("fosco", x - 0.17, 0.8, -0.2, x + 0.17, 0.815, 0.03, { cor: 0x55595f });
    kit.bloco("fosco", x - 0.17, 0.81, 0.03, x + 0.17, 1.03, 0.045, { cor: 0x55595f });
  }
  for (const x of [-1.1, 0, 1.1]) cadeira(kit, x, -0.85, 0x30343a);
}

let gomo = null;
function bola(kit, x, y, z) {
  if (!gomo) {
    const g = new THREE.TorusGeometry(0.12, 0.005, 4, 20);
    gomo = deGeometria(g);
    g.dispose();
  }
  kit.esfera("fosco", x, y, z, 0.12, { cor: 0xc8642a, lados: 14 });
  kit.forma("fosco", gomo, x, y, z, { cor: 0x1a1210 });
  kit.forma("fosco", gomo, x, y, z, { cor: 0x1a1210, giro: Math.PI / 2 });
}

function carrinho(kit, m) {
  const w = m.largura / 2 - 0.03, d = m.fundo / 2 - 0.03;
  const o = { cor: 0x2c3036 };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    kit.haste("aco", [sx * w, 0.1, sz * d], [sx * w, 1.0, sz * d], 0.016, o);
    kit.esfera("fosco", sx * w, 0.05, sz * d, 0.05, { cor: 0x151515, lados: 8 });
  }
  for (const y of [0.3, 0.72]) {
    for (const sz of [-0.1, 0.1]) kit.haste("aco", [-w, y, sz], [w, y, sz], 0.012, o);
    for (const sx of [-1, 1]) kit.haste("aco", [sx * w, y, -d], [sx * w, y, d], 0.012, o);
    for (let i = 0; i < 4; i += 1) bola(kit, -0.42 + i * 0.28, y + 0.08, 0);
  }
  for (const sz of [-1, 1]) kit.haste("aco", [-w, 1.0, sz * d], [w, 1.0, sz * d], 0.016, o);
}

function extintor(kit) {
  kit.bloco("fosco", -0.16, 1.75, 0, 0.16, 2.07, 0.01, { cor: 0xc8201c });
  kit.bloco("fosco", -0.04, 1.81, 0.01, 0.04, 2.0, 0.013, { cor: 0xffffff });
  kit.bloco("aco", -0.05, 1.2, 0, 0.05, 1.35, 0.06, { cor: 0x333333 });
  kit.cilindro("aco", 0, 1.15, 0.13, 0.08, 0.46, { cor: 0xc8201c, lados: 14 });
  kit.esfera("aco", 0, 1.38, 0.13, 0.08, { cor: 0xc8201c, achatar: 0.6 });
  kit.cilindro("metal", 0, 1.46, 0.13, 0.02, 0.08, { cor: 0xbbbbbb });
  kit.bloco("fosco", -0.02, 1.5, 0.11, 0.1, 1.52, 0.15, { cor: 0x151515 });
  kit.haste("fosco", [0.02, 1.46, 0.13], [0.12, 1.1, 0.15], 0.012, { cor: 0x151515 });
}

export function montarAderecos(kit) {
  kit.zona("aderecos");
  const montar = { banco, mesa, carrinho };
  for (const m of MOVEIS) kit.em(m.x, 0, m.z, m.giro, () => montar[m.tipo](kit, m));

  /* Extintores ao lado de cada saída e nos patamares. */
  for (const c of CORREDORES) {
    noLado(kit, LADOS[c.lado], () => kit.em(c.lado === "oeste" ? c.s + Math.sign(c.s) * 1.9 : c.s - 1.9, 0, -0.04, Math.PI, () => extintor(kit)));
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    kit.em(sx * SALAO.x, GALERIA, sz * 21.5, -sx * (Math.PI / 2), () => extintor(kit));
  }

  /* Estandartes na parede leste e faixa na cabeceira sul. */
  for (const z of [-15.625, -9.375, -3.125, 3.125, 9.375, 15.625]) {
    kit.em(SALAO.x, 7.4, z, -Math.PI / 2, () => {
      kit.haste("aco", [-0.8, 1.45, 0.08], [0.8, 1.45, 0.08], 0.025, { cor: COR.aco });
      kit.painel("estandarte", 0, 0, 0.08, 1.4, 2.8);
    });
  }
  kit.em(0, 11.2, SALAO.z, Math.PI, () => {
    kit.bloco("aco", -3.6, -0.6, 0, 3.6, 0.6, 0.08, { cor: COR.aco });
    kit.painel("faixa", 0, 0, 0.085, 7.0, 1.09);
  });

  /* Lixeiras nos patamares. */
  for (const sz of [-1, 1]) {
    const x = -(SALAO.x - 0.5), z = sz * (PISO.z + 5.6);
    kit.cilindro("aco", x, GALERIA + 0.4, z, 0.25, 0.8, { cor: 0x5a6470, lados: 16 });
    kit.cilindro("fosco", x, GALERIA + 0.81, z, 0.2, 0.02, { cor: 0x151515, lados: 16 });
    kit.colisor(x - 0.25, GALERIA, z - 0.25, x + 0.25, GALERIA + 0.8, z + 0.25, "movel");
  }
}
