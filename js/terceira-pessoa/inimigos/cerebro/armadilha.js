/**
 * Prata desligada (sem Three.js): finge estar destruída no chão e levanta para atacar quando o
 * jogador já passou por ela e está de costas.
 *
 * desligada → (armada pelo jogador perto) → espera de reação → despertando → ativa.
 * - Arma quando o jogador entra no raio de armar.
 * - Armada, dispara quando ele está de costas para ela e já passou (se afastando além de
 *   `passou`), ou quando se afasta além de `longe`; aí espera um atraso aleatório.
 * - Tiro, explosão ou combate perto despertam na hora (o jogador esperto acaba com ela antes).
 * O fim do despertar (animação de levantar) vem de fora com `concluir()`.
 */
export const ARMADILHA = {
  raioArmar: 6,
  /** De costas: a desligada fica fora deste ângulo (rad) da frente da câmera do jogador. */
  costas: (70 * Math.PI) / 180,
  /** Já passou: de costas e se afastando a mais disso (m). */
  passou: 3,
  /** Armada e mais longe que isso (m): levanta mesmo sem estar de costas. */
  longe: 9,
  /** Atraso aleatório (s) entre o gatilho e o começo do levantar. */
  atraso: [0.4, 1.1],
  /** Atraso (s) quando acorda pelo alarme do esquadrão (combate perto). */
  atrasoAlarme: [0.2, 0.6],
  /** Combate de outra inimiga a menos disso (m) acorda. */
  alarmeCombate: 15,
  /** Abatida: rearma no mesmo lugar depois disso (s), se o jogador estiver longe e sem visão. */
  rearmar: 60,
  rearmarLonge: 35,
};

/**
 * Ângulo (rad) entre a frente da câmera do jogador e a direção do jogador até a desligada.
 * @param {{ x: number, z: number }} jogador
 * @param {{ x: number, z: number }} frente unitária no chão
 * @param {{ x: number, z: number }} ponto
 */
export function anguloDaVista(jogador, frente, ponto) {
  const dx = ponto.x - jogador.x;
  const dz = ponto.z - jogador.z;
  const d = Math.hypot(dx, dz) || 1e-6;
  return Math.acos(Math.max(-1, Math.min(1, (dx * frente.x + dz * frente.z) / d)));
}

/**
 * @param {{ sorteio: () => number }} opcoes
 * @param {typeof ARMADILHA} [c]
 */
export function criarArmadilha({ sorteio }, c = ARMADILHA) {
  /** @type {"desligada" | "despertando" | "ativa"} */
  let estado = "desligada";
  let armada = false;
  /** Tempo (s) até começar a levantar; negativo sem gatilho. */
  let espera = -1;
  let distanciaAnterior = Infinity;
  let motivo = "";
  const eventos = { despertou: false };

  const entre = ([a, b]) => a + (b - a) * sorteio();

  function disparar(atraso, porque) {
    if (espera >= 0 && espera <= atraso) return;
    espera = atraso;
    motivo = porque;
  }

  /**
   * @param {number} dt
   * @param {{ distancia: number, anguloVista: number, atingida: boolean, combatePerto: boolean, jogadorVivo?: boolean }} e
   *   distancia: até o jogador (m); anguloVista: `anguloDaVista` (rad); atingida: levou tiro ou explosão
   */
  function atualizar(dt, e) {
    eventos.despertou = false;
    if (estado !== "desligada") return eventos;
    const afastando = e.distancia > distanciaAnterior + 1e-4;
    distanciaAnterior = e.distancia;

    if (e.atingida) disparar(0, "atingida");
    else if (e.combatePerto) disparar(entre(c.atrasoAlarme), "alarme");
    else if (e.jogadorVivo !== false) {
      if (!armada && e.distancia < c.raioArmar) armada = true;
      if (armada) {
        const deCostas = e.anguloVista > c.costas;
        if ((deCostas && afastando && e.distancia > c.passou) || e.distancia > c.longe) disparar(entre(c.atraso), "costas");
      }
    }

    if (espera >= 0) {
      espera -= dt;
      if (espera <= 0) {
        espera = -1;
        estado = "despertando";
        eventos.despertou = true;
      }
    }
    return eventos;
  }

  /** O levantar terminou: a partir daqui ela luta como as outras. */
  function concluir() {
    if (estado === "despertando") estado = "ativa";
  }

  /** De volta ao chão, desarmada (renascer no posto, tecla R). */
  function rearmar() {
    estado = "desligada";
    armada = false;
    espera = -1;
    distanciaAnterior = Infinity;
    motivo = "";
    eventos.despertou = false;
  }

  return {
    atualizar,
    concluir,
    rearmar,
    eventos,
    get estado() {
      return estado;
    },
    get armada() {
      return armada;
    },
    /** Por que acordou (depuração): "costas", "atingida" ou "alarme". */
    get motivo() {
      return motivo;
    },
    /** Falta (s) para levantar, ou −1 sem gatilho. */
    get espera() {
      return espera;
    },
  };
}
