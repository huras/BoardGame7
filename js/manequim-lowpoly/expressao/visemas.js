/**
 * Formas de boca da fala (visemas), no padrão da folha de referência.
 * `boca` traz só os campos que mudam em relação à boca neutra.
 * `dominancia` diz o quanto o visema impõe a forma sobre os vizinhos na coarticulação:
 * fechamentos (B, M, P) e dentes no lábio (F, V) precisam acontecer mesmo em fala rápida,
 * por isso pesam várias vezes mais que as vogais, que cedem ao contexto.
 * `antecipa` (s) é quanto antes do início a forma já começa a aparecer; `solta` (s), quanto dura depois.
 */
export const VISEMAS = {
  repouso: { boca: {}, dominancia: 0.35, antecipa: 0.1, solta: 0.12 },
  A: {
    boca: { abertura: 0.78, largura: 1.08, dentesSup: 0.55, dentesInf: 0.2, lingua: 0.55 },
    dominancia: 0.5,
    antecipa: 0.07,
    solta: 0.08,
  },
  E: {
    boca: { abertura: 0.48, largura: 1.16, dentesSup: 0.8, dentesInf: 0.45, lingua: 0.3 },
    dominancia: 0.5,
    antecipa: 0.07,
    solta: 0.08,
  },
  I: {
    boca: { abertura: 0.28, largura: 1.24, cantos: 0.12, dentesSup: 0.9, dentesInf: 0.75, lingua: 0.1 },
    dominancia: 0.5,
    antecipa: 0.07,
    solta: 0.08,
  },
  O: {
    boca: { abertura: 0.62, largura: 0.72, arredondar: 0.85, dentesSup: 0.2, lingua: 0.35 },
    dominancia: 0.55,
    antecipa: 0.09,
    solta: 0.08,
  },
  U: {
    boca: { abertura: 0.32, largura: 0.56, arredondar: 1, dentesSup: 0.3, dentesInf: 0.1 },
    dominancia: 0.6,
    antecipa: 0.1,
    solta: 0.08,
  },
  BMP: { boca: { abertura: 0, largura: 0.94 }, dominancia: 4, antecipa: 0.035, solta: 0.03 },
  FV: { boca: { abertura: 0.07, largura: 1.02, dentesSup: 1 }, dominancia: 2.5, antecipa: 0.04, solta: 0.035 },
  L: {
    boca: { abertura: 0.36, largura: 1.04, dentesSup: 0.7, dentesInf: 0.5, lingua: 0.95 },
    dominancia: 0.55,
    antecipa: 0.05,
    solta: 0.05,
  },
  R: {
    boca: { abertura: 0.3, largura: 0.9, arredondar: 0.3, dentesSup: 0.6, dentesInf: 0.5, lingua: 0.45 },
    dominancia: 0.5,
    antecipa: 0.05,
    solta: 0.05,
  },
  CH: {
    boca: { abertura: 0.24, largura: 0.84, arredondar: 0.55, dentesSup: 0.9, dentesInf: 0.9 },
    dominancia: 0.7,
    antecipa: 0.07,
    solta: 0.05,
  },
  consoante: {
    boca: { abertura: 0.2, largura: 1.06, dentesSup: 0.9, dentesInf: 0.9, lingua: 0.15 },
    dominancia: 0.42,
    antecipa: 0.05,
    solta: 0.05,
  },
  QW: { boca: { abertura: 0.18, largura: 0.55, arredondar: 1 }, dominancia: 0.8, antecipa: 0.08, solta: 0.05 },
};

export const NOMES_VISEMAS = Object.keys(VISEMAS);
