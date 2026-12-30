import { assarGradeLuz, emissor } from "../../universidade/comum/luz/grade-luz.js";
import { DIRECAO_SOL, INTERIORES, PODIO, PORTAS, VOLUME_INTERNO } from "../layout/layout-palacio.js";

const k = (c, f) => c.map((v) => v * f);

function obstaculos() {
  return INTERIORES.filter((s) => s.id !== "hipostilo" && s.id !== "trono" && s.id !== "patio").flatMap((s) => [
    { min: [s.x[0] - 0.45, s.y, s.z[0] - 0.2], max: [s.x[0] + 0.2, s.y + s.altura, s.z[1] + 0.2] },
    { min: [s.x[1] - 0.2, s.y, s.z[0] - 0.2], max: [s.x[1] + 0.45, s.y + s.altura, s.z[1] + 0.2] },
    { min: [s.x[0], s.y, s.z[0] - 0.45], max: [s.x[1], s.y + s.altura, s.z[0] + 0.2] },
    { min: [s.x[0], s.y, s.z[1] - 0.2], max: [s.x[1], s.y + s.altura, s.z[1] + 0.45] },
    { min: [s.x[0], s.y + s.altura - 0.15, s.z[0]], max: [s.x[1], s.y + s.altura + 0.2, s.z[1]] },
  ]);
}

export function cenaDeLuz(sol = DIRECAO_SOL) {
  const ceu = [1.15, 0.82, 0.48];
  const quente = [1.2, 0.7, 0.32];
  const emissores = [];
  emissores.push(emissor([0, PODIO + 6.8, -5.5], [3.0, 0, 0], [0, 0, 5.5], [0, -1, 0], k(ceu, 5.5)));
  for (const p of PORTAS) {
    const meio = (p.faixa[0] + p.faixa[1]) / 2;
    const centro = p.eixo === "z" ? [meio, PODIO + p.altura * 0.55, p.plano] : [p.plano, PODIO + p.altura * 0.55, meio];
    const u = p.eixo === "z" ? [(p.faixa[1] - p.faixa[0]) / 2, 0, 0] : [0, 0, (p.faixa[1] - p.faixa[0]) / 2];
    const n = p.eixo === "z" ? [0, 0, 1] : [1, 0, 0];
    emissores.push(emissor(centro, u, [0, p.altura * 0.45, 0], n, k(ceu, 2.4)));
  }
  for (const [x, z] of [[-4.2, 3.2], [4.2, 3.2], [-3.6, -28.4], [0, -16.4], [-6.4, -5.6], [6.4, -5.6], [-11.0, -24.4], [0, -40.2], [-14.2, -36.0], [16.2, -14.0], [16.0, -3.2], [0, -32.8]]) {
    emissores.push(emissor([x, PODIO + 1.35, z], [0.28, 0, 0], [0, 0, 0.28], [0, -1, 0], [7.5, 4.4, 1.6]));
  }
  const deFrente = Math.max(0, sol[2]);
  if (deFrente > 0.1) emissores.push(emissor([0, PODIO + 0.06, 6], [8, 0, 0], [0, 0, 5], [0, 1, 0], k(quente, 1.6)));
  return {
    caixa: VOLUME_INTERNO,
    resolucao: [24, 12, 42],
    obstaculos: obstaculos(),
    emissores,
    preenchimento: { cima: [0.78, 0.62, 0.4], lado: [0.7, 0.54, 0.34], baixo: [0.62, 0.46, 0.28] },
    alcanceOclusao: 5,
    rebote: 0.28,
  };
}

export const assarLuzPalacio = (sol) => assarGradeLuz(cenaDeLuz(sol));
export const SONDA = { posicao: [0, PODIO + 3.2, -6], min: VOLUME_INTERNO.min, max: VOLUME_INTERNO.max };
