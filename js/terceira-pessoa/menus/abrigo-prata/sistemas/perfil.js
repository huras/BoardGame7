/** Orçamento próprio desta cena para cada predefinição de qualidade do menu. */
const PERFIS = {
  baixa: { detalhe: 0.5, grade: 48, pedras: 80, lavoura: 0.8, folhas: 6, sonda: 64, poeira: 50 },
  media: { detalhe: 0.75, grade: 72, pedras: 160, lavoura: 0.9, folhas: 8, sonda: 128, poeira: 100 },
  alta: { detalhe: 1, grade: 96, pedras: 240, lavoura: 1, folhas: 10, sonda: 128, poeira: 160 },
};

export const perfilPara = (qualidade) => ({ ...(PERFIS[qualidade.nivel] ?? PERFIS.alta) });
