import { Camera } from "./camera.js";
import { MotorArea } from "./area/motor.js";
import { GerenciadorTransicao } from "./area/transicao.js";
import { Tabuleiro } from "./tabuleiro.js";
import { Peca, PecaJogador } from "./peca-jogador.js";
import { Baralho } from "./baralho.js";
import { InterfaceCartas } from "./interface-cartas.js";
import { GerenciadorTurno } from "./turno.js";
import { obterCaminho } from "./caminho.js";
import {
  obterCenario,
  obterIdsInimigos,
  obterIdInicioJogador,
  obterExitsDisponiveis,
  idEntradaAoViajar,
  DIRECOES_VIAGEM,
  ROTULO_DIRECAO,
} from "./cenarios/index.js";
import {
  executarFaseInimigos,
  criarSorteadorPontosBusca,
  sincronizarVisaoInimigo,
} from "./inimigos.js";
import { StatusJogador } from "./status-jogador.js";
import {
  XP_POR_DIA,
  xpPorDerrotarOponente,
} from "./experiencia.js";
import { InterfaceBatalha } from "./interface-batalha.js";
import { InterfaceEscolhaBatalha } from "./interface-escolha-batalha.js";
import { InterfaceDado } from "./interface-dado.js";
import { InterfaceDialogo } from "./interface-dialogo.js";
import { InterfaceLogDialogo } from "./interface-log-dialogo.js";
import {
  limparLogDialogo,
  restaurarLogDialogo,
  serializarLogDialogo,
} from "./log-dialogo.js";
import {
  obterDialogoCartaEncontro,
  resolverDialogoSalvo,
} from "./dialogo/registro-dialogos.js";
import { ehCartaDeBatalha, resolverBatalhaAutomatica } from "./batalha.js";
import { MusicaFundo } from "./musica-fundo.js";
import { iniciarBatalhaTurnos } from "./batalha-turnos/interface-batalha-turnos.js";
import { aceitarMissao, restaurarMissoes, serializarMissoes } from "./missoes.js";
import { InterfaceToasts } from "./interface-toasts.js";
import { InterfaceHoverCartas } from "./interface-carta-grupo.js";
import { InterfaceAcampamento } from "./interface-acampamento.js";
import { InterfaceTycoonGuilda } from "./interface-tycoon-guilda.js";
import { InterfaceConfirmacaoViagem } from "./interface-viagem.js";
import { InterfaceSaves } from "./interface-saves.js";
import {
  criarEstadoTycoonInicial,
  encerrarDiaEstado,
  restaurarEstadoTycoon,
  serializarEstadoTycoon,
} from "./tycoon/estado.js";
import { executarAcaoTycoon } from "./tycoon/acoes.js";
import {
  aplicarAfinidadeVisita,
  coletarEventosTycoon,
} from "./tycoon/eventos.js";
import { obterDialogoTycoon } from "./sagas/bitter-guild.js";
import {
  CAPACIDADE_TILE,
  criarInstanciaCarta,
  custoEspacoDaCarta,
  ehCartaComida,
} from "./dados-cartas.js";
import {
  limparEquipe,
  listarEquipe,
  restaurarEquipe,
  serializarEquipe,
} from "./equipe.js";
import {
  gravarSave,
  obterSave,
  resolverSagaIdSave,
  sugerirNomeSave,
  VERSAO_SAVE,
} from "./persistencia.js";
import {
  clonarDados,
  criarControladorFluxo,
  foiAbortado,
} from "./fluxo.js";
import {
  definirSagaAtiva,
  ID_SAGA_PADRAO,
  obterSagaAtiva,
} from "./sagas/index.js";
import { CacheDrops } from "./drops/cache-drops.js";
import { rolarDrop } from "./drops/motor-drops.js";
import { IDS_AURA_DROP } from "./drops/definicoes-drops.js";
import { resumirInfluenciaDrops } from "./drops/influencia-drops.js";

function obterElementos() {
  return {
    viewport: document.getElementById("viewport"),
    cena: document.getElementById("cena"),
    grade: document.getElementById("grade"),
    fundo: document.getElementById("fundo"),
    tabuleiroEl: document.getElementById("tabuleiro"),
    dica: document.getElementById("dica"),
    marcaTitulo: document.querySelector(".marca__titulo"),
    marcaSub: document.querySelector(".marca__subtitulo"),
    botoes: {
      zoomIn: document.getElementById("btn-zoom-in"),
      zoomOut: document.getElementById("btn-zoom-out"),
      reset: document.getElementById("btn-reset"),
      musicaMudo: document.getElementById("btn-musica-mudo"),
      musicaMenos: document.getElementById("btn-musica-menos"),
      musicaMais: document.getElementById("btn-musica-mais"),
      menu: document.getElementById("btn-menu"),
      log: document.getElementById("btn-log"),
    },
    musicaNivel: document.getElementById("musica-nivel"),
    hud: {
      rotulo: document.getElementById("hud-rotulo"),
      titulo: document.getElementById("hud-titulo"),
      descricao: document.getElementById("hud-descricao"),
      meta: document.getElementById("hud-meta"),
      botaoMover: document.getElementById("btn-mover"),
      botaoAcampar: document.getElementById("btn-acampar"),
      botaoFimTurno: document.getElementById("btn-fim-turno"),
      botaoExplorar: document.getElementById("btn-explorar"),
      saidasZona: Array.from(
        document.querySelectorAll("[data-saida-zona]")
      ),
      turnoNumero: document.getElementById("turno-numero"),
      dadoValor: document.getElementById("dado-valor"),
      movimentoRestante: document.getElementById("movimento-restante"),
      faseTurno: document.getElementById("fase-turno"),
      jogadorHp: document.getElementById("jogador-hp"),
      jogadorStr: document.getElementById("jogador-str"),
      jogadorNivel: document.getElementById("jogador-nivel"),
      jogadorXp: document.getElementById("jogador-xp"),
      jogadorXpFill: document.getElementById("jogador-xp-fill"),
      equipeEl: document.getElementById("equipe"),
      equipeLista: document.getElementById("equipe-lista"),
    },
    cartas: {
      maoEl: document.getElementById("mao-lista"),
      contagemEl: document.getElementById("mao-contagem"),
      overlayEl: document.getElementById("revelacao"),
      revisaoEl: document.getElementById("revisao-baralho"),
      botaoRevisar: document.getElementById("btn-revisar-baralho"),
    },
    batalhaEl: document.getElementById("batalha"),
    batalhaTurnosEl: document.getElementById("batalha-turnos"),
    escolhaBatalhaEl: document.getElementById("escolha-batalha"),
    dadoTesteEl: document.getElementById("dado-teste"),
    dialogoEl: document.getElementById("dialogo"),
    logDialogoEl: document.getElementById("log-dialogo"),
    toastsEl: document.getElementById("toasts"),
    cartaGrupoHost: document.getElementById("carta-grupo-host"),
    acampamentoEl: document.getElementById("acampamento"),
    tycoonGuildaEl: document.getElementById("tycoon-guilda"),
    confirmacaoViagemEl: document.getElementById("confirmacao-viagem"),
    savesEl: document.getElementById("saves"),
  };
}

function aplicarCenarioNaPagina(el, cenario, musica = null) {
  document.title = cenario.nome;
  if (el.marcaTitulo) el.marcaTitulo.textContent = cenario.nome;
  if (el.marcaSub) el.marcaSub.textContent = cenario.subtitulo;
  if (el.tabuleiroEl) {
    el.tabuleiroEl.setAttribute("aria-label", `${cenario.nome} board`);
  }
  if (el.fundo) {
    el.fundo.src = cenario.fundo;
    el.fundo.width = cenario.fundoLargura;
    el.fundo.height = cenario.fundoAltura;
  }
  document.documentElement.style.setProperty(
    "--tabuleiro-largura",
    String(cenario.fundoLargura)
  );
  document.documentElement.style.setProperty(
    "--tabuleiro-altura",
    String(cenario.fundoAltura)
  );
  if (musica) {
    musica.tocar(cenario.bgm);
  }
}

function aguardarImagem(img) {
  if (img.complete && img.naturalWidth > 0) {
    return Promise.resolve();
  }

  return new Promise((resolver, rejeitar) => {
    img.addEventListener("load", () => resolver(), { once: true });
    img.addEventListener(
      "error",
      () => rejeitar(new Error("Failed to load board background")),
      { once: true }
    );
  });
}

function ocultarDica(dica) {
  window.setTimeout(() => {
    dica.classList.add("esta-oculta");
  }, 8000);
}

function mostrarDica(el, texto) {
  if (!el.dica) return;
  el.dica.textContent = texto;
  el.dica.classList.remove("esta-oculta");
  ocultarDica(el.dica);
}

function sincronizarBotaoAudioDialogo(el, estado) {
  const botaoAudio = el.dialogoEl?.querySelector("[data-dialogo-audio]");
  if (!botaoAudio) return;

  botaoAudio.setAttribute("aria-pressed", estado.mudo ? "true" : "false");
  const rotulo = estado.mudo ? "Ligar áudio" : "Desligar áudio";
  botaoAudio.setAttribute("aria-label", rotulo);
  botaoAudio.setAttribute("title", rotulo);

  const iconeLigado = botaoAudio.querySelector(".dialogo__icone-audio--ligado");
  const iconeMudo = botaoAudio.querySelector(".dialogo__icone-audio--mudo");
  if (iconeLigado) iconeLigado.hidden = estado.mudo;
  if (iconeMudo) iconeMudo.hidden = !estado.mudo;
}

function atualizarControlesMusica(el, estado) {
  if (el.musicaNivel) {
    el.musicaNivel.textContent = estado.mudo ? "Mute" : `${estado.percentual}%`;
  }

  const botaoMudo = el.botoes?.musicaMudo;
  if (botaoMudo) {
    botaoMudo.setAttribute("aria-pressed", estado.mudo ? "true" : "false");
    botaoMudo.setAttribute(
      "aria-label",
      estado.mudo ? "Unmute music" : "Mute music"
    );
    const iconeLigado = botaoMudo.querySelector(".icone-musica--ligado");
    const iconeMudo = botaoMudo.querySelector(".icone-musica--mudo");
    if (iconeLigado) iconeLigado.hidden = estado.mudo;
    if (iconeMudo) iconeMudo.hidden = !estado.mudo;
  }

  sincronizarBotaoAudioDialogo(el, estado);

  if (el.botoes?.musicaMenos) {
    el.botoes.musicaMenos.disabled = estado.mudo
      ? false
      : estado.percentual <= 0;
  }
  if (el.botoes?.musicaMais) {
    el.botoes.musicaMais.disabled = estado.mudo
      ? false
      : estado.percentual >= 100;
  }
}

