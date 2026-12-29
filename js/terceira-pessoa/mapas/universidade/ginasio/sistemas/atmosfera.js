import { criarFeixes } from "../../comum/luz/feixes.js";
import { CLARABOIAS, JANELAS, SALAO, alturaTelhado } from "../layout/layout-ginasio.js";
import { geometriaJanela } from "./iluminacao.js";

/** Distância percorrida pela luz até sair do salão ou tocar o piso. */
function alcance(c, d) {
  let t = -c[1] / d[1];
  const lim = [SALAO.x, 0, SALAO.z];
  for (const k of [0, 2]) if (Math.abs(d[k]) > 1e-4) t = Math.min(t, (Math.sign(d[k]) * lim[k] - c[k]) / d[k]);
  return t;
}

export function criarAtmosferaGinasio({ sol, ruido }) {
  const d = sol.map((v) => -v);
  const aberturas = [];
  if (d[1] < -0.05) {
    for (const j of JANELAS) {
      const g = geometriaJanela(j);
      const inc = g.normal[0] * d[0] + g.normal[2] * d[2];
      if (inc < 0.25) continue;
      /* Só a parte alta da janela lança luz por cima da arquibancada. */
      const centro = [g.centro[0], g.centro[1] + g.v[1] * 0.3, g.centro[2]];
      aberturas.push({ centro, u: g.u, v: [0, g.v[1] * 0.7, 0], alcance: alcance(centro, d), forca: Math.min(1, inc * 1.4) });
    }
    for (const c of CLARABOIAS) {
      const x = (c.x[0] + c.x[1]) / 2;
      const centro = [x, alturaTelhado(x), (c.z[0] + c.z[1]) / 2];
      const mx = (c.x[1] - c.x[0]) / 2;
      aberturas.push({ centro, u: [mx, alturaTelhado(x + mx) - centro[1], 0], v: [0, 0, (c.z[1] - c.z[0]) / 2], alcance: alcance(centro, d), forca: 0.8 });
    }
  }
  return criarFeixes({ aberturas, direcao: d, ruido, intensidade: 0.022 });
}
