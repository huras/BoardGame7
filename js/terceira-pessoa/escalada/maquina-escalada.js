/**
 * Regras da escada, sem física nem malha. O progresso `u` conta ciclos do clipe de subir a partir da
 * pegada de montar (0) até a de sair por cima (`ciclos`); cada ciclo sobe `DEGRAUS_POR_CICLO` degraus e a fase do
 * clipe é a parte fracionária de `u`, então as mãos e os pés ficam travados nos degraus.
 *
 * Estados: `fora` · `montando` (do chão para a pegada 0) · `agarrando` (do ar para o degrau mais
 * perto) · `entrandoTopo` (vira de costas no piso de cima e desce pelo clipe de sair, de trás para
 * a frente) · `subindo` (sobe, desce ou espera numa fase de descanso) · `deslizando` (C segurado:
 * escorrega até o chão) · `saindoTopo` (clipe de sair por cima).
 *
 * Saídas são eventos: `saiuTopo`, `saiuBase` (desceu até a pegada 0 e soltou) e `pulou` (pulo para
 * trás); depois deles a máquina já está `fora`.
 *
 * @typedef {{
 *   ciclos: number,
 *   duracaoCiclo: number,
 *   fasesDescanso: readonly number[],
 *   duracaoTopo: number,
 *   inicioReversoTopo: number,
 *   metrosCiclo: number,
 *   saidaLivre: boolean,
 * }} ParametrosEscada
 *   ciclos: ciclos da pegada de montar à de sair · duracaoCiclo: segundos do clipe de subir ·
 *   fasesDescanso: fases (0..1) com as duas mãos presas, onde ela para sem comando ·
 *   duracaoTopo / inicioReversoTopo: segundos do clipe de sair e de onde ele começa tocado ao
 *   contrário (o fim dele é ela parada de pé) · metrosCiclo: quanto um ciclo sobe ·
 *   saidaLivre: cabe ficar de pé no piso de cima
 */

export const CONFIG_ESCALADA = Object.freeze({
  /** Comando vertical abaixo disto não move. */
  zonaMorta: 0.25,
  /** Resposta da velocidade ao comando (1/s). */
  aceleracao: 9,
  /** Sem comando, converge para a fase de descanso mais perto (1/s). */
  ritmoDescanso: 7,
  /** Velocidade do escorregão (m/s). */
  deslizar: 4.2,
  /** Com o botão de correr, o ciclo toca mais rápido (sobe e desce). */
  ritmoRapido: 1.6,
  /** Ritmo do clipe de sair por cima (e da entrada pelo topo, ao contrário). */
  ritmoTopo: 1.15,
});

/**
 * @param {{ montar: number, agarrar: number, giroTopo: number }} duracoes segundos das misturas
 *   (iguais às do grafo de animação, para o corpo e a pose chegarem juntos)
 */
