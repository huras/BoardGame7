/**
 * Vagas das peças num tile deitado (deslocamento a partir do centro).
 * A câmera de mesa olha de +Z: peças em pé ficam atrás (−Z), lado a lado,
 * e a carta deitada vai para a frente. Sozinha, qualquer peça fica no centro.
 */

/** @typedef {{ dx: number, dz: number }} Vaga */
/** @typedef {{ jogador?: boolean, rival?: boolean, carta?: boolean }} OcupacaoCasa */

const CENTRO = Object.freeze({ dx: 0, dz: 0 });
/** Carta deitada na frente quando divide o tile com peças em pé. */
const VAGA_CARTA = Object.freeze({ dx: -0.06, dz: 0.14 });
/** Linha das peças em pé quando há carta no tile. */
const Z_EM_PE_COM_CARTA = -0.2;
/** Meia distância entre duas peças em pé. */
const AFASTAMENTO_LADO = 0.2;

/**
 * @param {OcupacaoCasa} ocupacao
 * @returns {{ jogador?: Vaga, rival?: Vaga, carta?: Vaga }}
 */
export function vagasNaCasa({ jogador = false, rival = false, carta = false }) {
  /** @type {{ jogador?: Vaga, rival?: Vaga, carta?: Vaga }} */
  const vagas = {};
  const emPe = Number(jogador) + Number(rival);
  const zEmPe = carta ? Z_EM_PE_COM_CARTA : 0;

  if (carta) vagas.carta = emPe ? VAGA_CARTA : CENTRO;
  if (emPe === 2) {
    vagas.jogador = { dx: -AFASTAMENTO_LADO, dz: zEmPe };
    vagas.rival = { dx: AFASTAMENTO_LADO, dz: zEmPe };
  } else if (emPe === 1) {
    vagas[jogador ? "jogador" : "rival"] = { dx: 0, dz: zEmPe };
  }
  return vagas;
}
