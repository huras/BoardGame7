import { assarGradeLuz, emissor } from "../../comum/luz/grade-luz.js";
import { ARQUIBANCADAS, CLARABOIAS, DIRECAO_SOL, GALERIA, JANELAS, LUMINARIAS, PATAMARES, PISO, SALAO, alturaTelhado } from "../layout/layout-ginasio.js";

export const VOLUME_INTERNO = { min: [-SALAO.x, 0, -SALAO.z], max: [SALAO.x, SALAO.cumeeira, SALAO.z] };

const NORMAL = { oeste: [1, 0, 0], leste: [-1, 0, 0], norte: [0, 0, 1], sul: [0, 0, -1] };

/** Centro e meios-lados de uma janela no espaço do prédio. */
export function geometriaJanela(j) {
  const c = (j.c[0] + j.c[1]) / 2, y = (j.y[0] + j.y[1]) / 2;
  const mc = (j.c[1] - j.c[0]) / 2, my = (j.y[1] - j.y[0]) / 2;
  const n = NORMAL[j.fachada];
  const lateral = n[0] !== 0;
  return { centro: lateral ? [-n[0] * SALAO.x, y, c] : [c, y, -n[2] * SALAO.z], u: lateral ? [0, 0, mc] : [mc, 0, 0], v: [0, my, 0], normal: n };
}

const nucleo = (s) => ({ x: [-SALAO.x, -PISO.x], z: s < 0 ? [-PISO.z, -13.4] : [13.4, PISO.z] });

/** Volumes simplificados das arquibancadas para a luz. */
function obstaculos() {
  const lista = [];
  const caixa = (r, y) => lista.push({ min: [r.x[0], -1, r.z[0]], max: [r.x[1], y, r.z[1]] });
  for (const a of ARQUIBANCADAS) {
    const meio = (a.d0 + a.dFim) / 2;
    if (a.y > 1) caixa(a.ref.ret(a.s[0], a.s[1], 0, a.d0), a.y);
    caixa(a.ref.ret(a.s[0], a.s[1], a.d0, meio), (a.y + a.topo) / 2 - 0.4);
    caixa(a.ref.ret(a.s[0], a.s[1], meio, a.fundo), a.topo - 0.4);
  }
  for (const s of [-1, 1]) caixa(nucleo(s), GALERIA);
  for (const p of PATAMARES) caixa(p, GALERIA);
  return lista;
}

const k = (c, f) => c.map((v) => v * f);

/** Cena de luz indireta do salão. `sol` é a direção para o sol no espaço local. */
export function cenaDeLuz(sol = DIRECAO_SOL) {
  const ceu = [0.72, 0.86, 1.15];
  const quente = [1.0, 0.62, 0.32];
  const emissores = [];
  for (const j of JANELAS) {
    const g = geometriaJanela(j);
    const deFrente = Math.max(0, -(g.normal[0] * sol[0] + g.normal[2] * sol[2]));
    const centro = g.centro.map((v, i) => v + g.normal[i] * 0.1);
    emissores.push(emissor(centro, g.u, g.v, g.normal, k(ceu, 4.5 + deFrente * 1.5)));
    /* Rebatimento quente da mancha de sol projetada no piso. */
    if (deFrente > 0.2 && sol[1] > 0.1) {
      const topo = g.centro[1] + g.v[1] * 0.4;
      const t = topo / sol[1];
      const x = Math.max(-PISO.x + 2, Math.min(PISO.x - 2, g.centro[0] - sol[0] * t));
      const z = Math.max(-PISO.z + 2, Math.min(PISO.z - 2, g.centro[2] - sol[2] * t));
      emissores.push(emissor([x, 0.05, z], [3, 0, 0], [0, 0, 2.6], [0, 1, 0], k(quente, 2.2 * deFrente)));
    }
  }
  for (const c of CLARABOIAS) {
    const x = (c.x[0] + c.x[1]) / 2, z = (c.z[0] + c.z[1]) / 2;
    emissores.push(emissor([x, alturaTelhado(x) - 0.2, z], [1.5, 0, 0], [0, 0, 2.1], [0, -1, 0], k(ceu, 6)));
  }
  for (const [x, y, z] of LUMINARIAS) emissores.push(emissor([x, y, z], [0.6, 0, 0], [0, 0, 0.6], [0, -1, 0], [9, 8.2, 7]));
  /* Rebatimento geral do assoalho. */
  for (const x of [-6, 6]) for (const z of [-12, 0, 12]) emissores.push(emissor([x, 0.05, z], [6, 0, 0], [0, 0, 6], [0, 1, 0], k(quente, 0.55)));

  return {
    caixa: VOLUME_INTERNO,
    resolucao: [20, 12, 25],
    obstaculos: obstaculos(),
    emissores,
    preenchimento: { cima: [0.7, 0.75, 0.85], lado: [0.62, 0.64, 0.7], baixo: [0.8, 0.66, 0.54] },
    alcanceOclusao: 5,
    rebote: 0.3,
  };
}

export const assarLuzGinasio = (sol) => assarGradeLuz(cenaDeLuz(sol));

export const SONDA = { posicao: [0, 5, 0], min: [-SALAO.x, 0, -SALAO.z], max: [SALAO.x, 15.5, SALAO.z] };
