/** Presets de ritmo/intensidade da estocada (multiplicam a base do cenário). */
export const PRESETS_ESTOCADA = [
  {
    id: "gentilmente",
    nome: "Gently",
    multVelocidade: 0.45,
    multAvanco: 0.35,
    reacao: 0.22,
    tiltMaxGraus: 1.2,
  },
  {
    id: "lento",
    nome: "Slow",
    multVelocidade: 0.7,
    multAvanco: 0.65,
    reacao: 0.45,
    tiltMaxGraus: 2.4,
  },
  {
    id: "medio",
    nome: "Medium",
    multVelocidade: 1,
    multAvanco: 1,
    reacao: 0.75,
    tiltMaxGraus: 4,
  },
  {
    id: "forte",
    nome: "Hard",
    // Mesma profundidade do Medium; diferença = ritmo.
    multVelocidade: 2.35,
    multAvanco: 1,
    reacao: 0.95,
    tiltMaxGraus: 4.5,
  },
];

export const DURACAO_BLEND_PRESET = 0.55;

export function obterPresetPorId(id) {
  return PRESETS_ESTOCADA.find((p) => p.id === id) || PRESETS_ESTOCADA[2];
}

export function obterPresetPadrao() {
  return PRESETS_ESTOCADA[2];
}

export function clonarParamsPreset(preset) {
  return {
    multVelocidade: preset.multVelocidade,
    multAvanco: preset.multAvanco,
    reacao: preset.reacao,
    tiltMaxGraus: preset.tiltMaxGraus,
  };
}
