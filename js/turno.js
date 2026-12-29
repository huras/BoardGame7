/** Movement die for enemies: 1 or 2 tiles. */
export function rolarDadoMovimento() {
  return Math.random() < 0.5 ? 1 : 2;
}

/** Fixed player movement per turn (tiles). */
export const MOVIMENTO_JOGADOR = 2;

/** One calendar day = these 5 turns in order. */
export const PERIODOS_DIA = Object.freeze([
  "Day",
  "Afternoon",
  "Evening",
  "Night",
  "Dawn",
]);

/**
 * Clock: calendar day + time-of-day period.
 * Five turns make one day. Sleep covers Night + Dawn (25% Max HP each), waking at Day.
 */
export class GerenciadorTurno {
  #dia = 0;
  #indicePeriodo = 0;
  #iniciado = false;
  #movimentoTotal = 0;
  #movimentoRestante = 0;
  #aoAtualizar;

  constructor({ aoAtualizar } = {}) {
    this.#aoAtualizar = aoAtualizar;
  }

  get dia() {
    return this.#dia;
  }

  /** @deprecated use `dia` */
  get ano() {
    return this.#dia;
  }

  /** @deprecated use `dia` */
  get numero() {
    return this.#dia;
  }

  get periodo() {
    return PERIODOS_DIA[this.#indicePeriodo] || "Day";
  }

  get indicePeriodo() {
    return this.#indicePeriodo;
  }

  get movimentoTotal() {
    return this.#movimentoTotal;
  }

  get movimentoRestante() {
    return this.#movimentoRestante;
  }

  get esgotado() {
    return this.#movimentoRestante <= 0;
  }

  get ehNoite() {
    return this.periodo === "Night";
  }

  get ehAmanhecer() {
    return this.periodo === "Dawn";
  }

  get iniciado() {
    return this.#iniciado;
  }

  estado() {
    return {
      dia: this.#dia,
      ano: this.#dia,
      numero: this.#dia,
      periodo: this.periodo,
      indicePeriodo: this.#indicePeriodo,
      movimentoTotal: this.#movimentoTotal,
      movimentoRestante: this.#movimentoRestante,
      esgotado: this.esgotado,
      iniciado: this.#iniciado,
    };
  }

  restaurarEstado({
    dia,
    indicePeriodo,
    movimentoTotal,
    movimentoRestante,
    iniciado,
  } = {}) {
    this.#dia = Math.max(0, Number(dia) || 0);
    this.#indicePeriodo = Math.max(0, Number(indicePeriodo) || 0);
    if (this.#indicePeriodo >= PERIODOS_DIA.length) {
      this.#indicePeriodo = 0;
    }
    this.#movimentoTotal = Math.max(0, Number(movimentoTotal) || 0);
    this.#movimentoRestante = Math.max(
      0,
      Number(movimentoRestante) || 0
    );
    this.#iniciado = iniciado !== false && this.#dia > 0;
    this.#notificar();
    return this.estado();
  }

  /**
   * Starts the next player turn: advances the period (after the first),
   * grants movement, returns state.
   */
  iniciarTurno() {
    if (!this.#iniciado) {
      this.#iniciado = true;
      this.#dia = 1;
      this.#indicePeriodo = 0;
    } else {
      this.#avancarPeriodo();
    }

    this.#movimentoTotal = MOVIMENTO_JOGADOR;
    this.#movimentoRestante = this.#movimentoTotal;
    this.#notificar();
    return this.estado();
  }

  gastar(passos = 1) {
    const custo = Math.max(0, Number(passos) || 0);
    this.#movimentoRestante = Math.max(0, this.#movimentoRestante - custo);
    this.#notificar();
    return this.#movimentoRestante;
  }

  #avancarPeriodo() {
    this.#indicePeriodo += 1;
    if (this.#indicePeriodo >= PERIODOS_DIA.length) {
      this.#indicePeriodo = 0;
      this.#dia += 1;
    }
  }

  #notificar() {
    this.#aoAtualizar?.(this.estado());
  }
}
