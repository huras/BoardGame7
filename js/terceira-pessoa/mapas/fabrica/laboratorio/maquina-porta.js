/**
 * Estados de uma porta de segurança, sem Three.js. Trancada até o painel ser invadido; depois
 * abre sozinha quando alguém chega perto e fecha um tempo depois que a passagem esvazia (nunca
 * fecha em cima de quem está na soleira).
 *
 * trancada → liberar() → liberando → fechada ⇄ abrindo → aberta → fechando → fechada
 *
 * trancar() (arena em combate): fecha ignorando a proximidade — só reabre por quem está na
 * soleira — e tranca ao chegar em 0. liberar() antes disso cancela o pedido.
 */

export const CONFIG_PORTA = Object.freeze({
  /** Tempo das travas soltando (luz âmbar) depois da invasão (s). */
  liberar: 0.9,
  abrir: 0.85,
  fechar: 1.1,
  /** Passagem vazia por este tempo fecha a porta (s). */
  esperaFechar: 2.2,
});

/** Suavização da folha: arranca e freia devagar (servo pesado). */
export function curvaPorta(t) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * x * (x * (6 * x - 15) + 10);
}

/**
 * @param {{ liberada?: boolean, config?: typeof CONFIG_PORTA }} [opcoes]
 *   liberada: nasce destrancada (fechada, abre por proximidade)
 */
export function criarMaquinaPorta({ liberada = false, config = CONFIG_PORTA } = {}) {
  let estado = liberada ? "fechada" : "trancada";
  let tempo = 0;
  /** 0 fechada … 1 aberta (linear; a folha usa `curvaPorta`). */
  let progresso = 0;
  let vazia = 0;
  let trancarPendente = false;

  function mudar(novo) {
    estado = novo;
    tempo = 0;
    return novo;
  }

  return {
    get estado() {
      return estado;
    },
    get progresso() {
      return progresso;
    },
    get abertura() {
      return curvaPorta(progresso);
    },
    get trancada() {
      return estado === "trancada" || estado === "liberando";
    },
    /** Invasão bem-sucedida (ou arena limpa): solta as travas / cancela um trancar pendente. */
    liberar() {
      if (trancarPendente) {
        trancarPendente = false;
        return true;
      }
      if (estado !== "trancada") return false;
      mudar("liberando");
      return true;
    },
    /** Fecha e tranca assim que a soleira estiver livre. */
    trancar() {
      if (estado === "trancada") return;
      if (estado === "liberando") {
        mudar("trancada");
        return;
      }
      trancarPendente = true;
    },
    /**
     * @param {number} dt
     * @param {{ perto: boolean, naSoleira: boolean }} sinais
     *   perto: alguém no raio de abertura · naSoleira: alguém entre as folhas
     * @returns {"liberou" | "abrindo" | "abriu" | "fechando" | "fechou" | "trancou" | null}
     */
    atualizar(dt, { perto, naSoleira }) {
      tempo += dt;
      vazia = perto || naSoleira ? 0 : vazia + dt;
      switch (estado) {
        case "liberando":
          if (tempo >= config.liberar) return mudar("fechada") && "liberou";
          return null;
        case "fechada":
          if (trancarPendente) {
            trancarPendente = false;
            return mudar("trancada") && "trancou";
          }
          if (perto) return mudar("abrindo");
          return null;
        case "abrindo":
          if (trancarPendente && !naSoleira) return mudar("fechando");
          progresso = Math.min(1, progresso + dt / config.abrir);
          if (progresso >= 1) return mudar("aberta") && "abriu";
          return null;
        case "aberta":
          if (trancarPendente ? !naSoleira : vazia >= config.esperaFechar) return mudar("fechando");
          return null;
        case "fechando":
          if (naSoleira || (perto && !trancarPendente)) return mudar("abrindo");
          progresso = Math.max(0, progresso - dt / config.fechar);
          if (progresso <= 0) return mudar("fechada") && "fechou";
          return null;
        default:
          return null;
      }
    },
  };
}