export function criarMaquinaEscalada(duracoes) {
  let estado = "fora";
  let u = 0;
  let velocidade = 0;
  let tempo = 0;
  let tempoClipe = 0;
  /** @type {ParametrosEscada | null} */
  let p = null;

  const eventos = { agarrou: false, saiuTopo: false, saiuBase: false, pulou: false };
  const saida = {
    estado,
    u: 0,
    fase: 0,
    /** Clipe da pose: "subir" (ciclo), "deslizar" (pose fixa do ciclo) ou "topo" (sair por cima). */
    clipe: "subir",
    /** Tempo (s) no clipe da pose. */
    tempoClipe: 0,
    ativa: false,
    eventos,
  };

  function limparEventos() {
    for (const chave of Object.keys(eventos)) eventos[chave] = false;
  }

  function mudar(novo) {
    estado = novo;
    tempo = 0;
  }

  function fase() {
    return ((u % 1) + 1) % 1;
  }

  /** Progresso da fase de descanso mais perto de `u` (vizinhas de ciclo incluídas), dentro da escada. */
  function descansoMaisPerto() {
    const base = Math.floor(u);
    let melhor = u;
    let menor = Infinity;
    for (const k of [base - 1, base, base + 1]) {
      for (const f of p.fasesDescanso) {
        const alvo = Math.min(p.ciclos, Math.max(0, k + f));
        const d = Math.abs(alvo - u);
        if (d < menor) {
          menor = d;
          melhor = alvo;
        }
      }
    }
    return melhor;
  }

  function soltarPara(evento) {
    mudar("fora");
    velocidade = 0;
    eventos[evento] = true;
  }

  function subir(dt, { subir: comando, pular, deslizar, rapido = false }) {
    if (pular) return soltarPara("pulou");
    if (deslizar && u > 1e-3) return mudar("deslizando");
    const pedido = Math.abs(comando) > CONFIG_ESCALADA.zonaMorta ? Math.sign(comando) * Math.min(1, Math.abs(comando)) : 0;
    const maxima = (rapido ? CONFIG_ESCALADA.ritmoRapido : 1) / p.duracaoCiclo;
    if (pedido === 0) {
      const alvo = descansoMaisPerto();
      velocidade = Math.max(-maxima, Math.min(maxima, (alvo - u) * CONFIG_ESCALADA.ritmoDescanso));
    } else {
      velocidade += (pedido * maxima - velocidade) * (1 - Math.exp(-CONFIG_ESCALADA.aceleracao * dt));
    }
    u += velocidade * dt;
    if (u >= p.ciclos) {
      u = p.ciclos;
      velocidade = 0;
      if (pedido > 0 && p.saidaLivre) {
        mudar("saindoTopo");
        tempoClipe = 0;
      }
    } else if (u <= 0) {
      u = 0;
      velocidade = 0;
      if (pedido < 0) soltarPara("saiuBase");
    }
  }

  /**
   * Começa a escalada. `chao`: monta da pegada 0; `ar`: agarra no progresso `u` (preso à escada);
   * `topo`: entra pelo piso de cima. Devolve se começou (já escalando, não).
   * @param {"chao" | "ar" | "topo"} modo
   * @param {ParametrosEscada & { u?: number }} parametros
   */
  function agarrar(modo, parametros) {
    if (estado !== "fora") return false;
    p = parametros;
    velocidade = 0;
    limparEventos();
    eventos.agarrou = true;
    if (modo === "topo") {
      u = p.ciclos;
      tempoClipe = p.inicioReversoTopo;
      mudar("entrandoTopo");
    } else if (modo === "ar") {
      u = Math.min(p.ciclos, Math.max(0, parametros.u ?? 0));
      mudar("agarrando");
    } else {
      u = 0;
      mudar("montando");
    }
    return fechar();
  }

  /**
   * @param {number} dt
   * @param {{ subir: number, pular: boolean, deslizar: boolean, rapido?: boolean }} entrada
   *   subir: −1 (desce) a 1 (sobe) · pular: borda do quadro · deslizar: botão segurado ·
   *   rapido: botão de correr segurado
   */
  function passo(dt, entrada) {
    limparEventos();
    tempo += dt;
    switch (estado) {
      case "montando":
        if (tempo >= duracoes.montar) mudar("subindo");
        break;
      case "agarrando":
        if (tempo >= duracoes.agarrar) mudar("subindo");
        break;
      case "entrandoTopo":
        if (tempo > duracoes.giroTopo) tempoClipe -= dt * CONFIG_ESCALADA.ritmoTopo;
        if (tempoClipe <= 0) {
          tempoClipe = 0;
          mudar("subindo");
        }
        break;
      case "subindo":
        subir(dt, entrada);
        break;
      case "deslizando":
        if (entrada.pular) {
          soltarPara("pulou");
          break;
        }
        u -= (CONFIG_ESCALADA.deslizar / p.metrosCiclo) * dt;
        if (u <= 0) {
          u = 0;
          soltarPara("saiuBase");
        }
        break;
      case "saindoTopo":
        tempoClipe += dt * CONFIG_ESCALADA.ritmoTopo;
        if (tempoClipe >= p.duracaoTopo) {
          tempoClipe = p.duracaoTopo;
          soltarPara("saiuTopo");
        }
        break;
      default:
        break;
    }
    return fechar();
  }

  function fechar() {
    saida.estado = estado;
    saida.u = u;
    saida.fase = fase();
    saida.ativa = estado !== "fora";
    if (estado === "saindoTopo" || estado === "entrandoTopo" || eventos.saiuTopo) {
      saida.clipe = "topo";
      saida.tempoClipe = tempoClipe;
    } else if (estado === "deslizando") {
      saida.clipe = "deslizar";
      saida.tempoClipe = 0;
    } else {
      saida.clipe = "subir";
      saida.tempoClipe = saida.fase * (p?.duracaoCiclo ?? 0);
    }
    return saida;
  }

  /** Sai sem evento (renascer, troca de mapa ou de corpo). */
  function soltar() {
    mudar("fora");
    velocidade = 0;
    limparEventos();
    fechar();
  }

  return {
    agarrar,
    passo,
    soltar,
    saida,
    get estado() {
      return estado;
    },
    get ativa() {
      return estado !== "fora";
    },
    /** Parâmetros da escalada atual (null antes da primeira). */
    get parametros() {
      return p;
    },
  };
}
