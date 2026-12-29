/** Presets da máscara (layer 2 — remoção do pênis). */
export const PRESETS_MASCARA = [
  {
    id: "circulo",
    nome: "1 círculo",
    descricao: "Um único buraco circular (raiz = centro).",
  },
  {
    id: "doisCirculos",
    nome: "2 círculos",
    descricao:
      "Dois buracos; raiz no meio, rotação da linha entre os centros.",
  },
];

export function obterPresetMascaraPorId(id) {
  return PRESETS_MASCARA.find((p) => p.id === id) || PRESETS_MASCARA[0];
}

export function obterPresetMascaraPadrao() {
  return PRESETS_MASCARA[0];
}

/** Normaliza campos da máscara (compatível com JSON antigo só com x/y/raio). */
export function normalizarMascara(mascara = {}) {
  return {
    ativa: mascara.ativa !== false,
    presetId: mascara.presetId || "circulo",
    x: Number(mascara.x) || 0,
    y: Number(mascara.y) || 0,
    /** Rotação da raiz (°): eixo entre centros no preset 2. */
    rotacaoGraus: Number(mascara.rotacaoGraus) || 0,
    /** Raio do preset 1 círculo. */
    raio: Math.max(4, Number(mascara.raio) || 40),
    /** Raios do preset 2 círculos. */
    raioA: Math.max(4, Number(mascara.raioA ?? mascara.raio) || 40),
    raioB: Math.max(4, Number(mascara.raioB ?? mascara.raio) || 40),
    /** Distância entre centros (preset 2). */
    distancia: Math.max(0, Number(mascara.distancia) || 80),
  };
}
