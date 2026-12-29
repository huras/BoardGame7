/**
 * Regras da borda, sem física nem malha.
 *
 * Estados: `fora` · `agarrando` · `pendurada` · `deslocando` · `subindo` · `descendo` ·
 * `pulandoParede`. Espaço sobe; A/D desloca; S ou C desce; Espaço com S ou para trás pula da parede.
 * No agarre, W segurado não sobe. Um aperto novo do pulo sobe na hora, sem esperar o agarre
 * nem a pendurada terminarem.
 *
 * @typedef {{
 *   duracaoAgarre: number,
 *   tempoMaos: number,
 *   duracaoPendurada: number,
 *   duracaoSubida: number,
 *   duracaoDeslocEsq?: number,
 *   duracaoDeslocDir?: number,
 *   duracaoDescida?: number,
 *   tempoSoltaDescida?: number,
 *   duracaoPulo?: number,
 *   tempoLancamento?: number,
 * }} ParametrosBorda
 */

export const CONFIG_BORDA_MAQUINA = Object.freeze({
  /** Depois de largar, não agarra de novo (s). O sistema também usa este tempo. */
  bloqueio: 0.4,
  /** Entrada lateral mínima para começar o deslocamento. */
  ladoMin: 0.45,
});

/**
 * @param {{ agarrar: number }} [mistura] segundos do crossfade de entrada
 */
