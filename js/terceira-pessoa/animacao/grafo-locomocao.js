import * as THREE from "three";

/** Durações de crossfade (s) por transição: de → para. */
const TRANSICOES = {
  "locomocao>virar": 0.2,
  "virar>locomocao": 0.25,
  "locomocao>pulo": 0.1,
  "virar>pulo": 0.1,
  "pulo>locomocao": 0.3,
  "pulo>locomocao:movendo": 0.16,
  "locomocao>transicao": 0.1,
  "transicao>locomocao": 0.2,
  "transicao>locomocao:movendo": 0.14,
  "transicao>pulo": 0.1,
  "locomocao>especial": 0.15,
  "especial>locomocao": 0.35,
  "locomocao>escalada": 0.3,
  "virar>escalada": 0.3,
  "transicao>escalada": 0.3,
  "pulo>escalada": 0.2,
  "escalada>locomocao": 0.3,
  "escalada>pulo": 0.15,
  "locomocao>borda": 0.18,
  "virar>borda": 0.18,
  "transicao>borda": 0.18,
  "pulo>borda": 0.16,
  "borda>locomocao": 0.22,
  "borda>pulo": 0.12,
};
/** Mistura entre os clipes da borda (agarre, pendurada, deslocamento, subida, descida e pulo). */
export const TRANSICAO_BORDA = 0.12;
/**
 * Misturas da escada (s): o sistema de escalada move o corpo no mesmo tempo em que o grafo troca a
 * pose. `giroTopo`: virar de costas no piso de cima antes de descer.
 */
export const TRANSICOES_ESCALADA = Object.freeze({
  montar: TRANSICOES["locomocao>escalada"],
  agarrar: TRANSICOES["pulo>escalada"],
  giroTopo: TRANSICOES["locomocao>escalada"],
  /** Troca entre clipes da escada (ciclo ↔ saída por cima, escorregar). */
  entreClipes: 0.12,
});
/** Viradas: grande usa o clipe com giro do quadril; pequena, o passo no lugar. */
/** escalaMinAgachado: agachada só há a virada de 90°, então ângulos pequenos encolhem o giro dela. */
const VIRADA = { grande: THREE.MathUtils.degToRad(55), ritmo: 1.35, escalaMin: 0.6, escalaMax: 2.1, escalaMinAgachado: 0.3 };
/** Pulo: antecipação curta (o agachamento inteiro atrasaria o comando) e queda sem pulo. */
/** ritmoFlutuar: taxa (1/s) com que o clipe volta à pose do ápice enquanto flutua. */
const PULO = { antecipacao: 0.1, ritmoPouso: 1.25, tempoAntesDeCair: 0.18, folgaPouso: 0.04, ritmoFlutuar: 5 };
const SUAVIZAR_VELOCIDADE = 12;
/**
 * Agachar:
 * - paradoAte: abaixo desta velocidade (m/s) a troca toca os clipes de agachar/levantar;
 * - movendoInterrompe: andando acima disso, o clipe de transição dá lugar ao crossfade;
 * - ritmoPeso: taxa (1/s) do crossfade entre os anéis de pé e agachado quando já se move;
 * - ritmoTransicao: velocidade dos clipes de agachar/levantar;
 * - corridaSai: velocidade (fração da nativa agachada) acima da qual levantar sai correndo;
 * - passoCheio: fração da velocidade nativa agachada a partir da qual o anel anda sem misturar a pose parada.
 */
const AGACHAR = { paradoAte: 0.35, movendoInterrompe: 1, ritmoPeso: 4, ritmoTransicao: 1.15, corridaSai: 1.1, passoCheio: 0.55 };
/**
 * Diagonais para trás: o lado vem do estrafe oposto tocado ao contrário (pernas apontando para
 * a frente-oposta, longe do sentido da marcha), trocado aos poucos entre estes ângulos (rad).
 */
const LADO_TRAS = { inicio: Math.PI / 2, fim: THREE.MathUtils.degToRad(120) };

/** Pesos das duas direções vizinhas do anel (frente, esquerda, trás, direita) para o ângulo θ. */
function pesosDirecao(theta) {
  const pesos = [0, 0, 0, 0];
  const quartos = ((theta / (Math.PI / 2)) % 4 + 4) % 4;
  const i = Math.floor(quartos) % 4;
  const u = quartos - Math.floor(quartos);
  pesos[i] = 1 - u;
  pesos[(i + 1) % 4] += u;
  return pesos;
}

/**
 * Grafo de animação da locomoção sobre o esqueleto fonte: um mixer, várias ações com peso.
 * - locomoção: blend polar (direção × velocidade) entre parada, anel de andar e anel de correr,
 *   com fase normalizada comum (grupo de sincronia) e ritmo = velocidade real / passada.
 *   O anel agachado (parado + 4 direções) tem fase própria e entra pelo peso `agachado`.
 * - virar: virada no lugar; a guinada do clipe é devolvida em `giroRaiz` para girar a cápsula.
 * - pulo: antecipação, ar guiado pela velocidade vertical e pouso ao tocar o chão.
 * - transição: clipes de agachar/levantar (parada) e de sair agachada correndo.
 * - especial: clipe único tocado ou congelado (ex.: deitada e levantando do chão), com root motion.
 * - escalada: clipes da escada com o tempo dado de fora (a máquina de escalada trava a fase nos
 *   degraus); troca entre eles com mistura própria.
 * - borda: agarre, pendurada, deslocamento, subida, descida e pulo, com o tempo dado de fora.
 * @param {THREE.Object3D} raiz
 * @param {ReturnType<typeof import("./preparar-clipes.js").prepararClipes>} info
 * @param {ReturnType<typeof import("./pack-espada-escudo.js").prepararClipesEspada>} [infoEspada]
 */
