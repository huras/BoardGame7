/**
 * Golpes corpo a corpo (sem Three.js). As poses ficam no espaço do corpo (+Z à frente, -X à
 * direita), em metros a partir do ombro ou do quadril do lado que golpeia.
 * `mao`: posição do punho · `cabo`: direção do cabo da arma · `torcao` e `inclina`: giro do tronco
 * · `pe`: posição do pé em relação ao quadril · `baixa`: quanto o corpo desce.
 */
export const GOLPES = {
  soco: {
    lado: "Right", membro: "braco", recuo: 0.1, avanco: 0.08, pausa: 0.06, volta: 0.2, alcance: 1.7,
    preparo: { mao: [-0.05, -0.12, 0.02], cabo: [0, 1, 0.3], torcao: -0.45, inclina: -0.05 },
    impacto: { mao: [0.14, -0.06, 0.52], cabo: [0, 1, 0.2], torcao: 0.5, inclina: 0.12 },
  },
  gancho: {
    lado: "Left", membro: "braco", recuo: 0.1, avanco: 0.09, pausa: 0.06, volta: 0.2, alcance: 1.7,
    preparo: { mao: [0.22, -0.1, 0.05], cabo: [0, 1, 0.3], torcao: 0.5, inclina: 0 },
    impacto: { mao: [-0.3, -0.04, 0.4], cabo: [-0.6, 0.8, 0.2], torcao: -0.55, inclina: 0.1 },
  },
  machadinha: {
    lado: "Right", membro: "braco", recuo: 0.16, avanco: 0.1, pausa: 0.08, volta: 0.26, alcance: 1.9,
    preparo: { mao: [-0.22, 0.26, 0.02], cabo: [-0.3, 0.9, -0.4], torcao: -0.5, inclina: -0.12 },
    impacto: { mao: [0.18, -0.3, 0.48], cabo: [0.3, 0.2, 1], torcao: 0.45, inclina: 0.25 },
  },
  talho: {
    lado: "Right", membro: "braco", recuo: 0.14, avanco: 0.1, pausa: 0.07, volta: 0.24, alcance: 1.9,
    preparo: { mao: [-0.38, 0.02, 0.0], cabo: [-0.8, 0.5, -0.2], torcao: -0.7, inclina: 0 },
    impacto: { mao: [0.32, -0.12, 0.45], cabo: [0.8, 0.15, 0.7], torcao: 0.6, inclina: 0.1 },
  },
  chute: {
    lado: "Right", membro: "perna", recuo: 0.14, avanco: 0.09, pausa: 0.08, volta: 0.24, alcance: 1.9,
    preparo: { pe: [-0.02, -0.35, 0.25], torcao: -0.2, inclina: -0.1 },
    impacto: { pe: [0.05, -0.12, 0.82], torcao: 0.25, inclina: -0.3 },
  },
  rasteira: {
    lado: "Right", membro: "perna", recuo: 0.18, avanco: 0.14, pausa: 0.08, volta: 0.3, alcance: 2.0,
    preparo: { pe: [-0.7, -0.45, -0.1], torcao: -0.8, inclina: 0.35, baixa: 0.38 },
    impacto: { pe: [0.4, -0.6, 0.72], torcao: 0.8, inclina: 0.4, baixa: 0.38 },
  },
  investida: {
    lado: "Right", membro: "braco", recuo: 0.2, avanco: 0.22, pausa: 0.1, volta: 0.3, alcance: 2.0,
    preparo: { mao: [-0.22, 0.28, 0.0], cabo: [-0.2, 0.9, -0.4], torcao: -0.4, inclina: -0.15 },
    impacto: { mao: [0.15, -0.3, 0.5], cabo: [0.1, 0.2, 1], torcao: 0.35, inclina: 0.4 },
  },
};

/** Guarda de luta: punhos erguidos. */
export const GUARDA_LUTA = {
  Right: { mao: [0.06, -0.12, 0.26], cabo: [0.1, 1, 0.35] },
  Left: { mao: [-0.08, -0.08, 0.3], cabo: [-0.1, 1, 0.3] },
};

export function duracaoGolpe(g) {
  return g.recuo + g.avanco + g.pausa + g.volta;
}

export function instanteImpacto(g) {
  return g.recuo + g.avanco;
}

const suave = (t) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

/** Pesos do preparo e do impacto no instante `t`. */
export function faseDoGolpe(g, t, saida = { fase: "pronta", preparo: 0, impacto: 0 }) {
  if (!g || t < 0 || t >= duracaoGolpe(g)) {
    saida.fase = "pronta";
    saida.preparo = 0;
    saida.impacto = 0;
  } else if (t < g.recuo) {
    saida.fase = "preparo";
    saida.preparo = suave(t / g.recuo);
    saida.impacto = 0;
  } else if (t < g.recuo + g.avanco) {
    const u = (t - g.recuo) / g.avanco;
    saida.fase = "avanco";
    saida.preparo = 1 - u;
    saida.impacto = 1 - (1 - u) ** 2;
  } else if (t < g.recuo + g.avanco + g.pausa) {
    saida.fase = "impacto";
    saida.preparo = 0;
    saida.impacto = 1;
  } else {
    saida.fase = "volta";
    saida.preparo = 0;
    saida.impacto = 1 - suave((t - g.recuo - g.avanco - g.pausa) / g.volta);
  }
  return saida;
}

/** Sequência de golpes do jogador. */
export function comboDe(armado) {
  return armado ? ["machadinha", "talho", "chute"] : ["soco", "gancho", "chute"];
}
