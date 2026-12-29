/** Orçamento próprio desta cena para cada predefinição de qualidade do menu. */
const PERFIS = {
  baixa: { corpo: 0.011, cabeca: 0.0034, mao: 0.0042, detalhe: 0.5, grade: 48, pedras: 80, lavoura: 0.8, folhas: 6, sonda: 64, poeira: 50 },
  media: { corpo: 0.0085, cabeca: 0.0026, mao: 0.0034, detalhe: 0.75, grade: 72, pedras: 160, lavoura: 0.9, folhas: 8, sonda: 128, poeira: 100 },
  alta: { corpo: 0.007, cabeca: 0.0021, mao: 0.003, detalhe: 1, grade: 96, pedras: 240, lavoura: 1, folhas: 10, sonda: 128, poeira: 160 },
};

export const perfilPara = (qualidade) => ({ ...(PERFIS[qualidade.nivel] ?? PERFIS.alta) });
