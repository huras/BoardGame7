import * as THREE from "three";
import { escalaTela, pontoTela } from "../layout/enquadramento.js";
import { alturaTerreno, chaoNaTela } from "../layout/layout-vale.js";
import { ARVORE_SOLITARIA } from "../layout/primeiro-plano.js";
import { criarSorteio, suave } from "../../comum/ruido.js";
import { criarConstrutor } from "../../comum/construtor.js";
import { cartaoFolha, geometriaArvore } from "../vegetacao/geometria-arvore.js";
import { criarMaterialFolhagem } from "../vegetacao/material-folhagem.js";

/** Folha larga arqueada, com nervura central. */
function folhaLarga(c, base, angulo, comprimento, largura, inclinacao, s) {
  const segs = 8;
  const dx = Math.cos(angulo);
  const dz = Math.sin(angulo);
  const lx = -dz;
  const lz = dx;
  const fase = s();
  const tom = 0.75 + s() * 0.4;
  const inicio = c.total;
  for (let i = 0; i <= segs; i += 1) {
    const t = i / segs;
    const avanco = comprimento * t * (0.4 + inclinacao * t);
    const subida = comprimento * (t * 1.1 - t * t * 0.55);
    const w = largura * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.02)) ** 0.8;
    for (let j = -1; j <= 1; j += 1) {
      const p = [base[0] + dx * avanco + lx * w * j, base[1] + subida + Math.abs(j) * w * 0.25, base[2] + dz * avanco + lz * w * j];
      const n = [-dx * 0.3 + lx * j * 0.3, 1, -dz * 0.3 + lz * j * 0.3];
      const k = tom * (0.4 + 0.6 * t) * (j === 0 ? 1.15 : 0.9);
      c.vertice(p, n, [j * 0.5 + 0.5, t], [k, k, k * 0.9], [t * 0.8, fase]);
    }
    if (i > 0) {
      const a = inicio + (i - 1) * 3;
      c.quad(a, a + 1, a + 4, a + 3);
      c.quad(a + 1, a + 2, a + 5, a + 4);
    }
  }
}

export function criarVegetacaoFrente({ grupo, moldura = grupo, atmosfera, floresta, qualidade, dirLuz }) {
  const s = criarSorteio(9090);
  const disposaveis = [];
  const malhas = [];
  const adicionar = (geo, mat, prof, pai = grupo) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    if (prof) m.customDepthMaterial = prof;
    pai.add(m);
    malhas.push(m);
    disposaveis.push(geo);
    return m;
  };
  const { folhas, tronco, prof } = floresta.materiais;
  const tela = (p) => escalaTela(Math.hypot(p[0], p[2]));

  // Arbustos grandes ao longo da borda inferior: [u, v do chão, raio na tela].
  const cartoes = criarConstrutor({ extra: 2 });
  const arbustos = [
    [-0.15, 1.08, 0.32], [0.1, 1.09, 0.28], [0.36, 1.08, 0.24], [0.56, 1.04, 0.22],
    [1.0, 1.12, 0.28], [1.18, 1.08, 0.3],
  ];
  const porLobo = Math.round(110 * Math.max(0.6, qualidade.densidade));
  for (const [u, v, tam] of arbustos) {
    const chao = chaoNaTela(u, v);
    const r = tela(chao) * tam;
    const centro = [chao[0], chao[1] + r * 0.05, chao[2]];
    for (let l = 0; l < 5; l += 1) {
      const ang = (l / 4) * Math.PI * 2 + s();
      const o = l === 0 ? 0 : r * 0.5;
      const rl = r * (l === 0 ? 0.7 : 0.5);
      const c = [centro[0] + Math.cos(ang) * o, centro[1] + (l === 0 ? r * 0.15 : -r * 0.05), centro[2] + Math.sin(ang) * o];
      for (let k = 0; k < porLobo; k += 1) {
        const a = s() * Math.PI * 2;
        const b = Math.acos(1 - s() * 1.5);
        const dd = rl * (0.3 + 0.7 * Math.sqrt(s()));
        const p = [c[0] + Math.sin(b) * Math.cos(a) * dd, c[1] + Math.cos(b) * dd * 0.8, c[2] + Math.sin(b) * Math.sin(a) * dd];
        cartaoFolha(cartoes, p, r * (0.36 + s() * 0.2), s, centro, r * 1.15, 1);
      }
    }
  }
  const geoArbustos = cartoes.geometria("aVento");
  const vento = geoArbustos.attributes.aVento;
  const pos = geoArbustos.attributes.position;
  for (let i = 0; i < vento.count; i += 1) {
    const chao = alturaTerreno(pos.getX(i), pos.getZ(i));
    vento.setX(i, suave(0, 3, pos.getY(i) - chao) * 0.4);
  }
  adicionar(geoArbustos, folhas, prof);

  // Plantas de folhas largas nos cantos.
  const largas = criarConstrutor({ extra: 2 });
  for (const [u, v, tam] of [[0.03, 1.04, 0.2], [0.11, 1.06, 0.15], [0.78, 1.05, 0.16], [0.86, 1.03, 0.2], [0.95, 1.06, 0.17]]) {
    const base = pontoTela(u, v, 10);
    const t = escalaTela(10) * tam;
    for (let k = 0; k < 9; k += 1) {
      folhaLarga(largas, base, (k / 9) * Math.PI * 2 + s() * 0.5, t * (0.7 + s() * 0.5), t * 0.09, 0.5 + s() * 0.4, s);
    }
  }
  const matLarga = criarMaterialFolhagem(atmosfera, { chave: "larga", dirLuz, cor: 0x9aa070, translucidez: 0.8, detalhe: null });
  matLarga.side = THREE.DoubleSide;
  disposaveis.push(matLarga);
  adicionar(largas.geometria("aVento"), matLarga, null, moldura);

  // Árvore solitária.
  const A = ARVORE_SOLITARIA;
  const g = geometriaArvore({ semente: 77, altura: A.altura, largura: A.altura * 0.4, cartoes: 600, galhos: 8, detalhe: 2, copa: 0.74 });
  const matHeroi = criarMaterialFolhagem(atmosfera, { mapa: folhas.map, chave: "heroi", dirLuz, cor: 0xe0e0b0, translucidez: 1.2 });
  disposaveis.push(matHeroi);
  const t = adicionar(g.tronco, tronco);
  const f = adicionar(g.folhas, matHeroi, prof);
  for (const m of [t, f]) m.position.set(A.x, A.y - 0.3, A.z);

  return {
    liberar() {
      for (const m of malhas) m.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };
}
