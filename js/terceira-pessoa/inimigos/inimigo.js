import * as THREE from "three";
import { criarControladorMovimento } from "../controlador-movimento.js";
import { danoDoAcerto, impulsoDoAcerto } from "../destrutiveis/tipos-destrutiveis.js";
import { criarArmaInimigo } from "./arma/arma-inimigo.js";
import { anguloDaVista, criarArmadilha } from "./cerebro/armadilha.js";
import { criarMaquinaInimigo } from "./cerebro/maquina-inimigo.js";
import { PERCEPCAO, avaliarVisao, criarPercepcao } from "./cerebro/percepcao.js";
import { criarCorpoInimigo } from "./corpo/corpo-inimigo.js";
import { criarRagdollInimigo } from "./corpo/ragdoll-inimigo.js";

export const INIMIGA = {
  vida: 120,
  /** Raio de busca de cobertura (m) e de flanco. */
  buscaCobertura: 18,
  buscaFlanco: 28,
  /** Seguir caminho: troca de ponto a menos disso (m) e freia perto do destino final. */
  pontoAlcancado: 0.45,
  frear: 1.1,
  /** Replanejar no máximo a cada (s) e se o destino andou mais que isso (m). */
  replanejar: 0.45,
  destinoMudou: 0.8,
  /** Separação entre inimigas (m) e força. */
  separacao: 1.1,
  forcaSeparacao: 1.4,
  /** Presa: querendo andar e quase parada por esse tempo (s). */
  presa: 1.1,
  /** Mira: acompanha o alvo com essa taxa (1/s) e o peso da camada sobe/desce nesse ritmo. */
  rastrear: 7,
  ritmoPesoMira: 4,
  /** Custo extra no A* para células que o jogador vê (papel de flanco). */
  custoExposto: 3,
};

const ALTURA_OLHO = 1.55;
const ALTURA_PEITO = 1.15;
/** Cápsula agachada (m), a mesma do jogador. */
const ALTURA_AGACHADA = 1.15;
/**
 * Desligada:
 * - ritmoLevantar: velocidade do clipe de levantar do chão;
 * - alturaDeitada: cápsula baixa enquanto está no chão;
 * - piscar: intervalo (s) da piscada fraca do visor, quanto dura e o brilho dela;
 * - zumbido: distância (m) em que o zumbido baixo é ouvido e de quanto em quanto tempo (s) repete;
 * - faiscas: intervalo (s) entre faíscas no corpo;
 * - prioridade: por quanto tempo (s) depois de levantar ela pega a ficha de ataque antes das outras.
 */
const DESLIGADA = {
  ritmoLevantar: 1.15,
  alturaDeitada: 0.6,
  piscar: [5, 8],
  duracaoPiscar: 0.18,
  brilhoPiscar: 0.35,
  zumbido: 3,
  repetirZumbido: 1.1,
  faiscas: [3, 7],
  prioridade: 4,
};

/**
 * Uma inimiga Androide Prata: corpo + canhão + percepção + cérebro + ragdoll, andando pela grade
 * de navegação com o mesmo controlador de movimento do jogador (entrada sintética).
 * @param {{
 *   id: number,
 *   definicao: {
 *     posto: { x: number, y?: number, z: number, rumo: number },
 *     rota?: { x: number, z: number, espera: number }[] | null,
 *     armadilha?: boolean,
 *   },
 *   armadilha: nasce desligada no posto (deitada no rumo do posto) e levanta pelas costas do jogador
 *   mundo: {
 *     fisica: Awaited<ReturnType<typeof import("../fisica-personagem.js").criarFisicaPersonagem>>,
 *     animacao: import("./corpo/corpo-inimigo.js").AnimacaoCompartilhada,
 *     efeitos: ReturnType<typeof import("../efeitos-mundo.js").criarEfeitosMundo>,
 *     audio: ReturnType<typeof import("./audio-inimigos.js").criarAudioInimigos>,
 *     projeteis: ReturnType<typeof import("./arma/projeteis-inimigos.js").criarProjeteisInimigos>,
 *     dificuldade: import("./dificuldade-inimigos.js").Dificuldade,
 *     grade: ReturnType<typeof import("./navegacao/grade-navegacao.js").criarGradeNavegacao>,
 *     tatica: ReturnType<typeof import("./navegacao/pontos-taticos.js").criarPontosTaticos>,
 *     jogador: ReturnType<typeof import("../jogador/jogador-combate.js").criarJogadorCombate>,
 *     frenteJogador: { x: number, z: number },
 *     protegidoDe: (p: object, ameacaX: number, ameacaZ: number) => boolean,
 *     enxergaDe: (x: number, z: number, y: number) => boolean,
 *     sorteio: () => number,
 *   },
 * }} opcoes
 */
