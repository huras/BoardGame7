/** Altura da cápsula agachada (m); em pé vale a da cápsula. */
export const AGACHAR_JOGADOR = { alturaAgachada: 1.15 };

/**
 * Regra do agachar (sem física, testável): alterna com a tecla, correr ou pular levantam,
 * e só levanta de fato se couber em pé (sob passarela, esteira ou duto continua agachada).
 * @param {{ pedido: boolean, agachado: boolean, travado: boolean }} estado mudado no lugar
 * @param {{ alternar: boolean, correr: boolean, movendo: boolean, pular: boolean, apoiado: boolean, cabe: () => boolean }} e
 *   cabe: consulta (cara) de teto, só chamada quando vai levantar
 * @returns {{ pularConsumido: boolean }} o pulo deste quadro serviu só para levantar
 */
export function passoAgachar(estado, e) {
  let pularConsumido = false;
  if (e.alternar) estado.pedido = !estado.pedido;
  if (estado.pedido && e.correr && e.movendo) estado.pedido = false;
  if (e.pular && (estado.pedido || estado.agachado)) {
    estado.pedido = false;
    pularConsumido = true;
  }
  // Só agacha no chão, mas perder o apoio não levanta: um quadro "no ar" (emenda de piso, quina)
  // fazia levantar e agachar de novo. Sair do chão de verdade é pulo, que já desfaz o pedido.
  if (estado.pedido && e.apoiado) estado.agachado = true;
  else if (estado.agachado && !estado.pedido && e.cabe()) estado.agachado = false;
  estado.travado = estado.agachado && !estado.pedido;
  return { pularConsumido };
}

/**
 * Agachar do jogador: guarda o estado, consulta o teto e muda a altura da cápsula.
 * @param {ReturnType<ReturnType<typeof import("../fisica-personagem.js").criarFisicaPersonagem>["criarCapsula"]>} capsula
 * @param {boolean} disponivel o corpo tem os clipes de agachar
 */
export function criarAgacharJogador(capsula, disponivel) {
  const estado = { pedido: false, agachado: false, travado: false };
  const entradaRegra = { alternar: false, correr: false, movendo: false, pular: false, apoiado: true, cabe: () => capsula.cabeEmPe() };

  /**
   * Antes do controlador: decide a postura e devolve se o pulo do quadro foi engolido.
   * @param {{ agachar?: boolean, correr: boolean, pular: boolean, mover: { x: number, y: number } }} e
   * @param {boolean} apoiado do quadro anterior
   */
  function atualizar(e, apoiado) {
    if (!disponivel) return false;
    entradaRegra.alternar = !!e.agachar;
    entradaRegra.correr = e.correr;
    entradaRegra.movendo = Math.hypot(e.mover.x, e.mover.y) > 0.05;
    entradaRegra.pular = e.pular;
    entradaRegra.apoiado = apoiado;
    const { pularConsumido } = passoAgachar(estado, entradaRegra);
    capsula.definirAltura(estado.agachado ? AGACHAR_JOGADOR.alturaAgachada : capsula.alturaEmPe);
    return pularConsumido;
  }

  /** Volta em pé (renascer, troca de mapa ou de corpo). */
  function reiniciar() {
    estado.pedido = false;
    estado.agachado = false;
    estado.travado = false;
    capsula.definirAltura(capsula.alturaEmPe);
  }

  return {
    atualizar,
    reiniciar,
    get agachado() {
      return estado.agachado;
    },
    /** O que a tecla pediu (pode diferir de `agachado` sob teto baixo). */
    get pedido() {
      return estado.pedido;
    },
    /** Quer levantar mas o teto não deixa. */
    get travado() {
      return estado.travado;
    },
  };
}
