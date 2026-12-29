import { PEDAGIO } from "../layout/layout-ponte.js";

/**
 * Máquina de estados do pedágio (sem Three.js).
 * espera → conversa → liberada (pagou) | luta (atacou) | espera (saiu)
 * espera → luta (foi golpeada)
 * luta → liberada (Naya derrotada) | espera (jogador derrotado)
 */
export function criarMaquinaPedagio({ preco = PEDAGIO, aoMudar } = {}) {
  let estado = "espera";
  let moedas = 0;
  let motivo = null;
  /** Depois de sair ou perder, só conversa de novo quando o jogador se afasta. */
  let armada = true;
  let encontros = 0;

  function ir(novo, porque) {
    const anterior = estado;
    estado = novo;
    motivo = porque;
    aoMudar?.(novo, anterior, porque);
    return true;
  }

  return {
    preco,
    get estado() {
      return estado;
    },
    get moedas() {
      return moedas;
    },
    get motivo() {
      return motivo;
    },
    get encontros() {
      return encontros;
    },
    get podePagar() {
      return moedas >= preco;
    },
    get bloqueada() {
      return estado !== "liberada";
    },
    coletar(quantas = 1) {
      moedas += quantas;
      return moedas;
    },
    /** Presença do jogador perto da guardiã. */
    presenca(perto, longe) {
      if (estado !== "espera") return false;
      if (longe) armada = true;
      if (!perto || !armada) return false;
      encontros += 1;
      return ir("conversa", "aproximou");
    },
    /** Conversa pedida pelo jogador, mesmo logo depois de sair. */
    chamar() {
      if (estado !== "espera") return false;
      encontros += 1;
      return ir("conversa", "chamou");
    },
    pagar() {
      if (estado !== "conversa" || moedas < preco) return false;
      moedas -= preco;
      return ir("liberada", "pagou");
    },
    atacar() {
      if (estado !== "conversa") return false;
      return ir("luta", "atacou");
    },
    sair() {
      if (estado !== "conversa") return false;
      armada = false;
      return ir("espera", "saiu");
    },
    golpeada() {
      if (estado !== "espera") return false;
      return ir("luta", "golpeada");
    },
    vencer() {
      if (estado !== "luta") return false;
      return ir("liberada", "venceu");
    },
    perder() {
      if (estado !== "luta") return false;
      armada = false;
      return ir("espera", "perdeu");
    },
    reiniciar() {
      moedas = 0;
      encontros = 0;
      armada = true;
      ir("espera", "reinicio");
    },
  };
}
