/** Registro dos roteiros de diálogo das sagas, usado para retomar cenas salvas. */
const DIALOGOS_NOMEADOS = {};

export function registrarDialogoNomeado(chave, roteiro) {
  if (!chave || !roteiro) return;
  DIALOGOS_NOMEADOS[chave] = roteiro;
}

export function obterDialogoCartaEncontro(cartaId) {
  return DIALOGOS_NOMEADOS[cartaId] || null;
}

/**
 * @param {{ chave?: string, cartaId?: string, linhas?: object[] }} ref
 */
export function resolverDialogoSalvo(ref) {
  if (!ref) return null;
  if (ref.chave === "carta-encontro") {
    return obterDialogoCartaEncontro(ref.cartaId);
  }
  if (ref.chave && DIALOGOS_NOMEADOS[ref.chave]) {
    return DIALOGOS_NOMEADOS[ref.chave];
  }
  if (Array.isArray(ref.linhas) && ref.linhas.length) return ref.linhas;
  return null;
}
