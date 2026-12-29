/**
 * Níveis do tiro, do rápido ao carregado completo. Fonte única de cor e tamanho para a malha,
 * o VFX, os projéteis e a mira na tela.
 * raio (m) · velocidade (m/s) · vida (s) · recuo (impulso da mola) · alongamento (rastro).
 */
export const NIVEIS = [
  { nome: "rapido", cor: 0xffd23f, raio: 0.04, velocidade: 30, vida: 2.4, recuo: 0.35, alongamento: 2.4, faiscas: 8 },
  { nome: "meio", cor: 0x3ee6ff, raio: 0.085, velocidade: 26, vida: 2.8, recuo: 0.75, alongamento: 2.8, faiscas: 16 },
  { nome: "cheio", cor: 0xff4fd8, raio: 0.16, velocidade: 24, vida: 3, recuo: 1.3, alongamento: 3.2, faiscas: 28 },
];

export const CONFIG_CANHAO = {
  /** Atirar sem mirar força a mira por esse tempo (tiro do quadril). */
  tiroQuadril: 1.2,
  /** Intervalo mínimo entre tiros rápidos e limite deles ao mesmo tempo na tela. */
  cadencia: 0.11,
  maxRapidosNaTela: 3,
  /** Segurando o botão: a carga só aparece depois de `inicioCarga` e sobe de nível nos limiares (s). */
  inicioCarga: 0.2,
  limiares: [0.45, 1.4],
  /** Tiro pedido antes de o braço estar pronto fica guardado por esse tempo (s). */
  bufferTiro: 1.1,
};

/**
 * Gatilho do canhão no estilo Mega Man: toque dispara o tiro rápido, segurar carrega
 * (níveis 1 e 2) e soltar dispara o carregado. Sem Three.js: só tempo e regras.
 * Eventos: iniciouCarga, mudouNivel, cancelouCarga, disparou.
 */
export function criarGatilhoCanhao(config = CONFIG_CANHAO) {
  let recarga = 0;
  let segurando = 0;
  let nivelCarga = 0;
  let atirarAntes = false;
  /** Tiro pedido e ainda não disparado: nível e tempo de espera. */
  let pendente = null;
  /** @type {{ tipo: string, nivel?: number }[]} */
  const eventos = [];

  const emitir = (tipo, nivel) => eventos.push(nivel === undefined ? { tipo } : { tipo, nivel });
  const nivelPorTempo = (t) => (t >= config.limiares[1] ? 2 : t >= config.limiares[0] ? 1 : 0);

  function pedirTiro(nivel) {
    if (!pendente || nivel >= pendente.nivel) pendente = { nivel, espera: 0 };
  }

  /**
   * @param {number} dt
   * @param {{
   *   atirar: boolean,
   *   armado: boolean,
   *   podeDisparar: boolean,
   *   rapidosNaTela: number,
   *   manterArmado: (segundos: number) => void,
   * }} e
   *   armado: a forma do canhão está aberta · podeDisparar: o braço já aponta para o alvo
   */
  function atualizar(dt, e) {
    eventos.length = 0;
    recarga = Math.max(0, recarga - dt);

    const apertou = e.atirar && !atirarAntes;
    const soltou = !e.atirar && atirarAntes;
    atirarAntes = e.atirar;

    if (apertou) {
      e.manterArmado(config.tiroQuadril);
      segurando = 0;
      pedirTiro(0);
    }
    if (e.atirar) {
      segurando += dt;
      const nivel = nivelPorTempo(segurando);
      if (segurando >= config.inicioCarga && segurando - dt < config.inicioCarga) emitir("iniciouCarga");
      if (nivel !== nivelCarga) {
        nivelCarga = nivel;
        emitir("mudouNivel", nivel);
      }
    }
    if (soltou) {
      if (nivelCarga > 0) {
        pedirTiro(nivelCarga);
        e.manterArmado(config.tiroQuadril);
      } else if (segurando >= config.inicioCarga) {
        emitir("cancelouCarga");
      }
      segurando = 0;
      nivelCarga = 0;
    }

    if (pendente) {
      pendente.espera += dt;
      const limiteRapidos = pendente.nivel > 0 || e.rapidosNaTela < config.maxRapidosNaTela;
      if (e.armado && e.podeDisparar && recarga <= 0 && limiteRapidos) {
        emitir("disparou", pendente.nivel);
        recarga = config.cadencia;
        pendente = null;
      } else if (pendente.espera > config.bufferTiro) {
        pendente = null;
      }
    }
    return eventos;
  }

  return {
    atualizar,
    eventos,
    /** Segurando, carregando ou com tiro esperando: o braço precisa ficar erguido. */
    get ocupado() {
      return atirarAntes || pendente !== null;
    },
    get nivelCarga() {
      return nivelCarga;
    },
    /** 0..1 da carga visível (0 antes de `inicioCarga`, 1 no nível cheio). */
    get fracaoCarga() {
      if (!atirarAntes || segurando < config.inicioCarga) return 0;
      return Math.min(1, (segurando - config.inicioCarga) / (config.limiares[1] - config.inicioCarga));
    },
    /** Larga a carga e o tiro pendente (troca de arma). Devolve se havia carga audível. */
    cancelar() {
      const carregava = atirarAntes && segurando >= config.inicioCarga;
      segurando = 0;
      nivelCarga = 0;
      pendente = null;
      return carregava;
    },
    reiniciar() {
      recarga = 0;
      segurando = 0;
      nivelCarga = 0;
      atirarAntes = false;
      pendente = null;
      eventos.length = 0;
    },
  };
}
