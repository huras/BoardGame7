export const CONFIG_BRACO = {
  /** Duração da transformação mão → arma e da volta (s). */
  transformar: 0.22,
  recolher: 0.32,
  /** Na troca de arma a forma atual recolhe mais depressa antes de a nova sair (s). */
  recolherTroca: 0.13,
  /** Sem mirar nem atirar, a arma espera isso antes de voltar a ser mão (s). */
  esperaRecolher: 1.6,
};

/** Fases do braço. */
export const FASE = {
  GUARDADO: "guardado",
  TRANSFORMANDO: "transformando",
  ARMADO: "armado",
  RECOLHENDO: "recolhendo",
};

/**
 * Máquina de estados do braço armado, independente da arma: abre a forma montada quando
 * alguém quer o braço, recolhe depois de um tempo ocioso e, na troca de arma, recolhe a forma
 * atual antes de abrir a nova. Sem Three.js: só tempo e regras.
 * Os eventos do quadro ficam em `eventos` até o próximo `atualizar`.
 * @param {string} armaInicial
 */
export function criarEstadoBraco(armaInicial, config = CONFIG_BRACO) {
  let fase = FASE.GUARDADO;
  let progresso = 0;
  let ocioso = 0;
  let manter = 0;
  let montada = armaInicial;
  let selecionada = armaInicial;
  /** @type {{ tipo: string, arma: string }[]} */
  const eventos = [];
  const emitir = (tipo) => eventos.push({ tipo, arma: montada });

  /**
   * @param {number} dt
   * @param {boolean} querBraco mirando ou a arma pedindo o braço (tiro, carga, giro)
   */
  function atualizar(dt, querBraco) {
    eventos.length = 0;
    manter = Math.max(0, manter - dt);
    const quer = querBraco || manter > 0;

    if (montada !== selecionada) {
      if (progresso > 0) {
        if (fase !== FASE.RECOLHENDO) {
          fase = FASE.RECOLHENDO;
          emitir("iniciouRecolher");
        }
        progresso = Math.max(0, progresso - dt / config.recolherTroca);
        if (progresso > 0) return eventos;
        emitir("recolheu");
      }
      fase = FASE.GUARDADO;
      montada = selecionada;
      emitir("montou");
    }

    if (quer && (fase === FASE.GUARDADO || fase === FASE.RECOLHENDO)) {
      fase = FASE.TRANSFORMANDO;
      emitir("iniciouTransformacao");
    }

    if (fase === FASE.TRANSFORMANDO) {
      progresso = Math.min(1, progresso + dt / config.transformar);
      if (progresso >= 1) {
        fase = FASE.ARMADO;
        ocioso = 0;
        emitir("transformou");
      }
    } else if (fase === FASE.ARMADO) {
      ocioso = quer ? 0 : ocioso + dt;
      if (ocioso > config.esperaRecolher) {
        fase = FASE.RECOLHENDO;
        emitir("iniciouRecolher");
      }
    } else if (fase === FASE.RECOLHENDO) {
      progresso = Math.max(0, progresso - dt / config.recolher);
      if (progresso <= 0) {
        fase = FASE.GUARDADO;
        emitir("recolheu");
      }
    }
    return eventos;
  }

  return {
    atualizar,
    eventos,
    /** Pede outra arma; a troca acontece nos próximos quadros. */
    selecionar(id) {
      selecionada = id;
    },
    /** Mantém o braço erguido por `segundos` (tiro do quadril, lançamento). */
    manterArmado(segundos) {
      manter = Math.max(manter, segundos);
    },
    get fase() {
      return fase;
    },
    /** 0 = mão, 1 = arma pronta (segue a transformação). */
    get progresso() {
      return progresso;
    },
    get montada() {
      return montada;
    },
    get selecionada() {
      return selecionada;
    },
    /** Forma certa aberta por inteiro: pode disparar. */
    get armado() {
      return fase === FASE.ARMADO && montada === selecionada;
    },
    get mantendo() {
      return manter > 0;
    },
    reiniciar() {
      fase = FASE.GUARDADO;
      progresso = 0;
      ocioso = 0;
      manter = 0;
      montada = selecionada;
      eventos.length = 0;
    },
  };
}
