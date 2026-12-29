/**
 * Estados da pilotagem da Estrela de Fogo, sem Three.js.
 *
 * aPe → embarcando (capota aberta, tela escurece, ela senta, escada recolhe, capota fecha) →
 * pousada → voando ⇄ pousando (piloto automático até o toque) → pousada → desembarcando (capota
 * abre e a escada desce; com ela no chão a tela escurece e ela aparece no pé da escada) → aPe.
 *
 * chegando: a cena de chegada manda na nave (pouso automático) com ela sentada na cabine; quando
 * a nave trava, vira desembarcando.
 *
 * Quem decide se dá para pousar (altura, chão plano) é quem chama: aqui só entra o pedido.
 */

export const CONFIG_PILOTAGEM = Object.freeze({
  /** Embarque: escurece até `escuro`, segura, clareia até `duracao`; a capota fecha depois de sentar. */
  embarque: Object.freeze({ duracao: 2.2, escurecer: 0.35, escuro: 0.6, clarear: 0.95 }),
  /**
   * Desembarque: capota abre e a escada desce (`escada`: quando pede); com a escada no chão, a
   * tela escurece (tempos contados a partir daí) e ela aparece fora.
   */
  desembarque: Object.freeze({ capota: 0.7, escada: 0.25, escurecer: 0.3, escuro: 0.6, clarear: 1.0, duracao: 1.1 }),
  /** Motor: ocioso no hangar, ligado na cabine, sustentando no ar. */
  motor: Object.freeze({ ocioso: 0.12, ligado: 0.32, pairando: 0.55, turbo: 1 }),
  /** Tripé abre abaixo desta altura (m) voando. */
  alturaTripe: 9,
});

const clamp01 = (x) => Math.min(1, Math.max(0, x));

/** Escurecimento 0..1 num envelope sobe-segura-desce. */
function envelope(t, inicio, cheio, fimCheio, fim) {
  if (t <= inicio || t >= fim) return 0;
  if (t < cheio) return (t - inicio) / (cheio - inicio);
  if (t <= fimCheio) return 1;
  return 1 - (t - fimCheio) / (fim - fimCheio);
}

/**
 * @param {{ config?: typeof CONFIG_PILOTAGEM }} [p]
 */
