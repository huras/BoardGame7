/**
 * Eixos tipados + peças + razão alvo do trem correto.
 *
 * Raios de passo (modulo 0.018):
 *  36→0.324  30→0.270  24→0.216  12→0.108  10→0.090  8→0.072
 *  cilindro r=0.14 → dentes efetivos 16
 */

/** @type {import('./niveis.js').DefNivel[]} */
export const NIVEIS = [
  {
    id: "razao-simples",
    nome: "1 · Razão simples",
    instrucao:
      "Engrenagem 24 no eixo A (drive) e pinhão 12 no eixo B. Malha 2:1. Dê corda.",
    eixos: [
      {
        id: "eixo_a",
        x: -0.162,
        z: 0,
        y: 0.42,
        diametro: 0.068,
        altura: 0.22,
        aceita: ["eng_24", "eng_30", "eng_36"],
        drive: true,
      },
      {
        id: "eixo_b",
        x: 0.162,
        z: 0,
        y: 0.42,
        diametro: 0.054,
        altura: 0.22,
        aceita: ["pin_12", "pin_10", "pin_8"],
        central: true,
      },
    ],
    pecas: ["eng_24", "eng_30", "pin_12", "pin_8"],
    // ω_b/ω_a = -24/12 = -2
    razaoAlvo: { eixoA: "eixo_a", eixoB: "eixo_b", razao: -2 },
  },
  {
    id: "trem-completo",
    nome: "2 · Trem completo",
    instrucao:
      "Cilindro no drive, 36+pinhão 12 no intermediário, 24 + ponteiros no centro.",
    eixos: [
      {
        id: "eixo_drive",
        // cilindro(0.14) + eng_36(0.324) = 0.464
        x: -0.464,
        z: 0.05,
        y: 0.42,
        diametro: 0.078,
        altura: 0.24,
        aceita: ["cilindro"],
        drive: true,
      },
      {
        id: "eixo_inter",
        x: 0,
        z: 0.05,
        y: 0.42,
        diametro: 0.068,
        altura: 0.24,
        aceita: ["eng_36", "eng_30", "pin_12"],
      },
      {
        id: "eixo_centro",
        // pin_12(0.108) + eng_24(0.216) = 0.324
        x: 0.324,
        z: 0.05,
        y: 0.42,
        diametro: 0.054,
        altura: 0.28,
        aceita: ["eng_24", "pin_12", "ponteiro_h", "ponteiro_m"],
        central: true,
      },
    ],
    pecas: [
      "cilindro",
      "eng_36",
      "pin_12",
      "eng_24",
      "ponteiro_h",
      "ponteiro_m",
      "eng_30",
    ],
    // ω_c/ω_d = (16/36)*(12/24) = 0.222… ≈ 2/9
    razaoAlvo: { eixoA: "eixo_drive", eixoB: "eixo_centro", razao: 2 / 9 },
    requerPonteiros: true,
  },
  {
    id: "escape-corda",
    nome: "3 · Escape + corda",
    instrucao:
      "Mesmo trem + roda de escape e âncora. Dê corda até o escape tiquetaquear.",
    eixos: [
      {
        id: "eixo_drive",
        x: -0.5,
        z: 0,
        y: 0.42,
        diametro: 0.078,
        altura: 0.24,
        aceita: ["cilindro"],
        drive: true,
      },
      {
        id: "eixo_trem",
        x: -0.036,
        z: 0,
        y: 0.42,
        diametro: 0.068,
        altura: 0.24,
        aceita: ["eng_36", "pin_12"],
      },
      {
        id: "eixo_centro",
        x: 0.288,
        z: 0,
        y: 0.42,
        diametro: 0.054,
        altura: 0.28,
        aceita: ["eng_24", "ponteiro_h", "ponteiro_m"],
        central: true,
      },
      {
        id: "eixo_escape",
        // eng_24(0.216) + escape_15 (modulo 0.02 → r=0.15) ≈ 0.366
        x: 0.288 + 0.366,
        z: 0.02,
        y: 0.42,
        diametro: 0.058,
        altura: 0.22,
        aceita: ["escape_15"],
      },
      {
        id: "eixo_ancora",
        x: 0.288 + 0.366,
        z: -0.28,
        y: 0.48,
        diametro: 0.054,
        altura: 0.18,
        aceita: ["ancora"],
      },
    ],
    pecas: [
      "cilindro",
      "eng_36",
      "pin_12",
      "eng_24",
      "escape_15",
      "ancora",
      "ponteiro_h",
      "ponteiro_m",
    ],
    razaoAlvo: { eixoA: "eixo_drive", eixoB: "eixo_centro", razao: 2 / 9 },
    requerEscape: true,
    requerPonteiros: true,
  },
];

export function obterNivel(indice) {
  const i = ((indice % NIVEIS.length) + NIVEIS.length) % NIVEIS.length;
  return NIVEIS[i];
}

export function indiceNivelPorId(id) {
  const i = NIVEIS.findIndex((n) => n.id === id);
  return i < 0 ? 0 : i;
}