export function criarMaquinaBorda(mistura = { agarrar: 0.18 }) {
  let estado = "fora";
  let tempo = 0;
  let tempoClipe = 0;
  let bloqueio = 0;
  let ladoAtual = 0;
  /** @type {ParametrosBorda | null} */
  let p = null;
  /** O aperto que fez o pulo até a borda não conta como pedido de subida. */
  let ignorarPuloDoAgarre = false;

  const eventos = { agarrou: false, subiu: false, soltou: false, pulou: false };
  const saida = {
    estado,
    clipe: "pendurada",
    tempoClipe: 0,
    ativa: false,
    lado: 0,
    eventos,
  };

  function limpar() {
    for (const chave of Object.keys(eventos)) eventos[chave] = false;
  }

  function mudar(novo) {
    estado = novo;
    tempo = 0;
  }

  function fechar() {
    saida.estado = estado;
    saida.ativa = estado !== "fora";
    saida.tempoClipe = tempoClipe;
    saida.lado = ladoAtual;
    if (estado === "agarrando") saida.clipe = "pular-pendurar";
    else if (estado === "subindo") saida.clipe = "subir-borda";
    else if (estado === "deslocando") saida.clipe = ladoAtual < 0 ? "deslocar-esq" : "deslocar-dir";
    else if (estado === "descendo") saida.clipe = "descer-borda";
    else if (estado === "pulandoParede") saida.clipe = "pular-parede";
    else saida.clipe = "pendurada";
    return saida;
  }

  function sairDaBorda(evento) {
    mudar("fora");
    eventos[evento] = true;
    bloqueio = CONFIG_BORDA_MAQUINA.bloqueio;
    ladoAtual = 0;
  }

  /**
   * @param {ParametrosBorda} parametros
   */
  function agarrar(parametros) {
    if (estado !== "fora" || bloqueio > 0) return false;
    p = parametros;
    tempoClipe = 0;
    ignorarPuloDoAgarre = true;
    ladoAtual = 0;
    limpar();
    eventos.agarrou = true;
    mudar("agarrando");
    return fechar();
  }

  function temDesloc(lado) {
    if (lado < 0) return (p.duracaoDeslocEsq ?? 0) > 0.2;
    return (p.duracaoDeslocDir ?? 0) > 0.2;
  }

  function duracaoDesloc() {
    return ladoAtual < 0 ? p.duracaoDeslocEsq : p.duracaoDeslocDir;
  }

  function comecarDesloc(lado) {
    ladoAtual = lado < 0 ? -1 : 1;
    mudar("deslocando");
    tempoClipe = 0;
  }

  /**
   * @param {number} dt
   * @param {{ subir: number, pular: boolean, descer: boolean, lado?: number }} entrada
   */
  function passo(dt, entrada) {
    limpar();
    bloqueio = Math.max(0, bloqueio - dt);
    tempo += dt;
    const querSoltar = entrada.descer || entrada.subir < -0.45;
    const querPular = !!entrada.pular && !ignorarPuloDoAgarre;
    ignorarPuloDoAgarre = false;
    const lado = entrada.lado ?? 0;
    const querLado = Math.abs(lado) >= CONFIG_BORDA_MAQUINA.ladoMin ? Math.sign(lado) : 0;
    const podePularParede = (p.duracaoPulo ?? 0) > 0.2;

    if (estado === "agarrando") {
      const corte = p.tempoMaos > 0.2 ? p.tempoMaos : p.duracaoAgarre * 0.8;
      tempoClipe = Math.min(corte, tempoClipe + dt);
      if (querSoltar && !entrada.pular) sairDaBorda("soltou");
      else if (querPular) {
        mudar("subindo");
        tempoClipe = 0;
      } else if (tempoClipe >= corte - 1e-4) {
        mudar("pendurada");
        tempoClipe = 0;
      }
    } else if (estado === "pendurada" || estado === "deslocando") {
      if (querPular && querSoltar && podePularParede) {
        mudar("pulandoParede");
        tempoClipe = 0;
        ladoAtual = 0;
      } else if (querSoltar) {
        if ((p.duracaoDescida ?? 0) > 0.2) {
          mudar("descendo");
          tempoClipe = 0;
          ladoAtual = 0;
        } else sairDaBorda("soltou");
      } else if (querPular) {
        mudar("subindo");
        tempoClipe = 0;
        ladoAtual = 0;
      } else if (estado === "pendurada") {
        tempoClipe = (tempoClipe + dt) % p.duracaoPendurada;
        if (querLado && temDesloc(querLado)) comecarDesloc(querLado);
      } else if (!querLado || querLado !== ladoAtual) {
        if (querLado && temDesloc(querLado)) comecarDesloc(querLado);
        else {
          mudar("pendurada");
          tempoClipe = 0;
          ladoAtual = 0;
        }
      } else {
        const dur = duracaoDesloc() || 1;
        tempoClipe = (tempoClipe + dt) % dur;
      }
    } else if (estado === "subindo") {
      tempoClipe = Math.min(p.duracaoSubida, tempoClipe + dt);
      if (tempoClipe >= p.duracaoSubida - 1e-4) sairDaBorda("subiu");
    } else if (estado === "descendo") {
      const corte = p.tempoSoltaDescida ?? p.duracaoDescida * 0.35;
      tempoClipe = Math.min(corte, tempoClipe + dt);
      if (tempoClipe >= corte - 1e-4) sairDaBorda("soltou");
    } else if (estado === "pulandoParede") {
      const corte = p.tempoLancamento ?? p.duracaoPulo * 0.62;
      tempoClipe = Math.min(corte, tempoClipe + dt);
      if (tempoClipe >= corte - 1e-4) sairDaBorda("pulou");
    }
    return fechar();
  }

  /** O lábio acabou ou o canto não continua: volta a pendurar sem largar. */
  function pararDeslocamento() {
    if (estado !== "deslocando") return fechar();
    mudar("pendurada");
    tempoClipe = 0;
    ladoAtual = 0;
    return fechar();
  }

  /** Pulo da parede sem espaço atrás: cai em vez de atravessar o obstáculo. */
  function abortarPulo() {
    if (estado !== "pulandoParede") return fechar();
    sairDaBorda("soltou");
    return fechar();
  }

  function soltar() {
    mudar("fora");
    tempoClipe = 0;
    ignorarPuloDoAgarre = false;
    ladoAtual = 0;
    limpar();
    fechar();
  }

  /** O bloqueio corre mesmo fora da borda: o jogo só chama `passo` enquanto ela está pendurada. */
  function avancarBloqueio(dt) {
    bloqueio = Math.max(0, bloqueio - dt);
  }

  return {
    agarrar,
    passo,
    pararDeslocamento,
    abortarPulo,
    soltar,
    avancarBloqueio,
    saida,
    get estado() {
      return estado;
    },
    get ativa() {
      return estado !== "fora";
    },
    get bloqueio() {
      return bloqueio;
    },
  };
}
