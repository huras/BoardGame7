import * as THREE from "three";
import { criarConstrutor } from "../../../menus/comum/construtor.js";
import { criarRuido, criarSorteio, misturar, suave } from "../../../menus/comum/ruido.js";
import { cartao } from "../../ponte-selva/vegetacao/geometrias.js";
import { ARVORE_MESTRA, TRONCO_DIREITO, alturaTerreno, distanciaDasCabanas } from "../layout/layout-vila.js";

const V2 = Math.PI * 2;

function curva(pontos, n) {
  const c = new THREE.CatmullRomCurve3(pontos.map((p) => new THREE.Vector3(...p)));
  return c.getSpacedPoints(n).map((p) => p.toArray());
}

/** Um cipó longo pendurado ou em laço entre dois apoios. */
function cipo(caule, folhas, a, comp, s, b = null) {
  const fase = s();
  const pts = [];
  const n = 14;
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    if (b) pts.push([misturar(a[0], b[0], t), misturar(a[1], b[1], t) - Math.sin(t * Math.PI) * comp, misturar(a[2], b[2], t)]);
    else pts.push([a[0] + Math.sin(t * 4 + fase * 6) * 0.18 * t, a[1] - t * comp, a[2] + Math.cos(t * 3 + fase * 5) * 0.15 * t]);
  }
  const balanco = (t) => (b ? Math.sin(t * Math.PI) : t) * 0.8;
  caule.tubo(pts, pts.map((_, i) => (b ? 0.04 : misturar(0.05, 0.015, i / n))), 4, { k: [0.7, 0.85, 0.55], e: (t) => [balanco(t), fase] });
  const total = b ? Math.hypot(b[0] - a[0], b[2] - a[2]) : comp;
  for (let i = 0; i < total * 10; i += 1) {
    const t = s();
    const f = t * n;
    const k = Math.min(n - 1, Math.floor(f));
    const base = pts[k].map((v, j) => misturar(v, pts[k + 1][j], f - k));
    const ang = s() * V2;
    const tam = 0.22 + s() * 0.22;
    const dir = [Math.cos(ang) * 0.6, -0.8, Math.sin(ang) * 0.6];
    const lado = [-Math.sin(ang), 0, Math.cos(ang)];
    const ponta = base.map((v, j) => v + dir[j] * tam);
    const tom = 0.65 + s() * 0.45;
    const ids = [[base, -1, 0], [base, 1, 0], [ponta, 1, 1], [ponta, -1, 1]].map(([p, l, v]) =>
      folhas.vertice([p[0] + lado[0] * l * tam * 0.35, p[1], p[2] + lado[2] * l * tam * 0.35], [Math.cos(ang), 0.6, Math.sin(ang)], [l < 0 ? 0 : 1, v], [tom, tom, tom], [balanco(t), fase]));
    folhas.quad(...ids);
  }
}

