import { ABRIGO, TELHADO, alturaTelhado, noAbrigo as P } from "../layout/layout-abrigo.js";
import { amarra, vara } from "./pecas.js";

const { largura: W, fundo: F, porta, profundidadeFundo } = ABRIGO;
export const ESTEIOS_FRENTE = [0, 2.55, W];

/** Esteios, vigas, caibros e ripas. */
export function construirEstrutura(L) {
  const h = alturaTelhado(0);
  const eixoS = [Math.cos(ABRIGO.giro), 0, Math.sin(ABRIGO.giro)];
  const eixoT = [Math.sin(ABRIGO.giro), 0, -Math.cos(ABRIGO.giro)];

  // Esteio principal, com a escora e as travessas da referência.
  const r = ABRIGO.esteio.raio;
  vara(L, P(0, -0.1, 0), P(0.01, h + 0.05, 0), r, { curva: 0.025, afina: 0.85 });
  vara(L, P(-0.24, -0.1, -0.02), P(-0.07, h, 0.02), 0.026, { curva: 0.05, afina: 0.75 });
  vara(L, P(-0.3, 1.36, -0.06), P(0.08, 1.4, -0.07), 0.024, { afina: 0.9 });
  vara(L, P(-0.26, 0.52, -0.05), P(0.07, 0.6, -0.07), 0.02);
  vara(L, P(0.08, -0.1, 0.12), P(0.03, 0.75, 0.04), 0.018);
  vara(L, P(-0.1, -0.1, 0.1), P(-0.04, 0.6, 0.05), 0.014);
  amarra(L, P(0, 1.38, -0.01), [0, 1, 0], r * 1.05);
  amarra(L, P(0, 0.6, -0.01), [0, 1, 0], r * 1.08, { voltas: 4 });
  amarra(L, P(-0.1, 1.72, 0.01), [0.1, 1, 0], 0.03, { voltas: 3 });

  for (const s of ESTEIOS_FRENTE.slice(1)) {
    vara(L, P(s, -0.1, 0), P(s, h + 0.05, 0), 0.05);
    amarra(L, P(s, h - 0.14, 0), [0, 1, 0], 0.05, { voltas: 4 });
  }
  // Viga frontal.
  vara(L, P(TELHADO.s0 + 0.15, h - 0.04, 0.02), P(TELHADO.s1 - 0.15, h - 0.04, 0.02), 0.05, { afina: 0.95 });

  // Esteios e vigas das paredes.
  const hf = alturaTelhado(F);
  for (const s of [0, porta.de, porta.ate, W]) vara(L, P(s, -0.1, F - 0.04), P(s, hf, F - 0.04), 0.045);
  vara(L, P(0, hf - 0.06, F - 0.05), P(W, hf - 0.06, F - 0.05), 0.045, { afina: 1 });
  vara(L, P(porta.de - 0.1, porta.altura + 0.03, F - 0.08), P(porta.ate + 0.1, porta.altura + 0.03, F - 0.08), 0.035, { afina: 1 });
  for (const s of [porta.de, porta.ate]) amarra(L, P(s, porta.altura + 0.03, F - 0.05), [0, 1, 0], 0.05, { voltas: 4 });

  for (const [s, dentro] of [[0, 1], [W, -1]]) {
    vara(L, P(s, -0.1, F / 2), P(s, alturaTelhado(F / 2), F / 2), 0.04);
    for (const y of [0.15, 1.25]) vara(L, P(s + dentro * 0.05, y, 0), P(s + dentro * 0.05, y + 0.03, F), 0.025, { afina: 1 });
  }
  for (const [a, b] of [[0, porta.de], [porta.ate, W]]) {
    for (const y of [0.15, 1.25]) vara(L, P(a, y, F - 0.06), P(b, y - 0.02, F - 0.06), 0.025, { afina: 1 });
  }

  // Caibros e ripas sob a palha.
  for (let s = TELHADO.s0 + 0.2; s < TELHADO.s1; s += 0.6) {
    vara(L, P(s, alturaTelhado(TELHADO.t0 + 0.1) - 0.03, TELHADO.t0 + 0.1), P(s, alturaTelhado(TELHADO.cume) - 0.03, TELHADO.cume), 0.032, { tom: 0.8, curva: 0.015 });
    vara(L, P(s, alturaTelhado(TELHADO.cume) - 0.03, TELHADO.cume), P(s, alturaTelhado(TELHADO.t1) - 0.03, TELHADO.t1), 0.03, { tom: 0.7 });
  }
  for (let t = TELHADO.t0 + 0.25; t < TELHADO.cume; t += 0.45) {
    vara(L, P(TELHADO.s0 + 0.1, alturaTelhado(t) - 0.005, t), P(TELHADO.s1 - 0.1, alturaTelhado(t) - 0.005, t), 0.016, { tom: 0.75, afina: 1 });
  }
  vara(L, P(TELHADO.s0, alturaTelhado(TELHADO.cume) - 0.08, TELHADO.cume), P(TELHADO.s1, alturaTelhado(TELHADO.cume) - 0.08, TELHADO.cume), 0.05, { afina: 1 });
  // Tirantes atravessando o vão.
  for (const s of [0.05]) {
    vara(L, P(s, h - 0.1, -0.1), P(s, h - 0.1, F), 0.035, { tom: 0.8, afina: 1 });
    amarra(L, P(s, h - 0.08, 0.02), eixoS, 0.06, { voltas: 4 });
    amarra(L, P(s, h - 0.1, 0.14), eixoT, 0.04, { voltas: 3 });
  }

  // Cômodo dos fundos.
  const t2 = F + profundidadeFundo;
  for (const s of [porta.de - 0.6, porta.ate + 0.6]) vara(L, P(s, -0.1, t2 - 0.05), P(s, alturaTelhado(t2), t2 - 0.05), 0.04, { tom: 0.6 });
}
