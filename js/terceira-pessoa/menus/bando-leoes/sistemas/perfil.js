/** Orçamento próprio desta cena para cada predefinição de qualidade do menu. */
const PERFIS = {
  baixa: { fino: 0.009, grosso: 0.028, camadas: 4, mechas: 1400, laminas: 10, poeira: 60 },
  media: { fino: 0.007, grosso: 0.022, camadas: 8, mechas: 1800, laminas: 14, poeira: 120 },
  alta: { fino: 0.0058, grosso: 0.018, camadas: 12, mechas: 2800, laminas: 18, poeira: 200 },
};

export const perfilPara = (qualidade) => ({ ...(PERFIS[qualidade.nivel] ?? PERFIS.alta), cobertura: qualidade.amostras > 0 });