/** Árvore-mestra inclinada à esquerda e o tronco fino que emoldura a direita. */
export function criarArvoreMestra({ grupo, fisica, recursos }) {
  const raiz = new THREE.Group();
  raiz.name = "vila-selva:arvore-mestra";
  grupo.add(raiz);
  const s = criarSorteio(1717);
  const ruido = criarRuido(77);
  const casca = criarConstrutor({ extra: 2 });
  const folhas = criarConstrutor({ extra: 2 });
  const caules = criarConstrutor({ extra: 2 });
  const pendentes = criarConstrutor({ extra: 2 });
  const colisores = [];

  const A = ARVORE_MESTRA;
  const y0 = alturaTerreno(A.x, A.z);
  const H = A.altura;
  const vento = (t, p) => [suave(4, H + 4, p[1] - y0) * 0.35, 0.3];
  const tomCasca = (t, p) => {
    const v = 0.6 + suave(0, 10, p[1] - y0) * 0.35 + ruido(p[0] * 2, p[1] * 2) * 0.08;
    return [v, v * 1.02, v * 0.95];
  };
  const P = (x, y, z) => [A.x + x, y0 + y, A.z + z];

  /* Fuste inclinado para dentro da clareira. */
  const fuste = curva([P(0, -1.5, 0), P(0.8, 3, 0), P(2.8, 6.5, -0.6), P(5.2, 10, -1.4), P(6.8, 14, -2.2)], 24);
  const raioF = fuste.map((_, i) => misturar(1.15, 0.42, (i / (fuste.length - 1)) ** 0.8));
  casca.tubo(fuste, raioF, 18, {
    k: tomCasca, e: vento, escalaUv: 0.35,
    deformar: (ang, t, l) => 1 + ruido(Math.cos(ang) * 1.5 + l * 0.6, Math.sin(ang) * 1.5) * 0.12 + (1 - suave(0, 0.2, t)) * 0.35 * Math.max(0, Math.cos(ang * 6)) ** 2,
  });

  /* Raízes tabulares. */
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * V2 + s() * 0.4;
    const alcance = 2.6 + s() * 1.6;
    const fx = A.x + Math.cos(a) * alcance;
    const fz = A.z + Math.sin(a) * alcance;
    const fim = [fx, alturaTerreno(fx, fz) - 0.4, fz];
    const pts = curva([P(Math.cos(a) * 0.5, 2.8, Math.sin(a) * 0.5), P(Math.cos(a) * 1.3, 1.0, Math.sin(a) * 1.3), [misturar(A.x, fx, 0.65), misturar(y0, fim[1], 0.8) + 0.4, misturar(A.z, fz, 0.65)], fim], 10);
    casca.tubo(pts, pts.map((_, k) => misturar(0.42, 0.08, k / 10)), 8, {
      k: tomCasca, e: [0, 0], escalaUv: 0.4,
      deformar: (ang) => 0.55 + 0.9 * Math.abs(Math.cos(ang)) ** 3,
    });
  }

  /* Galhos espalhados. */
  const galhos = [
    { de: 13, pts: [P(6, 9.5, 1), P(7.8, 10.5, 3), P(8.5, 12, 5)], r: 0.45 },
    { de: 17, pts: [P(6.5, 12.5, -5.5), P(8.5, 13.5, -8.5), P(10, 14.5, -10.5)], r: 0.38 },
    { de: 16, pts: [P(1.5, 12, -2), P(-2, 13.5, -2.5), P(-4.5, 15, -2)], r: 0.36 },
    { de: 20, pts: [P(6.5, 14.5, 1.5), P(7.5, 16, 4.5), P(8, 16.5, 6.5)], r: 0.3 },
    { de: 22, pts: [P(8.5, 16, -2.5), P(10, 18, -3.5), P(11, 19, -4)], r: 0.28 },
    { de: 11, pts: [P(1, 8.5, 2), P(0, 9.5, 4.5), P(-0.5, 10.5, 6)], r: 0.26 },
  ];
  const centroCopa = P(3.5, 15.5, 1);
  const apoios = [];
  for (const g of galhos) {
    const pts = curva([fuste[g.de], ...g.pts], 12);
    casca.tubo(pts, pts.map((_, i) => misturar(g.r, 0.06, i / 12)), 10, { k: tomCasca, e: vento, escalaUv: 0.4 });
    apoios.push(pts[6], pts[9]);
    for (let k = 0; k < 4; k += 1) {
      const q = pts[5 + k * 2];
      const ang = s() * V2;
      const r = 1.5 + s() * 1.5;
      const t0 = [q[0] + Math.cos(ang) * r, q[1] + 1 + s() * 1.5, q[2] + Math.sin(ang) * r];
      casca.tubo(curva([q, [misturar(q[0], t0[0], 0.5), misturar(q[1], t0[1], 0.4), misturar(q[2], t0[2], 0.5)], t0], 5), [0.1, 0.08, 0.06, 0.05, 0.03, 0.02], 5, { k: tomCasca, e: vento });
      for (let i = 0; i < 18; i += 1) {
        const p = [t0[0] + (s() - 0.5) * 3.2, t0[1] + (s() - 0.4) * 1.8, t0[2] + (s() - 0.5) * 3.2];
        cartao(folhas, p, 1.3 + s() * 0.8, s, centroCopa, 11, H + 6);
      }
    }
  }
  /* Copa densa. */
  for (let i = 0; i < 26; i += 1) {
    const ang = s() * V2;
    const r = Math.sqrt(s()) * 7.5;
    const c = [centroCopa[0] + Math.cos(ang) * r, centroCopa[1] + (s() - 0.3) * 4 + (1 - r / 7.5) * 2, centroCopa[2] + Math.sin(ang) * r * 0.7];
    for (let k = 0; k < 16; k += 1) {
      const p = [c[0] + (s() - 0.5) * 3.6, c[1] + (s() - 0.5) * 2, c[2] + (s() - 0.5) * 3.6];
      cartao(folhas, p, 1.8 + s() * 1.0, s, centroCopa, 12, H + 6);
    }
  }
  /* Longos cipós. */
  for (const q of apoios) {
    const livre = distanciaDasCabanas(q[0], q[2]) < 1.5 ? 7.5 : 3;
    const comp = Math.min(q[1] - y0 - livre, 3 + s() * 6);
    cipo(caules, pendentes, q, comp, s);
  }
  for (let i = 0; i < 4; i += 1) {
    const a = apoios[i * 3];
    const b = apoios[(i * 3 + 4) % apoios.length];
    cipo(caules, pendentes, a, 2 + s() * 2, s, b);
  }
  colisores.push(fisica.adicionarCaixa({ x: A.x + 0.2, y: y0 + 2, z: A.z }, { x: 1.1, y: 3, z: 1.1 }));

  /* Tronco esguio à direita. */
  const D = TRONCO_DIREITO;
  const yd = alturaTerreno(D.x, D.z);
  const Q = (x, y, z) => [D.x + x, yd + y, D.z + z];
  const fuso = curva([Q(0, -1, 0), Q(-0.3, 5, 0.2), Q(-1.0, 11, 0.4), Q(-2.2, D.altura, 0.2)], 18);
  casca.tubo(fuso, fuso.map((_, i) => misturar(0.42, 0.16, i / 18)), 12, {
    k: (t, p) => { const v = 0.6 + suave(0, 8, p[1] - yd) * 0.35; return [v, v, v * 0.95]; },
    e: (t) => [t * 0.4, 0.6],
    escalaUv: 0.5,
    deformar: (ang, t, l) => 1 + (1 - suave(0, 0.12, t)) * 0.5 * Math.max(0, Math.cos(ang * 4)),
  });
  const cc = Q(-2.4, D.altura + 1, 0.2);
  const ramos = [Q(-3.2, 13.5, 0.5), Q(-1, 15, -3), Q(1.5, 15.5, 2)];
  for (const r of ramos) {
    const base = fuso[11 + Math.floor(s() * 4)];
    const pts = curva([base, [(base[0] + r[0]) / 2, (base[1] + r[1]) / 2 + 0.4, (base[2] + r[2]) / 2], r], 8);
    casca.tubo(pts, pts.map((_, i) => misturar(0.13, 0.03, i / 8)), 6, { k: [0.85, 0.85, 0.8], e: [0.3, 0.6] });
    cipo(caules, pendentes, pts[6], Math.min(pts[6][1] - yd - 3, 6 + s() * 5), s);
    for (let i = 0; i < 24; i += 1) cartao(folhas, [r[0] + (s() - 0.5) * 3, r[1] + s() * 2, r[2] + (s() - 0.5) * 3], 1.4 + s() * 0.6, s, cc, 6, D.altura + 4);
  }
  for (let i = 0; i < 120; i += 1) {
    const a = s() * V2;
    const r = Math.sqrt(s()) * 4;
    cartao(folhas, [cc[0] + Math.cos(a) * r, cc[1] + (s() - 0.5) * 3, cc[2] + Math.sin(a) * r], 1.6 + s() * 0.8, s, cc, 6, D.altura + 4);
  }
  cipo(caules, pendentes, ramos[0], 3, s, ramos[2]);
  colisores.push(fisica.adicionarCaixa({ x: D.x, y: yd + 2, z: D.z }, { x: 0.4, y: 3, z: 0.4 }));

  const { materiais: m, profundidades: prof } = recursos;
  const geos = [];
  const malha = (c, mat, pr, nome, pai) => {
    const g = c.geometria("aVento");
    geos.push(g);
    const o = new THREE.Mesh(g, mat);
    o.name = nome;
    o.castShadow = true;
    o.receiveShadow = true;
    o.customDepthMaterial = pr;
    pai.add(o);
    return o;
  };
  const copa = new THREE.Group();
  copa.name = "copa";
  raiz.add(copa);
  malha(casca, m.casca, prof.casca, "tronco", raiz);
  malha(folhas, m.folhas.copa, prof.copa, "folhas", copa);
  malha(caules, m.casca, prof.casca, "cipos", copa);
  malha(pendentes, m.folhas.larga, prof.larga, "folhas-cipo", copa);

  return {
    grupo: raiz,
    copa,
    colisores,
    marcas: [
      { c: { x: A.x + 0.2, y: y0 + 2, z: A.z }, h: { x: 1.1, y: 3, z: 1.1 }, giro: 0 },
      { c: { x: D.x, y: yd + 2, z: D.z }, h: { x: 0.4, y: 3, z: 0.4 }, giro: 0 },
    ],
    liberar() {
      for (const c of colisores) fisica.removerColisor(c);
      for (const g of geos) g.dispose();
      raiz.removeFromParent();
    },
  };
}
