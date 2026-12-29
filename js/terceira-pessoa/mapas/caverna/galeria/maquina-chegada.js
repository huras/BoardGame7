/**
 * Sequência de chegada da Estrela de Fogo na galeria, sem Three.js. Enquanto a nave se move, a
 * barreira de energia em volta da plataforma segura a jogadora do lado de fora, então a colisão da
 * nave só precisa existir na posição final.
 *
 * espera → aproximacao (voo pelo cânion; no fim as nacelas vão para a vertical) → pairando
 * (gira 180°, nariz para o cânion) → pousando (descida vertical, tripés abrem) → travando (toque,
 * garras, motor desacelera) → pronta (barreira some; quem está na cabine desembarca)
 */

export const CONFIG_CHEGADA = Object.freeze({
  /** Respiro depois que a cena aparece, antes de a nave surgir no cânion (s). */
  espera: 2,
  /** Igual à duração do voo (voo-chegada.js). */
  aproximacao: 22,
  pairando: 4.2,
  pousando: 5.5,
  travando: 2.6,
  /** Tripés abrem entre estas frações da descida. */
  tripe: [0.2, 0.6],
  /** Segundos finais da aproximação em que as nacelas terminam de ir para a vertical. */
  vertical: 3,
  /** Motor: forte no voo, mais forte pairando, sustentando na descida, ocioso depois. */
  motor: { voo: 0.8, pairando: 0.95, descida: 0.7, ocioso: 0.12 },
});

/** Suave nas duas pontas (arranca e para sem tranco). */
export function curvaDescida(t) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * x * (x * (6 * x - 15) + 10);
}

/** Forma exata nas pontas (t = 1 devolve b sem resto de ponto flutuante). */
const lerp = (a, b, t) => a * (1 - t) + b * t;
const clamp01 = (x) => Math.min(1, Math.max(0, x));

/**
 * @param {{ pairar: number, pronta?: boolean, config?: typeof CONFIG_CHEGADA }} p
 *   pairar: altura (acima do topo da plataforma) em que a nave para e gira · pronta: nasce pousada
 */
export function criarMaquinaChegada({ pairar, pronta = false, config = CONFIG_CHEGADA }) {
  let estado = pronta ? "pronta" : "espera";
  let tempo = 0;

  const fracao = (duracao) => clamp01(tempo / duracao);

  function mudar(novo) {
    estado = novo;
    tempo = 0;
    return novo;
  }

  return {
    get estado() {
      return estado;
    },
    /** Segundos de voo (alimenta `voo.pose`); fica no fim depois da aproximação. */
    get tempoVoo() {
      if (estado === "espera") return 0;
      if (estado === "aproximacao") return Math.min(tempo, config.aproximacao);
      return config.aproximacao;
    },
    /** A nave segue o voo (senão está sobre a plataforma). */
    get voando() {
      return estado === "espera" || estado === "aproximacao";
    },
    /** Giro da pirueta (0 = nariz para o fundo, como chega; 1 = nariz para o cânion). */
    get giro() {
      if (estado === "espera" || estado === "aproximacao") return 0;
      if (estado === "pairando") return curvaDescida(fracao(config.pairando));
      return 1;
    },
    /** Altura da nave acima do topo da plataforma (m). */
    get altura() {
      if (estado === "pousando") return lerp(pairar, 0, curvaDescida(fracao(config.pousando)));
      if (estado === "travando" || estado === "pronta") return 0;
      return pairar;
    },
    get motor() {
      const { voo, pairando, descida, ocioso } = config.motor;
      if (estado === "espera") return 0;
      if (estado === "aproximacao") return voo;
      if (estado === "pairando") return lerp(voo, pairando, fracao(1));
      if (estado === "pousando") return lerp(pairando, descida, fracao(1.5));
      if (estado === "travando") return lerp(descida, ocioso, fracao(config.travando * 0.8));
      return ocioso;
    },
    /** Segundos no estado atual (a câmera de cinema escolhe o plano por ele). */
    get tempo() {
      return tempo;
    },
    /** Tripés: 0 recolhidos … 1 abertos. */
    get tripe() {
      if (estado === "travando" || estado === "pronta") return 1;
      if (estado !== "pousando") return 0;
      const [a, b] = config.tripe;
      return clamp01((fracao(config.pousando) - a) / (b - a));
    },
    /** Peso da vertical nas nacelas (0 = vetorização do voo, 1 = em pé). */
    get vertical() {
      if (estado === "espera") return 0;
      if (estado === "aproximacao") return curvaDescida((tempo - (config.aproximacao - config.vertical)) / config.vertical);
      return 1;
    },
    /** Escada só desce com a nave travada. */
    get escada() {
      return estado === "pronta" ? 1 : 0;
    },
    /** Garras da plataforma fechando sobre as sapatas (0..1). */
    get travas() {
      if (estado === "pronta") return 1;
      return estado === "travando" ? fracao(config.travando * 0.5) : 0;
    },
    /** Opacidade da barreira de energia (some no fim do travamento). */
    get barreira() {
      if (estado === "pronta") return 0;
      if (estado === "travando") return 1 - clamp01((tempo - config.travando * 0.6) / (config.travando * 0.4));
      return 1;
    },
    /** A barreira bloqueia a jogadora até a nave estar travada. */
    get bloqueando() {
      return estado !== "pronta";
    },
    /** Colisão da nave só existe com ela na posição final. */
    get naveFirme() {
      return estado === "travando" || estado === "pronta";
    },
    /** Giroflex da plataforma: chamando a nave até ela travar. */
    get giroflex() {
      return estado === "aproximacao" || estado === "pairando" || estado === "pousando" || estado === "travando";
    },
    /** Capota traseira (0 fechada … 1 aberta). */
    get capota() {
      return estado === "pronta" ? 1 : 0;
    },
    /** Pula a cena: a nave já pousada e travada (o próximo quadro devolve "pronta"). */
    pular() {
      if (estado === "pronta" || estado === "travando") return;
      mudar("travando");
      tempo = config.travando;
    },
    /**
     * @param {number} dt
     * @returns {"aproximacao" | "chegada" | "descida" | "toque" | "pronta" | null}
     */
    atualizar(dt) {
      tempo += dt;
      switch (estado) {
        case "espera":
          if (tempo >= config.espera) return mudar("aproximacao");
          return null;
        case "aproximacao":
          if (tempo >= config.aproximacao) return mudar("pairando") && "chegada";
          return null;
        case "pairando":
          if (tempo >= config.pairando) return mudar("pousando") && "descida";
          return null;
        case "pousando":
          if (tempo >= config.pousando) return mudar("travando") && "toque";
          return null;
        case "travando":
          if (tempo >= config.travando) return mudar("pronta");
          return null;
        default:
          return null;
      }
    },
  };
}
