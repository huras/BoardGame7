import * as THREE from "three";
import { perfilCabecaEm } from "../../../../manequim-lowpoly/armadura-comum.js";
import { anelY, criarSorteio, malhaDeAneis } from "../../../../manequim-lowpoly/geometria.js";
import { criarConstrutor } from "../../comum/construtor.js";

/** Anel torneado em torno de Y. perfil = [[raio, y, tom], ...]. */
function anel(perfil, seg = 48) {
  const c = criarConstrutor({ uv: false });
  for (let i = 0; i < perfil.length - 1; i += 1) {
    const [r0, y0, k] = perfil[i], [r1, y1] = perfil[i + 1];
    const l = Math.hypot(r1 - r0, y1 - y0) || 1;
    const nr = (y1 - y0) / l, ny = -(r1 - r0) / l;
    const ini = c.total;
    for (let s = 0; s <= seg; s += 1) {
      const a = (s / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const n = [ca * nr, ny, sa * nr];
      c.vertice([ca * r0, y0, sa * r0], n, null, [k, k, k]);
      c.vertice([ca * r1, y1, sa * r1], n, null, [k, k, k]);
    }
    for (let s = 0; s < seg; s += 1) {
      const a = ini + s * 2;
      c.quad(a, a + 1, a + 3, a + 2);
    }
  }
  return c;
}

/** Anel de vedação do pescoço, no padrão de um traje de voo. */
export function geometriaAnelPescoco() {
  const c = anel([
    [0.05, -0.03, 0.6], [0.07, -0.028, 1], [0.073, -0.022, 1], [0.073, -0.012, 1], [0.069, -0.01, 0.05],
    [0.069, -0.004, 1], [0.072, -0.002, 1], [0.072, 0.012, 1], [0.068, 0.014, 0.05], [0.068, 0.019, 1],
    [0.07, 0.021, 1], [0.07, 0.03, 1], [0.066, 0.034, 0.7], [0.04, 0.03, 0.4], [0.04, 0.0, 0.3],
  ]);
  // Fecho frontal.
  const fecho = new THREE.BoxGeometry(0.026, 0.012, 0.008);
  c.anexar(fecho, new THREE.Matrix4().makeTranslation(0, 0.005, 0.073), { k: [0.7, 0.7, 0.7] });
  fecho.dispose();
  return c.geometria();
}

/** Aro de punho ou de bota, com raio unitário. */
export function geometriaAro() {
  return anel([
    [0.9, -0.12, 0.6], [1.04, -0.12, 1], [1.07, -0.08, 1], [1.07, -0.02, 0.05], [1.05, 0.03, 1], [1.07, 0.05, 1],
    [1.07, 0.1, 1], [1.03, 0.14, 0.8], [0.85, 0.14, 0.5],
  ], 36).geometria();
}

/** Quepe justo no crânio do manequim, da testa ao topo. */
export function geometriaQuepeCabeca() {
  const sorteio = criarSorteio(5);
  const aneis = [1.508, 1.532, 1.558, 1.586, 1.614, 1.64, 1.662].map((y, i) => {
    const { rx, zf, zb } = perfilCabecaEm(y);
    const folga = 0.048 + i * 0.001;
    const cz = Math.min(0.02, (zf + zb) / 2 + 0.03);
    const centro = Math.max(cz, (zf + zb) / 2);
    return anelY({
      y,
      rx: rx + folga,
      zf: zf - centro + folga,
      zb: centro - zb + folga,
      cz: centro,
    }, 24, 2.3);
  });
  return malhaDeAneis(aneis, { cor: new THREE.Color(1, 1, 1), sorteio, variacao: 0 });
}

/** Quepe dobrado sobre o alto da cabeça: uma faixa em arco com a aba frontal virada. */
export function geometriaQuepe(largura = 1) {
  const c = criarConstrutor({ cor: false });
  // Seção da faixa [avanço, altura, v]: aba dobrada na frente, topo e dobra de trás.
  const secao = [
    [0.03, -0.016, 0], [0.038, -0.004, 0.1], [0.04, 0.016, 0.25], [0.041, 0.036, 0.4], [0.04, 0.04, 0.45],
    [0.035, 0.04, 0.47], [0.033, 0.048, 0.55], [0.028, 0.054, 0.62], [0.0, 0.056, 0.72], [-0.035, 0.052, 0.82],
    [-0.046, 0.042, 0.88], [-0.05, 0.015, 0.95], [-0.046, -0.02, 1],
  ];
  const nu = 40;
  const ids = [];
  for (let i = 0; i <= nu; i += 1) {
    const u = i / nu;
    const s = u * 2 - 1;
    const a = s * 1.3;
    // Arco achatado no topo, com cantos marcados.
    const ca = Math.cos(a), sa = Math.sin(a);
    const cx = Math.sign(sa) * Math.abs(sa) ** 0.7 * 0.07 * largura;
    const cy = 0.03 + Math.abs(ca) ** 0.6 * 0.066;
    const nx = sa * 0.9, ny = ca;
    const l = Math.hypot(nx, ny);
    const ponta = (1 - 0.45 * Math.abs(s) ** 2) * (1 - 0.9 * Math.max(0, Math.abs(s) - 0.85) / 0.15);
    const dobra = Math.sin(s * 9) * 0.0015;
    ids.push(secao.map(([z, h, v]) => {
      const hh = h > 0 ? h * 0.9 * ponta + dobra * ponta : h;
      return c.vertice([cx + (nx / l) * hh, cy + (ny / l) * hh, -0.012 + z * (0.5 + 0.5 * ponta) - s * s * 0.03], [0, 1, 0], [u, v]);
    }));
  }
  for (let i = 0; i < nu; i += 1) for (let j = 0; j < secao.length - 1; j += 1) c.quad(ids[i][j], ids[i + 1][j], ids[i + 1][j + 1], ids[i][j + 1]);
  const g = c.geometria();
  g.computeVertexNormals();
  g.rotateX(-0.04);
  g.translate(0, -0.004, 0);
  g.rotateZ(0.07);
  g.computeBoundingSphere();
  return g;
}