export function criarGrafoLocomocao(raiz, info, infoEspada = null) {
  const mixer = new THREE.AnimationMixer(raiz);
  /** @type {Map<string, { acao: THREE.AnimationAction, peso: number, duracao: number, grupo: string }>} */
  const acoes = new Map();

  /**
   * @param {boolean} [reverso] tocado de trás para frente (anda no sentido oposto ao do clipe)
   * @param {string} [grupo] estado do grafo que dá o peso desta ação
   */
  function acao(chave, nomeClipe, reverso = false, grupo = "locomocao", fonte = info) {
    if (acoes.has(chave)) return acoes.get(chave);
    const dados = fonte[nomeClipe] ?? info[nomeClipe];
    if (!dados) return null;
    const clipe = chave === nomeClipe ? dados.clipe : dados.clipe.clone();
    if (chave !== nomeClipe) clipe.name = chave;
    const a = mixer.clipAction(clipe);
    a.setLoop(THREE.LoopRepeat, Infinity);
    a.play();
    a.setEffectiveWeight(0);
    const entrada = { acao: a, peso: 0, duracao: dados.duracao, info: dados, reverso, grupo, interno: 0 };
    acoes.set(chave, entrada);
    return entrada;
  }

  const loco = {
    parada: acao("parada", "parada"),
    anelAndar: [
      acao("andando", "andando"),
      acao("estrafe-esq-andando", "estrafe-esq-andando"),
      acao("andando-tras", "andando", true),
      acao("estrafe-dir-andando", "estrafe-dir-andando"),
    ],
    anelCorrer: [
      acao("correndo", "correndo"),
      acao("estrafe-esq", "estrafe-esq"),
      acao("andando-tras", "andando", true),
      acao("estrafe-dir", "estrafe-dir"),
    ],
    /** Lados das diagonais para trás: esquerda = estrafe direito ao contrário e vice-versa. */
    ladoTrasAndar: [
      null,
      acao("estrafe-dir-andando-tras", "estrafe-dir-andando", true),
      null,
      acao("estrafe-esq-andando-tras", "estrafe-esq-andando", true),
    ],
    ladoTrasCorrer: [
      null,
      acao("estrafe-dir-tras", "estrafe-dir", true),
      null,
      acao("estrafe-esq-tras", "estrafe-esq", true),
    ],
    /** Corrida rápida para a frente: acima da corrida nativa, assume o peso do `correndo`. */
    disparada: acao("disparada", "disparada"),
  };
  const agachado = {
    parada: acao("agachado-parado", "agachado-parado"),
    anel: [
      acao("agachado-frente", "agachado-frente"),
      acao("agachado-esq", "agachado-esq"),
      acao("agachado-tras", "agachado-tras"),
      acao("agachado-dir", "agachado-dir"),
    ],
  };
  const temAgachar = !!(agachado.parada && agachado.anel[0]);
  const viradas = {
    esq: acao("virar-esq", "virar-esq", false, "virar"),
    dir: acao("virar-dir", "virar-dir", false, "virar"),
    pisarEsq: acao("virar-esq-2", "virar-esq-2", false, "virar"),
    pisarDir: acao("virar-dir-2", "virar-dir-2", false, "virar"),
    agachadoEsq: acao("agachado-virar-esq", "agachado-virar-esq", false, "virar"),
    agachadoDir: acao("agachado-virar-dir", "agachado-virar-dir", false, "virar"),
  };
  const transicoes = {
    agachar: acao("agachar", "agachar", false, "transicao"),
    levantar: acao("levantar", "levantar", false, "transicao"),
    paraCorrida: acao("agachado-para-corrida", "agachado-para-corrida", false, "transicao"),
  };
  const pulo = acao("pulo", "pulo", false, "pulo");
  const ciclicas = [
    ...new Set([...loco.anelAndar, ...loco.anelCorrer, ...loco.ladoTrasAndar, ...loco.ladoTrasCorrer, loco.disparada]),
  ].filter(Boolean);
  const ciclicasAgachado = agachado.anel.filter(Boolean);

  const fonteEspada = infoEspada;
  const locoEspada = fonteEspada
    ? {
        parada: acao("espada-parada", "parada", false, "locomocao", fonteEspada),
        paradas: ["parada-2", "parada-3", "parada-4"]
          .map((n, i) => acao(`espada-parada-${i + 2}`, n, false, "locomocao", fonteEspada))
          .filter(Boolean),
        anelAndar: [
          acao("espada-andando", "andando", false, "locomocao", fonteEspada),
          acao("espada-estrafe-esq-andando", "estrafe-esq-andando", false, "locomocao", fonteEspada),
          acao("espada-andando-tras", "andando-tras", false, "locomocao", fonteEspada),
          acao("espada-estrafe-dir-andando", "estrafe-dir-andando", false, "locomocao", fonteEspada),
        ],
        anelCorrer: [
          acao("espada-correndo", "correndo", false, "locomocao", fonteEspada),
          acao("espada-estrafe-esq", "estrafe-esq", false, "locomocao", fonteEspada),
          acao("espada-correndo-tras", "correndo-tras", false, "locomocao", fonteEspada),
          acao("espada-estrafe-dir", "estrafe-dir", false, "locomocao", fonteEspada),
        ],
        ladoTrasAndar: [null, null, null, null],
        ladoTrasCorrer: [null, null, null, null],
        disparada: null,
      }
    : null;
  const agachadoEspada = fonteEspada
    ? {
        parada: acao("espada-agachado-parado", "agachado-parado", false, "locomocao", fonteEspada),
        anel: [
          acao("espada-agachado-frente", "agachado-frente", false, "locomocao", fonteEspada),
          acao("espada-agachado-esq", "agachado-frente", false, "locomocao", fonteEspada),
          acao("espada-agachado-tras", "agachado-frente", true, "locomocao", fonteEspada),
          acao("espada-agachado-dir", "agachado-frente", false, "locomocao", fonteEspada),
        ],
      }
    : null;
  const viradasEspada = fonteEspada
    ? {
        esq: acao("espada-virar-esq", "virar-esq", false, "virar", fonteEspada),
        dir: acao("espada-virar-dir", "virar-dir", false, "virar", fonteEspada),
        pisarEsq: acao("espada-virar-esq-2", "virar-esq", false, "virar", fonteEspada),
        pisarDir: acao("espada-virar-dir-2", "virar-dir", false, "virar", fonteEspada),
        meiaEsq: acao("espada-virar-180", "virar-180", false, "virar", fonteEspada),
        meiaDir: acao("espada-virar-180-2", "virar-180-2", false, "virar", fonteEspada),
        agachadoEsq: null,
        agachadoDir: null,
      }
    : null;
  const transicoesEspada = fonteEspada
    ? {
        agachar: acao("espada-agachar", "agachar", false, "transicao", fonteEspada),
        levantar: acao("espada-levantar", "levantar", false, "transicao", fonteEspada),
        paraCorrida: null,
      }
    : null;
  const puloEspada = fonteEspada ? acao("espada-pulo", "pulo", false, "pulo", fonteEspada) : null;
  const puloEspadaCorrendo = fonteEspada ? acao("espada-pulo-correndo", "pulo-correndo", false, "pulo", fonteEspada) : null;
  const ciclicasEspada = locoEspada
    ? [...new Set([...locoEspada.anelAndar, ...locoEspada.anelCorrer])].filter(Boolean)
    : [];
  const ciclicasAgachadoEspada = agachadoEspada ? agachadoEspada.anel.filter(Boolean) : [];
  let posturaEspada = false;
  let tempoOciosoEspada = 0;
  const locoAtiva = () => (posturaEspada && locoEspada ? locoEspada : loco);
  const agachadoAtivo = () => (posturaEspada && agachadoEspada?.parada ? agachadoEspada : agachado);
  const viradasAtivas = () => (posturaEspada && viradasEspada?.esq ? viradasEspada : viradas);
  const transicoesAtivas = () => (posturaEspada && transicoesEspada?.agachar ? transicoesEspada : transicoes);
  const ciclicasAtivas = () => (posturaEspada && ciclicasEspada.length ? ciclicasEspada : ciclicas);
  const ciclicasAgachadoAtivas = () => (posturaEspada && ciclicasAgachadoEspada.length ? ciclicasAgachadoEspada : ciclicasAgachado);
  const puloAtivo = () => {
    if (posturaEspada && puloEspada) {
      const s = Math.hypot(velLocal.x, velLocal.z);
      return s > 2 && puloEspadaCorrendo ? puloEspadaCorrendo : puloEspada;
    }
    return pulo;
  };
  const temAgacharEspada = !!(agachadoEspada?.parada && agachadoEspada.anel[0]);
  const temAgacharAgora = () => (posturaEspada ? temAgacharEspada : temAgachar);

  const estados = { locomocao: 1, virar: 0, pulo: 0, transicao: 0, especial: 0, escalada: 0, borda: 0 };
  let estado = "locomocao";
  let duracaoFade = 0.2;
  const velLocal = { x: 0, z: 0 };
  let fase = 0;
  let faseAgachado = 0;
  let tempoParada = 0;
  let tempoParadaAgachado = 0;
  /** Peso do anel agachado na locomoção (0 de pé, 1 agachada). */
  let fracao = 0;
  let pedidoAnterior = false;

  const virada = { entrada: null, t: 0, fim: 0, escala: 1, linear: false, total: 0 };
  const salto = { t: 0, fase: "", v0: 1, noAr: 0 };
  const transicao = { entrada: null, inicio: 0, t: 0, fim: 0, de: 0, para: 0, ritmo: 1, interrompivel: true };
  const especial = { entrada: null, t: 0, ritmo: 1, congelado: false, repetir: false };
  /** Escada: clipe atual e o anterior saindo (mistura 0 → 1 em `ritmo` por segundo). */
  const escalada = { entrada: null, t: 0, anterior: null, tAnterior: 0, mistura: 1, ritmo: 0 };
  const borda = { entrada: null, t: 0, anterior: null, tAnterior: 0, mistura: 1, ritmo: 0 };
  const saida = {
    giroRaiz: 0,
    estado,
    fasePulo: "",
    pesos: [],
    fracaoAgachado: 0,
    especialTerminou: false,
    /** Root motion do clipe especial neste quadro (m, referencial do corpo: +x esquerda, +z frente). */
    raizEspecial: { x: 0, z: 0 },
    tempoEspecial: 0,
  };

  /** @param {boolean} [instantaneo] sem crossfade (ex.: nascer já deitada) */
  function mudarPara(novo, chave = `${estado}>${novo}`, instantaneo = false) {
    if (instantaneo) {
      for (const nome of Object.keys(estados)) estados[nome] = nome === novo ? 1 : 0;
      estado = novo;
      return;
    }
    if (novo === estado) return;
    duracaoFade = TRANSICOES[chave] ?? 0.2;
    estado = novo;
  }

  /** Só a ação escolhida do grupo pesa; as outras do mesmo grupo saem. */
  function ativarNoGrupo(grupo, escolhida) {
    for (const a of acoes.values()) if (a.grupo === grupo) a.interno = a === escolhida ? 1 : 0;
  }

  /** Velocidade nativa (passada) do anel numa direção, ponderada pelos pesos de direção. */
  function nativaDoAnel(anel, pesos) {
    let soma = 0;
    for (let i = 0; i < 4; i += 1) soma += pesos[i] * (anel[i]?.info.modulo ?? 0);
    return soma;
  }

  /** Avança a fase de um grupo de sincronia pela velocidade real dividida pela passada média. */
  function avancarFase(lista, faseAtual, dt, s) {
    let passada = 0;
    let pesoMovendo = 0;
    for (const a of lista) {
      if (!a.interno) continue;
      passada += a.interno * a.info.modulo * a.duracao;
      pesoMovendo += a.interno;
    }
    if (pesoMovendo > 1e-4 && passada > 1e-4) return (faseAtual + (dt * s) / (passada / pesoMovendo)) % 1;
    return faseAtual;
  }

  function locoLivreZerar() {
    loco.parada.interno = 0;
    for (const a of ciclicas) a.interno = 0;
    if (agachado.parada) agachado.parada.interno = 0;
    for (const a of ciclicasAgachado) a.interno = 0;
  }

  /** Pesos internos da locomoção e avanço das fases comuns (de pé e agachada). */
  function locomover(dt, modoMira) {
    const loco = locoAtiva();
    const agachado = agachadoAtivo();
    const ciclicas = ciclicasAtivas();
    const ciclicasAgachado = ciclicasAgachadoAtivas();
    loco.parada.interno = 0;
    if (loco.paradas) for (const p of loco.paradas) p.interno = 0;
    for (const a of ciclicas) a.interno = 0;
    if (!posturaEspada) {
      if (locoEspada) {
        locoEspada.parada.interno = 0;
        for (const p of locoEspada.paradas) p.interno = 0;
        for (const a of ciclicasEspada) a.interno = 0;
        if (agachadoEspada?.parada) agachadoEspada.parada.interno = 0;
        for (const a of ciclicasAgachadoEspada) a.interno = 0;
      }
    } else {
      locoLivreZerar();
    }
    const s = Math.hypot(velLocal.x, velLocal.z);
    const mira = modoMira || posturaEspada;
    const theta = mira && s > 0.05 ? Math.atan2(velLocal.x, velLocal.z) : 0;
    const pd = pesosDirecao(theta);
    const sAndar = nativaDoAnel(loco.anelAndar, pd);
    const sCorrer = nativaDoAnel(loco.anelCorrer, pd);
    const dePe = 1 - fracao;

    let wParada = 0;
    let wAndar = 0;
    let wCorrer = 0;
    if (s <= sAndar) {
      wAndar = sAndar > 0 ? s / sAndar : 0;
      wParada = 1 - wAndar;
    } else if (sCorrer - sAndar > 0.05) {
      wCorrer = THREE.MathUtils.clamp((s - sAndar) / (sCorrer - sAndar), 0, 1);
      wAndar = 1 - wCorrer;
    } else {
      wAndar = 1;
    }
    loco.parada.interno = wParada * dePe;
    const tras = THREE.MathUtils.smoothstep(Math.abs(theta), LADO_TRAS.inicio, LADO_TRAS.fim);
    for (let i = 0; i < 4; i += 1) {
      const lado = i % 2 === 1;
      const andarTras = lado ? loco.ladoTrasAndar[i] : null;
      const correrTras = lado ? loco.ladoTrasCorrer[i] : null;
      const kAndar = andarTras ? tras : 0;
      const kCorrer = correrTras ? tras : 0;
      if (loco.anelAndar[i]) loco.anelAndar[i].interno += wAndar * pd[i] * (1 - kAndar) * dePe;
      if (loco.anelCorrer[i]) loco.anelCorrer[i].interno += wCorrer * pd[i] * (1 - kCorrer) * dePe;
      if (andarTras) andarTras.interno += wAndar * pd[i] * kAndar * dePe;
      if (correrTras) correrTras.interno += wCorrer * pd[i] * kCorrer * dePe;
    }
    const frente = loco.anelCorrer[0];
    if (loco.disparada && frente) {
      const sDisparada = loco.disparada.info.modulo;
      const k = sDisparada > sCorrer ? THREE.MathUtils.clamp((s - sCorrer) / (sDisparada - sCorrer), 0, 1) : 0;
      loco.disparada.interno = frente.interno * k;
      frente.interno -= loco.disparada.interno;
    }
    fase = avancarFase(ciclicas, fase, dt, s);
    for (const a of ciclicas) {
      const u = a.reverso ? (((a.info.faseTras ?? a.info.fase) - fase) % 1 + 1) % 1 : (fase + a.info.fase) % 1;
      a.acao.time = Math.min(u * a.duracao, a.duracao - 1e-4);
    }
    tempoParada = (tempoParada + dt) % loco.parada.duracao;
    loco.parada.acao.time = tempoParada;
    if (posturaEspada && loco.paradas?.length && s < 0.08 && fracao < 0.2) {
      tempoOciosoEspada += dt;
      if (tempoOciosoEspada > 4.5) {
        const variante = loco.paradas[Math.floor(tempoOciosoEspada / 4.5) % loco.paradas.length];
        loco.parada.interno *= 0.15;
        variante.interno = loco.parada.interno > 0 ? 0.85 * wParada * dePe : 0;
        variante.acao.time = tempoParada % variante.duracao;
      }
    } else tempoOciosoEspada = 0;

    if (!temAgacharAgora()) return;
    const sAgachado = nativaDoAnel(agachado.anel, pd);
    const movendo = sAgachado > 0 ? THREE.MathUtils.clamp(s / (sAgachado * AGACHAR.passoCheio), 0, 1) : 0;
    agachado.parada.interno = fracao * (1 - movendo);
    for (let i = 0; i < 4; i += 1) if (agachado.anel[i]) agachado.anel[i].interno = fracao * movendo * pd[i];
    faseAgachado = avancarFase(ciclicasAgachado, faseAgachado, dt, s);
    for (const a of ciclicasAgachado) {
      a.acao.time = Math.min(((faseAgachado + a.info.fase) % 1) * a.duracao, a.duracao - 1e-4);
    }
    tempoParadaAgachado = (tempoParadaAgachado + dt) % agachado.parada.duracao;
    agachado.parada.acao.time = tempoParadaAgachado;
  }

  /**
   * Começa uma virada no lugar de `angulo` rad (positivo = esquerda). Devolve se começou.
   * @param {number} angulo
   */
  function virar(angulo) {
    if (estado !== "locomocao") return false;
    const viradas = viradasAtivas();
    const grande = Math.abs(angulo) >= VIRADA.grande;
    const esquerda = angulo > 0;
    const agachada = fracao > 0.5 && viradas.agachadoEsq && viradas.agachadoDir;
    let entrada;
    if (agachada) entrada = esquerda ? viradas.agachadoEsq : viradas.agachadoDir;
    else if (posturaEspada && Math.abs(angulo) > 2.4) entrada = esquerda ? viradas.meiaEsq : viradas.meiaDir;
    else entrada = grande ? (esquerda ? viradas.esq : viradas.dir) : esquerda ? viradas.pisarEsq : viradas.pisarDir;
    if (!entrada) return false;
    const total = entrada.info.total;
    virada.entrada = entrada;
    virada.t = 0;
    virada.linear = Math.abs(total) < 1e-3;
    virada.fim = entrada.duracao * (virada.linear ? 0.85 : 1) - 1e-4;
    virada.total = angulo;
    const minimo = agachada ? VIRADA.escalaMinAgachado : VIRADA.escalaMin;
    virada.escala = virada.linear ? 1 : THREE.MathUtils.clamp(angulo / total, minimo, VIRADA.escalaMax);
    mudarPara("virar");
    return true;
  }

  function guinadaVirada(t) {
    if (virada.linear) return virada.total * THREE.MathUtils.smoothstep(t / virada.fim, 0, 1);
    return virada.entrada.info.guinadaEm(t) * virada.escala;
  }

  function avancarVirada(dt, s) {
    const antes = virada.t;
    virada.t = Math.min(virada.fim, virada.t + dt * VIRADA.ritmo);
    saida.giroRaiz = guinadaVirada(virada.t) - guinadaVirada(antes);
    virada.entrada.acao.time = virada.t;
    ativarNoGrupo("virar", virada.entrada);
    if (virada.t >= virada.fim || s > 0.4) mudarPara("locomocao");
  }

  /** Começa o pulo (a velocidade vertical inicial define o quanto ele dura no ar). */
  function pular(velocidadeVertical) {
    const pulo = puloAtivo();
    if (!pulo || estado === "especial" || estado === "escalada" || estado === "borda") return;
    salto.pulo = pulo;
    fracao = 0;
    salto.v0 = Math.max(0.1, velocidadeVertical);
    salto.t = Math.max(0, pulo.info.decolagem - PULO.antecipacao);
    salto.fase = "subida";
    mudarPara("pulo");
  }

  function avancarPulo(dt, apoiado, vy, s, flutuando) {
    const pulo = salto.pulo ?? puloAtivo();
    const p = pulo.info;
    if (flutuando && !apoiado) {
      // Flutuando, a pose volta ao ápice (pernas recolhidas) e fica lá; a queda recomeça dele.
      salto.fase = "ar";
      salto.t += (p.apice - salto.t) * (1 - Math.exp(-PULO.ritmoFlutuar * dt));
    } else if (salto.fase === "subida" || salto.fase === "ar") {
      if (salto.t < p.decolagem) {
        salto.t = Math.min(p.decolagem, salto.t + dt);
      } else {
        salto.fase = "ar";
        const progresso = THREE.MathUtils.clamp(0.5 - vy / (2 * salto.v0), 0, 1);
        const alvo = THREE.MathUtils.lerp(p.decolagem, p.pouso - PULO.folgaPouso, progresso);
        salto.t = Math.max(salto.t, Math.min(alvo, salto.t + dt * 2));
      }
      if (apoiado && salto.fase === "ar") {
        salto.fase = "pouso";
        salto.t = p.pouso;
      }
    } else if (salto.fase === "pouso") {
      salto.t += dt * PULO.ritmoPouso;
      const movendo = s > 1;
      if (movendo && salto.t > p.pouso + 0.08) mudarPara("locomocao", "pulo>locomocao:movendo");
      else if (salto.t >= p.assentado) mudarPara("locomocao");
      if (!apoiado) salto.fase = "ar";
    }
    salto.t = Math.min(salto.t, pulo.duracao - 1e-4);
    pulo.acao.time = salto.t;
    ativarNoGrupo("pulo", pulo);
  }

  /**
   * Clipe de transição de postura. A locomoção por trás segue na postura de origem enquanto o
   * clipe entra (o crossfade casa com o primeiro quadro dele) e só troca para a final no fim, quando
   * o clipe sai casando com o último quadro; trocar antes faz o corpo descer, subir e descer de novo.
   */
  function iniciarTransicao(entrada, para, interrompivel) {
    transicao.entrada = entrada;
    transicao.inicio = entrada.info.inicio ?? 0;
    transicao.t = transicao.inicio;
    transicao.fim = Math.min(entrada.info.fim ?? Infinity, entrada.duracao - 1e-4);
    transicao.de = fracao;
    transicao.para = para;
    transicao.ritmo = AGACHAR.ritmoTransicao;
    transicao.interrompivel = interrompivel;
    mudarPara("transicao");
  }

  /** Decide como a postura muda quando o pedido de agachar troca. */
  function trocarPostura(pedido, s, apoiado) {
    if (estado === "transicao" && transicao.interrompivel) {
      // Mudou de ideia no meio do clipe: sai dele pelo crossfade a partir da postura atual
      // (esperar o fim fazia terminar na postura velha e só depois voltar).
      fracao = progressoTransicao();
      mudarPara("locomocao");
      return;
    }
    if (estado !== "locomocao" || !apoiado) return;
    const transicoes = transicoesAtivas();
    const alvo = pedido ? 1 : 0;
    if (s < AGACHAR.paradoAte) {
      const entrada = pedido ? transicoes.agachar : transicoes.levantar;
      if (entrada) iniciarTransicao(entrada, alvo, true);
      return;
    }
    const fonte = posturaEspada && infoEspada ? infoEspada : info;
    const sAgachado = fonte["agachado-frente"]?.modulo ?? 1;
    if (!pedido && fracao > 0.5 && transicoes.paraCorrida && s > sAgachado * AGACHAR.corridaSai) {
      iniciarTransicao(transicoes.paraCorrida, 0, false);
    }
  }

  /** Fração agachada que o clipe de transição mostra agora (suavizada entre origem e destino). */
  function progressoTransicao() {
    const u = (transicao.t - transicao.inicio) / Math.max(1e-3, transicao.fim - transicao.inicio);
    return THREE.MathUtils.lerp(transicao.de, transicao.para, THREE.MathUtils.smoothstep(u, 0, 1));
  }

  function avancarTransicao(dt, s) {
    transicao.t = Math.min(transicao.fim, transicao.t + dt * transicao.ritmo);
    transicao.entrada.acao.time = transicao.t;
    ativarNoGrupo("transicao", transicao.entrada);
    if (transicao.t >= transicao.fim) {
      fracao = transicao.para;
      mudarPara("locomocao");
    } else if (transicao.interrompivel && s > AGACHAR.movendoInterrompe) mudarPara("locomocao", "transicao>locomocao:movendo");
  }

  function entradaEspecial(nome) {
    return acao(`especial:${nome}`, nome, false, "especial");
  }

  /**
   * Toca um clipe único (ex.: "levantar-do-chao"). Continua do tempo congelado, se for o mesmo.
   * Devolve se o clipe existe. Ao fim, `especialTerminou` sai verdadeiro e o grafo volta à locomoção.
   * Com `repetir`, o clipe volta ao início sem fim nem root motion (ex.: sentada no cockpit) até
   * `soltarEspecial`.
   * @param {string} nome
   * @param {{ ritmo?: number, repetir?: boolean }} [opcoes]
   */
  function tocarEspecial(nome, { ritmo = 1, repetir = false } = {}) {
    const entrada = entradaEspecial(nome);
    if (!entrada) return false;
    if (especial.entrada !== entrada) especial.t = 0;
    especial.entrada = entrada;
    especial.ritmo = ritmo;
    especial.congelado = false;
    especial.repetir = repetir;
    fracao = 0;
    mudarPara("especial");
    return true;
  }

  /**
   * Segura a pose de um clipe num tempo (ex.: deitada = quadro 0 do levantar do chão), sem fade.
   * @param {string} nome
   * @param {number} [t]
   */
  function congelarEspecial(nome, t = 0) {
    const entrada = entradaEspecial(nome);
    if (!entrada) return false;
    especial.entrada = entrada;
    especial.t = Math.min(t, entrada.duracao - 1e-4);
    especial.congelado = true;
    especial.repetir = false;
    fracao = 0;
    mudarPara("especial", undefined, true);
    entrada.acao.time = especial.t;
    ativarNoGrupo("especial", entrada);
    return true;
  }

  /** Sai do especial (renascer): volta à locomoção sem fade. */
  function soltarEspecial() {
    especial.entrada = null;
    especial.repetir = false;
    if (estado === "especial") mudarPara("locomocao", undefined, true);
  }

  function avancarEspecial(dt) {
    const e = especial.entrada;
    if (especial.repetir) {
      especial.t = (especial.t + dt * especial.ritmo) % e.duracao;
    } else if (!especial.congelado) {
      const antes = especial.t;
      especial.t = Math.min(e.duracao - 1e-4, especial.t + dt * especial.ritmo);
      const v = e.info.velocidade;
      if (v) {
        saida.raizEspecial.x = v.x * (especial.t - antes);
        saida.raizEspecial.z = v.z * (especial.t - antes);
      }
      if (especial.t >= e.duracao - 1e-4) {
        saida.especialTerminou = true;
        especial.entrada = null;
        mudarPara("locomocao");
      }
    }
    e.acao.time = especial.t;
    ativarNoGrupo("especial", e);
    saida.tempoEspecial = especial.t;
  }

  /**
   * Pose da escada: `chave` é a ação (o mesmo clipe pode ter mais de uma, ex.: subir e escorregar
   * numa pose fixa do ciclo) e `tempo` vem da máquina de escalada. Entra na escalada com o fade da
   * transição; trocando de ação já nela, mistura em `fade` segundos. Devolve se o clipe existe.
   * @param {string} chave
   * @param {string} nomeClipe
   * @param {number} tempo
   * @param {number} [fade]
   */
  function posarEscalada(chave, nomeClipe, tempo, fade = 0) {
    const entrada = acao(`escalada:${chave}`, nomeClipe, false, "escalada");
    if (!entrada) return false;
    if (estado !== "escalada") {
      fracao = 0;
      escalada.anterior = null;
      escalada.mistura = 1;
      mudarPara("escalada");
    } else if (escalada.entrada && entrada !== escalada.entrada) {
      escalada.anterior = fade > 0 ? escalada.entrada : null;
      escalada.tAnterior = escalada.t;
      escalada.mistura = fade > 0 ? 0 : 1;
      escalada.ritmo = fade > 0 ? 1 / fade : 0;
    }
    escalada.entrada = entrada;
    escalada.t = THREE.MathUtils.clamp(tempo, 0, entrada.duracao - 1e-4);
    return true;
  }

  /**
   * Larga a escada: volta à locomoção ou cai no ar do pulo (pulo para trás) com a velocidade
   * vertical de saída. `instantaneo`: sem fade (renascer, troca de mapa).
   * @param {"locomocao" | "pulo"} [para]
   */
  function sairEscalada(para = "locomocao", velocidadeVertical = 0, instantaneo = false) {
    if (estado !== "escalada") return;
    if (para === "pulo" && pulo) {
      salto.v0 = Math.max(0.1, velocidadeVertical);
      salto.t = pulo.info.decolagem;
      salto.fase = "ar";
      salto.noAr = 0;
      mudarPara("pulo", undefined, instantaneo);
      return;
    }
    mudarPara("locomocao", undefined, instantaneo);
  }

  /**
   * Pose da borda, no mesmo esquema da escada: tempo dado pela máquina, mistura ao trocar de clipe.
   * @param {string} chave
   * @param {string} nomeClipe
   * @param {number} tempo
   * @param {number} [fade]
   */
  function posarBorda(chave, nomeClipe, tempo, fade = 0) {
    const entrada = acao(`borda:${chave}`, nomeClipe, false, "borda");
    if (!entrada) return false;
    if (estado !== "borda") {
      fracao = 0;
      borda.anterior = null;
      borda.mistura = 1;
      mudarPara("borda");
    } else if (borda.entrada && entrada !== borda.entrada) {
      borda.anterior = fade > 0 ? borda.entrada : null;
      borda.tAnterior = borda.t;
      borda.mistura = fade > 0 ? 0 : 1;
      borda.ritmo = fade > 0 ? 1 / fade : 0;
    }
    borda.entrada = entrada;
    const ciclico = nomeClipe === "pendurada" || nomeClipe === "deslocar-esq" || nomeClipe === "deslocar-dir";
    const teto = ciclico ? entrada.duracao : entrada.duracao - 1e-4;
    borda.t = ciclico ? ((tempo % teto) + teto) % teto : THREE.MathUtils.clamp(tempo, 0, teto);
    return true;
  }

  /** Larga a borda: em pé no topo, ou caindo. */
  function sairBorda(para = "locomocao", velocidadeVertical = 0, instantaneo = false) {
    if (estado !== "borda") return;
    if (para === "pulo" && pulo) {
      salto.v0 = Math.max(0.1, Math.abs(velocidadeVertical));
      salto.t = pulo.info.decolagem;
      salto.fase = "ar";
      salto.noAr = 0;
      mudarPara("pulo", undefined, instantaneo);
      return;
    }
    mudarPara("locomocao", undefined, instantaneo);
  }

  function avancarPoseDirigida(pose, dt) {
    if (pose.anterior) {
      pose.mistura = Math.min(1, pose.mistura + dt * pose.ritmo);
      if (pose.mistura >= 1) pose.anterior = null;
    }
    const grupo = pose === borda ? "borda" : "escalada";
    for (const a of acoes.values()) if (a.grupo === grupo) a.interno = 0;
    pose.entrada.acao.time = pose.t;
    pose.entrada.interno = pose.mistura;
    if (pose.anterior) {
      pose.anterior.acao.time = pose.tAnterior;
      pose.anterior.interno += 1 - pose.mistura;
    }
  }

  function avancarEscalada(dt) {
    avancarPoseDirigida(escalada, dt);
  }

  function avancarBorda(dt) {
    avancarPoseDirigida(borda, dt);
  }

  /**
   * @param {number} dt
   * @param {{ velocidadeLocal: {x:number,z:number}, modoMira: boolean, apoiado: boolean, velocidadeVertical: number, flutuando?: boolean, agachado?: boolean }} e
   *   velocidadeLocal: m/s no referencial do corpo (+x esquerda, +z frente)
   */
  function atualizar(dt, e) {
    saida.giroRaiz = 0;
    saida.especialTerminou = false;
    saida.raizEspecial.x = 0;
    saida.raizEspecial.z = 0;
    const k = 1 - Math.exp(-SUAVIZAR_VELOCIDADE * dt);
    velLocal.x += (e.velocidadeLocal.x - velLocal.x) * k;
    velLocal.z += (e.velocidadeLocal.z - velLocal.z) * k;
    const s = Math.hypot(velLocal.x, velLocal.z);

    salto.noAr = e.apoiado ? 0 : salto.noAr + dt;
    const fixo = estado === "especial" || estado === "escalada" || estado === "borda";
    const puloQueda = puloAtivo();
    if (puloQueda && estado !== "pulo" && !fixo && salto.noAr > PULO.tempoAntesDeCair) {
      salto.pulo = puloQueda;
      salto.v0 = 4;
      salto.t = puloQueda.info.apice;
      salto.fase = "ar";
      fracao = 0;
      mudarPara("pulo");
    }

    const pedido = temAgacharAgora() && !!e.agachado && estado !== "pulo" && !fixo;
    if (pedido !== pedidoAnterior) trocarPostura(pedido, s, e.apoiado);
    pedidoAnterior = pedido;
    if (estado !== "transicao") {
      const alvo = pedido ? 1 : 0;
      fracao += THREE.MathUtils.clamp(alvo - fracao, -dt * AGACHAR.ritmoPeso, dt * AGACHAR.ritmoPeso);
    }

    locomover(dt, e.modoMira);
    if (estado === "virar") avancarVirada(dt, s);
    if (estado === "pulo") avancarPulo(dt, e.apoiado, e.velocidadeVertical, s, e.flutuando);
    if (estado === "transicao") avancarTransicao(dt, s);
    if (estado === "especial" && especial.entrada) avancarEspecial(dt);
    if (estado === "escalada" && escalada.entrada) avancarEscalada(dt);
    if (estado === "borda" && borda.entrada) avancarBorda(dt);

    const passo = dt / Math.max(1e-3, duracaoFade);
    let soma = 0;
    for (const nome of Object.keys(estados)) {
      const alvo = nome === estado ? 1 : 0;
      estados[nome] += THREE.MathUtils.clamp(alvo - estados[nome], -passo, passo);
      soma += estados[nome];
    }
    for (const nome of Object.keys(estados)) estados[nome] /= soma || 1;

    for (const a of acoes.values()) {
      a.peso = estados[a.grupo] * a.interno;
      a.acao.setEffectiveWeight(a.peso);
    }
    mixer.update(0);
    raiz.updateMatrixWorld(true);

    saida.estado = estado;
    saida.fasePulo = estado === "pulo" ? salto.fase : "";
    saida.fracaoAgachado = estado === "transicao" ? progressoTransicao() : fracao;
    return saida;
  }

  return {
    atualizar,
    virar,
    pular,
    tocarEspecial,
    congelarEspecial,
    soltarEspecial,
    posarEscalada,
    sairEscalada,
    posarBorda,
    sairBorda,
    get estado() {
      return estado;
    },
    /** Peso (0..1) da pose de escada na mistura: o corpo vai da cápsula à escada no mesmo passo. */
    get pesoEscalada() {
      return estados.escalada;
    },
    /** Peso (0..1) da pose de borda na mistura. */
    get pesoBorda() {
      return estados.borda;
    },
    get virando() {
      return estado === "virar";
    },
    /** Há clipes de agachar carregados. */
    get temAgachar() {
      return temAgacharAgora();
    },
    definirPosturaEspada(ligada) {
      posturaEspada = !!ligada && !!locoEspada;
    },
    get posturaEspada() {
      return posturaEspada;
    },
    /** Duração de um clipe da análise (0 se não existe). */
    duracao: (nome) => info[nome]?.duracao ?? infoEspada?.[nome.replace(/^espada-/, "")]?.duracao ?? 0,
    /** Pesos atuais por ação (para o HUD). */
    pesos() {
      return [...acoes].map(([nome, a]) => ({ nome, peso: a.peso })).filter((p) => p.peso > 0.005);
    },
    /** Velocidades nativas usadas no blend (m/s), úteis para o controlador. */
    get velocidades() {
      const fonte = posturaEspada && infoEspada ? infoEspada : info;
      return {
        andar: fonte.andando?.modulo ?? 1.4,
        correr: fonte.correndo?.modulo ?? 5,
        disparada: posturaEspada
          ? null
          : (fonte.disparada?.modulo ?? 0) > (fonte.correndo?.modulo ?? 5) ? fonte.disparada.modulo : null,
        estrafeAndar: fonte["estrafe-esq-andando"]?.modulo ?? 1.6,
        estrafeCorrer: fonte["estrafe-esq"]?.modulo ?? 4.5,
        agachado: fonte["agachado-frente"]?.modulo ?? 0,
        agachadoLado: fonte["agachado-esq"]?.modulo ?? fonte["agachado-frente"]?.modulo ?? 0,
      };
    },
    fase: () => fase,
    liberar() {
      mixer.stopAllAction();
      mixer.uncacheRoot(raiz);
    },
  };
}