async function iniciar() {
  const el = obterElementos();
  definirSagaAtiva(ID_SAGA_PADRAO);
  let cenarioAtivo = obterCenario(obterSagaAtiva().cenarioInicialId);
  let posicaoCentro = obterIdInicioJogador(cenarioAtivo);
  const musica = new MusicaFundo({
    volume: 0.42,
    aoMudar: (estado) => atualizarControlesMusica(el, estado),
  });

  atualizarControlesMusica(el, musica.estado());
  aplicarCenarioNaPagina(el, cenarioAtivo, musica);

  let peca;
  let inimigos = [];
  let ocupado = false;
  let jogoPronto = false;
  let prologueConcluido = false;
  let poderInicialId = null;
  let estadoTycoon = criarEstadoTycoonInicial();
  let tycoonLoopRodando = false;
  let fase = "player";
  let menuAberto = false;
  let motorAreaAtivo = null;
  const fluxo = criarControladorFluxo();
  let sessao = {
    roteiro: null,
    passo: 0,
    overlay: null,
    movimento: null,
    inimigosPendentes: null,
  };
  const cartasAmarelasAtivadas = new Set();

  const camera = new Camera(el.viewport, el.cena);
  camera.iniciar();

  const uiCartas = new InterfaceCartas(el.cartas);
  el.cartas.botaoRevisar?.addEventListener("click", () => {
    uiCartas.abrirRevisaoBaralho(cenarioAtivo);
  });
  const uiBatalha = new InterfaceBatalha(el.batalhaEl);
  const uiEscolhaBatalha = new InterfaceEscolhaBatalha(el.escolhaBatalhaEl);
  const uiDado = new InterfaceDado(el.dadoTesteEl);
  const uiDialogo = new InterfaceDialogo(el.dialogoEl);
  const uiLogDialogo = new InterfaceLogDialogo(el.logDialogoEl);
  uiDialogo.definirAoAbrirLog(() => uiLogDialogo.abrir());
  /** Location art behind VN cast — always the active scenario board. */
  function opcoesDialogo(extras = {}) {
    return {
      fundo: cenarioAtivo?.fundo || null,
      local: cenarioAtivo?.nome || "",
      dia: turno.dia,
      periodo: turno.periodo,
      ...extras,
    };
  }

  const uiToasts = new InterfaceToasts(el.toastsEl);
  const uiCartaGrupo = new InterfaceHoverCartas(el.cartaGrupoHost);
  const uiAcampamento = new InterfaceAcampamento(el.acampamentoEl);
  const uiTycoonGuilda = new InterfaceTycoonGuilda(el.tycoonGuildaEl);
  const uiConfirmacaoViagem = new InterfaceConfirmacaoViagem(
    el.confirmacaoViagemEl
  );
  const uiSaves = new InterfaceSaves(el.savesEl);
  const baralho = new Baralho({
    aoMudarMao: (mao) => uiCartas.atualizarMao(mao),
  });

  const fontesDrops = {
    obterCenario: () => cenarioAtivo,
    obterCartasBoard: () => baralho.listarCartasNoTabuleiro(),
    obterIdsEspacos: () => tabuleiro?.obterIdsEspacos?.() || [],
    obterEspacoLivre: () => (id) => baralho.espacoLivre(id),
  };

  const cacheDrops = new CacheDrops(fontesDrops);

  function influenciaDropDaCarta(idEspaco, carta) {
    return resumirInfluenciaDrops(idEspaco, carta, fontesDrops);
  }

  function sincronizarDrops(invalidar = true) {
    if (invalidar) cacheDrops.invalidar();
    cacheDrops.rebuild();
    if (tabuleiro && peca?.posicaoId) {
      tabuleiro.selecionar(peca.posicaoId);
    }
  }

  /**
   * Uma carta por parada: a casa vai enchendo ao longo de vários turnos,
   * até os 4 pontos de espaço acabarem.
   * @returns {Promise<object | null>} carta sorteada nesta parada
   */
  async function tentarDropNoTile(idEspaco) {
    if (!idEspaco) return null;
    if (baralho.espacoLivre(idEspaco) <= 0) return null;

    const ctx = cacheDrops.contextoRolagem(idEspaco);
    if (!ctx.cenario) return null;
    const cartaId = rolarDrop(idEspaco, ctx);
    if (!cartaId) return null;
    const carta = baralho.colocarNoEspaco(idEspaco, cartaId);
    if (!carta) return null;

    tabuleiro.marcarCartasNosEspacos(baralho.idsComCarta());
    if (IDS_AURA_DROP.includes(carta.cartaId)) {
      sincronizarDrops(true);
      mostrarDica(el, `${carta.nome} · marca a savana neste território.`);
    } else {
      cacheDrops.invalidar();
      cacheDrops.rebuild();
    }

    return carta;
  }
  uiCartas.atualizarMao(baralho.mao);

  const statusJogador = new StatusJogador({
    hp: cenarioAtivo.jogador?.hp ?? 10,
    str: cenarioAtivo.jogador?.str ?? 1,
    aoAtualizar: (estado) => {
      if (el.hud.jogadorHp) {
        el.hud.jogadorHp.textContent = `${estado.hp}/${estado.hpMax}`;
      }
      if (el.hud.jogadorStr) {
        el.hud.jogadorStr.textContent = String(estado.str);
      }
      if (el.hud.jogadorNivel) {
        el.hud.jogadorNivel.textContent = String(estado.nivel);
      }
      if (el.hud.jogadorXp) {
        el.hud.jogadorXp.textContent = `${estado.xp}/${estado.xpProximo}`;
      }
      if (el.hud.jogadorXpFill) {
        const pct = estado.xpProximo
          ? Math.min(100, (estado.xp / estado.xpProximo) * 100)
          : 0;
        el.hud.jogadorXpFill.style.width = `${pct}%`;
      }
    },
  });

  /** Last calendar day that already paid daily XP (avoids double-pay on sleep). */
  let diaXpConcedido = 0;
  function tilesOcupadosPorPecas(excetoId = null) {
    const bloqueados = new Set();
    if (peca && peca.id !== excetoId) bloqueados.add(peca.posicaoId);
    for (const inimigo of inimigos) {
      if (inimigo.id === excetoId) continue;
      bloqueados.add(inimigo.posicaoId);
    }
    return bloqueados;
  }

  function ligarHoverCartaGrupo(inimigo) {
    if (!inimigo?.grupo) return;
    const elPeca = document.getElementById(inimigo.id);
    if (!elPeca || elPeca.dataset.hoverCarta === "1") return;
    elPeca.dataset.hoverCarta = "1";

    elPeca.addEventListener("pointerenter", () => {
      uiCartaGrupo.mostrarGrupo(
        {
          rotulo: inimigo.rotulo,
          str: inimigo.str,
          hp: inimigo.hp,
          hpMax: inimigo.hpMax,
          triboId: inimigo.triboId,
          membros: inimigo.membros,
        },
        elPeca
      );
    });
    elPeca.addEventListener("pointerleave", (evento) => {
      uiCartaGrupo.ocultarGrupo();
      const espacoEl = elPeca.closest(".espaco.tem-carta");
      if (!espacoEl) return;
      const para = evento.relatedTarget;
      if (para instanceof Node && !espacoEl.contains(para)) return;
      mostrarHoverDaCasa(espacoEl);
    });
  }

  /** Uma carta mostra a carta cheia; várias mostram o resumo do grupo da casa. */
  function mostrarHoverDaCasa(espacoEl) {
    const idEspaco = espacoEl?.dataset?.id;
    const cartas = idEspaco ? baralho.obterCartasNoEspaco(idEspaco) : [];
    if (!cartas.length) return;

    if (cartas.length === 1) {
      const [carta] = cartas;
      uiCartaGrupo.mostrarCarta(
        carta,
        espacoEl,
        influenciaDropDaCarta(idEspaco, carta)
      );
      return;
    }

    const usado = CAPACIDADE_TILE - baralho.espacoLivre(idEspaco);
    uiCartaGrupo.mostrarGrupo(
      {
        rotulo: `${cartas.length} cards · ${usado}/${CAPACIDADE_TILE} space`,
        str: cartas.reduce((soma, c) => soma + (Number(c.str) || 0), 0) || null,
        hp: cartas.reduce((soma, c) => soma + (Number(c.hp) || 0), 0) || null,
        hpMax: null,
        membros: cartas.map((c) => ({
          id: c.id,
          nome:
            custoEspacoDaCarta(c) > 1 ? `${c.nome} (${custoEspacoDaCarta(c)})` : c.nome,
        })),
      },
      espacoEl
    );
  }

  function ligarHoverCartasNoTabuleiro() {
    if (el.grade.dataset.hoverCartas === "1") return;
    el.grade.dataset.hoverCartas = "1";

    el.grade.addEventListener("pointerover", (evento) => {
      if (evento.target.closest(".peca--inimigo")) return;
      const espacoEl = evento.target.closest(".espaco.tem-carta");
      if (!espacoEl) return;
      const de = evento.relatedTarget;
      if (de instanceof Node && espacoEl.contains(de)) return;

      mostrarHoverDaCasa(espacoEl);
    });

    el.grade.addEventListener("pointerout", (evento) => {
      const espacoEl = evento.target.closest(".espaco.tem-carta");
      if (!espacoEl) return;
      const para = evento.relatedTarget;
      if (para instanceof Node && espacoEl.contains(para)) return;
      if (para?.closest?.(".peca--inimigo")) return;
      uiCartaGrupo.ocultar();
    });
  }

  function overlayBloqueante() {
    return Boolean(
      (el.dialogoEl && !el.dialogoEl.hidden) ||
        (el.batalhaEl && !el.batalhaEl.hidden) ||
        (el.escolhaBatalhaEl && !el.escolhaBatalhaEl.hidden) ||
        (el.dadoTesteEl && !el.dadoTesteEl.hidden) ||
        (el.acampamentoEl && !el.acampamentoEl.hidden) ||
        (el.tycoonGuildaEl && !el.tycoonGuildaEl.hidden) ||
        (el.confirmacaoViagemEl && !el.confirmacaoViagemEl.hidden) ||
        (el.cartas.overlayEl && !el.cartas.overlayEl.hidden) ||
        (el.cartas.revisaoEl && !el.cartas.revisaoEl.hidden)
    );
  }

  function limparOverlaySeVivo(marca) {
    if (fluxo.vivo(marca)) sessao.overlay = null;
  }

  function capturarOverlayVivo() {
    const meta = sessao.overlay && typeof sessao.overlay === "object"
      ? { ...sessao.overlay }
      : {};
    if (uiDialogo.estaAtiva) {
      const d = uiDialogo.serializar() || {};
      if (meta.chave && meta.chave !== "linhas") delete d.linhas;
      return { ...meta, ...d, tipo: "dialogo" };
    }
    if (uiEscolhaBatalha.estaAtiva) {
      return { ...meta, ...uiEscolhaBatalha.serializar(), tipo: "escolha-batalha" };
    }
    if (motorAreaAtivo?.modoCombate) {
      return {
        ...meta,
        ...motorAreaAtivo.serializarCombate(),
        tipo: "batalha-area",
      };
    }
    if (uiBatalha.estaAtiva) {
      return { ...meta, ...uiBatalha.serializar(), tipo: "batalha" };
    }
    if (uiAcampamento.estaAtiva) {
      return { ...meta, ...uiAcampamento.serializar(), tipo: "acampamento" };
    }
    if (uiTycoonGuilda.estaAtiva) {
      return { ...meta, ...uiTycoonGuilda.serializar(), tipo: "tycoon-guilda" };
    }
    if (uiConfirmacaoViagem.estaAtiva) {
      return {
        ...meta,
        ...uiConfirmacaoViagem.serializar(),
        tipo: "confirmacao-viagem",
      };
    }
    if (uiCartas.estaRevelando) {
      return { ...meta, ...uiCartas.serializarRevelacao(), tipo: "revelacao" };
    }
    return meta.tipo ? meta : null;
  }

  function abortarSobreposicoes() {
    peca?.interromperMovimento();
    for (const inimigo of inimigos) {
      inimigo.interromperMovimento?.();
    }
    if (motorAreaAtivo) {
      motorAreaAtivo.destruir();
      motorAreaAtivo = null;
      document.documentElement.classList.remove("esta-em-area", "esta-em-area-combate");
      const overlayEl = document.getElementById("area-overlay");
      if (overlayEl) {
        overlayEl.hidden = true;
        overlayEl.setAttribute("aria-hidden", "true");
      }
    }
    uiDialogo.abortar();
    uiEscolhaBatalha.abortar();
    uiDado.abortar();
    uiBatalha.abortar();
    uiAcampamento.abortar();
    uiTycoonGuilda.abortar();
    uiConfirmacaoViagem.abortar();
    uiCartas.abortarRevelacao();
    uiCartas.fecharRevisaoBaralho();
  }

  function pausarTempoReal() {
    uiBatalha.pausar();
  }

  function retomarTempoReal() {
    uiBatalha.retomar();
  }

  function atualizarHudEquipe() {
    const host = el.hud.equipeEl;
    const lista = el.hud.equipeLista;
    if (!host || !lista) return;

    const membros = listarEquipe();
    if (!membros.length) {
      host.hidden = true;
      lista.replaceChildren();
      return;
    }

    host.hidden = false;
    lista.replaceChildren(
      ...membros.map((membro) => {
        const item = document.createElement("li");
        item.className = "equipe__membro";
        item.title = membro.nome;

        const img = document.createElement("img");
        img.className = "equipe__retrato";
        img.src = membro.retrato;
        img.alt = "";
        img.decoding = "async";
        img.draggable = false;

        const nome = document.createElement("span");
        nome.className = "equipe__nome";
        nome.textContent = membro.nomeCurto || membro.nome;

        item.append(img, nome);
        return item;
      })
    );
  }

  function montarResumoSave() {
    const hp = statusJogador.estado();
    const overlay = capturarOverlayVivo();
    let extra = "";
    if (overlay?.tipo === "dialogo") extra = " · Cena";
    else if (
      overlay?.tipo === "batalha" ||
      overlay?.tipo === "batalha-area" ||
      overlay?.tipo === "escolha-batalha"
    ) {
      extra = " · Combate";
    } else if (overlay?.tipo === "acampamento") extra = " · Acampamento";
    else if (fase === "enemies") extra = " · Caçada";
    return `${obterSagaAtiva().nome} · ${cenarioAtivo.nome} · Dia ${turno.dia} · ${turno.periodo} · Nv ${hp.nivel} · PV ${hp.hp}/${hp.hpMax}${extra}`;
  }

  function capturarSnapshot() {
    return clonarDados({
      versao: VERSAO_SAVE,
      sagaId: obterSagaAtiva().id,
      cenarioId: cenarioAtivo.id,
      posicaoJogador: peca?.posicaoId || posicaoCentro,
      posicaoCentro,
      fase,
      prologueConcluido: Boolean(prologueConcluido),
      poderInicialId: poderInicialId || null,
      diaXpConcedido,
      camera: camera.serializar(),
      statusJogador: statusJogador.estado(),
      turno: turno.estado(),
      equipe: serializarEquipe(),
      inimigos: inimigos
        .filter((inimigo) => !inimigo.derrotado)
        .map((inimigo) => ({
          id: inimigo.id,
          rotulo: inimigo.rotulo,
          posicaoId: inimigo.posicaoId,
          hp: inimigo.hp,
          hpMax: inimigo.hpMax,
          str: inimigo.str,
          visao: inimigo.visao,
          direcao: inimigo.direcao || null,
          grupo: inimigo.grupo,
          encounterPacifico: inimigo.encounterPacifico,
          estacionario: inimigo.estacionario,
          membros: inimigo.membros,
          triboId: inimigo.triboId,
          memoria: inimigo.memoria
            ? {
                ultimaVista: inimigo.memoria.ultimaVista || null,
                alvoBusca: inimigo.memoria.alvoBusca || null,
                modo: inimigo.memoria.modo || "search",
                vendoJogador: Boolean(inimigo.memoria.vendoJogador),
              }
            : null,
        })),
      cartasAmarelasAtivadas: [...cartasAmarelasAtivadas],
      missoes: serializarMissoes(),
      baralho: baralho.serializar(),
      tycoon: serializarEstadoTycoon(estadoTycoon),
      logDialogo: serializarLogDialogo(),
      sessao: {
        roteiro: sessao.roteiro,
        passo: sessao.passo,
        overlay: capturarOverlayVivo(),
        movimento: sessao.movimento,
        inimigosPendentes: sessao.inimigosPendentes,
      },
    });
  }

  function criarInimigosDoSnapshot(cenario, inimigosSalvos) {
    const padrao = cenario.inimigoPadrao || { hp: 10, str: 3, visao: 2 };
    const defs = new Map(
      obterIdsInimigos(cenario).map((def) => [def.id, def])
    );

    return (inimigosSalvos || []).flatMap((salvo) => {
      if (!salvo?.id || !salvo.posicaoId) return [];
      if (salvo.encounterPacifico && !defs.has(salvo.id)) return [];
      const def = defs.get(salvo.id) || {};
      const pecaInimiga = new Peca({
        id: salvo.id,
        tipo: "inimigo",
        rotulo: def.nome || salvo.rotulo || "Enemy",
        obterCelula: (id) => tabuleiro.obterCelula(id),
        posicaoInicial: salvo.posicaoId,
        hp:
          salvo.hpMax ??
          (def.hp !== undefined ? def.hp : padrao.hp),
        str: salvo.str ?? (def.str !== undefined ? def.str : padrao.str),
        visao: salvo.visao ?? (def.visao !== undefined ? def.visao : padrao.visao),
        grupo: def.grupo != null ? Boolean(def.grupo) : Boolean(salvo.grupo),
        encounterPacifico: Boolean(def.encounterPacifico ?? salvo.encounterPacifico),
        estacionario: Boolean(def.estacionario ?? salvo.estacionario),
        membros: def.membros || salvo.membros || null,
        triboId: def.triboId || salvo.triboId || null,
      });
      pecaInimiga.direcao = salvo.direcao ?? def.direcao;
      if (salvo.hp != null) pecaInimiga.aplicarDanoBatalha(salvo.hp);
      if (salvo.memoria) {
        pecaInimiga.memoria = {
          ultimaVista: salvo.memoria.ultimaVista || null,
          alvoBusca: salvo.memoria.alvoBusca || null,
          modo: salvo.memoria.modo || "search",
          vendoJogador: Boolean(salvo.memoria.vendoJogador),
        };
      }
      return [pecaInimiga];
    });
  }

  async function aplicarSnapshot(snapshot) {
    if (!snapshot || typeof snapshot !== "object") {
      throw new Error("Esse save está vazio.");
    }

    definirSagaAtiva(resolverSagaIdSave(snapshot.sagaId));
    const destino = obterCenario(snapshot.cenarioId);
    el.viewport.classList.add("esta-carregando");

    for (const inimigo of inimigos) {
      inimigo.desanexar();
    }
    inimigos = [];
    peca?.desanexar();

    cenarioAtivo = destino;
    const mesmoCenario = destino.id === snapshot.cenarioId;
    posicaoCentro =
      (mesmoCenario && snapshot.posicaoCentro) || obterIdInicioJogador(destino);
    const entrada = (mesmoCenario && snapshot.posicaoJogador) || posicaoCentro;

    aplicarCenarioNaPagina(el, destino, musica);
    tabuleiro.remountar(destino);

    peca.reatarObterCelula((id) => tabuleiro.obterCelula(id));
    peca.teleportarPara(entrada);

    statusJogador.restaurarEstado(snapshot.statusJogador || {});
    turno.restaurarEstado(snapshot.turno || {});
    restaurarMissoes(snapshot.missoes || []);
    prologueConcluido = Boolean(snapshot.prologueConcluido);
    poderInicialId = snapshot.poderInicialId || null;
    restaurarEquipe(snapshot.equipe || []);
    atualizarHudEquipe();

    cartasAmarelasAtivadas.clear();
    for (const id of snapshot.cartasAmarelasAtivadas || []) {
      cartasAmarelasAtivadas.add(id);
    }
    restaurarLogDialogo(destino.id === "twilight-savannah-calm" ? [] : snapshot.logDialogo);
    estadoTycoon = restaurarEstadoTycoon(snapshot.tycoon);

    inimigos = criarInimigosDoSnapshot(destino, snapshot.inimigos || []);
    inimigos.forEach((inimigo) => {
      inimigo.montar();
      ligarHoverCartaGrupo(inimigo);
    });
    uiCartaGrupo.ocultar();

    baralho.restaurarEstado(snapshot.baralho || {});
    tabuleiro.marcarCartasNosEspacos(baralho.idsComCarta());
    sincronizarDrops(true);
    fase = snapshot.fase === "enemies" ? "enemies" : "player";
    diaXpConcedido =
      snapshot.diaXpConcedido != null
        ? Math.max(0, snapshot.diaXpConcedido)
        : Math.max(0, turno.dia);

    const s = snapshot.sessao || {};
    sessao = {
      roteiro: s.roteiro || null,
      passo:
        s.roteiro === "prologo" && destino.id === "twilight-savannah-calm"
          ? 0
          : Number(s.passo) || 0,
      overlay:
        destino.id === "twilight-savannah-calm" &&
        (s.overlay?.tipo === "dialogo" || s.overlay?.tipo === "minigame-busca")
          ? null
          : s.overlay || null,
      movimento: s.movimento || null,
      inimigosPendentes: Array.isArray(s.inimigosPendentes)
        ? s.inimigosPendentes
        : null,
    };

    try {
      await aguardarImagem(el.fundo);
    } catch (erro) {
      console.error(erro);
    } finally {
      el.viewport.classList.remove("esta-carregando");
    }

    if (snapshot.camera) {
      camera.restaurarEstado(snapshot.camera);
    } else {
      camera.reiniciar();
    }
    await sincronizarVisaoTodosInimigos();
    mostrarDica(el, `Carregado · Dia ${turno.dia} · ${turno.periodo}`);
  }

  async function falarCena(chave, linhas, extras = {}, overlaySalvo = null) {
    const marca = fluxo.marcar();
    const roteiroLinhas =
      linhas ||
      resolverDialogoSalvo({
        chave,
        grupoId: overlaySalvo?.grupoId,
        cartaId: overlaySalvo?.cartaId,
        linhas: overlaySalvo?.linhas,
      });
    if (!roteiroLinhas?.length) return;
    sessao.overlay = {
      tipo: "dialogo",
      chave,
      grupoId: overlaySalvo?.grupoId || null,
      cartaId: overlaySalvo?.cartaId || null,
      silhueta: Boolean(extras.silhueta),
    };
    const resultado = await uiDialogo.iniciar(roteiroLinhas, {
      ...opcoesDialogo(extras),
      indice:
        overlaySalvo?.tipo === "dialogo" ? overlaySalvo.indice : 0,
      silhueta: extras.silhueta,
    });
    limparOverlaySeVivo(marca);
    if (!fluxo.vivo(marca) || foiAbortado(resultado)) return resultado;
    return resultado;
  }

  async function batalharSigridTurnos(_overlaySalvo = null) {
    const raiz = el.batalhaTurnosEl;
    if (!raiz) {
      console.warn("[batalha-turnos] Overlay ausente.");
      return { vencedor: null };
    }
    const marca = fluxo.marcar();
    sessao.overlay = {
      tipo: "batalha-turnos",
      chave: "sigrid-fronteira-batalha",
    };
    raiz.hidden = false;
    raiz.setAttribute("aria-hidden", "false");
    document.documentElement.classList.add("esta-em-batalha-turnos");

    let resultado = { vencedor: null };
    try {
      resultado = await iniciarBatalhaTurnos(raiz, {
        idsJogadores: ["kaori"],
        idsInimigos: ["sigrid"],
        fundo:
          cenarioAtivo?.fundo || "assets/cards/land/ambermane-camp/board.jpg",
        modoEmbutido: true,
      });
    } catch (erro) {
      console.error(erro);
      resultado = { abortado: true };
    } finally {
      if (fluxo.vivo(marca)) {
        raiz.hidden = true;
        raiz.setAttribute("aria-hidden", "true");
        raiz.replaceChildren();
        document.documentElement.classList.remove("esta-em-batalha-turnos");
        limparOverlaySeVivo(marca);
        musica.tocar(cenarioAtivo?.bgm);
      }
    }
    if (!fluxo.vivo(marca)) return { abortado: true };
    return resultado || { vencedor: null };
  }

  async function batalharVedaTurnos(_overlaySalvo = null) {
    const raiz = el.batalhaTurnosEl;
    if (!raiz) {
      console.warn("[batalha-turnos] Overlay ausente.");
      return { vencedor: null };
    }
    const marca = fluxo.marcar();
    sessao.overlay = {
      tipo: "batalha-turnos",
      chave: "veda-trilha-batalha",
    };
    raiz.hidden = false;
    raiz.setAttribute("aria-hidden", "false");
    document.documentElement.classList.add("esta-em-batalha-turnos");

    let resultado = { vencedor: null };
    try {
      resultado = await iniciarBatalhaTurnos(raiz, {
        idsJogadores: ["nia"],
        idsInimigos: ["veda"],
        fundo:
          cenarioAtivo?.fundo || "assets/cards/land/maasai-mara/board.jpg",
        modoEmbutido: true,
      });
    } catch (erro) {
      console.error(erro);
      resultado = { abortado: true };
    } finally {
      if (fluxo.vivo(marca)) {
        raiz.hidden = true;
        raiz.setAttribute("aria-hidden", "true");
        raiz.replaceChildren();
        document.documentElement.classList.remove("esta-em-batalha-turnos");
        limparOverlaySeVivo(marca);
        musica.tocar(cenarioAtivo?.bgm);
      }
    }
    if (!fluxo.vivo(marca)) return { abortado: true };
    return resultado || { vencedor: null };
  }

  async function batalharLoboGuilda(_overlaySalvo = null) {
    const raiz = el.batalhaTurnosEl;
    if (!raiz) {
      console.warn("[batalha-turnos] Overlay ausente.");
      return { vencedor: null };
    }
    const marca = fluxo.marcar();
    sessao.overlay = {
      tipo: "batalha-turnos",
      chave: "guilda-lobo-batalha",
    };
    raiz.hidden = false;
    raiz.setAttribute("aria-hidden", "false");
    document.documentElement.classList.add("esta-em-batalha-turnos");

    let resultado = { vencedor: null };
    try {
      resultado = await iniciarBatalhaTurnos(raiz, {
        idsJogadores: ["herdeiro-guilda"],
        idsInimigos: ["lobo-montanha"],
        fundo:
          cenarioAtivo?.fundo || "assets/cards/land/ambermane-camp/board.jpg",
        modoEmbutido: true,
      });
    } catch (erro) {
      console.error(erro);
      resultado = { abortado: true };
    } finally {
      if (fluxo.vivo(marca)) {
        raiz.hidden = true;
        raiz.setAttribute("aria-hidden", "true");
        raiz.replaceChildren();
        document.documentElement.classList.remove("esta-em-batalha-turnos");
        limparOverlaySeVivo(marca);
        musica.tocar(cenarioAtivo?.bgm);
      }
    }
    if (!fluxo.vivo(marca)) return { abortado: true };
    return resultado || { vencedor: null };
  }

  async function dispararEventosTycoon(marca) {
    const fila = coletarEventosTycoon(estadoTycoon);
    for (const ev of fila) {
      if (!fluxo.vivo(marca)) return { abortado: true };
      if (ev.tipo !== "dialogo" || !ev.chave) continue;
      const dialogo = obterDialogoTycoon(ev.chave);
      if (!dialogo) continue;
      aplicarAfinidadeVisita(estadoTycoon, ev.chave);
      await falarCena(ev.chave, dialogo, {});
    }
    return { abortado: false };
  }

  async function iniciarHubTycoon() {
    if (tycoonLoopRodando) return;
    tycoonLoopRodando = true;
    const marca = fluxo.marcar();
    sessao.roteiro = "tycoon";
    let feedback = "O lote espera. Cada dia conta.";

    try {
      while (fluxo.vivo(marca) && !estadoTycoon.flags.v1Concluido) {
        sessao.overlay = { tipo: "tycoon-guilda" };
        const escolha = await uiTycoonGuilda.pedirAcao(estadoTycoon, {
          feedback,
        });
        if (!fluxo.vivo(marca) || foiAbortado(escolha)) return;
        if (!escolha?.acaoId) continue;

        if (escolha.acaoId === "encerrar-dia") {
          encerrarDiaEstado(estadoTycoon);
          feedback = `Dia ${estadoTycoon.dia}. Energia cheia.`;
          const rEv = await dispararEventosTycoon(marca);
          if (rEv?.abortado || !fluxo.vivo(marca)) return;
          continue;
        }

        const resultado = executarAcaoTycoon(estadoTycoon, escolha.acaoId, {
          questId: escolha.questId,
        });
        estadoTycoon = resultado.estado;
        feedback = resultado.mensagem || feedback;

        if (resultado.batalha === "lobo-montanha") {
          const luta = await batalharLoboGuilda();
          if (!fluxo.vivo(marca) || luta?.abortado) return;
          if (luta?.vencedor === "jogador") {
            const loot = executarAcaoTycoon(
              estadoTycoon,
              "loot-montanha-pos-batalha"
            );
            estadoTycoon = loot.estado;
            feedback = loot.mensagem || "Você venceu o lobo.";
          } else {
            feedback = "Você recua ferido. A pedreira fica pra depois.";
          }
        }

        if (!resultado.ok && !resultado.batalha) {
          feedback = resultado.mensagem || "Não deu.";
        }

        const rEv = await dispararEventosTycoon(marca);
        if (rEv?.abortado || !fluxo.vivo(marca)) return;
      }

      if (fluxo.vivo(marca) && estadoTycoon.flags.v1Concluido) {
        sessao.roteiro = null;
        sessao.overlay = null;
        mostrarDica(
          el,
          "Fim do v1 · O mineral acordou Vale Cinza. A vingança começa amanhã."
        );
        uiToasts.mostrar({
          titulo: "Cliffhanger",
          texto: "Boato do mineral · assembleia · cartas das irmãs.",
          tom: "sucesso",
        });
      }
    } finally {
      tycoonLoopRodando = false;
      uiTycoonGuilda.abortar();
      if (fluxo.vivo(marca)) {
        limparOverlaySeVivo(marca);
      }
    }
  }

  async function retomarSessao() {
    const marca = fluxo.marcar();
    const overlay = sessao.overlay;
    const roteiro = sessao.roteiro;
    const passo = sessao.passo;

    if (roteiro === "prologo") {
      await executarPrologoNovoJogo({ passo, overlay });
      return;
    }

    if (
      obterSagaAtiva()?.tycoonMode &&
      (roteiro === "tycoon" ||
        overlay?.tipo === "tycoon-guilda" ||
        overlay?.chave === "guilda-lobo-batalha" ||
        (prologueConcluido && !estadoTycoon?.flags?.v1Concluido))
    ) {
      await iniciarHubTycoon();
      return;
    }

    if (overlay?.tipo === "dialogo") {
      await retomarDialogoSolto(overlay);
      if (!fluxo.vivo(marca)) return;
    } else if (
      overlay?.tipo === "batalha" ||
      overlay?.tipo === "batalha-area" ||
      overlay?.tipo === "escolha-batalha"
    ) {
      await retomarBatalha(overlay);
      if (!fluxo.vivo(marca)) return;
    } else if (overlay?.tipo === "acampamento") {
      await acampar();
      if (!fluxo.vivo(marca)) return;
    } else if (overlay?.tipo === "revelacao") {
      await retomarRevelacao(overlay);
      if (!fluxo.vivo(marca)) return;
    } else if (overlay?.tipo === "sono") {
      // Saves antigos com sono automático: segue o turno normal.
      prepararTurnoJogadorVisivel();
    }

    if (sessao.movimento?.caminhoRestante?.length) {
      await continuarMovimento(sessao.movimento.caminhoRestante);
      return;
    }

    if (fase === "enemies" || sessao.inimigosPendentes?.length) {
      ocupado = true;
      try {
        await faseInimigos({ pendentes: sessao.inimigosPendentes });
        if (!fluxo.vivo(marca)) return;
        await comecarTurnoJogador();
      } finally {
        if (fluxo.vivo(marca)) ocupado = false;
      }
      return;
    }

    prepararTurnoJogadorVisivel();
  }

  async function retomarDialogoSolto(overlay) {
    const linhas = resolverDialogoSalvo(overlay);
    const r = await falarCena(overlay.chave, linhas, {
      silhueta: overlay.silhueta,
    }, overlay);
    if (foiAbortado(r)) return;
    if (overlay.chave === "carta-encontro" && overlay.cartaId) {
      const carta = baralho.mao.find(
        (c) => c.cartaId === overlay.cartaId || c.id === overlay.cartaId
      );
      if (carta?.quest) {
        aceitarMissao(carta.quest);
        mostrarDica(
          el,
          `Quest · ${carta.quest.titulo}: ${carta.quest.objetivo}`
        );
      }
    }
  }

  async function retomarBatalha(overlay) {
    if (overlay.inimigoId) {
      const inimigo = inimigos.find((i) => i.id === overlay.inimigoId);
      if (!inimigo) {
        prepararTurnoJogadorVisivel();
        return;
      }
      await batalharComInimigo(inimigo, overlay);
      return;
    }
    if (overlay.espacoId && overlay.cartaId) {
      await encontrarCartaNoEspaco(overlay.espacoId, overlay);
    }
  }

  async function retomarRevelacao(overlay) {
    const marca = fluxo.marcar();
    const carta =
      (overlay.espacoId
        ? baralho
            .obterCartasNoEspaco(overlay.espacoId)
            .find(
              (c) => c.cartaId === overlay.cartaId || c.id === overlay.cartaId
            )
        : null) ||
      baralho.mao.find(
        (c) => c.cartaId === overlay.cartaId || c.id === overlay.cartaId
      ) ||
      criarInstanciaCarta(overlay.cartaId);
    if (!carta) return;
    sessao.overlay = {
      tipo: "revelacao",
      cartaId: overlay.cartaId,
      espacoId: overlay.espacoId || null,
    };
    const r = await uiCartas.revelarCompra(carta, {
      noTabuleiro: Boolean(overlay.espacoId),
    });
    limparOverlaySeVivo(marca);
    return r;
  }

  async function executarPrologoNovoJogo(retomada = null) {
    const marca = fluxo.marcar();
    sessao.roteiro = "prologo";
    const inicio = retomada?.passo ?? 0;
    const overlayInicial = retomada?.overlay || null;
    const saga = obterSagaAtiva();
    const passos = saga.criarPassosPrologo({
      falarCena,
      atualizarHudEquipe,
      mudarParaCenario,
      comecarTurnoJogador,
      mostrarDicaInicio: (texto) => mostrarDica(el, texto),
      batalharSigrid: batalharSigridTurnos,
      batalharVeda: batalharVedaTurnos,
      iniciarHubTycoon,
      tocarMusica: (faixas) => musica.tocar(faixas),
      marcarPrologoConcluido: () => {
        prologueConcluido = true;
      },
      limparEquipe,
      registrarPoderInicial: (id) => {
        poderInicialId = id || null;
      },
      obterPoderInicial: () => poderInicialId,
    });

    for (let i = inicio; i < passos.length; i += 1) {
      if (!fluxo.vivo(marca)) return;
      sessao.passo = i;
      const ov = i === inicio ? overlayInicial : null;
      await passos[i](ov);
    }
    if (fluxo.vivo(marca)) {
      sessao.roteiro = null;
      sessao.passo = 0;
    }
  }

  async function carregarSavePorId(id) {
    const save = obterSave(id);
    if (!save?.snapshot) {
      throw new Error("Esse save não existe.");
    }
    fluxo.invalidar();
    abortarSobreposicoes();
    await Promise.resolve();
    await aplicarSnapshot(save.snapshot);
    const marca = fluxo.marcar();
    ocupado = true;
    try {
      await retomarSessao();
    } finally {
      if (fluxo.vivo(marca)) ocupado = false;
    }
  }

  function salvarJogoAtual(nome) {
    gravarSave({
      nome,
      snapshot: capturarSnapshot(),
      resumo: montarResumoSave(),
    });
  }

  async function abrirMenuJogo() {
    if (!jogoPronto || menuAberto) return;
    if (el.savesEl && !el.savesEl.hidden) return;

    menuAberto = true;
    pausarTempoReal();
    try {
      const escolha = await uiSaves.mostrarMenu({
        podeSalvar: true,
        nomeSugerido: sugerirNomeSave({
          dia: turno.dia,
          periodo: turno.periodo,
          cenarioNome: cenarioAtivo.nome,
          sagaNome: obterSagaAtiva().nome,
        }),
      });

      if (escolha.acao === "salvar") {
        try {
          salvarJogoAtual(escolha.nome);
          uiToasts.mostrar({
            titulo: "Salvo",
            texto: `Jogo salvo como “${escolha.nome}”.`,
            tom: "sucesso",
          });
        } catch (erro) {
          console.error(erro);
          uiToasts.mostrar({
            titulo: "Falha ao salvar",
            texto: erro?.message || "Não deu para salvar este jogo.",
            tom: "perigo",
          });
        }
        return;
      }

      if (escolha.acao === "carregar") {
        try {
          await carregarSavePorId(escolha.id);
          uiToasts.mostrar({
            titulo: "Carregado",
            texto: `Restaurado “${obterSave(escolha.id)?.nome || "save"}”.`,
            tom: "sucesso",
          });
        } catch (erro) {
          console.error(erro);
          uiToasts.mostrar({
            titulo: "Falha ao carregar",
            texto: erro?.message || "Não deu para carregar esse save.",
            tom: "perigo",
          });
        }
      }
    } finally {
      menuAberto = false;
      retomarTempoReal();
    }
  }

  uiDialogo.definirAoAbrirMenu(() => abrirMenuJogo());

  function criarInimigosDoCenario(cenario) {
    const padrao = cenario.inimigoPadrao || { hp: 10, str: 3, visao: 2 };
    return obterIdsInimigos(cenario).map((def) => {
      const pecaInimiga = new Peca({
        id: def.id,
        tipo: "inimigo",
        rotulo: def.nome || `Enemy ${def.direcao}`,
        obterCelula: (id) => tabuleiro.obterCelula(id),
        posicaoInicial: def.espacoId,
        hp: def.hp !== undefined ? def.hp : padrao.hp,
        str: def.str !== undefined ? def.str : padrao.str,
        visao: def.visao !== undefined ? def.visao : padrao.visao,
        grupo: Boolean(def.grupo),
        encounterPacifico: Boolean(def.encounterPacifico),
        estacionario: Boolean(def.estacionario),
        membros: def.membros || null,
        triboId: def.triboId || null,
      });
      pecaInimiga.direcao = def.direcao;
      return pecaInimiga;
    });
  }

  const turno = new GerenciadorTurno({
    aoAtualizar: (estado) => {
      tabuleiro.atualizarPainelTurno({
        ...estado,
        fase: estado.periodo,
        inimigosAtivos: fase === "enemies",
      });
      if (peca && fase === "player") {
        tabuleiro.atualizarAlcancaveis(peca.posicaoId);
      }
    },
  });
  diaXpConcedido = Math.max(0, turno.dia);

  /**
   * @param {number} quantidade
   * @param {{ titulo?: string, motivo?: string }} [meta]
   */
  function concederXp(quantidade, meta = {}) {
    const ganho = Math.max(0, Math.floor(Number(quantidade) || 0));
    if (ganho <= 0) return null;

    const resultado = statusJogador.ganharXp(ganho);
    const motivo = meta.motivo ? ` · ${meta.motivo}` : "";
    uiToasts.mostrar({
      titulo: meta.titulo || "Experiência",
      texto: `+${resultado.ganho} XP${motivo} (${resultado.xp}/${resultado.xpProximo})`,
      tom: "sucesso",
    });

    if (resultado.subiu) {
      for (const nivel of resultado.niveisAlcancados) {
        uiToasts.mostrar({
          titulo: `Nível ${nivel}`,
          texto: `Você ficou mais forte · +1 PV máx · +1 FOR (${statusJogador.hp}/${statusJogador.hpMax} · FOR ${statusJogador.str})`,
          tom: "sucesso",
        });
      }
    }
    return resultado;
  }

  /** Pays 1 XP per calendar day advanced since last grant. */
  function concederXpDiarioSeAvancou() {
    const diaAtual = turno.dia;
    if (diaAtual <= 0) return;
    // Sync on first calendar day / fresh load — XP accrues from completed days.
    if (diaXpConcedido <= 0) {
      diaXpConcedido = diaAtual;
      return;
    }
    if (diaAtual <= diaXpConcedido) return;
    const dias = diaAtual - diaXpConcedido;
    diaXpConcedido = diaAtual;
    concederXp(dias * XP_POR_DIA, {
      titulo: dias > 1 ? "Dias passados" : "Novo dia",
      motivo: dias > 1 ? `${dias} dias` : `dia ${diaAtual}`,
    });
  }

  function prepararTurnoJogadorVisivel() {
    fase = "player";
    tabuleiro.atualizarPainelTurno({
      ...turno.estado(),
      fase: turno.periodo,
      inimigosAtivos: false,
    });
    tabuleiro.atualizarAlcancaveis(peca.posicaoId);
    tabuleiro.selecionar(peca.posicaoId);
    peca.destacar(true);
    atualizarBotoesViagem();
  }

  function podeViajarAgora() {
    return (
      fase === "player" &&
      !ocupado &&
      !peca?.estaMovendo &&
      !motorAreaAtivo &&
      !overlayBloqueante() &&
      !statusJogador.derrotado &&
      Boolean(peca?.posicaoId)
    );
  }

  function atualizarSaidasZona() {
    const botoes = el.hud.saidasZona || [];
    if (!botoes.length) return;

    const vizinhos = cenarioAtivo?.vizinhos || {};
    const podeViajar = podeViajarAgora();
    const exitsAtivos = podeViajar
      ? obterExitsDisponiveis(cenarioAtivo, peca.posicaoId, obterCenario)
      : [];
    const ativosPorDir = new Map(
      exitsAtivos.map((exit) => [exit.direcao, exit])
    );

    for (const botao of botoes) {
      const direcao = botao.dataset.saidaZona;
      if (!DIRECOES_VIAGEM.includes(direcao)) {
        botao.hidden = true;
        botao.classList.remove("esta-disponivel", "esta-ativa");
        botao.disabled = true;
        continue;
      }

      const cenarioId = vizinhos[direcao];
      if (!cenarioId || cenarioId === cenarioAtivo?.id) {
        botao.hidden = true;
        botao.classList.remove("esta-disponivel", "esta-ativa");
        botao.disabled = true;
        botao.removeAttribute("title");
        continue;
      }

      const destino = obterCenario(cenarioId);
      const nome = destino?.nome || cenarioId;
      const rotulo = ROTULO_DIRECAO[direcao] || direcao;
      const exitAtivo = ativosPorDir.get(direcao);

      botao.hidden = false;
      botao.disabled = false;
      botao.classList.add("esta-disponivel");
      botao.classList.toggle("esta-ativa", Boolean(exitAtivo));
      botao.setAttribute(
        "aria-label",
        exitAtivo
          ? `Viajar para ${nome} (${rotulo})`
          : `Saída ${rotulo} · ${nome} — aproxime-se da borda`
      );
      botao.title = exitAtivo
        ? `Borda ${String(rotulo).toLowerCase()} → ${nome}`
        : `${rotulo} · ${nome} — vá até a borda para viajar`;
    }
  }

  function atualizarBotoesViagem() {
    atualizarSaidasZona();
  }

  async function pedirConfirmacaoViagem(exit) {
    const marca = fluxo.marcar();
    ocupado = true;
    atualizarBotoesViagem();
    sessao.overlay = { tipo: "confirmacao-viagem", direcao: exit.direcao };
    try {
      const resposta = await uiConfirmacaoViagem.pedir({
        nome: exit.nome,
        rotuloDirecao: exit.rotuloDirecao,
      });
      limparOverlaySeVivo(marca);
      if (!fluxo.vivo(marca) || foiAbortado(resposta) || resposta !== true) {
        return false;
      }
      return true;
    } finally {
      if (fluxo.vivo(marca)) ocupado = false;
      atualizarBotoesViagem();
    }
  }

  async function viajarParaDirecao(direcao) {
    const vizinhoId = cenarioAtivo?.vizinhos?.[direcao];
    if (!vizinhoId) return;

    if (!podeViajarAgora()) {
      uiToasts.mostrar({
        titulo: "Viagem",
        texto: "Espere o turno de movimento para cruzar a zona.",
        tom: "neutro",
      });
      return;
    }

    const exits = obterExitsDisponiveis(
      cenarioAtivo,
      peca.posicaoId,
      obterCenario
    );
    const exit = exits.find((item) => item.direcao === direcao);
    if (!exit) {
      const destino = obterCenario(vizinhoId);
      const rotulo = ROTULO_DIRECAO[direcao] || direcao;
      uiToasts.mostrar({
        titulo: "Viagem",
        texto: `Vá até a borda ${String(rotulo).toLowerCase()} para seguir a ${destino?.nome || "zona vizinha"}.`,
        tom: "neutro",
      });
      return;
    }

    const confirmou = await pedirConfirmacaoViagem(exit);
    if (!confirmou || !podeViajarAgora()) return;

    const destino = obterCenario(exit.cenarioId);
    const entrada = idEntradaAoViajar(destino, direcao);
    if (!entrada) return;

    const marca = fluxo.marcar();
    ocupado = true;
    atualizarBotoesViagem();
    try {
      if (turno.movimentoRestante > 0) {
        turno.gastar(1);
      }

      await mudarParaCenario(exit.cenarioId, { posicaoJogador: entrada });
      if (!fluxo.vivo(marca)) return;

      prepararTurnoJogadorVisivel();
      mostrarDica(el, `Viagem · ${destino.nome}`);

      await tentarDropNoTile(entrada);
      if (!fluxo.vivo(marca)) return;

      const encontro = await encontrarCartaNoEspaco(entrada);
      if (!fluxo.vivo(marca) || encontro?.abortado) return;
      if (statusJogador.derrotado) {
        tabuleiro.atualizarAlcancaveis(null);
        if (el.hud.faseTurno) el.hud.faseTurno.textContent = "Down";
        return;
      }

      ocupado = false;
      if (turno.esgotado) {
        await encerrarTurnoJogador();
      } else {
        atualizarBotoesViagem();
      }
    } finally {
      if (fluxo.vivo(marca)) ocupado = false;
      atualizarBotoesViagem();
    }
  }

  async function acampar() {
    if (ocupado || peca?.estaMovendo || fase !== "player") return;
    if (statusJogador.derrotado) return;

    const comidas = baralho.mao.filter(ehCartaComida);
    if (!comidas.length) {
      uiToasts.mostrar({
        titulo: "Acampar",
        texto: "Você precisa de comida na mão (Gazelles ou Wild Boar) para acampar.",
        tom: "neutro",
      });
      mostrarDica(el, "Acampar · sem comida na mão");
      return;
    }

    const marca = fluxo.marcar();
    ocupado = true;
    try {
      sessao.overlay = { tipo: "acampamento" };
      const escolha = await uiAcampamento.pedir(comidas);
      limparOverlaySeVivo(marca);
      if (!fluxo.vivo(marca) || foiAbortado(escolha)) return;

      const comida = baralho.descartarDaMao(escolha.id || escolha.cartaId);
      if (!comida) {
        uiToasts.mostrar({
          titulo: "Acampar",
          texto: "Não foi possível usar essa comida.",
          tom: "neutro",
        });
        return;
      }

      statusJogador.restaurarCompleto();
      uiToasts.mostrar({
        titulo: "Acampamento",
        texto: `Você cozinha ${comida.nome} e recupera toda a vida (${statusJogador.hp}/${statusJogador.hpMax}).`,
        tom: "sucesso",
      });
      mostrarDica(el, `Acampamento · ${comida.nome}`);
    } finally {
      if (fluxo.vivo(marca)) ocupado = false;
    }
  }

  /** Cartas que ficam no tile são marcadas por casa + id de catálogo. */
  function chaveCartaAtivada(idEspaco, carta) {
    return `${idEspaco}:${carta?.cartaId || carta?.id || ""}`;
  }

  function marcarCartaAtivada(idEspaco, carta) {
    cartasAmarelasAtivadas.add(chaveCartaAtivada(idEspaco, carta));
  }

  function cartaJaAtivada(idEspaco, carta) {
    // Saves antigos guardavam apenas o id da casa.
    return (
      cartasAmarelasAtivadas.has(chaveCartaAtivada(idEspaco, carta)) ||
      cartasAmarelasAtivadas.has(idEspaco)
    );
  }

  /**
   * Resolve a casa inteira como um encontro só: primeiro as hostis, depois o resto.
   */
  async function encontrarCartaNoEspaco(
    idEspaco,
    overlaySalvo = null,
    opcoes = {}
  ) {
    const marca = fluxo.marcar();
    let cartas = baralho.obterCartasNoEspaco(idEspaco);
    if (opcoes?.cartaId) {
      cartas = cartas.filter(
        (c) => c.id === opcoes.cartaId || c.cartaId === opcoes.cartaId
      );
    }
    if (!cartas.length) return { interrompido: false };

    const hostis = cartas.filter((c) => ehCartaDeBatalha(c));
    const pacificas = cartas.filter((c) => !ehCartaDeBatalha(c));

    if (hostis.length) {
      const r = await resolverHostisNaCasa(idEspaco, hostis, overlaySalvo);
      if (!fluxo.vivo(marca) || r?.abortado) {
        return { interrompido: false, abortado: true };
      }
      if (r?.interrompido) return r;
      // O overlay salvo já foi consumido pela batalha retomada.
      overlaySalvo = null;
    }

    for (const carta of pacificas) {
      const r = await resolverCartaPacifica(
        idEspaco,
        carta,
        overlaySalvo,
        opcoes
      );
      overlaySalvo = null;
      if (!fluxo.vivo(marca) || r?.abortado) {
        return { interrompido: false, abortado: true };
      }
      if (r?.interrompido) return r;
    }

    return { interrompido: false };
  }

  /** Cartas de diálogo, presença, local e itens — sem batalha. */
  async function resolverCartaPacifica(
    idEspaco,
    carta,
    overlaySalvo = null,
    opcoes = {}
  ) {
    const marca = fluxo.marcar();
    const manterNoTile = deveManterCartaNoTile(carta);
    const forcarInteracao = Boolean(opcoes?.forcarInteracao);
    if (manterNoTile && cartaJaAtivada(idEspaco, carta) && !forcarInteracao) {
      return { interrompido: false };
    }

    if (carta.tipo === "encontro") {
      if (!manterNoTile) {
        baralho.coletarDoEspaco(idEspaco, carta.id);
        tabuleiro.limparCartaDoEspaco(idEspaco);
      } else {
        marcarCartaAtivada(idEspaco, carta);
      }
      const dialogo =
        obterDialogoCartaEncontro(carta.cartaId) ||
        (carta.personagemId
          ? [
              {
                personagemId: carta.personagemId,
                elenco: [carta.personagemId],
                texto: carta.descricao || `${carta.nome} greets you.`,
              },
            ]
          : null);
      if (dialogo) {
        const r = await falarCena(
          "carta-encontro",
          dialogo,
          {},
          overlaySalvo?.tipo === "dialogo"
            ? { ...overlaySalvo, cartaId: carta.cartaId, chave: "carta-encontro" }
            : { cartaId: carta.cartaId, chave: "carta-encontro" }
        );
        if (!fluxo.vivo(marca) || foiAbortado(r)) {
          return { interrompido: false, abortado: true };
        }
      }
      if (carta.quest) {
        aceitarMissao(carta.quest);
        mostrarDica(
          el,
          `Quest · ${carta.quest.titulo}: ${carta.quest.objetivo}`
        );
      }
      return { interrompido: false };
    }

    if (!manterNoTile) {
      baralho.coletarDoEspaco(idEspaco, carta.id);
      tabuleiro.limparCartaDoEspaco(idEspaco);
      sessao.overlay = { tipo: "revelacao", cartaId: carta.cartaId || carta.id };
      try {
        const r = await uiCartas.revelarCompra(carta);
        if (foiAbortado(r)) return { interrompido: false, abortado: true };
      } catch (erro) {
        console.error(erro);
        uiCartas.fecharRevelacao();
      } finally {
        limparOverlaySeVivo(marca);
      }
    } else {
      marcarCartaAtivada(idEspaco, carta);
      sessao.overlay = {
        tipo: "revelacao",
        cartaId: carta.cartaId || carta.id,
        espacoId: idEspaco,
      };
      try {
        const r = await uiCartas.revelarCompra(carta, { noTabuleiro: true });
        if (foiAbortado(r)) return { interrompido: false, abortado: true };
      } catch (erro) {
        console.error(erro);
        uiCartas.fecharRevelacao();
      } finally {
        limparOverlaySeVivo(marca);
      }
    }
    return { interrompido: false };
  }

  /**
   * Todas as cartas hostis da casa num encontro só.
   * Por turnos elas vêm uma de cada vez, com o HP do jogador seguindo entre as lutas;
   * na área todas entram juntas.
   */
  async function resolverHostisNaCasa(idEspaco, hostis, overlaySalvo = null) {
    const marca = fluxo.marcar();
    const primeira = hostis[0];

    sessao.overlay = {
      tipo: "escolha-batalha",
      cartaId: primeira.cartaId || primeira.id,
      espacoId: idEspaco,
    };

    let modo = null;
    let indiceInicial = 0;
    if (overlaySalvo?.tipo === "batalha") {
      modo = "turno";
      indiceInicial = Math.min(
        hostis.length - 1,
        Math.max(0, Number(overlaySalvo.indiceCarta) || 0)
      );
    } else if (overlaySalvo?.tipo === "batalha-area") {
      modo = "area";
    } else {
      const escolha = await uiEscolhaBatalha.pedir({
        carta: primeira,
        espacoId: idEspaco,
        total: hostis.length,
      });
      limparOverlaySeVivo(marca);
      if (!fluxo.vivo(marca) || foiAbortado(escolha)) {
        return { abortado: true };
      }
      modo = escolha.modo;
    }

    if (modo === "area") {
      const resultado = await batalharNaArea(idEspaco, hostis, overlaySalvo);
      if (!fluxo.vivo(marca) || foiAbortado(resultado)) {
        return { abortado: true };
      }
      if (resultado?.fuga) return { interrompido: false };
      if (!resultado?.vitoria) return { interrompido: statusJogador.derrotado };

      for (const carta of hostis) {
        await aplicarRecompensaVitoriaCarta(
          carta,
          idEspaco,
          deveManterCartaNoTile(carta)
        );
        if (!fluxo.vivo(marca)) return { abortado: true };
      }
      return { interrompido: false };
    }

    for (let i = indiceInicial; i < hostis.length; i += 1) {
      const carta = hostis[i];
      const restantes = hostis.length - i;
      sessao.overlay = {
        tipo: "batalha",
        cartaId: carta.cartaId || carta.id,
        espacoId: idEspaco,
        indiceCarta: i,
      };

      const resultado = await uiBatalha.iniciar({
        oponente: carta,
        statusJogador,
        mensagemInicio:
          restantes > 1
            ? `A wild ${carta.nome} blocks your path! ${restantes} foes on this tile.`
            : `A wild ${carta.nome} blocks your path!`,
        rotuloVitoria: "Claim card",
        mensagemDerrota: `Defeat. The ${carta.nome} remains on the tile.`,
        estadoSalvo:
          i === indiceInicial && overlaySalvo?.tipo === "batalha"
            ? overlaySalvo
            : null,
      });
      limparOverlaySeVivo(marca);
      if (!fluxo.vivo(marca) || foiAbortado(resultado)) {
        return { abortado: true };
      }
      if (!resultado.vitoria) {
        return { interrompido: statusJogador.derrotado };
      }

      await aplicarRecompensaVitoriaCarta(
        carta,
        idEspaco,
        deveManterCartaNoTile(carta)
      );
      if (!fluxo.vivo(marca)) return { abortado: true };
    }

    return { interrompido: false };
  }

  async function aplicarRecompensaVitoriaCarta(carta, idEspaco, manterNoTile) {
    concederXp(xpPorDerrotarOponente(carta), {
      titulo: "Vitória",
      motivo: carta.nome,
    });
    if (!manterNoTile) {
      baralho.coletarDoEspaco(idEspaco, carta.id);
      tabuleiro.limparCartaDoEspaco(idEspaco);
      sincronizarDrops(true);
      try {
        await uiCartas.revelarCompra(carta);
      } catch (erro) {
        console.error(erro);
        uiCartas.fecharRevelacao();
      }
    } else {
      marcarCartaAtivada(idEspaco, carta);
    }
    return { interrompido: false };
  }

  /**
   * Zelda-like real-time fight inside the exploration area.
   */
  async function batalharNaArea(idEspaco, hostis, overlaySalvo = null) {
    if (motorAreaAtivo) return { abortado: true };

    const lista = Array.isArray(hostis) ? hostis : [hostis];
    if (!lista.length) return { vitoria: true };

    const espacoEl = tabuleiro.obterCelula(idEspaco);
    if (!espacoEl) return { vitoria: false };

    const cartaId = lista[0].cartaId || lista[0].id;
    const hpSalvos =
      overlaySalvo?.tipo === "batalha-area" &&
      Array.isArray(overlaySalvo.hpCriaturas)
        ? overlaySalvo.hpCriaturas
        : null;
    const hpAtual = (carta, indice) => {
      const salvo = hpSalvos?.[indice];
      return salvo != null ? Number(salvo) : carta.hp;
    };

    const cartasNoTile = lista.map((carta, indice) => ({
      cartaId: carta.cartaId || carta.id,
      nome: carta.nome,
      arte: carta.arte,
      tipo: carta.tipo || null,
      cenaId: carta.cenaId || null,
      cor: carta.cor || null,
      hostil: true,
      str: carta.str,
      hp: hpAtual(carta, indice),
      hpMax: carta.hp,
    }));

    sessao.overlay = {
      tipo: "batalha-area",
      cartaId,
      espacoId: idEspaco,
      hpCriaturas: cartasNoTile.map((c) => c.hp),
      hpCriatura: cartasNoTile[0].hp,
      hpCriaturaMax: cartasNoTile[0].hpMax,
    };

    const canvasEl = document.getElementById("area-canvas");
    const overlayEl = document.getElementById("area-overlay");
    const transicao = new GerenciadorTransicao(el.viewport, overlayEl);

    document.documentElement.classList.add("esta-em-area");
    overlayEl.removeAttribute("aria-hidden");
    overlayEl.hidden = false;

    await transicao.entrar(espacoEl);

    const resultado = await new Promise((resolver) => {
      let saida = { fuga: true, vitoria: false };
      motorAreaAtivo = new MotorArea(canvasEl);
      motorAreaAtivo.aoVitoriaCombate = () => {
        saida = { vitoria: true };
      };
      motorAreaAtivo.aoDerrotaCombate = () => {
        saida = { vitoria: false, derrota: true };
      };
      motorAreaAtivo.aoFugaCombate = () => {
        saida = { fuga: true, vitoria: false };
      };
      motorAreaAtivo.aoSair = () => resolver(saida);

      const horaMap = { Night: 0.1, Dawn: 0.25, Day: 0.5, Dusk: 0.75 };
      motorAreaAtivo.horaAtual = horaMap[turno.periodo] ?? 0.5;
      motorAreaAtivo.entrar(idEspaco, cartasNoTile, cenarioAtivo.bioma || "savana", {
        combate: true,
        statusJogador,
        strJogador: statusJogador.str,
        espacoId: idEspaco,
        cartaId,
        hpCriaturas: cartasNoTile.map((c) => c.hp),
      });
    });

    motorAreaAtivo.destruir();
    motorAreaAtivo = null;
    sessao.overlay = null;

    await transicao.sair();
    document.documentElement.classList.remove("esta-em-area");
    overlayEl.setAttribute("aria-hidden", "true");
    overlayEl.hidden = true;

    return resultado;
  }

  function deveManterCartaNoTile(carta) {
    if (!carta) return false;
    const idBase = String(carta.cartaId || carta.id || "");
    if (carta.permaneceNoTile) return true;
    if (carta.tipo === "local" || carta.tipo === "presence") return true;
    if (idBase.includes("village")) return true;
    return false;
  }

  async function batalharInimigoComCarta(inimigo, idEspaco) {
    const cartas = baralho.obterCartasNoEspaco(idEspaco);
    const carta = cartas.find((c) => ehCartaDeBatalha(c));
    if (!carta) return true;

    const resultado = resolverBatalhaAutomatica({
      nomeAtacante: inimigo.rotulo,
      strAtacante: inimigo.str,
      hpAtacante: inimigo.hp,
      nomeDefensor: carta.nome,
      strDefensor: carta.str,
      hpDefensor: carta.hp,
    });

    if (resultado.vitoriaAtacante) {
      baralho.descartarDoEspaco(idEspaco, carta.id);
      tabuleiro.limparCartaDoEspaco(idEspaco);
      sincronizarDrops(true);
      inimigo.aplicarDanoBatalha(resultado.hpAtacanteFinal);
      uiToasts.mostrar({
        titulo: "Card cleared",
        texto: `${inimigo.rotulo} defeats ${carta.nome} (${resultado.hpAtacanteFinal}/${inimigo.hpMax} HP).`,
        tom: "sucesso",
      });
      return true;
    }

    inimigo.aplicarDanoBatalha(resultado.hpAtacanteFinal);
    uiToasts.mostrar({
      titulo: "Hunt stalled",
      texto: `${carta.nome} drives ${inimigo.rotulo} back (${resultado.hpAtacanteFinal}/${inimigo.hpMax} HP).`,
      tom: "perigo",
    });
    if (inimigo.derrotado) {
      inimigo.removerDoTabuleiro();
      inimigos = inimigos.filter((i) => i.id !== inimigo.id);
      uiCartaGrupo.ocultar();
      atualizarRadiosVisao();
      uiToasts.mostrar({
        titulo: "Hunter fallen",
        texto: `${carta.nome} takes down ${inimigo.rotulo}.`,
        tom: "perigo",
      });
    }
    return false;
  }

  async function mudarParaCenario(cenarioId, { posicaoJogador } = {}) {
    const destino = obterCenario(cenarioId);
    el.viewport.classList.add("esta-carregando");

    for (const inimigo of inimigos) {
      inimigo.desanexar();
    }
    inimigos = [];
    peca?.desanexar();

    cenarioAtivo = destino;
    posicaoCentro = obterIdInicioJogador(destino);
    const entrada = posicaoJogador || posicaoCentro;

    aplicarCenarioNaPagina(el, destino, musica);
    tabuleiro.remountar(destino);

    peca.reatarObterCelula((id) => tabuleiro.obterCelula(id));
    peca.teleportarPara(entrada);

    inimigos = criarInimigosDoCenario(destino);
    inimigos.forEach((inimigo) => {
      inimigo.montar();
      ligarHoverCartaGrupo(inimigo);
    });
    uiCartaGrupo.ocultar();
    cartasAmarelasAtivadas.clear();

    baralho.limparTabuleiro();
    const excluir = [entrada, ...inimigos.map((i) => i.posicaoId)];
    baralho.espalharNosEspacos(tabuleiro.obterIdsEspacos(), {
      excluirIds: excluir,
      composicao: destino.baralho || [],
      cartasFixas: destino.cartasFixas || [],
    });
    tabuleiro.marcarCartasNosEspacos(baralho.idsComCarta());
    sincronizarDrops(true);

    try {
      await aguardarImagem(el.fundo);
    } catch (erro) {
      console.error(erro);
    } finally {
      el.viewport.classList.remove("esta-carregando");
    }

    camera.reiniciar();
    atualizarRadiosVisao();
  }

  function atualizarRadiosVisao() {
    tabuleiro.atualizarRadiosVisao(
      inimigos
        .filter((i) => !i.derrotado)
        .map((i) => ({
          posicaoId: i.posicaoId,
          visao: i.visao ?? 2,
          alerta: i.memoria?.vendoJogador === true,
        }))
    );
  }

  async function sincronizarVisaoTodosInimigos() {
    if (!peca) {
      atualizarRadiosVisao();
      return;
    }
    for (const inimigo of inimigos) {
      if (inimigo.derrotado) continue;
      await sincronizarVisaoInimigo(inimigo, peca.posicaoId);
    }
    atualizarRadiosVisao();
  }

  async function verificarVisaoGruposAposMovimentoJogador() {
    await sincronizarVisaoTodosInimigos();
  }

  async function batalharComInimigo(inimigo, overlaySalvo = null) {
    const marca = fluxo.marcar();
    sessao.overlay = {
      tipo: "batalha",
      inimigoId: inimigo.id,
    };
    const resultado = await uiBatalha.iniciar({
      oponente: inimigo.comoOponente(),
      statusJogador,
      mensagemInicio: `${inimigo.rotulo} caught up to you!`,
      rotuloVitoria: "Enemy down",
      rotuloDerrota: "Continue",
      mensagemDerrota: `${inimigo.rotulo} overwhelms you.`,
      estadoSalvo: overlaySalvo?.tipo === "batalha" ? overlaySalvo : null,
    });
    limparOverlaySeVivo(marca);
    if (!fluxo.vivo(marca) || foiAbortado(resultado)) return false;
    if (resultado.hpOponenteRestante != null) {
      inimigo.aplicarDanoBatalha(resultado.hpOponenteRestante);
    }

    if (resultado.vitoria) {
      concederXp(
        xpPorDerrotarOponente({
          str: inimigo.str,
          hp: inimigo.hpMax ?? inimigo.hp,
          hpMax: inimigo.hpMax ?? inimigo.hp,
        }),
        {
          titulo: "Vitória",
          motivo: inimigo.rotulo,
        }
      );
      inimigo.removerDoTabuleiro();
      inimigos = inimigos.filter((i) => i.id !== inimigo.id);
      uiCartaGrupo.ocultar();
      atualizarRadiosVisao();
      return true;
    }

    return !statusJogador.derrotado;
  }

  async function faseInimigos({ pendentes = null } = {}) {
    const marca = fluxo.marcar();
    fase = "enemies";
    sessao.inimigosPendentes =
      pendentes || inimigos.filter((i) => !i.derrotado).map((i) => i.id);
    tabuleiro.atualizarPainelTurno({
      ...turno.estado(),
      movimentoTotal: "—",
      movimentoRestante: "—",
      fase: turno.periodo,
      inimigosAtivos: true,
    });
    tabuleiro.atualizarAlcancaveis(null);

    const sortearPontoBusca = criarSorteadorPontosBusca({
      colunas: cenarioAtivo.colunas,
      linhas: cenarioAtivo.linhas,
      existeId: (id) => tabuleiro.existeEspaco(id),
    });

    await executarFaseInimigos({
      inimigos: inimigos.filter((i) => !i.encounterPacifico),
      obterAlvoId: () => peca.posicaoId,
      obterPontoCentral: () => posicaoCentro,
      sortearPontoBusca,
      podeEntrar: (id, inimigoId) => {
        if (!tabuleiro.existeEspaco(id)) return false;
        if (id === peca.posicaoId) return false;
        const bloqueados = tilesOcupadosPorPecas(inimigoId);
        return !bloqueados.has(id);
      },
      idsPendentes: sessao.inimigosPendentes,
      deveAbortar: () => !fluxo.vivo(marca),
      aoIniciarTurnoInimigo: (id) => {
        const ids = inimigos.filter((i) => !i.derrotado).map((i) => i.id);
        const idx = ids.indexOf(id);
        sessao.inimigosPendentes = idx >= 0 ? ids.slice(idx) : ids;
      },
      aoAtualizarStatus: ({ direcao, dado, modo }) => {
        const rotuloModo =
          modo === "hunt"
            ? "hunt"
            : modo === "investigate"
              ? "track"
              : "search";
        if (el.hud.faseTurno) {
          el.hud.faseTurno.textContent = `${turno.periodo} · ${direcao} (${rotuloModo})`;
        }
        if (el.hud.dadoValor) {
          el.hud.dadoValor.textContent = String(dado);
        }
      },
      aoEngajar: async (inimigo) => {
        if (inimigo.encounterPacifico) return true;
        return batalharComInimigo(inimigo);
      },
      aoEncontrarCarta: async (inimigo, idEspaco) =>
        batalharInimigoComCarta(inimigo, idEspaco),
      aoAtualizarMapa: atualizarRadiosVisao,
    });
    if (fluxo.vivo(marca)) sessao.inimigosPendentes = null;
  }

  async function comecarTurnoJogador(retomada = null) {
    const estado = turno.iniciarTurno();
    concederXpDiarioSeAvancou();

    prepararTurnoJogadorVisivel();
    if (!(estado.dia === 1 && turno.periodo === "Day")) {
      mostrarDica(el, `Dia ${estado.dia} · ${turno.periodo}`);
    }
  }

  async function encerrarTurnoJogador() {
    if (ocupado || peca?.estaMovendo) return;
    const marca = fluxo.marcar();
    ocupado = true;
    try {
      await faseInimigos();
      if (!fluxo.vivo(marca)) return;
      await comecarTurnoJogador();
    } finally {
      if (fluxo.vivo(marca)) ocupado = false;
    }
  }

  async function explorarTileAtual() {
    if (ocupado || !peca || motorAreaAtivo) return;
    const idTile = peca.posicaoId;
    if (!idTile) return;

    const espacoEl = tabuleiro.obterCelula(idTile);
    if (!espacoEl) return;

    const cartasNoTile = baralho.obterCartasNoEspaco(idTile).map((carta) => ({
      cartaId: carta.id,
      nome: carta.nome,
      arte: carta.arte,
      tipo: carta.tipo || null,
      cenaId: carta.cenaId || null,
      cor: carta.cor || null,
    }));

    const canvasEl = document.getElementById("area-canvas");
    const overlayEl = document.getElementById("area-overlay");
    const transicao = new GerenciadorTransicao(el.viewport, overlayEl);

    ocupado = true;
    document.documentElement.classList.add("esta-em-area");
    overlayEl.removeAttribute("aria-hidden");

    await transicao.entrar(espacoEl);

    await new Promise((resolver) => {
      motorAreaAtivo = new MotorArea(canvasEl);

      motorAreaAtivo.aoSair = resolver;

      motorAreaAtivo.aoInteragir = async (cartaId) => {
        const carta = baralho
          .obterCartasNoEspaco(idTile)
          .find((c) => c.id === cartaId);
        if (carta) {
          await encontrarCartaNoEspaco(idTile, null, {
            forcarInteracao: true,
            cartaId: carta.id,
          });
        }
      };

      const horaMap = { Night: 0.1, Dawn: 0.25, Day: 0.5, Dusk: 0.75 };
      motorAreaAtivo.horaAtual = horaMap[turno.periodo] ?? 0.5;
      motorAreaAtivo.entrar(idTile, cartasNoTile, cenarioAtivo.bioma || "savana");
    });

    motorAreaAtivo.destruir();
    motorAreaAtivo = null;

    await transicao.sair();
    document.documentElement.classList.remove("esta-em-area");
    overlayEl.setAttribute("aria-hidden", "true");
    ocupado = false;
  }

  async function continuarMovimento(caminho) {
    const marca = fluxo.marcar();
    const resto = [...caminho];
    ocupado = true;
    sessao.movimento = { caminhoRestante: resto };
    try {
      while (resto.length) {
        if (!fluxo.vivo(marca)) return;
        const passoId = resto[0];
        const ok = await peca.moverPara(passoId);
        if (!ok) break;
        resto.shift();
        const destinoFinal = resto.length === 0;
        sessao.movimento = { caminhoRestante: [...resto] };

        turno.gastar(1);
        tabuleiro.atualizarAlcancaveis(peca.posicaoId);
        tabuleiro.selecionar(passoId);
        peca.destacar(true);
        atualizarBotoesViagem();

        if (destinoFinal) {
          await tentarDropNoTile(passoId);
          if (!fluxo.vivo(marca)) return;
        }

        const encontro = await encontrarCartaNoEspaco(passoId);
        if (!fluxo.vivo(marca) || encontro?.abortado) return;
        if (statusJogador.derrotado) break;

        await verificarVisaoGruposAposMovimentoJogador();
        if (!fluxo.vivo(marca)) return;
      }

      sessao.movimento = null;

      if (statusJogador.derrotado) {
        tabuleiro.atualizarAlcancaveis(null);
        if (el.hud.faseTurno) el.hud.faseTurno.textContent = "Down";
        return;
      }

      if (turno.esgotado) {
        const exitsNoTile = obterExitsDisponiveis(
          cenarioAtivo,
          peca.posicaoId,
          obterCenario
        );
        if (exitsNoTile.length) {
          atualizarBotoesViagem();
        } else {
          await faseInimigos();
          if (!fluxo.vivo(marca)) return;
          await comecarTurnoJogador();
        }
      }
    } finally {
      if (fluxo.vivo(marca)) {
        ocupado = false;
        if (!sessao.overlay) sessao.movimento = null;
      }
      atualizarBotoesViagem();
    }
  }

  const tabuleiro = new Tabuleiro({
    grade: el.grade,
    hud: el.hud,
    cenario: cenarioAtivo,
    obterPosicaoPeca: () => peca?.posicaoId,
    obterCartasNoEspaco: (id) => baralho.obterCartasNoEspaco(id),
    obterEspacoLivre: (id) => baralho.espacoLivre(id),
    obterChancesDrop: (id) => cacheDrops.obter(id),
    obterMovimentoRestante: () =>
      fase === "player" ? turno.movimentoRestante : 0,
    obterTilesBloqueados: () => {
      const set = new Set();
      for (const inimigo of inimigos) set.add(inimigo.posicaoId);
      return set;
    },
    aoEncerrarTurno: () => {
      encerrarTurnoJogador();
    },
    aoAcampar: () => {
      acampar();
    },
    aoSelecionar: (espaco) => {
      el.dica.classList.add("esta-oculta");
      const emCasa = espaco.id === peca?.posicaoId;
      peca?.destacar(emCasa);
      if (el.hud.botaoExplorar) {
        el.hud.botaoExplorar.hidden = !emCasa;
      }
      atualizarBotoesViagem();
    },
    aoMoverPedido: async (idDestino) => {
      if (!peca || peca.estaMovendo || ocupado) return;
      if (fase !== "player" || turno.esgotado) return;
      if (!tabuleiro.estaAlcancavel(idDestino)) return;

      const caminho = obterCaminho(
        peca.posicaoId,
        idDestino,
        turno.movimentoRestante,
        (id) => {
          if (!tabuleiro.existeEspaco(id)) return false;
          if (id === peca.posicaoId) return true;
          return !tilesOcupadosPorPecas(peca.id).has(id);
        }
      );
      if (!caminho.length) return;
      await continuarMovimento(caminho);
    },
  });

  tabuleiro.montar();
  ligarHoverCartasNoTabuleiro();

  peca = new PecaJogador({
    obterCelula: (id) => tabuleiro.obterCelula(id),
    posicaoInicial: posicaoCentro,
  });
  peca.montar();

  inimigos = criarInimigosDoCenario(cenarioAtivo);
  inimigos.forEach((inimigo) => {
    inimigo.montar();
    ligarHoverCartaGrupo(inimigo);
  });
  await sincronizarVisaoTodosInimigos();

  const excluirSpread = [
    posicaoCentro,
    ...inimigos.map((i) => i.posicaoId),
  ];

  baralho.espalharNosEspacos(tabuleiro.obterIdsEspacos(), {
    excluirIds: excluirSpread,
    composicao: cenarioAtivo.baralho,
    cartasFixas: cenarioAtivo.cartasFixas,
  });
  tabuleiro.marcarCartasNosEspacos(baralho.idsComCarta());
  sincronizarDrops(true);

  el.hud.botaoExplorar?.addEventListener("click", () => explorarTileAtual());
  for (const botao of el.hud.saidasZona || []) {
    botao.addEventListener("click", (evento) => {
      evento.preventDefault();
      evento.stopPropagation();
      const direcao = botao.dataset.saidaZona;
      if (!direcao || botao.hidden) return;
      viajarParaDirecao(direcao);
    });
  }
  el.botoes.zoomIn.addEventListener("click", () => camera.ampliar());
  el.botoes.zoomOut.addEventListener("click", () => camera.reduzir());
  el.botoes.reset.addEventListener("click", () => camera.reiniciar());
  el.botoes.musicaMudo?.addEventListener("click", () => musica.alternarMudo());
  el.botoes.musicaMenos?.addEventListener("click", () => musica.reduzir());
  el.botoes.musicaMais?.addEventListener("click", () => musica.aumentar());
  el.dialogoEl
    ?.querySelector("[data-dialogo-audio]")
    ?.addEventListener("click", (evento) => {
      evento.stopPropagation();
      musica.alternarMudo();
    });
  el.botoes.menu?.addEventListener("click", () => abrirMenuJogo());
  el.botoes.log?.addEventListener("click", () => uiLogDialogo.alternar());
  window.addEventListener("keydown", (evento) => {
    if (!jogoPronto) return;
    if (evento.key === "h" || evento.key === "H") {
      if (el.savesEl && !el.savesEl.hidden) return;
      if (uiLogDialogo.estaAberto) {
        evento.preventDefault();
        uiLogDialogo.fechar();
        return;
      }
      if (!uiDialogo.estaAtiva && document.activeElement?.tagName === "INPUT") {
        return;
      }
      evento.preventDefault();
      uiLogDialogo.abrir();
      return;
    }
    if (evento.key !== "F10" && evento.key !== "Escape") return;
    if (uiLogDialogo.estaAberto) {
      evento.preventDefault();
      uiLogDialogo.fechar();
      return;
    }
    if (!el.savesEl?.hidden) return;
    // Esc na área / modal de viagem fica com o fluxo ativo
    if (motorAreaAtivo && evento.key === "Escape") return;
    if (uiConfirmacaoViagem.estaAtiva && evento.key === "Escape") return;
    evento.preventDefault();
    abrirMenuJogo();
  });

  try {
    await aguardarImagem(el.fundo);
  } catch (erro) {
    console.error(erro);
  } finally {
    el.viewport.classList.remove("esta-carregando");
  }

  async function comecarNovoJogo(sagaId = ID_SAGA_PADRAO) {
    const saga = definirSagaAtiva(sagaId);
    prologueConcluido = false;
    poderInicialId = null;
    estadoTycoon = criarEstadoTycoonInicial();
    tycoonLoopRodando = false;
    cartasAmarelasAtivadas.clear();
    limparLogDialogo();
    if (cenarioAtivo.id !== saga.cenarioInicialId) {
      await mudarParaCenario(saga.cenarioInicialId);
    }
    mostrarDica(el, saga.dicaInicio);
    await executarPrologoNovoJogo();
  }

  const inicio = await uiSaves.mostrarInicio();
  if (el.botoes.menu) el.botoes.menu.hidden = false;
  if (el.botoes.log) el.botoes.log.hidden = false;
  jogoPronto = true;

  if (inicio.acao === "carregar") {
    try {
      await carregarSavePorId(inicio.id);
      uiToasts.mostrar({
        titulo: "Carregado",
        texto: `Restaurado “${obterSave(inicio.id)?.nome || "save"}”.`,
        tom: "sucesso",
      });
    } catch (erro) {
      console.error(erro);
      uiToasts.mostrar({
        titulo: "Falha ao carregar",
        texto: erro?.message || "Não deu para carregar. Iniciando novo jogo.",
        tom: "perigo",
      });
      await comecarNovoJogo(ID_SAGA_PADRAO);
    }
    return;
  }

  await comecarNovoJogo(inicio.sagaId);
}

iniciar();