export function criarInimiga({ id, definicao, mundo }) {
  const { fisica, efeitos, audio, grade, tatica, jogador, dificuldade, sorteio } = mundo;
  const eu = {
    id,
    vivo: true,
    emCombate: false,
    x: definicao.posto.x,
    z: definicao.posto.z,
    vida: INIMIGA.vida,
    congelada: 0,
    esquadrao: { temFicha: false, papel: "frente", flancoNovo: false },
    percepcao: criarPercepcao(dificuldade),
  };
  const corpo = criarCorpoInimigo({ fisica, animacao: mundo.animacao, dona: eu });
  const capsula = fisica.criarCapsula();
  const controlador = criarControladorMovimento(capsula, corpo.grafo.velocidades);
  const arma = criarArmaInimigo({
    chave: eu,
    canhao: corpo.canhao,
    projeteis: mundo.projeteis,
    efeitos,
    audio,
    dificuldade,
    sorteio,
  });
  const maquina = criarMaquinaInimigo({ posto: definicao.posto, rota: definicao.rota ?? null, dificuldade, sorteio });
  const ragdoll = criarRagdollInimigo({ fisica, articulacoes: corpo.articulacoes, grupo: corpo.grupo, efeitos });
  const armadilha = definicao.armadilha && corpo.temLevantarDoChao ? criarArmadilha({ sorteio }) : null;

  /* ---------- navegação ---------- */
  const caminho = [];
  let indiceCaminho = 0;
  const destinoPlanejado = { x: NaN, z: NaN };
  let esperaReplanejar = 0;
  let semCaminho = false;
  let tempoPresa = 0;
  const custoFlanco = (i) => {
    grade.centro(i, celulaTmp);
    return grade.linhaLivre(celulaTmp.x, celulaTmp.z, jogador.posicao.x, jogador.posicao.z) ? INIMIGA.custoExposto : 0;
  };
  const celulaTmp = { x: 0, z: 0 };
  const opcoesCaminho = { custoExtra: null, limiteNos: 6000 };

  /* ---------- estado por quadro (sem alocar) ---------- */
  const entrada = { mover: { x: 0, y: 0 }, correr: false, pular: false, dash: false, pularSegurando: false, mirar: false };
  const entradaCorpo = { velocidadeLocal: null, modoMira: false, apoiado: true, velocidadeVertical: 0, agachado: false };
  const postura = { agachado: false };
  let agachada = false;
  const paradaLocal = { x: 0, z: 0 };
  const entradaArmadilha = { distancia: 0, anguloVista: 0, atingida: false, combatePerto: false, jogadorVivo: true };
  /** Pistas e despertar da desligada: próxima piscada, fim da piscada, próximo zumbido e faísca, tempo levantando. */
  const desligada = { piscarEm: 0, piscandoAte: 0, zumbirEm: 0, faiscarEm: 0, levantando: 0, tempo: 0, prioridade: 0 };
  const cimaFaiscas = new THREE.Vector3(0, 1, 0);
  const quadroPose = {
    posicao: capsula.posicao,
    rumo: 0,
    alvoMira: null,
    pesoMira: 0,
    recuo: 0,
    olharPara: null,
    formaCanhao: 0,
    alerta: "calma",
    brilho: 1,
  };
  const olho = new THREE.Vector3();
  const alvoRastreado = new THREE.Vector3();
  const alvoTiro = { peito: new THREE.Vector3(), velocidade: new THREE.Vector3(), tempoNoAlvo: 0 };
  const parado = new THREE.Vector3();
  const olharVetor = new THREE.Vector3();
  const entradaVisao = { dx: 0, dz: 0, dy: 0, frenteX: 0, frenteZ: 1, agachado: false };
  const entradaPercepcao = { visao: null, linhaLivre: false, alvo: null, velocidadeAlvo: 0 };
  const visao = { noCone: false, distancia: 0, fator: 0, instantaneo: PERCEPCAO.instantaneo };
  const ctxMaquina = { eu: { x: 0, z: 0, vida: 1, atingida: false, semCaminho: false }, percepcao: eu.percepcao, esquadrao: eu.esquadrao, jogador: null, servicos: null };
  let pesoMira = 0;
  let tempoNoAlvo = 0;
  let atingida = false;
  /** Linha de visada até o jogador, medida pelo campo com orçamento de raios. */
  let linhaLivre = false;
  let ultimoEstado = "";
  const golpeMorte = { velocidade: { x: 0, y: 0, z: 0 }, impulso: new THREE.Vector3(), ponto: new THREE.Vector3(), segmento: null, explosao: null };
  const explosaoMorte = { centro: new THREE.Vector3(), forca: 0 };
  const resultado = { tipo: "acerto" };
  const ultimaVelocidade = new THREE.Vector3();
  const direcaoFaiscas = new THREE.Vector3();

  const servicos = {
    escolherCobertura(ax, az, faixa) {
      const p = tatica.escolherCobertura({
        quem: id,
        deX: eu.x,
        deZ: eu.z,
        ameacaX: ax,
        ameacaZ: az,
        faixa,
        raioBusca: INIMIGA.buscaCobertura,
        protegido: (q) => mundo.protegidoDe(q, ax, az),
        evitar: maquina.cobertura,
      });
      if (p) tatica.reservar(p, id);
      return p;
    },
    escolherFlanco(ax, az) {
      const p = tatica.escolherFlanco({
        quem: id,
        deX: eu.x,
        deZ: eu.z,
        ameacaX: ax,
        ameacaZ: az,
        frenteX: mundo.frenteJogador.x,
        frenteZ: mundo.frenteJogador.z,
        faixa: [5, 16],
        raioBusca: INIMIGA.buscaFlanco,
        protegido: (q) => mundo.protegidoDe(q, ax, az),
      });
      if (p) tatica.reservar(p, id);
      return p;
    },
    coberturaProtege(p, ax, az) {
      return tatica.protecao(p, ax, az) > 0.2;
    },
    pontoDeEspiar(p, ax, az, saida) {
      return tatica.pontoDeEspiar(p, ax, az, (x, z) => mundo.enxergaDe(x, z, ALTURA_OLHO), saida);
    },
    soltarCobertura() {
      tatica.soltar(id);
    },
    pontoProximo(x, z, raio, saida) {
      for (let tentativa = 0; tentativa < 4; tentativa += 1) {
        const a = sorteio() * Math.PI * 2;
        const r = raio * (0.4 + 0.6 * sorteio());
        const i = grade.celulaLivreMaisProxima(x + Math.cos(a) * r, z + Math.sin(a) * r, 3);
        if (i < 0) continue;
        grade.centro(i, saida);
        return true;
      }
      return false;
    },
  };
  ctxMaquina.servicos = servicos;

  /* ---------- navegação ---------- */

  function planejar(destX, destZ) {
    destinoPlanejado.x = destX;
    destinoPlanejado.z = destZ;
    esperaReplanejar = INIMIGA.replanejar;
    opcoesCaminho.custoExtra = eu.esquadrao.papel === "flanco" && eu.emCombate ? custoFlanco : null;
    semCaminho = !grade.buscarCaminho(eu.x, eu.z, destX, destZ, caminho, opcoesCaminho);
    indiceCaminho = 0;
    if (semCaminho) caminho.length = 0;
  }

  /**
   * Direção desejada no mundo (escrita em `saida` com módulo 0..1) seguindo o caminho até o destino.
   * @param {THREE.Vector3} saida x/z
   */
  function seguirCaminho(intencao, dt, vizinhas, saida) {
    saida.set(0, 0, 0);
    if (!intencao.mover) {
      caminho.length = 0;
      destinoPlanejado.x = NaN;
      return;
    }
    esperaReplanejar -= dt;
    const dx0 = intencao.destino.x - destinoPlanejado.x;
    const dz0 = intencao.destino.z - destinoPlanejado.z;
    const mudou = !(dx0 * dx0 + dz0 * dz0 < INIMIGA.destinoMudou ** 2);
    if ((mudou || caminho.length === 0) && esperaReplanejar <= 0) planejar(intencao.destino.x, intencao.destino.z);
    if (caminho.length === 0) return;

    let ax = caminho[indiceCaminho * 2];
    let az = caminho[indiceCaminho * 2 + 1];
    const ultimo = caminho.length / 2 - 1;
    while (indiceCaminho < ultimo && (ax - eu.x) ** 2 + (az - eu.z) ** 2 < INIMIGA.pontoAlcancado ** 2) {
      indiceCaminho += 1;
      ax = caminho[indiceCaminho * 2];
      az = caminho[indiceCaminho * 2 + 1];
    }
    const dx = ax - eu.x;
    const dz = az - eu.z;
    const d = Math.hypot(dx, dz);
    if (d < 1e-3) return;
    // Freia chegando ao destino final.
    let modulo = 1;
    if (indiceCaminho === ultimo) {
      if (d < 0.12) {
        caminho.length = 0;
        return;
      }
      modulo = THREE.MathUtils.clamp(d / INIMIGA.frear, 0.3, 1);
    }
    saida.x = (dx / d) * modulo;
    saida.z = (dz / d) * modulo;

    // Separação das companheiras próximas.
    for (const outra of vizinhas) {
      if (outra === eu || !outra.vivo) continue;
      const sx = eu.x - outra.x;
      const sz = eu.z - outra.z;
      const s2 = sx * sx + sz * sz;
      if (s2 > INIMIGA.separacao ** 2 || s2 < 1e-6) continue;
      const s = Math.sqrt(s2);
      const forca = ((INIMIGA.separacao - s) / INIMIGA.separacao) * INIMIGA.forcaSeparacao;
      saida.x += (sx / s) * forca;
      saida.z += (sz / s) * forca;
    }
    const n = Math.hypot(saida.x, saida.z);
    if (n > 1) saida.multiplyScalar(1 / n);
  }

  /* ---------- quadro ---------- */

  /**
   * Percepção do quadro: o campo informa se a linha de visada até o jogador está livre
   * (medida com orçamento de raios; vale o último valor entre medições).
   */
  function definirLinhaLivre(valor) {
    linhaLivre = valor;
  }

  /** Olho (cabeça) no mundo, de onde saem os raios de visão: acompanha o osso da cabeça (agachada, deitada). */
  function lerOlho(saida) {
    const altura = THREE.MathUtils.clamp(corpo.alturaCabeca() + 0.05, 0.25, ALTURA_OLHO + 0.15);
    saida.set(capsula.posicao.x, capsula.posicao.y + altura, capsula.posicao.z);
    return saida;
  }

  /* ---------- desligada (armadilha) ---------- */

  const entre = ([a, b]) => a + (b - a) * sorteio();

  /** No chão, apagada, desarmada: pose do quadro 0 do levantar e cápsula baixa. */
  function deitar() {
    armadilha.rearmar();
    corpo.grafo.congelarEspecial("levantar-do-chao", 0);
    capsula.definirAltura(DESLIGADA.alturaDeitada);
    desligada.piscarEm = entre(DESLIGADA.piscar);
    desligada.piscandoAte = 0;
    desligada.zumbirEm = 0;
    desligada.faiscarEm = entre(DESLIGADA.faiscas);
    desligada.levantando = 0;
    desligada.tempo = 0;
  }

  function despertar() {
    corpo.grafo.tocarEspecial("levantar-do-chao", { ritmo: DESLIGADA.ritmoLevantar });
    desligada.levantando = 0;
    lerOlho(olho);
    audio.boot(olho, corpo.grafo.duracao("levantar-do-chao") / DESLIGADA.ritmoLevantar);
  }

  /** Terminou de levantar: em pé, alarmada e caçando o jogador, com prioridade na ficha. */
  function concluirDespertar() {
    armadilha.concluir();
    capsula.definirAltura(capsula.alturaEmPe);
    const jp = jogador.posicao;
    eu.percepcao.alarmar(jp.x, jp.y, jp.z);
    maquina.forcarCombate("cacar");
    eu.esquadrao.prioridade = true;
    desligada.prioridade = DESLIGADA.prioridade;
  }

  /** Brilho das luzes: apagada com uma piscada fraca de vez em quando; levantando, liga tremulando. */
  function brilhoDesligada() {
    if (armadilha.estado === "desligada") return desligada.tempo < desligada.piscandoAte ? DESLIGADA.brilhoPiscar : 0;
    const t = desligada.levantando;
    const ligando = THREE.MathUtils.smoothstep(t, 0.3, 1.8);
    if (ligando >= 1) return 1;
    const tremula = Math.sin(t * 53) + Math.sin(t * 31 + 1.3) > 0.7 ? 0.2 : 1;
    return ligando * tremula;
  }

  /** Pistas justas enquanto está no chão: piscada do visor, zumbido de perto e faíscas. */
  function pistas(dt, distancia) {
    desligada.tempo += dt;
    if (desligada.tempo >= desligada.piscarEm) {
      desligada.piscandoAte = desligada.tempo + DESLIGADA.duracaoPiscar;
      desligada.piscarEm = desligada.tempo + entre(DESLIGADA.piscar);
    }
    if (distancia < DESLIGADA.zumbido && desligada.tempo >= desligada.zumbirEm) {
      desligada.zumbirEm = desligada.tempo + DESLIGADA.repetirZumbido;
      lerOlho(olho);
      audio.zumbidoDesligada(olho, 1 - distancia / DESLIGADA.zumbido);
    }
    if (desligada.tempo >= desligada.faiscarEm) {
      desligada.faiscarEm = desligada.tempo + entre(DESLIGADA.faiscas);
      corpo.cabeca(olho);
      efeitos.vfx.faiscas(olho, cimaFaiscas, 0.35, 5, 0x9fd8ff, 0.5);
    }
  }

  /**
   * Quadro da desligada (no chão ou levantando): fora da percepção, do cérebro e do esquadrão.
   * @param {{ distanciaCamera: number, combatePerto?: boolean }} q
   */
  function atualizarDesligada(dt, q) {
    const jp = jogador.posicao;
    const distancia = Math.hypot(jp.x - eu.x, jp.z - eu.z);
    if (armadilha.estado === "desligada") {
      entradaArmadilha.distancia = distancia;
      entradaArmadilha.anguloVista = anguloDaVista(jp, mundo.frenteJogador, eu);
      entradaArmadilha.atingida = atingida;
      entradaArmadilha.combatePerto = !!q.combatePerto;
      entradaArmadilha.jogadorVivo = jogador.vivo;
      atingida = false;
      if (armadilha.atualizar(dt, entradaArmadilha).despertou) despertar();
      else pistas(dt, distancia);
    } else desligada.levantando += dt;

    entradaCorpo.velocidadeLocal = paradaLocal;
    entradaCorpo.modoMira = false;
    entradaCorpo.apoiado = true;
    entradaCorpo.velocidadeVertical = 0;
    entradaCorpo.agachado = false;
    const anim = corpo.animar(dt, entradaCorpo, q.distanciaCamera);
    if (armadilha.estado === "despertando") {
      // Root motion do levantar: do referencial do corpo (+x esquerda, +z frente) para o mundo.
      const r = controlador.rumo;
      const lx = anim.raizEspecial.x;
      const lz = anim.raizEspecial.z;
      if (lx || lz) capsula.mover(lx * Math.cos(r) + lz * Math.sin(r), -0.02, -lx * Math.sin(r) + lz * Math.cos(r));
      const dePe = corpo.dePeNoLevantar || 1;
      const k = THREE.MathUtils.smoothstep(anim.tempoEspecial, dePe * 0.35, dePe);
      capsula.definirAltura(THREE.MathUtils.lerp(DESLIGADA.alturaDeitada, capsula.alturaEmPe, k));
      if (anim.especialTerminou) concluirDespertar();
    }
    eu.x = capsula.posicao.x;
    eu.z = capsula.posicao.z;

    const levantando = armadilha.estado !== "desligada";
    quadroPose.rumo = controlador.rumo;
    quadroPose.alvoMira = null;
    quadroPose.pesoMira = 0;
    quadroPose.recuo = 0;
    quadroPose.olharPara = levantando && desligada.levantando > 1.2 ? jogador.olho : null;
    quadroPose.formaCanhao = 0;
    quadroPose.alerta = levantando ? "combate" : "calma";
    quadroPose.brilho = brilhoDesligada();
    corpo.posar(dt, quadroPose);
  }

  /** Agacha atrás de cobertura baixa; só levanta se couber (sob passarela fica agachada). */
  function definirAgachada(quer) {
    if (quer && !agachada) {
      agachada = true;
      capsula.definirAltura(ALTURA_AGACHADA);
    } else if (!quer && agachada && capsula.cabeEmPe()) {
      agachada = false;
      capsula.definirAltura(capsula.alturaEmPe);
    }
  }

  /**
   * @param {number} dt
   * @param {{ vizinhas: object[], distanciaCamera: number, combatePerto?: boolean }} q
   *   combatePerto: outra inimiga em combate perto (acorda a desligada)
   */
  function atualizar(dt, q) {
    const { vizinhas, distanciaCamera } = q;
    if (!eu.vivo) {
      if (ragdoll.ativo) ragdoll.atualizar(dt);
      return;
    }
    eu.x = capsula.posicao.x;
    eu.z = capsula.posicao.z;
    if (armadilha && armadilha.estado !== "ativa") {
      atualizarDesligada(dt, q);
      return;
    }
    if (eu.congelada > 0) {
      eu.congelada = Math.max(0, eu.congelada - dt);
      return;
    }
    if (desligada.prioridade > 0) {
      desligada.prioridade -= dt;
      if (desligada.prioridade <= 0) eu.esquadrao.prioridade = false;
    }

    // Percepção.
    const p = eu.percepcao;
    p.limparEventos();
    lerOlho(olho);
    const jp = jogador.posicao;
    entradaVisao.dx = jp.x - olho.x;
    entradaVisao.dz = jp.z - olho.z;
    entradaVisao.dy = jogador.peito.y - olho.y;
    entradaVisao.agachado = jogador.agachado;
    // A cabeça olha para onde o cérebro manda; sem ordem, para a frente do corpo.
    const rumo = controlador.rumo;
    entradaVisao.frenteX = Math.sin(rumo);
    entradaVisao.frenteZ = Math.cos(rumo);
    if (quadroPose.olharPara) {
      olharVetor.subVectors(quadroPose.olharPara, olho);
      const h = Math.hypot(olharVetor.x, olharVetor.z);
      if (h > 0.2) {
        entradaVisao.frenteX = olharVetor.x / h;
        entradaVisao.frenteZ = olharVetor.z / h;
      }
    }
    avaliarVisao(entradaVisao, PERCEPCAO, visao);
    if (!jogador.vivo) visao.noCone = false;
    entradaPercepcao.visao = visao;
    entradaPercepcao.linhaLivre = linhaLivre;
    entradaPercepcao.alvo = jp;
    entradaPercepcao.velocidadeAlvo = Math.hypot(jogador.velocidade.x, jogador.velocidade.z);
    p.atualizar(dt, entradaPercepcao);
    if (p.eventos.avistou) audio.avistou(olho);
    else if (p.eventos.suspeitou && !eu.emCombate) audio.suspeitou(olho);

    // Cérebro.
    const ctxEu = ctxMaquina.eu;
    ctxEu.x = eu.x;
    ctxEu.z = eu.z;
    ctxEu.vida = eu.vida / INIMIGA.vida;
    ctxEu.atingida = atingida;
    ctxEu.semCaminho = semCaminho;
    ctxMaquina.jogador = jp;
    const intencao = maquina.atualizar(dt, ctxMaquina);
    atingida = false;
    if (intencao.estado !== ultimoEstado) {
      if (intencao.estado === "combate") arma.novoContato();
      if (ultimoEstado === "procurar" && intencao.estado === "retornar") audio.desistiu(olho);
      ultimoEstado = intencao.estado;
    }
    eu.emCombate = intencao.estado === "combate";
    if (!eu.emCombate) eu.esquadrao.temFicha = false;

    // Movimento: direção no mundo → entrada relativa a uma "câmera" virtual.
    seguirCaminho(intencao, dt, vizinhas, parado);
    const querendo = intencao.mover && caminho.length > 0;
    entrada.mirar = intencao.mirar;
    entrada.correr = intencao.correr && !intencao.mirar;
    let guinada = 0;
    if (intencao.mirar && intencao.olhar) {
      guinada = Math.atan2(intencao.olhar.x - eu.x, intencao.olhar.z - eu.z) - Math.PI;
    }
    const cg = Math.cos(guinada);
    const sg = Math.sin(guinada);
    entrada.mover.x = cg * parado.x - sg * parado.z;
    entrada.mover.y = -sg * parado.x - cg * parado.z;
    definirAgachada(intencao.agachar && corpo.grafo.temAgachar);
    postura.agachado = agachada;
    const mov = controlador.atualizar(dt, entrada, guinada, corpo.grafo, false, postura);
    if (mov.pedirVirada) corpo.grafo.virar(mov.pedirVirada);
    ultimaVelocidade.copy(mov.velocidade);

    const velocidade = Math.hypot(mov.velocidade.x, mov.velocidade.z);
    tempoPresa = querendo && velocidade < 0.2 ? tempoPresa + dt : 0;
    if (tempoPresa > INIMIGA.presa) {
      tempoPresa = 0;
      esperaReplanejar = 0;
      caminho.length = 0;
      semCaminho = true;
    } else if (!querendo && caminho.length === 0 && !intencao.mover) semCaminho = false;

    entradaCorpo.velocidadeLocal = mov.velocidadeLocal;
    entradaCorpo.modoMira = mov.modoMira;
    entradaCorpo.apoiado = mov.apoiado;
    entradaCorpo.velocidadeVertical = mov.velocidade.y;
    entradaCorpo.agachado = agachada;
    const anim = corpo.animar(dt, entradaCorpo, distanciaCamera);
    if (anim.giroRaiz) controlador.aplicarGiroRaiz(anim.giroRaiz);

    // Alvo do tiro: o jogador (ou a última posição conhecida, na supressão).
    const vendo = p.vendo;
    tempoNoAlvo = vendo ? tempoNoAlvo + dt : Math.max(0, tempoNoAlvo - dt * 2);
    if (intencao.alvoTiro === "conhecida" && !vendo) {
      alvoTiro.peito.set(p.conhecida.x, p.conhecida.y + ALTURA_PEITO, p.conhecida.z);
      alvoTiro.velocidade.set(0, 0, 0);
    } else {
      alvoTiro.peito.copy(jogador.peito);
      alvoTiro.velocidade.copy(jogador.velocidade);
    }
    alvoTiro.tempoNoAlvo = tempoNoAlvo;
    const mirando = intencao.mirar || eu.emCombate;
    if (intencao.olhar && mirando) {
      const alvoOlhar = eu.emCombate ? alvoTiro.peito : intencao.olhar;
      if (pesoMira < 0.01) alvoRastreado.copy(alvoOlhar);
      else alvoRastreado.lerp(alvoOlhar, 1 - Math.exp(-INIMIGA.rastrear * dt));
    }
    pesoMira = THREE.MathUtils.clamp(pesoMira + (mirando ? 1 : -1) * INIMIGA.ritmoPesoMira * dt, 0, 1);

    const saidaArma = arma.atualizar(dt, {
      armar: eu.emCombate,
      querAtirar: intencao.querAtirar && jogador.vivo,
      alinhamento: corpo.alinhamento,
      alvo: alvoTiro,
    });
    if (saidaArma.disparou) mundo.aoDisparar?.(eu);

    quadroPose.rumo = controlador.rumo;
    quadroPose.alvoMira = pesoMira > 0.001 ? alvoRastreado : null;
    quadroPose.pesoMira = pesoMira;
    quadroPose.recuo = saidaArma.recuo;
    quadroPose.olharPara = intencao.olhar;
    quadroPose.formaCanhao = saidaArma.forma;
    quadroPose.alerta = intencao.alerta;
    quadroPose.brilho = 1;
    corpo.posar(dt, quadroPose);
  }

  /* ---------- dano ---------- */

  function morrer() {
    eu.vivo = false;
    eu.congelada = 0;
    eu.emCombate = false;
    eu.esquadrao.temFicha = false;
    eu.esquadrao.papel = "frente";
    tatica.soltar(id);
    arma.cancelar();
    corpo.hitboxes.ligar(false);
    golpeMorte.velocidade.x = ultimaVelocidade.x;
    golpeMorte.velocidade.y = Math.max(0, ultimaVelocidade.y);
    golpeMorte.velocidade.z = ultimaVelocidade.z;
    ragdoll.derrubar(golpeMorte);
    lerOlho(olho);
    audio.desligou(olho);
    if (golpeMorte.impulso.lengthSq() > 1e-6) direcaoFaiscas.copy(golpeMorte.impulso).normalize();
    else direcaoFaiscas.set(0, 1, 0);
    efeitos.vfx.faiscas(olho, direcaoFaiscas, 0.8, 14, 0x9fd8ff, 1.2);
  }

  /**
   * Tiro do jogador numa parte (hitbox) desta inimiga.
   * @param {{ zona: string, multiplicador: number, nome: string }} parte
   * @param {{ ponto: THREE.Vector3, direcao: THREE.Vector3, nivel?: number, poder?: number }} acerto
   */
  function receberTiro(parte, acerto) {
    if (!eu.vivo) return null;
    const nivel = acerto.nivel ?? 1;
    const poder = acerto.poder ?? 0;
    const dano = danoDoAcerto(nivel, poder) * parte.multiplicador;
    eu.vida -= dano;
    atingida = true;
    corpo.golpear(acerto.direcao, Math.min(1, dano / 60));
    eu.percepcao.alarmar(jogador.posicao.x, jogador.posicao.y, jogador.posicao.z);
    if (eu.vida <= 0) {
      golpeMorte.impulso.copy(acerto.direcao).multiplyScalar(impulsoDoAcerto(nivel, poder) * 1.6 + 8);
      golpeMorte.ponto.copy(acerto.ponto);
      golpeMorte.segmento = parte.nome;
      golpeMorte.explosao = null;
      morrer();
      resultado.tipo = "abate";
    } else {
      resultado.tipo = parte.zona === "cabeca" ? "critico" : "acerto";
      if (acerto.congelar > 0) {
        eu.congelada = Math.max(eu.congelada, acerto.congelar);
        ultimaVelocidade.set(0, 0, 0);
        arma.cancelar();
      }
    }
    return resultado;
  }

  /**
   * Explosão perto: dano pela distância (cai linear até a borda) e, se matar, ragdoll arremessado.
   * @param {{ ponto: THREE.Vector3, raio: number }} explosao
   * @param {number} danoCentro
   * @param {number} impulsoCentro
   */
  function receberExplosao(explosao, danoCentro, impulsoCentro) {
    if (!eu.vivo) return null;
    const dx = capsula.posicao.x - explosao.ponto.x;
    const dy = capsula.posicao.y + 1 - explosao.ponto.y;
    const dz = capsula.posicao.z - explosao.ponto.z;
    const d = Math.hypot(dx, dy, dz);
    if (d > explosao.raio + 0.4) return null;
    const fracao = 1 - Math.min(1, d / (explosao.raio + 0.4));
    eu.vida -= danoCentro * fracao;
    atingida = true;
    olharVetor.set(dx, 0, dz).normalize();
    corpo.golpear(olharVetor, 1);
    eu.percepcao.alarmar(explosao.ponto.x, explosao.ponto.y, explosao.ponto.z);
    if (eu.vida <= 0) {
      golpeMorte.impulso.set(0, 0, 0);
      golpeMorte.segmento = null;
      explosaoMorte.centro.copy(explosao.ponto);
      explosaoMorte.forca = (impulsoCentro / 60) * (0.4 + fracao);
      golpeMorte.explosao = explosaoMorte;
      morrer();
      resultado.tipo = "abate";
    } else resultado.tipo = "acerto";
    return resultado;
  }

  /** Volta à vida no ponto pedido (renascimento escalonado do campo). */
  function renascer(x, y, z, rumo) {
    ragdoll.encerrar();
    eu.vivo = true;
    eu.vida = INIMIGA.vida;
    eu.congelada = 0;
    eu.emCombate = false;
    eu.esquadrao.temFicha = false;
    eu.esquadrao.papel = "frente";
    eu.esquadrao.prioridade = false;
    desligada.prioridade = 0;
    corpo.grupo.visible = true;
    corpo.reiniciar();
    corpo.hitboxes.ligar(true);
    eu.percepcao.reiniciar();
    maquina.reiniciar();
    arma.reiniciar();
    agachada = false;
    capsula.definirAltura(capsula.alturaEmPe);
    controlador.teleportar(x, y, z, rumo);
    if (armadilha) deitar();
    eu.x = x;
    eu.z = z;
    caminho.length = 0;
    destinoPlanejado.x = NaN;
    semCaminho = false;
    pesoMira = 0;
    tempoNoAlvo = 0;
    linhaLivre = false;
    ultimoEstado = "";
  }

  controlador.teleportar(definicao.posto.x, definicao.posto.y ?? 0, definicao.posto.z, definicao.posto.rumo);
  if (armadilha) deitar();

  Object.assign(eu, {
    corpo,
    maquina,
    arma,
    armadilha,
    capsula,
    definicao,
    caminho,
    atualizar,
    definirLinhaLivre,
    lerOlho,
    receberTiro,
    receberExplosao,
    renascer,
    liberar() {
      ragdoll.encerrar();
      tatica.soltar(id);
      corpo.liberar();
      capsula.liberar();
    },
  });
  // Object.assign leria os getters uma vez só: estes precisam ficar vivos.
  return Object.defineProperties(eu, {
    caida: { get: () => ragdoll.ativo, enumerable: true },
    indiceCaminho: { get: () => indiceCaminho, enumerable: true },
    /** No chão ou levantando: fora da visada, do esquadrão e do alarme de combate. */
    adormecida: { get: () => !!armadilha && armadilha.estado !== "ativa", enumerable: true },
    agachada: { get: () => agachada, enumerable: true },
  });
}
