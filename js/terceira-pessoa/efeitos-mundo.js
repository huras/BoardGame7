import { criarAudioArmas } from "./combate/audio/audio-armas.js";
import { criarSintetizador } from "./combate/audio/sintetizador.js";
import { criarExplosoes } from "./combate/efeitos/explosoes.js";
import { criarFumaca } from "./combate/efeitos/fumaca.js";
import { criarVfxArmas } from "./combate/efeitos/vfx-armas.js";

const VOLUME = 0.42;

/**
 * Efeitos do mundo, independentes do corpo jogável: VFX (clarões, faíscas, explosões), fumaça,
 * síntese de áudio e o serviço de explosões (que também aplica dano em área no campo do mapa).
 * O combate do braço usa os mesmos; o cenário usa para tambores que explodem, por exemplo.
 * @param {{
 *   cena: import("three").Scene,
 *   camera: import("three").Camera,
 *   tremer: (forca: number) => void,
 *   alvos: () => ({ registrarExplosao: Function } | null),
 * }} p
 */
export function criarEfeitosMundo({ cena, camera, tremer, alvos }) {
  const sintetizador = criarSintetizador(VOLUME);
  const audio = criarAudioArmas(sintetizador);
  const vfx = criarVfxArmas(cena);
  const fumaca = criarFumaca(cena, 1600);
  let marcador = null;
  const explosoes = criarExplosoes({
    vfx,
    fumaca,
    audio,
    camera,
    tremer,
    alvos,
    marcarAcerto: (tipo) => marcador?.(tipo),
  });

  const efeitos = {
    sintetizador,
    audio,
    vfx,
    fumaca,
    explosoes,
    tremer,
    camera,
    /** Onde a carga da arma se junta neste quadro (o combate preenche; null sem carga). */
    boca: null,
    /** Marcador de acerto do HUD de quem está atirando (null sem combate). */
    definirMarcador(funcao) {
      marcador = funcao;
    },
    atualizar(dt) {
      vfx.atualizar(dt, efeitos.boca);
      fumaca.atualizar(dt);
    },
    liberar() {
      audio.pararMotor();
      sintetizador.liberar();
      vfx.liberar();
      fumaca.liberar();
    },
  };
  return efeitos;
}
