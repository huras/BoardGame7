/**
 * As duas exploradoras. Espaço do modelo em metros, olhando para +Z, pés em y = 0.
 * O lado "E" (esquerdo da personagem) fica em +X.
 */

export const OSSOS = [
  ["raiz", null],
  ["quadril", "raiz"],
  ["coluna", "quadril"],
  ["peito", "coluna"],
  ["pescoco", "peito"],
  ["cabeca", "pescoco"],
  ["bracoE", "peito"],
  ["antebracoE", "bracoE"],
  ["bracoD", "peito"],
  ["antebracoD", "bracoD"],
  ["coxaE", "quadril"],
  ["canelaE", "coxaE"],
  ["peE", "canelaE"],
  ["coxaD", "quadril"],
  ["canelaD", "coxaD"],
  ["peD", "canelaD"],
];
export const O = Object.fromEntries(OSSOS.map(([nome], i) => [nome, i]));

export const REGIAO = Object.freeze({ tronco: 0, braco: 1, perna: 2, bota: 3, luva: 4, manga: 5 });

export const VARIANTES = {
  alta: {
    pele: 0x5e3c2c,
    labio: 0x4e2c2a,
    mangaCurta: false,
    ziper: 0.93,
    quadril: [-0.012, 0, 0],
    inclina: -0.03,
    largura: 0.98,
    busto: 0.95,
    // [joelho, tornozelo, giro do pé]
    pernas: { E: [[0.045, 0.49, 0.075], [0.06, 0.09, 0.07], 0.15], D: [[-0.085, 0.49, -0.01], [-0.08, 0.09, -0.07], -0.15] },
    // [cotovelo, punho]
    bracos: { E: [[0.185, 1.115, -0.04], [0.2, 0.895, 0.01]], D: [[-0.235, 1.115, -0.01], [-0.235, 0.895, 0.06]] },
    cabeca: { giro: -0.3, arfagem: 0.04 },
    rosto: { largura: 0.97, mandibula: 0.95, nariz: 1.0, labios: 1.05, maca: 1.0, queixo: 1.03, sobrancelha: 0.0 },
  },
  firme: {
    pele: 0x7c5240,
    labio: 0x663a36,
    mangaCurta: true,
    ziper: 0.86,
    quadril: [0, 0, 0],
    inclina: 0,
    largura: 1.02,
    busto: 0.9,
    pernas: { E: [[0.095, 0.49, 0.01], [0.1, 0.09, -0.01], 0.14], D: [[-0.095, 0.49, 0.01], [-0.1, 0.09, -0.01], -0.14] },
    bracos: { E: [[0.215, 1.115, -0.03], [0.225, 0.895, 0.03]], D: [[-0.215, 1.115, -0.03], [-0.225, 0.895, 0.03]] },
    cabeca: { giro: 0.1, arfagem: 0.03 },
    rosto: { largura: 1.03, mandibula: 1.04, nariz: 0.95, labios: 0.95, maca: 1.08, queixo: 0.97, sobrancelha: 0.0015 },
  },
};

/** Juntas do esqueleto na pose final. */
export function criarJuntas(nome) {
  const V = VARIANTES[nome];
  const q = V.quadril;
  const inc = (y) => V.inclina * Math.min(1, Math.max(0, (y - 0.9) / 0.5));
  const j = {
    raiz: [0, 0, 0],
    quadril: [q[0], 0.895, 0],
    coluna: [q[0] + inc(1.06), 1.06, -0.005],
    peito: [q[0] + inc(1.22), 1.22, -0.01],
    pescoco: [q[0] + inc(1.42), 1.42, -0.015],
    cabeca: [q[0] + inc(1.5), 1.5, -0.01],
  };
  for (const [S, l] of [["E", 1], ["D", -1]]) {
    const [joelho, tornozelo] = V.pernas[S];
    const [cotovelo, punho] = V.bracos[S];
    j[`coxa${S}`] = [q[0] + l * 0.088 * V.largura, 0.9, 0];
    j[`canela${S}`] = joelho;
    j[`pe${S}`] = tornozelo;
    j[`braco${S}`] = [q[0] + inc(1.36) + l * 0.165 * V.largura, 1.355, -0.02];
    j[`antebraco${S}`] = cotovelo;
    j[`punho${S}`] = punho;
  }
  return j;
}
