import { criarRuido } from "../../comum/ruido.js";
import { ABRIGO, alturaTelhado, noAbrigo as P } from "../layout/layout-abrigo.js";
import { fiapo, grade, vara } from "./pecas.js";

const ruido = criarRuido(61);
const { largura: W, fundo: F, porta, profundidadeFundo } = ABRIGO;

/**
 * Painel de junco entre dois pontos (s, t). `topo(s, t)` e `base` delimitam a altura.
 * Faixas estreitas ficam de fora para a luz do dia vazar.
 */
function painel(L, [sa, ta], [sb, tb], { base = -0.05, topo = (s, t) => alturaTelhado(t) + 0.05, frestas = 0.06, tom = 1 } = {}) {
  const comp = Math.hypot(sb - sa, tb - ta);
  const ds = (sb - sa) / comp, dt = (tb - ta) / comp;
  const o = P(0, 0, 0), q = P(-dt, 0, ds);
  const n = [q[0] - o[0], 0, q[2] - o[2]];
  // A face da frente olha para o centro do cômodo.
  const meio = P(W / 2, 0, F / 2), ini = P(sa, 0, ta);
  if (n[0] * (meio[0] - ini[0]) + n[2] * (meio[2] - ini[2]) < 0) { n[0] = -n[0]; n[2] = -n[2]; }
  const sem = L.s() * 30;
  let x = 0;
  while (x < comp - 0.01) {
    const larg = Math.min(comp - x, 0.25 + L.s() * 0.5);
    const x0 = x;
    const k = tom * (0.85 + L.s() * 0.25);
    grade(L.junco, Math.max(2, Math.round(larg * 8)), 8, (u, v) => {
      const d = x0 + larg * u;
      const s = sa + ds * d, t = ta + dt * d;
      const y = base + (topo(s, t) - base) * v;
      const bojo = ruido(sem + d * 1.5, y * 1.2) * 0.025;
      return { p: P(s - dt * bojo, y, t + ds * bojo), n, uv: [d + sem, y], k: k * (0.65 + 0.35 * Math.min(1, y / 0.6 + 0.1)) };
    });
    x += larg;
    if (frestas > 0 && x < comp - 0.1 && L.s() < 0.7) x += frestas * (0.2 + L.s() * 0.5);
  }
}

export function construirParedes(L) {
  const { s } = L;
  painel(L, [0, 0.02], [0, F], { frestas: 0.025 });
  painel(L, [W, 0], [W, F], { frestas: 0.03 });
  painel(L, [0, F], [porta.de, F], { frestas: 0.03 });
  painel(L, [porta.ate, F], [W, F], { frestas: 0.03 });
  painel(L, [porta.de, F], [porta.ate, F], { base: porta.altura, frestas: 0 });

  // Cômodo escuro atrás da porta, com frestas altas.
  const a = porta.de - 0.6, b = porta.ate + 0.6, t2 = F + profundidadeFundo;
  painel(L, [a, F], [a, t2], { frestas: 0, tom: 0.25 });
  painel(L, [b, F], [b, t2], { frestas: 0, tom: 0.25 });
  painel(L, [a, t2], [b, t2], { frestas: 0.012, tom: 0.2 });

  // Feixe de varas encostado ao lado da porta.
  for (let i = 0; i < 9; i += 1) {
    const x = porta.de - 0.45 + s() * 0.3;
    vara(L, P(x - 0.1, -0.05, F - 0.35 - s() * 0.15), P(x + 0.15 + s() * 0.1, 1.5 + s() * 0.4, F - 0.08), 0.012 + s() * 0.01, { tom: 0.8 });
  }
  for (let i = 0; i < 6; i += 1) {
    const x = porta.ate + 0.15 + s() * 0.4;
    vara(L, P(x, -0.05, F + 0.5 + s() * 0.3), P(x + 0.3, 1.6, F + 0.9), 0.02, { tom: 0.6 });
  }

  // Juncos em relevo quebram a regularidade dos painéis.
  const juncos = Math.round(160 * L.detalhe);
  for (let i = 0; i < juncos; i += 1) {
    const r = 0.006 + s() * 0.008, tom = 0.6 + s() * 0.6, topo = 0.8 + s() * 1.4;
    if (i % 2) {
      const t = 0.05 + s() * (F - 0.1);
      vara(L, P(0.02, -0.05, t), P(0.02, topo, t + (s() - 0.5) * 0.08), r, { tom, lados: 4, curva: 0.01 });
    } else {
      const x = s() * W;
      if (x > porta.de - 0.05 && x < porta.ate + 0.05) continue;
      vara(L, P(x, -0.05, F - 0.02), P(x + (s() - 0.5) * 0.08, topo, F - 0.02), r, { tom, lados: 4, curva: 0.01 });
    }
  }

  // Palha solta no alto das paredes.
  const n = Math.round(400 * L.detalhe);
  for (let i = 0; i < n; i += 1) {
    const t = s() * F;
    fiapo(L, P(0.03, alturaTelhado(t) - 0.02, t), [0.2, -1, 0], 0.1 + s() * 0.25, { balanco: 0, queda: 0, tom: 0.7 });
  }
}