export function criarMaquinaPilotagem({ config = CONFIG_PILOTAGEM } = {}) {
  let estado = "aPe";
  let tempo = 0;
  /** Já sentou (embarque) / já saiu (desembarque) neste estado. */
  let trocou = false;
  /** Desembarque: tempo desde que a escada chegou ao chão (−1 enquanto desce). */
  let tempoSaida = -1;

  function mudar(novo) {
    estado = novo;
    tempo = 0;
    trocou = false;
    tempoSaida = -1;
    return novo;
  }

  const emb = config.embarque;
  const des = config.desembarque;

  return {
    get estado() {
      return estado;
    },
    /** A nave e a câmera estão com a pilotagem (a jogadora não anda). */
    get controlando() {
      if (estado === "aPe") return false;
      if (estado === "desembarcando") return !trocou;
      return true;
    },
    /** A jogadora está sentada na cabine (o corpo vai junto com a nave). */
    get sentada() {
      if (estado === "embarcando") return trocou;
      if (estado === "desembarcando") return !trocou;
      return estado !== "aPe";
    },
    /** Comandos de voo valem (decolar, mover, subir). */
    get pilotavel() {
      return estado === "pousada" || estado === "voando" || estado === "pousando";
    },
    /** Tela preta (0..1) da troca de corpo. */
    get escuro() {
      if (estado === "embarcando") return envelope(tempo, 0, emb.escurecer, emb.escuro, emb.clarear);
      if (estado === "desembarcando" && tempoSaida >= 0) return envelope(tempoSaida, 0, des.escurecer, des.escuro, des.clarear);
      return 0;
    },
    /** Capota traseira (0 fechada … 1 aberta). */
    get capota() {
      if (estado === "aPe") return 1;
      if (estado === "embarcando") return tempo < emb.escuro ? 1 : 1 - clamp01((tempo - emb.escuro) / (emb.duracao - emb.escuro));
      if (estado === "desembarcando") return clamp01(tempo / des.capota);
      return 0;
    },
    /** Escada pedida (0 guardada, 1 no chão): só existe com ela fora ou saindo. */
    get escada() {
      if (estado === "aPe") return 1;
      if (estado === "embarcando") return trocou ? 0 : 1;
      if (estado === "desembarcando") return tempo >= des.escada ? 1 : 0;
      return 0;
    },
    /** Colisão da nave parada (pousada ou fora dela); voando ela não existe. */
    get colisoresFirmes() {
      return estado !== "voando" && estado !== "pousando" && estado !== "chegando";
    },
    /**
     * Motor pedido (0..1) para o brilho, a chama e o som.
     * @param {{ turbo?: number, velocidade?: number }} [voo] turbo 0..1 · velocidade horizontal 0..1 da máxima
     */
    motor({ turbo = 0, velocidade = 0 } = {}) {
      const m = config.motor;
      if (estado === "aPe") return m.ocioso;
      if (estado === "embarcando") return trocou ? m.ocioso + (m.ligado - m.ocioso) * clamp01((tempo - emb.escuro) / 1.2) : m.ocioso;
      if (estado === "desembarcando") return m.ligado + (m.ocioso - m.ligado) * clamp01(tempo / des.capota);
      if (estado === "pousada") return m.ligado;
      const base = m.pairando + (m.turbo - m.pairando) * Math.max(turbo, velocidade * 0.5);
      return Math.min(1, base);
    },
    /** Tripé aberto (0..1) pela altura atual sobre o chão. */
    tripe(altura) {
      if (estado === "voando") return altura < config.alturaTripe ? 1 : 0;
      return 1;
    },
    /** Volta a pé na hora (troca de mapa). */
    reiniciar() {
      mudar("aPe");
    },
    /** Pedido de embarque (a jogadora apertou E na escada). */
    embarcar() {
      if (estado !== "aPe") return false;
      mudar("embarcando");
      return true;
    },
    /** Começa sentada na cabine, com a cena de chegada pilotando. */
    chegar() {
      mudar("chegando");
      return true;
    },
    /**
     * @param {number} dt
     * @param {{ interagir?: boolean, subir?: number, noChao?: boolean, podePousar?: boolean, escadaAberta?: boolean, chegou?: boolean }} [p]
     *   interagir: E neste quadro · subir: comando vertical · noChao: encostou no chão · podePousar: perto e sobre chão plano
     *   escadaAberta: a escada da nave já está no chão · chegou: a cena de chegada travou a nave
     * @returns {"sentou" | "embarcou" | "decolou" | "pousando" | "toque" | "cancelouPouso" | "saindo" | "saiu" | "desembarcou" | null}
     */
    atualizar(dt, { interagir = false, subir = 0, noChao = false, podePousar = false, escadaAberta = false, chegou = false } = {}) {
      tempo += dt;
      switch (estado) {
        case "chegando":
          return chegou ? mudar("desembarcando") && "saindo" : null;
        case "embarcando":
          if (!trocou && tempo >= emb.escuro) {
            trocou = true;
            return "sentou";
          }
          if (tempo >= emb.duracao) return mudar("pousada") && "embarcou";
          return null;
        case "pousada":
          if (interagir) return mudar("desembarcando") && "saindo";
          if (subir > 0.2) return mudar("voando") && "decolou";
          return null;
        case "voando":
          if (interagir && podePousar) return mudar("pousando") && "pousando";
          if (noChao && subir <= 0 && tempo > 0.5) return mudar("pousada") && "toque";
          return null;
        case "pousando":
          if (noChao) return mudar("pousada") && "toque";
          if (subir > 0.2) return mudar("voando") && "cancelouPouso";
          return null;
        case "desembarcando":
          if (tempoSaida < 0) {
            if (tempo >= Math.max(des.capota, des.escada) && escadaAberta) tempoSaida = 0;
            return null;
          }
          tempoSaida += dt;
          if (!trocou && tempoSaida >= des.escuro) {
            trocou = true;
            return "saiu";
          }
          if (tempoSaida >= des.duracao) return mudar("aPe") && "desembarcou";
          return null;
        default:
          return null;
      }
    },
  };
}
