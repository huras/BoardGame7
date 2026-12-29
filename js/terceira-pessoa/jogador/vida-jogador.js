/**
 * Vida do jogador (puro, sem Three.js nem DOM): escudo que absorve primeiro e volta sozinho depois
 * de um tempo sem apanhar, vida que regenera devagar depois do escudo cheio, abatido por alguns
 * segundos e renascimento com invulnerabilidade curta.
 *
 * Estados: `vivo` · `abatido` (entrada travada, contagem para renascer).
 */

export const VIDA_JOGADOR = {
  vida: 100,
  escudo: 50,
  /** Segundos sem dano antes de o escudo começar a voltar. */
  esperaRegen: 4,
  /** Escudo e vida recuperados por segundo (a vida só depois do escudo cheio). */
  regenEscudo: 32,
  regenVida: 8,
  /** Tempo caído antes de renascer (s) e invulnerabilidade ao renascer (s). */
  abatido: 3,
  invulneravel: 2,
};

/** @param {typeof VIDA_JOGADOR} [config] */
export function criarVidaJogador(config = VIDA_JOGADOR) {
  let vida = config.vida;
  let escudo = config.escudo;
  let semDano = Infinity;
  let estado = "vivo";
  let tempoAbatido = 0;
  let invulneravel = 0;

  const eventos = { recebeuDano: false, escudoQuebrou: false, morreu: false, renasceu: false, escudoVoltando: false };
  const resultado = { aplicado: false, noEscudo: 0, naVida: 0, morreu: false };

  function limparEventos() {
    for (const chave of Object.keys(eventos)) eventos[chave] = false;
  }

  /**
   * Dano chegando (já com o multiplicador da dificuldade). O escudo absorve primeiro.
   * @returns {{ aplicado: boolean, noEscudo: number, naVida: number, morreu: boolean }} reaproveitado
   */
  function receberDano(valor) {
    resultado.aplicado = false;
    resultado.noEscudo = 0;
    resultado.naVida = 0;
    resultado.morreu = false;
    if (estado !== "vivo" || invulneravel > 0 || valor <= 0) return resultado;
    resultado.aplicado = true;
    semDano = 0;
    eventos.recebeuDano = true;
    const absorvido = Math.min(escudo, valor);
    const tinhaEscudo = escudo > 0;
    escudo -= absorvido;
    resultado.noEscudo = absorvido;
    if (tinhaEscudo && escudo <= 0) eventos.escudoQuebrou = true;
    const resto = valor - absorvido;
    if (resto > 0) {
      vida = Math.max(0, vida - resto);
      resultado.naVida = resto;
    }
    if (vida <= 0) {
      estado = "abatido";
      tempoAbatido = 0;
      resultado.morreu = true;
      eventos.morreu = true;
    }
    return resultado;
  }

  /** Avança regeneração, invulnerabilidade e a contagem do abatido. Os eventos valem até o próximo. */
  function atualizar(dt) {
    if (estado === "abatido") {
      tempoAbatido += dt;
      if (tempoAbatido >= config.abatido) renascer();
      return eventos;
    }
    invulneravel = Math.max(0, invulneravel - dt);
    semDano += dt;
    if (semDano >= config.esperaRegen) {
      if (escudo < config.escudo) {
        if (escudo === 0) eventos.escudoVoltando = true;
        escudo = Math.min(config.escudo, escudo + config.regenEscudo * dt);
      } else if (vida < config.vida) {
        vida = Math.min(config.vida, vida + config.regenVida * dt);
      }
    }
    return eventos;
  }

  function renascer() {
    estado = "vivo";
    vida = config.vida;
    escudo = config.escudo;
    semDano = Infinity;
    invulneravel = config.invulneravel;
    eventos.renasceu = true;
  }

  /** Volta tudo ao começo (tecla R, troca de mapa). */
  function reiniciar() {
    renascer();
    invulneravel = 0;
    limparEventos();
  }

  return {
    receberDano,
    atualizar,
    limparEventos,
    reiniciar,
    eventos,
    config,
    get estado() {
      return estado;
    },
    get vivo() {
      return estado === "vivo";
    },
    get vida() {
      return vida;
    },
    get escudo() {
      return escudo;
    },
    get fracaoVida() {
      return vida / config.vida;
    },
    get fracaoEscudo() {
      return escudo / config.escudo;
    },
    get invulneravel() {
      return invulneravel > 0;
    },
    /** Fração do tempo caído já passada (0..1), para a tela de abatido. */
    get progressoAbatido() {
      return estado === "abatido" ? Math.min(1, tempoAbatido / config.abatido) : 0;
    },
  };
}
