import { criarAudioInterior } from "../../comum/audio-interior.js";

/** Acústica do ginásio: salão amplo, cauda longa e passos no assoalho ou no concreto. */
export function criarAudioGinasio({ sintetizador, predio }) {
  const audio = criarAudioInterior({ sintetizador, reverberacao: 3.2, mistura: 0.55, tomSala: 0.05 });
  const q = { dentro: true, superficie: null, velocidade: 0 };
  return {
    atualizar(dt, foco, velocidade) {
      q.dentro = predio.interior.contem(foco, 0.5);
      q.superficie = predio.superficieEm(foco);
      q.velocidade = velocidade ? Math.hypot(velocidade.x, velocidade.z) : 0;
      audio.atualizar(dt, q);
    },
    liberar: audio.liberar,
  };
}
