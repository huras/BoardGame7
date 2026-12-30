import { criarAudioInterior } from "../../universidade/comum/audio-interior.js";

export function criarAudioPalacio({ sintetizador, predio }) {
  const audio = criarAudioInterior({ sintetizador, reverberacao: 2.8, mistura: 0.5, tomSala: 0.04 });
  const q = { dentro: true, superficie: null, velocidade: 0 };
  return {
    atualizar(dt, foco, velocidade) {
      q.dentro = predio.interior.contem(foco, 0.6);
      q.superficie = predio.superficieEm(foco) === "madeira" ? "madeira" : "concreto";
      q.velocidade = velocidade ? Math.hypot(velocidade.x, velocidade.z) : 0;
      audio.atualizar(dt, q);
    },
    liberar: audio.liberar,
  };
}
