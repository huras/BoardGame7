/**
 * Lógica das plataformas móveis, sem Three.js nem física (testável no Node).
 *
 * trilho / elevador: vai e volta entre `de` e `ate`; `periodo` é a volta completa, com `pausa`
 * parada em cada ponta e arranque/freada suaves no meio.
 *
 * desaba: firme → (pisada) tremendo → caindo → sumida → voltando → firme.
 */

export const CONFIG_DESABA = Object.freeze({
  tremer: 0.6,
  /** Queda até sumir (s) e quanto desce (m). */
  cair: 0.9,
  descida: 6,
  sumida: 3,
  voltar: 0.8,
});

/** Suavização de arranque e freada (seno). */
export function suavizar(t) {
  const x = Math.min(1, Math.max(0, t));
  return 0.5 - 0.5 * Math.cos(Math.PI * x);
}

/**
 * Fração do caminho (0 em `de`, 1 em `ate`) no instante `tempo`.
 * @param {{ periodo: number, pausa?: number, fase?: number }} p
 */
export function fracaoTrilho(p, tempo) {
  const pausa = p.pausa ?? 0;
  const meio = p.periodo / 2;
  const viagem = Math.max(1e-3, meio - pausa);
  const t = (((tempo + (p.fase ?? 0)) % p.periodo) + p.periodo) % p.periodo;
  if (t < pausa) return 0;
  if (t < meio) return suavizar((t - pausa) / viagem);
  if (t < meio + pausa) return 1;
  return 1 - suavizar((t - meio - pausa) / viagem);
}

/**
 * Ponto do topo da plataforma no instante `tempo`.
 * @param {{ de: number[], ate: number[], periodo: number, pausa?: number, fase?: number }} p
 * @param {number} tempo
 * @param {number[]} [saida]
 */
export function posicaoTrilho(p, tempo, saida = [0, 0, 0]) {
  const f = fracaoTrilho(p, tempo);
  for (let i = 0; i < 3; i += 1) saida[i] = p.de[i] + (p.ate[i] - p.de[i]) * f;
  return saida;
}

/**
 * Plataforma que desaba ao ser pisada.
 * @param {typeof CONFIG_DESABA} [config]
 */
export function criarMaquinaDesaba(config = CONFIG_DESABA) {
  let estado = "firme";
  let tempo = 0;

  function mudar(novo) {
    estado = novo;
    tempo = 0;
    return novo;
  }

  return {
    get estado() {
      return estado;
    },
    /** Colisor presente (dá para pisar). */
    get solida() {
      return estado === "firme" || estado === "tremendo" || (estado === "caindo" && tempo < config.cair * 0.35);
    },
    /** Deslocamento vertical do visual/colisor (m, negativo desce). */
    get queda() {
      if (estado === "caindo") {
        const t = tempo / config.cair;
        return -config.descida * t * t;
      }
      if (estado === "sumida") return -config.descida;
      if (estado === "voltando") return -config.descida * (1 - suavizar(tempo / config.voltar));
      return 0;
    },
    /** Tremor horizontal (m) enquanto avisa. */
    get tremor() {
      return estado === "tremendo" ? 0.035 + 0.05 * (tempo / config.tremer) : 0;
    },
    /** O visual aparece (some só enquanto sumida). */
    get visivel() {
      return estado !== "sumida";
    },
    /**
     * @param {number} dt
     * @param {boolean} pisada alguém apoiado em cima neste quadro
     * @returns {"tremendo" | "caindo" | "sumida" | "voltando" | "firme" | null}
     */
    atualizar(dt, pisada) {
      tempo += dt;
      switch (estado) {
        case "firme":
          return pisada ? mudar("tremendo") : null;
        case "tremendo":
          return tempo >= config.tremer ? mudar("caindo") : null;
        case "caindo":
          return tempo >= config.cair ? mudar("sumida") : null;
        case "sumida":
          return tempo >= config.sumida ? mudar("voltando") : null;
        case "voltando":
          return tempo >= config.voltar ? mudar("firme") : null;
        default:
          return null;
      }
    },
    reiniciar() {
      mudar("firme");
    },
  };
}
