import { DASH_FOGUETE } from "../dash/perfis-dash.js";
import { PULO_FOGUETE } from "../pulo/perfis-pulo.js";

/**
 * Kit de foguete das botas pairantes. Sem Three.js: a regra de quem já tem o foguete e o que muda.
 * A Foguete já nasce com o kit; os outros corpos só o recebem depois da coleta.
 */

/** @param {{ movimento?: { pulo?: { foguete?: unknown } } } | null | undefined} personagem */
export function temKitFoguete(personagem) {
  return !!personagem?.movimento?.pulo?.foguete;
}

/**
 * Concede pulo-foguete, flutuação e dash. Devolve se o corpo mudou.
 * @param {{ movimento?: { pulo?: { foguete?: unknown }, dash?: unknown } }} personagem
 */
export function aplicarKitFoguete(personagem) {
  if (temKitFoguete(personagem)) return false;
  personagem.movimento = { pulo: PULO_FOGUETE, dash: DASH_FOGUETE };
  return true;
}
