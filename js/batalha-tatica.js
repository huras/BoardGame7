import { criarEntrada } from "./batalha-tatica/entrada/ponteiro.js";
import { criarTecladoCamera } from "./batalha-tatica/entrada/teclado-camera.js";
import {
  DIALOGO_AVISO_OUTRO_SLIME,
  DIALOGO_BREKKA_SLIMES_LIMPOS,
  DIALOGO_BRIKA_CURA_PROPRIA,
  DIALOGO_DESBLOQUEIO_CAPTURA,
  DIALOGO_ESTAGIO_2_REVELAR_IRMAS,
  DIALOGO_FORCAR_CAPTURA_SLIME,
  DIALOGO_POS_PRIMEIRO_NIVEL,
  DIALOGO_PRIMEIRO_GOLPE_SLIME,
  DIALOGO_SLIME_ATACA_MOITA,
  DIALOGO_RIVAL_FUGE_AVISAR_CHEFE,
  obterDialogoCenaCaptura,
  obterDialogoSlimeGirlPerdeSlime,
  obterRetratoUnidade,
} from "./batalha-tatica/dados/dialogos-intro.js";
import {
  obterEstagio,
  opcoesPartidaDoEstagio,
  totalEstagios,
} from "./batalha-tatica/dados/estagios.js";
import { areaIdDoEstagio, obterArea } from "./batalha-tatica/dados/areas.js";
import { progressoAoEntrarNoEstagio } from "./batalha-tatica/dados/progresso-debug.js";
import {
  CAMADA,
  podeExplorar,
} from "./batalha-tatica/exploracao/camada-jogo.js";
import { montarDialogoFalaExploracao } from "./batalha-tatica/dados/dialogos-exploracao.js";
import {
  montarDialogoInvestigacao,
  previewCaminhoExploracao,
  processarCliqueExploracao,
  resolverTravessiaPortal,
  liderExploracao,
  unidadeFalavelNoClique,
} from "./batalha-tatica/exploracao/motor-exploracao.js";
import {
  andarExploracaoFoiCancelado,
  tickLocomocaoWasd,
} from "./batalha-tatica/exploracao/locomocao-wasd.js";
import { criarRng } from "./batalha-tatica/rng.js";
import {
  aplicarPosContinua,
  garantirRastroParty,
  partyEmFila,
  posContinuaUnidade,
} from "./batalha-tatica/exploracao/fila-party.js";
import {
  criarProgressoMundoVazio,
  estadoPortal,
  marcarEstagioConcluido,
  montarEstadoExploracao,
  obterContextoArea,
} from "./batalha-tatica/exploracao/mundo.js";
import { ESPACAMENTO_FILA_EXPLORACAO } from "./batalha-tatica/params.js";
import {
  ID_AREA_CIDADE,
  desbloquearCidade,
  deveEntrarModoCidade,
  garantirEstadoAldeiaNoProgresso,
  serializarEstadoAldeia,
} from "./batalha-tatica/aldeia/estado-aldeia.js";
import {
  atribuirTrabalhoAldeia,
  atualizarDiaAldeia,
  avancarDiaAldeia,
  registrarTurnoCidadeAposEstagio,
} from "./batalha-tatica/aldeia/acoes-aldeia.js";
import {
  aplicarAtribuicaoTrabalhoVisual,
  atualizarVagarAldeia,
  posicionarVagantesAldeia,
} from "./batalha-tatica/aldeia/vagar-aldeia.js";
import { sincronizarTrabalhadoresComParty } from "./batalha-tatica/aldeia/trabalhadores.js";
import {
  aplicarRecompensaMissao,
  obterMissaoAldeia,
} from "./batalha-tatica/aldeia/missoes.js";
import {
  META_MISSAO_SLIMES,
  opcoesPartidaMissaoSlimes,
} from "./batalha-tatica/aldeia/missao-slimes.js";
import { criarHudAldeia } from "./batalha-tatica/render/hud-aldeia.js";
import { clonarProfundo } from "./batalha-tatica/utilitarios.js";
import {
  criarEstadoMapaMundoVazio,
  noIdDoEstagio,
  restaurarEstadoMapaMundo,
} from "./batalha-tatica/dados/mapa-mundo.js";
import { criarFaseMapaMundo } from "./batalha-tatica/mapa-mundo/fase-mapa-mundo.js";
import { cortinaSaida } from "./batalha-tatica/mapa-mundo/transicao-mapa.js";
import { criarOstBatalha } from "./batalha-tatica/audio/ost-batalha.js";
import { tocarVioloncelloAtaque } from "./batalha-tatica/audio/sfx.js";
import {
  definirEscalaTempo,
  resetarEscalaTempo,
} from "./batalha-tatica/tempo-escala.js";
import { apresentarCenaPortalEstagio1 } from "./batalha-tatica/cinematica/cena-portal-estagio1.js";
import { obterTerreno } from "./batalha-tatica/dados/terreno.js";
import { obterRotuloClasse } from "./batalha-tatica/dados/unidades.js";
import {
  acrescentarEventos,
  criarRegistro,
  definirCursor,
  estaNoPresente,
  indiceHead,
  indicesFase,
  estadoEm,
  prepararBranch,
  recriarRegistroDeSnapshot,
  truncar,
} from "./batalha-tatica/historico/registro.js";
import {
  gravarSlotBatalha,
  hidratarRegistroDoSnapshot,
  listarSlotsBatalha,
  montarResumoBatalha,
  montarSnapshotBatalha,
  obterUltimoSlotId,
  sugerirNomeSaveBatalha,
} from "./batalha-tatica/persistencia/persistencia-batalha.js";
import {
  SPRITE_SPARKLE,
  TIPOS_ITEM,
  alcanceAtaqueEfetivo,
  criarInstanciaItem,
  itemEhCura,
  obterDefItem,
  obterSpriteItem,
} from "./batalha-tatica/dados/itens.js";
import {
  indiceInvestigaveisPorTile,
  resumoInvestigavel,
} from "./batalha-tatica/dados/investigaveis.js";
import { TIPOS_EVENTO } from "./batalha-tatica/historico/tipos-evento.js";
import {
  calcularAlcanceAtaque,
  calcularMovimento,
  chanceCaptura,
  obterUnidadeEm,
  obterUnidadesEm,
  podeAgir,
  podeTentarCapturaAgora,
  podeUsarCaptura,
  alvosCura,
  alvosFala,
  resolverComando,
  resolverFaseAliadaCompleta,
  resolverFaseInimigaCompleta,
  slotsCriaturaLivres,
  slotsCriaturaMax,
  tilesSeparacaoValidos,
  defEfetiva,
  textoStatusUnidade,
  listarInimigosEliminaveis,
  eventosEliminarInimigosVisiveis,
} from "./batalha-tatica/motor/motor-tatica.js";
import {
  calcularTilesAtaqueDeMovimento,
  encontrarPosicaoAtaque,
} from "./batalha-tatica/motor/caminho.js";
import {
  grupoEstaAgido,
  indiceNoGrupo,
  liderDoGrupo,
  listarGrupoDaUnidade,
  offsetSlotGrupo,
} from "./batalha-tatica/motor/grupos.js";
import { encontrarTileSpawnLivre } from "./batalha-tatica/motor/invocacao.js";
import { criarDiretorAnimacao } from "./batalha-tatica/render/diretor-animacao.js";
import { aquecerSprites } from "./batalha-tatica/render/cache-sprites.js";
import { coletarUrlsDirecionais } from "./batalha-tatica/render/sprites-direcionais.js";
import { carregarTextura } from "./batalha-tatica/render/render-3d/materiais.js";
import { criarDialogoBatalha } from "./batalha-tatica/render/dialogo-batalha.js";
import {
  criarCartaoCapitulo,
  rotuloCapituloDoEstagio,
} from "./batalha-tatica/render/cartao-capitulo.js";
import { criarNivelUp } from "./batalha-tatica/render/nivel-up.js";
import { criarHud } from "./batalha-tatica/render/hud.js";
import { criarConfirmacaoBatalha } from "./batalha-tatica/render/confirmacao-batalha.js";
import { criarInterfaceSavesBatalha } from "./batalha-tatica/render/interface-saves-batalha.js";
import { criarPinsAlcanceInimigo } from "./batalha-tatica/render/pins-alcance-inimigo.js";
import { criarRenderizador } from "./batalha-tatica/render/renderizador.js";
import {
  FRACAO_Y_FOCO_DIALOGO,
  MS_CAMERA_POS_MOV_MAX,
  MS_CAMERA_POS_MOV_MIN,
  MS_CAMERA_POS_MOV_POR_TILE,
  MS_CAMERA_SELECAO_MAX,
  MS_CAMERA_SELECAO_MIN,
  MS_CAMERA_SELECAO_POR_TILE,
  MS_POR_CELULA,
  MS_TOOLTIP_CENA_BEAT,
  NIVEL_DESBLOQUEIO_CAPTURA,
  SLOTS_ITEM_MAX,
  ZOOM_CENA_DIALOGO,
  ZOOM_CENA_EMBOSCADA,
} from "./batalha-tatica/params.js";
import {
  aguardarMs,
  chaveCelula,
  distanciaManhattan,
  lerp,
  suavizarEntradaSaida,
} from "./batalha-tatica/utilitarios.js";

/**
 * Modos de interação do jogador.
 * selecao → (arraste) → posMovimento → (ataque|captura|esperar)
 */
const MODO = {
  LIVRE: "livre",
  POS_MOVIMENTO: "posMovimento",
  ESCOLHENDO_ATAQUE: "escolhendoAtaque",
  ESCOLHENDO_CAPTURA: "escolhendoCaptura",
  ESCOLHENDO_FALA: "escolhendoFala",
  ESCOLHENDO_CURA: "escolhendoCura",
  ESCOLHENDO_SEPARAR_MEMBRO: "escolhendoSepararMembro",
  ESCOLHENDO_SEPARAR_TILE: "escolhendoSepararTile",
  ESCOLHENDO_LIDER: "escolhendoLider",
};

function iniciar() {
  const raiz = document.querySelector("[data-app-batalha-tatica]");
  if (!raiz) return;

  raiz.classList.add("app-batalha-tatica");

  function lerEstagioInicialDaUrl() {
    try {
      const bruto = Number(new URLSearchParams(window.location.search).get("estagio"));
      if (!Number.isFinite(bruto) || bruto < 1) return 1;
      return Math.min(totalEstagios(), Math.floor(bruto));
    } catch {
      return 1;
    }
  }

  let indiceEstagio = lerEstagioInicialDaUrl();
  let avancandoEstagio = false;
  let jaFalouPrimeiroNivel = false;
  let jaFalouCaptura = false;
  let jaFalouPrimeiroGolpeSlime = false;
  let jaFalouAvisoOutroSlime = false;
  let pendenteOnda2AposDialogo = false;
  let jaFalouBrekkaSlimesLimpos = false;
  let jaFalouForcarCaptura = false;
  /** Estágio 2: notou slime atacando moita (Brekka/Brika). */
  let jaNotouAtaqueMoita = false;
  /** Estágio 5: uma rival já fugiu para avisar a chefe. */
  let jaRivalFugiuAviso = false;
  /** Id da rival que falou e ainda precisa sumir (fade espelho da entrada). */
  let pendenteFugaRivalId = null;
  /** Brika nv.2: passiva de cura própria anunciada. */
  let jaFalouBrikaCuraPropria = false;
  /** Bloqueia ataque até capturar o último slime fraco (estágio 2). */
  let forcarCapturaAtivo = false;
  let jaFalouCenaSlimeCapturado = false;
  let jaFalouCenaSlimeGirlCapturada = false;
  let indiceReacaoSlimeGirl = 0;

  /** Camada global: batalha tática × exploração livre. */
  let camada = CAMADA.BATALHA;
  let progressoMundo = criarProgressoMundoVazio();
  /** @type {ReturnType<typeof obterContextoArea>} */
  let contextoArea = null;
  let exploracaoAndando = false;
  /** Exploração dentro do estágio (espada, moita) — mantém registro de batalha. */
  let exploracaoMissao = false;
  /** Estado de exploração world (pós-vitória / viagem). */
  let estadoExploracao = null;
  /**
   * Missão da aldeia em andamento (fora da campanha linear).
   * @type {{ id: string, meta?: object } | null}
   */
  let missaoAtiva = null;
  /** @type {ReturnType<typeof criarFaseMapaMundo> | null} */
  let faseMapaMundo = null;

  function garantirMapaMundoNoProgresso() {
    if (!progressoMundo.mapaMundo) {
      progressoMundo.mapaMundo = criarEstadoMapaMundoVazio();
    } else {
      progressoMundo.mapaMundo = restaurarEstadoMapaMundo(
        progressoMundo.mapaMundo,
      );
    }
    return progressoMundo.mapaMundo;
  }

  function carregarEstagio(indice) {
    const estagio = obterEstagio(indice);
    indiceEstagio = estagio.indice;
    return criarRegistro(opcoesPartidaDoEstagio(estagio));
  }

  let registro = carregarEstagio(indiceEstagio);
  let estado = estadoEm(registro, registro.cursor);
  /** Estado pintado no canvas (pode atrasar o lógico durante animações). */
  let estadoExibido = estado;
  let modo = MODO.LIVRE;
  let selecionadaId = null;
  let tilesMovimento = null;
  let caminhos = null;
  /** @type {Map<string, number> | null} */
  let alcancesMovimento = null;
  let tilesAtaque = null;
  let caminhoGhost = null;
  let destinoGhost = null;
  let arrasteVisual = null;
  let posOrigem = null;
  /** Membro escolhido no fluxo Separar (quem sai do stack). */
  let separarAlvoId = null;
  /** Índice da mochila enquanto escolhe alvo de cura (totem). */
  let indiceItemCuraPendente = null;
  /** @type {Set<string> | null} ids destacados no pick de membro */
  let idsDestaqueSeparar = null;
  /** Cursor do histórico antes do movimento pendente (para cancelar). */
  let cursorAntesMovimentoPendente = null;
  let bloqueado = false;
  /** @type {null | { x: number, y: number }} */
  let tileHover = null;
  /** Unidade sob o cursor (stack-aware); elipse no pe + ranges de inimigo. */
  let unidadeHoverId = null;
  /** Pins de alcance inimigo (multi + sync ao vivo). */
  const pinsAlcanceInimigo = criarPinsAlcanceInimigo();

  /** @type {ReturnType<typeof criarHud> | null} */
  let hudRef = null;
  const AMBIENCE_JUNGLE =
    "assets/fire-emblem/cat-womans/soul_serenity_sounds-jungle-nature-229896.mp3";
  const ost = criarOstBatalha({
    aoMudar: ({ mudo }) => hudRef?.atualizarMute?.(mudo),
  });
  // Camada contínua sob a música — mute compartilhado, volume próprio
  const ambience = criarOstBatalha({
    volume: 0.1,
    ignorarVolumePrefs: true,
  });

  /**
   * Intro OST vs batalha.
   * Estágio 1: após o slime sair do spawn.
   * Estágios com revelarInimigosAposDialogo: assim que os inimigos existem.
   * @param {number} [indice]
   */
  function faixaOstDoEstagio(indice = indiceEstagio) {
    const estagio = obterEstagio(indice);
    if (!estagio) return null;
    if (!estagio.ostBatalha) return estagio.ost || null;

    const reveladas = estagio.criarUnidadesReveladas?.() || [];
    const vivas = (estado?.unidades || []).filter(
      (u) => u.viva && reveladas.some((r) => r.id === u.id),
    );
    if (!vivas.length) return estagio.ost || null;

    // Estágio 1: combate “vale” depois do avanço cinemático do primeiro slime
    if (estagio.indice === 1) {
      const spawn = reveladas[0];
      const slime = vivas.find((u) => u.id === spawn?.id);
      if (
        slime &&
        spawn &&
        (slime.x !== spawn.x || slime.y !== spawn.y)
      ) {
        return estagio.ostBatalha;
      }
      // Onda 2 já em campo também conta como batalha
      if (vivas.some((u) => u.id !== spawn?.id)) return estagio.ostBatalha;
      return estagio.ost || null;
    }

    return estagio.ostBatalha;
  }

  function sincronizarAmbience() {
    ambience.tocar(AMBIENCE_JUNGLE);
  }

  function sincronizarOstDoEstagio(indice = indiceEstagio) {
    sincronizarAmbience();
    ost.tocar(faixaOstDoEstagio(indice));
  }

  /**
   * @param {string | undefined} ref
   */
  function resolverOstLinha(ref) {
    if (!ref) return null;
    if (ref === "batalha") {
      return obterEstagio(indiceEstagio)?.ostBatalha || null;
    }
    if (ref === "estagio" || ref === "dialogo") {
      const estagio = obterEstagio(indiceEstagio);
      return estagio?.ostDialogo || estagio?.ost || null;
    }
    return ref;
  }

  /**
   * OST de diálogo / pós-combate do estágio (fallback: ost de exploração).
   * @param {number} [indice]
   */
  function faixaOstDialogoDoEstagio(indice = indiceEstagio) {
    const estagio = obterEstagio(indice);
    if (!estagio) return null;
    return estagio.ostDialogo || estagio.ost || null;
  }

  /**
   * Move 1 tile na direção de outra unidade (cena / diálogo). Idempotente se já andou.
   * @param {object} linha
   * @param {string} [idAlvoOverride]
   */
  async function executarMoverUmTileCena(linha, idAlvoOverride) {
    const movendo = resolverUnidadeCena(
      linha.unidadeId || linha.camera,
      linha.falante,
    );
    const alvo = resolverUnidadeCena(
      idAlvoOverride || linha.moverEmDirecaoDe || linha.moverAte,
      "",
    );
    if (!movendo || !alvo) return false;

    const dx = Math.sign(alvo.x - movendo.x);
    const dy = Math.sign(alvo.y - movendo.y);
    if (!dx && !dy) return false;

    let paraX = movendo.x;
    let paraY = movendo.y;
    if (Math.abs(alvo.x - movendo.x) >= Math.abs(alvo.y - movendo.y)) {
      paraX += dx;
    } else {
      paraY += dy;
    }
    if (paraX === movendo.x && paraY === movendo.y) return false;

    const eventos = [
      {
        tipo: TIPOS_EVENTO.UNIDADE_MOVIDA,
        unidadeId: movendo.id,
        deX: movendo.x,
        deY: movendo.y,
        paraX,
        paraY,
      },
    ];
    const caminho = [
      { x: movendo.x, y: movendo.y },
      { x: paraX, y: paraY },
    ];
    const prefKey = `${movendo.id}:${paraX},${paraY}`;

    const apres = await diretor.apresentar(estado, eventos, {
      aoAtualizarEstado: aoAtualizarEstadoExibido,
      caminhosPreferidos: new Map([[prefKey, caminho]]),
    });
    if (apres.cancelado) return false;
    acrescentarEventos(registro, eventos);
    refrescarEstado();
    renderizador.snapVisual(estado);
    sincronizarPinsAlcance(estado);
    return true;
  }

  /**
   * Caminha vários tiles até ficar adjacente (ou no alvo) — investigação cênica.
   * @param {object} linha
   */
  async function executarMoverAteCena(linha) {
    const idAlvo = linha.moverAte;
    if (!idAlvo) return false;
    const maxPassos =
      typeof linha.passos === "number" && linha.passos > 0 ? linha.passos : 10;
    for (let i = 0; i < maxPassos; i++) {
      if (dialogoRef && !dialogoRef.estaAberto()) return false;
      const movendo = resolverUnidadeCena(
        linha.unidadeId || linha.camera,
        linha.falante,
      );
      const alvo = resolverUnidadeCena(idAlvo, "");
      if (!movendo || !alvo) return false;
      if (distanciaManhattan(movendo.x, movendo.y, alvo.x, alvo.y) <= 1) {
        return true;
      }
      const ok = await executarMoverUmTileCena(linha, idAlvo);
      if (!ok) return false;
      const aposPasso = resolverUnidadeCena(
        linha.unidadeId || linha.camera,
        linha.falante,
      );
      if (aposPasso && renderizador.focarSuave) {
        await renderizador.focarSuave(aposPasso.x + 0.5, aposPasso.y + 0.5, {
          fracaoX: 0.5,
          fracaoY: 0.5,
          duracaoMinMs: 160,
          duracaoMaxMs: 280,
          duracaoPorTile: 55,
        });
      }
    }
    return true;
  }

  /**
   * Se o jogador pulou o diálogo antes do avanço, aplica move + OST de batalha.
   */
  async function garantirCenaAvancoSlimeAposDialogo() {
    const estagio = obterEstagio(indiceEstagio);
    if (!estagio?.ostBatalha || !estagio.criarUnidadesReveladas) return;

    const spawn = estagio.criarUnidadesReveladas()?.[0];
    const slime = estado.unidades.find((u) => u.viva && spawn && u.id === spawn.id);
    if (!slime || !spawn) return;

    if (slime.x === spawn.x && slime.y === spawn.y) {
      await ost.fadeOut(400);
      await executarMoverUmTileCena({
        unidadeId: slime.id,
        camera: slime.id,
        moverEmDirecaoDe: "j1",
      });
    }
    if (ost.caminhoAtual !== estagio.ostBatalha) {
      ost.tocar(estagio.ostBatalha);
    }
  }

  const hud = criarHud(raiz, {
    aoEsperar: () => void comandoEsperar(),
    aoSeparar: () => void comandoSeparar(),
    aoTrocarLider: () => void comandoTrocarLider(),
    aoCancelarMovimento: () => void cancelarOuSairSeparar(),
    aoCapturar: () => void comandoCapturar(),
    aoFalar: () => void comandoFalar(),
    aoMochila: () => alternarMochila(),
    aoUsarItemBag: (indice) => void comandoUsarItem(indice),
    aoEquiparItemBag: (indice) => void comandoEquiparItem(indice),
    aoFimFase: () => void comandoFimFase(),
    aoSalvar: () => void abrirSalvar(),
    aoCarregar: () => void abrirCarregar(),
    aoPresente: () => irAoPresente(),
    aoReiniciar: () => void reiniciar(),
    aoEscolherEstagio: (indice) => void iniciarNoEstagio(indice),
    aoAlternarMute: () => {
      ost.desbloquearComGesto();
      ambience.desbloquearComGesto();
      const mudo = ost.alternarMudo();
      ambience.definirMudo(mudo);
    },
    aoEliminarInimigos: () => void comandoEliminarInimigosVisiveis(),
    aoScrub: (indice) => {
      if (!estado?.timelineDesbloqueada) return;
      scrubPara(indice);
    },
  });
  hudRef = hud;
  hud.atualizarMute?.(ost.estaMudo());
  ambience.definirMudo(ost.estaMudo());
  const cartaoCapitulo = criarCartaoCapitulo(raiz);

  /**
   * @param {object} estagio
   */
  async function apresentarCartaoCapitulo(estagio) {
    if (!estagio) return;
    limparUiCena();
    await cartaoCapitulo.apresentar({
      rotulo: rotuloCapituloDoEstagio(estagio),
      titulo: estagio.nome,
    });
  }

  function modoRenderDoEstagio(_indice) {
    return "3d";
  }

  const renderizador = criarRenderizador(hud.el.canvas, {
    modo: modoRenderDoEstagio(indiceEstagio),
  });
  renderizador.definirAoZoomMudou?.((z) => hud.atualizarZoom?.(z));
  /** @type {{ reatacharCanvas?: (c: HTMLCanvasElement) => void } | null} */
  let entradaPonteiro = null;

  function sincronizarModoRender(indice) {
    const alvo = modoRenderDoEstagio(indice);
    if (renderizador.modo === alvo) return;
    const novoCanvas = renderizador.trocarModo(alvo);
    if (novoCanvas && hud.el) hud.el.canvas = novoCanvas;
    entradaPonteiro?.reatacharCanvas?.(novoCanvas);
    renderizador.definirAoZoomMudou?.((z) => hud.atualizarZoom?.(z));
  }
  /** Tooltip travado pela cutscene (hover do jogador não sobrescreve). */
  let tooltipCenaAtivo = false;
  /** Evita beat repetido do mesmo tooltip entre linhas. */
  let tooltipCenaId = null;

  /**
   * @param {string | false | { id?: string, nome?: string } | undefined} ref
   * @param {string} [falanteFallback]
   */
  function resolverUnidadeCena(ref, falanteFallback = "") {
    const unidades = estadoExibido?.unidades || estado?.unidades || [];
    if (ref === false) return null;
    if (ref == null || ref === true) {
      const nome = String(falanteFallback || "")
        .trim()
        .toLowerCase();
      if (!nome) return null;
      return (
        unidades.find(
          (u) => u.viva && String(u.nome || "").toLowerCase() === nome,
        ) || null
      );
    }
    if (typeof ref === "string") {
      const id = ref;
      const porId = unidades.find((u) => u.viva && u.id === id);
      if (porId) return porId;
      const nome = id.toLowerCase();
      return (
        unidades.find(
          (u) => u.viva && String(u.nome || "").toLowerCase() === nome,
        ) || null
      );
    }
    if (ref.id) {
      return unidades.find((u) => u.viva && u.id === ref.id) || null;
    }
    if (ref.nome) {
      const nome = String(ref.nome).toLowerCase();
      return (
        unidades.find(
          (u) => u.viva && String(u.nome || "").toLowerCase() === nome,
        ) || null
      );
    }
    return null;
  }

  /**
   * Centro de tile de unidade ou item de chão (para câmera de diálogo).
   * @param {string | object} ref
   * @returns {{ x: number, y: number } | null}
   */
  function resolverPontoCena(ref) {
    if (ref == null || ref === false) return null;
    const unidade = resolverUnidadeCena(ref, "");
    if (unidade) return { x: unidade.x + 0.5, y: unidade.y + 0.5 };
    const id = typeof ref === "string" ? ref : ref?.id;
    if (!id) return null;
    const itens =
      estadoExibido?.itensChao || estado?.itensChao || [];
    const item = itens.find((i) => i.id === id);
    if (item) return { x: item.x + 0.5, y: item.y + 0.5 };
    return null;
  }

  /**
   * Resolve alvo de câmera: unidade, { x, y }, ou { entre: [a, b] }.
   * @param {string | false | object} ref
   * @param {string} [falanteFallback]
   * @returns {{ x: number, y: number } | null}
   */
  function resolverFocoCameraLinha(ref, falanteFallback = "") {
    if (ref == null || ref === false) return null;
    if (typeof ref === "object" && Array.isArray(ref.entre) && ref.entre.length >= 2) {
      const a = resolverPontoCena(ref.entre[0]);
      const b = resolverPontoCena(ref.entre[1]);
      if (a && b) return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      return a || b;
    }
    if (
      typeof ref === "object" &&
      Number.isFinite(ref.x) &&
      Number.isFinite(ref.y) &&
      !ref.id &&
      !ref.nome
    ) {
      return { x: ref.x, y: ref.y };
    }
    const unidade = resolverUnidadeCena(ref, falanteFallback);
    if (unidade) return { x: unidade.x + 0.5, y: unidade.y + 0.5 };
    return resolverPontoCena(ref);
  }

  /**
   * Ficha flutuante no mapa: só cutscene / hover (não seleção).
   * @returns {object | null}
   */
  function resolverUnidadeFichaMundo() {
    const fonte = estadoExibido || estado;
    if (!fonte?.unidades) return null;
    if (tooltipCenaAtivo && tooltipCenaId) {
      const cena = fonte.unidades.find(
        (u) => u.id === tooltipCenaId && u.viva,
      );
      if (cena) return cena;
    }
    if (unidadeHoverId) {
      const hover = fonte.unidades.find(
        (u) => u.id === unidadeHoverId && u.viva,
      );
      if (hover) return hover;
    }
    return null;
  }

  /**
   * Painel AoE no rodapé: unidade selecionada (ou líder na exploração).
   * @returns {object | null}
   */
  function resolverUnidadeSelecao() {
    const fonte = estadoExibido || estado;
    if (!fonte?.unidades) return null;
    if (camada === CAMADA.EXPLORACAO) {
      return fonte.unidades.find((u) => u.id === "j1" && u.viva) || null;
    }
    if (selecionadaId) {
      return (
        fonte.unidades.find((u) => u.id === selecionadaId && u.viva) || null
      );
    }
    return null;
  }

  /** Conteúdo + âncora da ficha flutuante (hover / história). */
  function sincronizarFichaMundo() {
    const unidade = resolverUnidadeFichaMundo();
    hud.atualizarFicha(unidade);
    posicionarFichaSobreUnidade(unidade);
    hud.atualizarSelecao?.(resolverUnidadeSelecao());
  }

  /**
   * @param {object | null} unidade
   */
  function posicionarFichaSobreUnidade(unidade) {
    if (!unidade?.viva || !renderizador.celulaParaTela) {
      hud.posicionarFichaMundo?.(null);
      return;
    }
    const fonte = estadoExibido || estado;
    const visu = renderizador.obterPosicaoVisual?.(unidade.id) || unidade;
    const grupo = (fonte.unidades || []).filter(
      (u) =>
        u.viva &&
        Math.floor(u.x) === Math.floor(unidade.x) &&
        Math.floor(u.y) === Math.floor(unidade.y),
    );
    const slot =
      grupo.length > 1
        ? offsetSlotGrupo(indiceNoGrupo(fonte, unidade), grupo.length)
        : { dx: 0, dy: 0 };
    const tela = renderizador.celulaParaTela(
      visu.x + 0.5 + slot.dx,
      visu.y + 0.5 + slot.dy,
      0.65,
    );
    hud.posicionarFichaMundo?.(
      tela ? { x: tela.x, y: tela.y } : null,
    );
  }

  /**
   * Tooltip de terreno no topo (cena) + ficha de status sobre a unidade.
   * @param {object} unidade
   */
  function mostrarTooltipCenaUnidade(unidade) {
    if (!unidade?.viva) return;
    const mapa = estadoExibido?.mapa || estado?.mapa;
    if (!mapa) return;
    const celula = mapa.celulas[unidade.y * mapa.colunas + unidade.x];
    const terreno = obterTerreno(celula?.terrenoId);
    let html = "";
    if (terreno?.imagem) {
      html += `<div class="bt-tip-terreno-linha">`;
      html += `<img class="bt-tip-terreno" src="${terreno.imagem}" alt="" draggable="false" />`;
      html += `<div class="bt-tip-terreno-texto">`;
    }
    html += `<strong>${terreno?.nome || "Terreno"}</strong>`;
    if (terreno?.descricao) {
      html += `<p class="bt-tip-meta">${terreno.descricao}</p>`;
    }
    if (terreno?.imagem) html += `</div></div>`;

    tooltipCenaAtivo = true;
    tooltipCenaId = unidade.id;
    tileHover = { x: unidade.x, y: unidade.y };
    hud.atualizarTooltipTile({ html });
    sincronizarFichaMundo();
  }

  function limparTooltipCena() {
    tooltipCenaAtivo = false;
    tooltipCenaId = null;
    hud.atualizarTooltipTile(null);
    sincronizarFichaMundo();
  }

  /** Limpa hover de mouse (não mexe em tooltip de cutscene ativo). */
  function limparHoverJogador() {
    tileHover = null;
    unidadeHoverId = null;
    pinsAlcanceInimigo.definirHover(null, estadoExibido || estado);
    if (!tooltipCenaAtivo) hud.atualizarTooltipTile(null);
    sincronizarFichaMundo();
  }

  /** Limpa overlays de UI que não podem vazar em diálogo / transição. */
  function limparUiCena() {
    limparTooltipCena();
    limparHoverJogador();
    hud.ocultarBannerFim?.();
    hud.ocultarBannerFase?.();
  }

  /** @type {{ estaAberto: () => boolean } | null} */
  let dialogoRef = null;
  /** Zoom antes do 1º `zoom` de diálogo — restaurado ao fechar. */
  let zoomDialogoAntes = null;

  /**
   * Direção de câmera/tooltip/OST/movimento antes de digitar a linha.
   * Só move câmera quando `camera` vem explícito (id/nome/{entre}/{x,y}) — evita delay em toda fala.
   * @param {object} linha
   */
  /**
   * Foco em um falante (não plano-geral / entre vários).
   * @param {unknown} camera
   */
  function cameraEhFocoUnico(camera) {
    if (camera == null || camera === false) return false;
    if (typeof camera === "string") return true;
    if (typeof camera === "object") {
      const entre = /** @type {{ entre?: unknown }} */ (camera).entre;
      if (Array.isArray(entre) && entre.length > 1) return false;
      return true;
    }
    return false;
  }

  async function dirigirLinhaDialogo(linha) {
    if (linha.limparTooltip) limparTooltipCena();

    let zoomAlvo =
      typeof linha.zoom === "number" && Number.isFinite(linha.zoom)
        ? linha.zoom
        : null;
    // Fala com câmera no personagem → 200% (override via linha.zoom)
    if (zoomAlvo == null && cameraEhFocoUnico(linha.camera)) {
      zoomAlvo = ZOOM_CENA_DIALOGO;
    }
    if (zoomAlvo != null && zoomDialogoAntes == null) {
      zoomDialogoAntes = renderizador.zoom;
    }

    if (linha.camera != null && linha.camera !== false) {
      const foco = resolverFocoCameraLinha(linha.camera, linha.falante);
      if (foco) {
        if (zoomAlvo != null) {
          await renderizador.enquadrarSuave(foco.x, foco.y, zoomAlvo, {
            fracaoX: 0.5,
            fracaoY: FRACAO_Y_FOCO_DIALOGO,
          });
          sincronizarZoomHud();
        } else {
          await renderizador.focarSuave(foco.x, foco.y);
        }
        if (!dialogoRef?.estaAberto()) return;
      }
    } else if (zoomAlvo != null) {
      await renderizador.definirZoomSuave(zoomAlvo);
      sincronizarZoomHud();
      if (!dialogoRef?.estaAberto()) return;
    }

    if (linha.revelarPeca) {
      const id =
        linha.revelarPeca === true
          ? resolverUnidadeCena(linha.camera, linha.falante)?.id
          : String(linha.revelarPeca);
      if (id) {
        const alvo = estado.unidades.find((u) => u.id === id && u.viva);
        if (alvo && (alvo.ocultaAteCena || alvo.naoMove || alvo.espiando)) {
          alvo.ocultaAteCena = false;
          alvo.espiando = false;
          alvo.naoMove = false;
          // Persiste no histórico — senão refrescarEstado/snapVisual esconde de novo
          acrescentarEventos(registro, [
            {
              tipo: TIPOS_EVENTO.UNIDADE_REVELADA_CENA,
              unidadeId: id,
              espiando: false,
              naoMove: false,
            },
          ]);
          await diretor.revelarEntrada?.(estado, [alvo]);
          if (!dialogoRef?.estaAberto()) return;
        }
      }
    }

    const temCenaAvanco =
      linha.moverEmDirecaoDe ||
      linha.moverAte ||
      linha.fadeOstMs != null ||
      Boolean(linha.ost);

    if (
      temCenaAvanco &&
      (linha.fadeOstMs != null || linha.moverEmDirecaoDe || linha.moverAte)
    ) {
      const fadeMs =
        typeof linha.fadeOstMs === "number" ? linha.fadeOstMs : 750;
      if (linha.fadeOstMs != null || linha.moverEmDirecaoDe) {
        await ost.fadeOut(fadeMs);
        if (!dialogoRef?.estaAberto()) return;
      }
    }

    if (linha.moverAte) {
      await executarMoverAteCena(linha);
      if (!dialogoRef?.estaAberto()) return;
      const apos = resolverUnidadeCena(
        linha.unidadeId || linha.camera,
        linha.falante,
      );
      if (apos) {
        await renderizador.focarSuave(apos.x + 0.5, apos.y + 0.5);
        if (!dialogoRef?.estaAberto()) return;
      }
    } else if (linha.moverEmDirecaoDe) {
      await executarMoverUmTileCena(linha);
      if (!dialogoRef?.estaAberto()) return;
      const apos = resolverUnidadeCena(
        linha.unidadeId || linha.camera,
        linha.falante,
      );
      if (apos) {
        await renderizador.focarSuave(apos.x + 0.5, apos.y + 0.5);
        if (!dialogoRef?.estaAberto()) return;
      }
    }

    if (linha.ost) {
      const faixa = resolverOstLinha(linha.ost);
      if (faixa) ost.tocar(faixa);
    }

    if (linha.tooltip) {
      const alvoTip =
        linha.tooltip === true
          ? resolverUnidadeCena(linha.camera, linha.falante)
          : resolverUnidadeCena(linha.tooltip, linha.falante);
      if (alvoTip) {
        const primeiro = tooltipCenaId !== alvoTip.id;
        mostrarTooltipCenaUnidade(alvoTip);
        tooltipCenaId = alvoTip.id;
        if (primeiro) {
          const beat =
            typeof linha.beatMs === "number"
              ? linha.beatMs
              : MS_TOOLTIP_CENA_BEAT;
          if (beat > 0) await aguardarMs(beat);
          if (!dialogoRef?.estaAberto()) return;
        }
      }
    }
  }

  const dialogo = criarDialogoBatalha(raiz, {
    aoAbrir: () => {
      limparHoverJogador();
      limparTooltipCena();
      zoomDialogoAntes = null;
    },
    aoAntesLinha: (linha) => dirigirLinhaDialogo(linha),
    aoPularPrep: () => {
      renderizador.cancelarFocoCamera?.(true);
    },
    aoFechar: () => {
      limparTooltipCena();
      limparHoverJogador();
      renderizador.cancelarFocoCamera?.(false);
      if (zoomDialogoAntes != null) {
        const z = zoomDialogoAntes;
        zoomDialogoAntes = null;
        void renderizador.definirZoomSuave(z).then(() => sincronizarZoomHud());
      }
    },
  });
  dialogoRef = dialogo;

  function coletarSessaoParaSave() {
    const snapshot = montarSnapshotBatalha({
      indiceEstagio,
      jaFalouPrimeiroNivel,
      jaFalouCaptura,
      jaFalouPrimeiroGolpeSlime,
      jaFalouAvisoOutroSlime,
      jaFalouForcarCaptura,
      forcarCapturaAtivo,
      jaNotouAtaqueMoita,
      jaFalouCenaSlimeCapturado,
      jaFalouCenaSlimeGirlCapturada,
      registro,
      camada,
      areaAtualId: progressoMundo.areaAtualId,
      estagiosConcluidos: progressoMundo.estagiosConcluidos,
      investigacoesFeitas: progressoMundo.investigacoesFeitas,
      estadoExploracao:
        camada === CAMADA.EXPLORACAO ? estadoExploracao || estado : null,
      estadoAldeia: progressoMundo.estadoAldeia
        ? serializarEstadoAldeia(progressoMundo.estadoAldeia)
        : null,
      mapaMundo: progressoMundo.mapaMundo
        ? restaurarEstadoMapaMundo(progressoMundo.mapaMundo)
        : null,
    });
    const estadoAtual =
      camada === CAMADA.EXPLORACAO && estadoExploracao
        ? estadoExploracao
        : estadoEm(registro, registro.cursor);
    const resumoBase = montarResumoBatalha(estadoAtual, indiceEstagio);
    return {
      snapshot,
      resumo:
        camada === CAMADA.MAPA_MUNDO
          ? `${resumoBase} · Mapa mundial`
          : camada === CAMADA.EXPLORACAO
            ? `${resumoBase} · Exploração`
            : resumoBase,
      nomeSugerido: sugerirNomeSaveBatalha({
        indiceEstagio,
        estado: estadoAtual,
      }),
    };
  }

  async function aplicarSnapshotBatalha(snapshot) {
    diretor.cancelar();
    dialogo.cancelar();
    cartaoCapitulo.cancelar();
    avancandoEstagio = false;

    const hidratado = hidratarRegistroDoSnapshot(
      snapshot,
      recriarRegistroDeSnapshot,
    );
    registro = hidratado.registro;
    indiceEstagio = hidratado.indiceEstagio;
    jaFalouPrimeiroNivel = hidratado.jaFalouPrimeiroNivel;
    jaFalouCaptura = hidratado.jaFalouCaptura;
    jaFalouPrimeiroGolpeSlime = hidratado.jaFalouPrimeiroGolpeSlime;
    jaFalouAvisoOutroSlime = hidratado.jaFalouAvisoOutroSlime;
    jaFalouForcarCaptura = hidratado.jaFalouForcarCaptura;
    forcarCapturaAtivo = hidratado.forcarCapturaAtivo;
    jaNotouAtaqueMoita = hidratado.jaNotouAtaqueMoita;
    jaFalouCenaSlimeCapturado = hidratado.jaFalouCenaSlimeCapturado;
    jaFalouCenaSlimeGirlCapturada = hidratado.jaFalouCenaSlimeGirlCapturada;

    progressoMundo = {
      estagiosConcluidos: hidratado.estagiosConcluidos || [],
      areaAtualId: hidratado.areaAtualId || null,
      investigacoesFeitas: hidratado.investigacoesFeitas || [],
      estadoAldeia: hidratado.estadoAldeia || null,
      mapaMundo: restaurarEstadoMapaMundo(hidratado.mapaMundo),
    };
    garantirEstadoAldeiaNoProgresso(progressoMundo);
    if (
      !progressoMundo.estadoAldeia.cidadeDesbloqueada &&
      (progressoMundo.estagiosConcluidos || []).some((n) => n >= 5)
    ) {
      desbloquearCidade(progressoMundo.estadoAldeia);
    }
    missaoAtiva = null;
    if (faseMapaMundo?.estaAberta?.()) {
      faseMapaMundo.fechar({ comCortina: false });
    }
    camada =
      hidratado.camada === CAMADA.MAPA_MUNDO
        ? CAMADA.MAPA_MUNDO
        : hidratado.camada === CAMADA.EXPLORACAO
          ? CAMADA.EXPLORACAO
          : CAMADA.BATALHA;
    estadoExploracao =
      camada === CAMADA.EXPLORACAO ? hidratado.estadoExploracao : null;
    contextoArea =
      camada === CAMADA.EXPLORACAO && progressoMundo.areaAtualId
        ? obterContextoArea(progressoMundo.areaAtualId)
        : null;

    limparSelecaoVisual();
    selecionadaId = null;
    modo = MODO.LIVRE;
    tileHover = null;
    hud.atualizarTooltipTile(null);
    sincronizarModoRender(indiceEstagio);
    refrescarEstado();
    renderizador.organizar(estado.mapa, { recentrar: true });
    sincronizarZoomHud();
    renderizador.definirCamadaCamera?.(camada);
    renderizador.snapVisual(estado);
    sincronizarMiniPortais();
    raiz.classList.toggle("esta-exploracao", camada === CAMADA.EXPLORACAO);
    raiz.classList.toggle("esta-mapa-mundo", camada === CAMADA.MAPA_MUNDO);
    aquecerSpritesCompleto(coletarSpritesEstagio(obterEstagio(indiceEstagio), estado));
    definirBloqueio(false);
    sincronizarOstDoEstagio(indiceEstagio);
    sincronizarHud();
    sincronizarHudAldeia();
    if (
      camada === CAMADA.EXPLORACAO &&
      (estadoExploracao?.modoCidade || estado?.modoCidade)
    ) {
      const aldeia = garantirEstadoAldeiaNoProgresso(progressoMundo);
      const estCidade = estadoExploracao || estado;
      sincronizarTrabalhadoresComParty(aldeia, partyVivaDoEstado(estCidade));
      // Reposiciona coletores: pausaAte salvo com performance.now() trava o AI.
      for (const u of estCidade.unidades || []) {
        if (u?.vagarAldeia) delete u.vagarAldeia;
      }
      estCidade.rastroParty = null;
      posicionarVagantesAldeia(estCidade, aldeia, (id, x, y) =>
        renderizador.definirPosicaoVisual?.(id, x, y),
      );
      renderizador.snapVisual?.(estCidade);
    }
    if (camada === CAMADA.MAPA_MUNDO) {
      void entrarMapaMundo({
        noAtualId: garantirMapaMundoNoProgresso().noAtualId,
        comCortina: false,
      });
    }
  }

  async function autosaveSeHouverUltimoSlot() {
    try {
      const ultimoId = await obterUltimoSlotId();
      if (!ultimoId) return;
      const { slots } = await listarSlotsBatalha();
      const slot = slots.find((s) => s.id === ultimoId);
      if (!slot) return;
      const info = coletarSessaoParaSave();
      await gravarSlotBatalha({
        id: ultimoId,
        nome: slot.nome,
        snapshot: info.snapshot,
        resumo: info.resumo,
      });
    } catch (erro) {
      console.warn("[batalha-tatica] autosave falhou", erro);
    }
  }

  const uiSaves = criarInterfaceSavesBatalha(raiz, {
    coletarSnapshot: () => coletarSessaoParaSave(),
    aoCarregarSnapshot: (snapshot) => aplicarSnapshotBatalha(snapshot),
  });
  const confirmacao = criarConfirmacaoBatalha(raiz);

  function sincronizarHudAldeia() {
    const noHubCidade =
      camada === CAMADA.EXPLORACAO &&
      !exploracaoMissao &&
      !missaoAtiva &&
      Boolean(progressoMundo.estadoAldeia?.cidadeDesbloqueada) &&
      (contextoArea?.area?.modoCidade ||
        progressoMundo.areaAtualId === ID_AREA_CIDADE);
    hudAldeia.definirVisivel(noHubCidade);
    if (noHubCidade) hudAldeia.sincronizar();
  }

  /**
   * @param {object[]} banco
   * @param {object} estadoBatalha
   */
  function mesclarPartyAposMissao(banco, estadoBatalha) {
    const noCampo = new Map();
    for (const u of estadoBatalha?.unidades || []) {
      if (
        u &&
        !u.estrutura &&
        (u.equipe === "jogador" || u.equipe === "aliado")
      ) {
        noCampo.set(u.id, clonarProfundo(u));
      }
    }
    return (banco || []).map((u) => {
      const atual = noCampo.get(u.id);
      if (!atual) return clonarProfundo(u);
      if (!atual.viva) {
        atual.viva = true;
        atual.hp = Math.max(1, Math.min(atual.hpMax || 1, atual.hp || 1));
      }
      atual.jaAgida = false;
      atual.ocultaAteCena = false;
      return atual;
    });
  }

  async function voltarDaMissaoParaCidade(vitoria) {
    const aldeia = garantirEstadoAldeiaNoProgresso(progressoMundo);
    const missao = obterMissaoAldeia(missaoAtiva?.id || "");
    const banco = aldeia.partyBanco || partyVivaDoEstado(estado);
    const party = mesclarPartyAposMissao(banco, estado);
    if (vitoria && missao) {
      aplicarRecompensaMissao(aldeia, missao);
      await hud.mostrarBannerFase?.(
        missao.nome,
        "jogador",
        900,
      );
      hud.ocultarBannerFase?.();
    } else {
      await hud.mostrarBannerFase?.("Retorno à aldeia", "inimigo", 900);
      hud.ocultarBannerFase?.();
    }
    aldeia.partyBanco = null;
    missaoAtiva = null;
    await hud.fadeTela?.(1, 450);
    await entrarExploracao(ID_AREA_CIDADE, {
      party,
      x: obterArea(ID_AREA_CIDADE)?.spawnX,
      y: obterArea(ID_AREA_CIDADE)?.spawnY,
    });
    await hud.fadeTela?.(0, 500);
    await autosaveSeHouverUltimoSlot();
    sincronizarHudAldeia();
  }

  async function iniciarMissaoAldeia(missaoId, unidadesSelecionadas) {
    const missao = obterMissaoAldeia(missaoId);
    if (!missao || missaoId !== "missao-slimes") return;
    if (camada !== CAMADA.EXPLORACAO || bloqueado) return;

    const aldeia = garantirEstadoAldeiaNoProgresso(progressoMundo);
    aldeia.partyBanco = partyVivaDoEstado(estado).map((u) => clonarProfundo(u));
    missaoAtiva = { id: missao.id, meta: META_MISSAO_SLIMES };

    definirBloqueio(true);
    hudAldeia.definirVisivel(false);
    await Promise.all([ost.fadeOut(600), hud.fadeTela?.(1, 550)]);

    camada = CAMADA.BATALHA;
    estadoExploracao = null;
    contextoArea = null;
    progressoMundo.areaAtualId = ID_AREA_CIDADE;
    renderizador.definirMiniPortais?.([]);
    raiz.classList.remove("esta-exploracao");
    renderizador.definirCamadaCamera?.(CAMADA.BATALHA);

    registro = criarRegistro(opcoesPartidaMissaoSlimes(unidadesSelecionadas));
    refrescarEstado();
    modo = MODO.LIVRE;
    tileHover = null;
    selecionadaId = null;
    limparSelecaoVisual();
    renderizador.organizar(estado.mapa, { recentrar: true });
    sincronizarZoomHud();
    renderizador.limparTravas?.();
    renderizador.snapVisual(estado);
    aquecerSpritesCompleto([
      ...((estado.unidades || []).map((u) => u.sprite).filter(Boolean)),
      ...coletarUrlsDirecionais(estado.unidades || []),
    ]);
    if (META_MISSAO_SLIMES.ostBatalha) {
      ost.tocar(META_MISSAO_SLIMES.ostBatalha);
    }
    limparUiCena();
    sincronizarHud();

    await hud.mostrarBannerFase?.(missao.nome, "jogador", 800);
    hud.ocultarBannerFase?.();
    await hud.fadeTela?.(0, 650);
    definirBloqueio(false);
    sincronizarHud();
  }

  const hudAldeia = criarHudAldeia(raiz, {
    obterEstadoAldeia: () => {
      garantirEstadoAldeiaNoProgresso(progressoMundo);
      return progressoMundo.estadoAldeia;
    },
    obterParty: () => partyVivaDoEstado(estado),
    aoAtribuir: (trabalhadorId, tarefa) => {
      const aldeia = garantirEstadoAldeiaNoProgresso(progressoMundo);
      const r = atribuirTrabalhoAldeia(aldeia, trabalhadorId, tarefa);
      if (!r.ok) {
        hud.atualizarTooltipTile?.({
          html: `<strong>Trabalho</strong><p class="bt-tip-meta">${r.mensagem || "Não deu."}</p>`,
        });
        hudAldeia.sincronizar();
        return;
      }
      if (estado?.modoCidade || estadoExploracao?.modoCidade) {
        const est = estadoExploracao || estado;
        est.rastroParty = null;
        aplicarAtribuicaoTrabalhoVisual(
          est,
          aldeia,
          trabalhadorId,
          (id, x, y) => renderizador.definirPosicaoVisual?.(id, x, y),
        );
      }
      hudAldeia.sincronizar();
    },
    aoPassarDia: () => {
      const aldeia = garantirEstadoAldeiaNoProgresso(progressoMundo);
      const r = avancarDiaAldeia(aldeia);
      if (r.ok && r.ganhos) {
        hud.atualizarTooltipTile?.({
          html: `<strong>Dia ${r.dia}</strong><p class="bt-tip-meta">+${r.ganhos.madeira} madeira · +${r.ganhos.comida} comida</p>`,
          x: 0,
          y: 0,
        });
      }
      hudAldeia.sincronizar();
      void autosaveSeHouverUltimoSlot();
    },
    aoIniciarMissao: (missaoId, unidades) => {
      void iniciarMissaoAldeia(missaoId, unidades);
    },
    aoAbrirMapa: () => {
      void entrarMapaMundo({ noAtualId: "aldeia" });
    },
  });

  async function viajarDoMapaMundo(destino) {
    definirBloqueio(true);
    const party = partyVivaDoEstado(
      estadoExploracao || estadoEm(registro, registro.cursor),
    );
    if (destino.tipo === "aldeia") {
      await entrarExploracao(destino.areaId || ID_AREA_CIDADE, { party });
      await cortinaSaida({ fadeTela: (o, ms) => hud.fadeTela?.(o, ms) });
    } else if (destino.tipo === "batalha" && destino.estagioIndice) {
      await iniciarBatalhaPorPortal(destino.estagioIndice);
    } else if (destino.tipo === "exploracao" && destino.areaId) {
      await entrarExploracao(destino.areaId, { party });
      await cortinaSaida({ fadeTela: (o, ms) => hud.fadeTela?.(o, ms) });
    }
    raiz.classList.remove("esta-mapa-mundo");
    definirBloqueio(false);
    sincronizarHud();
    sincronizarHudAldeia();
    await autosaveSeHouverUltimoSlot();
  }

  /**
   * @param {{ noAtualId?: string, comCortina?: boolean }} [opcoes]
   */
  async function entrarMapaMundo(opcoes = {}) {
    garantirMapaMundoNoProgresso();
    if (opcoes.noAtualId) {
      progressoMundo.mapaMundo.noAtualId = opcoes.noAtualId;
    }
    exploracaoMissao = false;
    exploracaoAndando = false;
    camada = CAMADA.MAPA_MUNDO;
    estadoExploracao = null;
    contextoArea = null;
    selecionadaId = null;
    limparSelecaoVisual();
    renderizador.definirMiniPortais?.([]);
    hudAldeia.definirVisivel(false);
    raiz.classList.remove("esta-exploracao");
    raiz.classList.add("esta-mapa-mundo");
    definirBloqueio(true);
    await faseMapaMundo.abrir({
      noAtualId: progressoMundo.mapaMundo.noAtualId,
      presenter: progressoMundo.mapaMundo.presenter,
      comCortina: opcoes.comCortina !== false,
    });
    definirBloqueio(false);
    sincronizarHud();
  }

  faseMapaMundo = criarFaseMapaMundo(raiz, {
    obterProgresso: () => progressoMundo,
    obterEstadoMapa: () => garantirMapaMundoNoProgresso(),
    definirEstadoMapa: (e) => {
      progressoMundo.mapaMundo = restaurarEstadoMapaMundo(e);
    },
    fadeTela: (op, ms) => hud.fadeTela?.(op, ms),
    fadeOst: (ms) => ost.fadeOut(ms),
    tocarOstMapa: () => {
      const ostMapa =
        obterEstagio(6)?.ost ||
        "assets/fire-emblem/cat-womans/Goblin village Save Room.mp3";
      ost.tocar(ostMapa);
    },
    aoViajar: (destino) => viajarDoMapaMundo(destino),
  });

  /**
   * Prompt entre capítulos (bypass do bloqueio de abrirSalvar).
   */
  async function oferecerSaveEntreCapitulos() {
    const quer = await confirmacao.pedir({
      titulo: "Salvar progresso?",
      texto: "Deseja salvar antes do próximo capítulo?",
    });
    if (!quer) return;
    uiSaves.abrirSalvar();
    await uiSaves.aguardarFechar();
  }

  function abrirSalvar() {
    if (bloqueado || avancandoEstagio) return;
    if (uiSaves.estaAberto()) return;
    uiSaves.abrirSalvar();
  }

  function abrirCarregar() {
    if (avancandoEstagio) return;
    if (uiSaves.estaAberto()) return;
    uiSaves.abrirCarregar();
  }

  /**
   * Último slime vivo do estágio 2 (tutorial de captura).
   * @param {object} estadoFonte
   */
  function ultimoSlimeInimigo(estadoFonte) {
    const slimes = (estadoFonte?.unidades || []).filter(
      (u) => u.viva && u.equipe === "inimigo" && u.classe === "slime",
    );
    return slimes.length === 1 ? slimes[0] : null;
  }

  function slimeEstaFraco(slime) {
    if (!slime?.hpMax) return false;
    return slime.hp / slime.hpMax <= 0.45 || slime.hp <= 4;
  }

  /** Já tem slime capturado no time — pula tutorial forçado de Capturar. */
  function jaTemSlimeCapturado(estadoFonte) {
    return (estadoFonte?.unidades || []).some(
      (u) =>
        u.viva &&
        u.equipe === "jogador" &&
        u.classe === "slime" &&
        u.capturada,
    );
  }

  /**
   * Preserva 1 HP no último slime até o diálogo de forçar captura.
   * @param {object} estadoFonte
   * @param {string} alvoId
   */
  function devePreservarUltimoSlimeParaCaptura(estadoFonte, alvoId) {
    if (indiceEstagio !== 2 || jaFalouForcarCaptura) return false;
    if (jaTemSlimeCapturado(estadoFonte)) return false;
    const key = estadoFonte.unidades.find((u) => u.id === "j1");
    if (!podeUsarCaptura(key)) return false;
    const slime = ultimoSlimeInimigo(estadoFonte);
    return Boolean(slime && slime.id === alvoId);
  }

  async function tentarDialogoForcarCaptura(ev, estadoLocal) {
    if (indiceEstagio !== 2 || jaFalouForcarCaptura) return;
    if (jaTemSlimeCapturado(estadoLocal)) return;
    if (ev.atacanteId !== "j1") return;
    const key = estadoLocal.unidades.find((u) => u.id === "j1");
    if (!podeUsarCaptura(key)) return;
    const slime = estadoLocal.unidades.find((u) => u.id === ev.defensorId);
    if (!slime?.viva || slime.classe !== "slime" || slime.equipe !== "inimigo") {
      return;
    }
    if (ultimoSlimeInimigo(estadoLocal)?.id !== slime.id) return;
    if (!slimeEstaFraco(slime)) return;

    jaFalouForcarCaptura = true;
    forcarCapturaAtivo = true;
    await dialogo.apresentar(DIALOGO_FORCAR_CAPTURA_SLIME);
    modo = MODO.ESCOLHENDO_CAPTURA;
    sincronizarHud();
  }

  function ataquesBloqueadosPorCaptura() {
    return forcarCapturaAtivo && indiceEstagio === 2;
  }

  const nivelUp = criarNivelUp(hud.el.arena);
  const diretor = criarDiretorAnimacao({
    renderizador,
    hud,
    nivelUp,
    aoAposDano: async (ev, estadoLocal) => {
      if (ev.atacanteId === "j1") {
        await tentarDialogoForcarCaptura(ev, estadoLocal);
      }
      if (
        indiceEstagio === 2 &&
        !jaNotouAtaqueMoita &&
        ev.atacanteId !== ev.defensorId
      ) {
        const atacante = estadoLocal.unidades.find(
          (u) => u.id === ev.atacanteId,
        );
        const defensor = estadoLocal.unidades.find(
          (u) => u.id === ev.defensorId,
        );
        if (
          atacante?.equipe === "inimigo" &&
          defensor?.ocultaAteCena &&
          (defensor.id === "a1" || defensor.id === "a2")
        ) {
          jaNotouAtaqueMoita = true;
          await dialogo.apresentar(DIALOGO_SLIME_ATACA_MOITA);
        }
      }
      if (indiceEstagio !== 1) return;
      if (jaFalouPrimeiroGolpeSlime) return;
      if (ev.atacanteId !== "j1") return;
      const alvo = estadoLocal.unidades.find((u) => u.id === ev.defensorId);
      if (!alvo || alvo.classe !== "slime") return;
      jaFalouPrimeiroGolpeSlime = true;
      await dialogo.apresentar(DIALOGO_PRIMEIRO_GOLPE_SLIME);
    },
    aoAposNivel: async (ev) => {
      if (
        !jaFalouBrikaCuraPropria &&
        ev.unidadeId === "a2" &&
        (ev.nivelAntes ?? 0) < 2 &&
        (ev.nivelDepois ?? 0) >= 2
      ) {
        jaFalouBrikaCuraPropria = true;
        await dialogo.apresentar(DIALOGO_BRIKA_CURA_PROPRIA);
      }
      if (ev.unidadeId !== "j1") return;
      if (!jaFalouPrimeiroNivel && (ev.nivelAntes ?? 0) === 1) {
        jaFalouPrimeiroNivel = true;
        await dialogo.apresentar(DIALOGO_POS_PRIMEIRO_NIVEL);
        if (indiceEstagio === 1 && !jaFalouAvisoOutroSlime) {
          jaFalouAvisoOutroSlime = true;
          await dialogo.apresentar(DIALOGO_AVISO_OUTRO_SLIME);
          pendenteOnda2AposDialogo = true;
        }
      }
      if (
        !jaFalouCaptura &&
        (ev.nivelDepois ?? 0) >= NIVEL_DESBLOQUEIO_CAPTURA &&
        (ev.nivelAntes ?? 0) < NIVEL_DESBLOQUEIO_CAPTURA
      ) {
        jaFalouCaptura = true;
        await dialogo.apresentar(DIALOGO_DESBLOQUEIO_CAPTURA);
      }
    },
    aoAposDerrota: async (_ev, estadoLocal, morta) => {
      if (!morta) return;

      // Estágio 5: rival cai → outra fala na hora (fuga anima depois do lote)
      await agendarDialogoFugaRival(estadoLocal, morta);

      if (morta.classe !== "slime") return;

      // Só reclama enquanto ainda é inimiga (após captura, cuida / fala em vez de protestar)
      const slimeGirlInimiga = estadoLocal.unidades.find(
        (u) =>
          u.viva &&
          u.classe === "slimeGirl" &&
          u.equipe === "inimigo" &&
          u.id !== morta.id,
      );
      if (slimeGirlInimiga) {
        const roteiro = obterDialogoSlimeGirlPerdeSlime(indiceReacaoSlimeGirl);
        indiceReacaoSlimeGirl += 1;
        await dialogo.apresentar(roteiro);
      }

      const slimesRestantes = estadoLocal.unidades.filter(
        (u) => u.viva && u.classe === "slime" && u.id !== morta.id,
      );
      if (
        !jaFalouBrekkaSlimesLimpos &&
        slimesRestantes.length === 0 &&
        estadoLocal.unidades.some(
          (u) =>
            u.viva && u.classe === "slimeGirl" && u.equipe === "inimigo",
        ) &&
        estadoLocal.unidades.some(
          (u) => u.viva && (u.id === "a1" || u.id === "a2"),
        )
      ) {
        jaFalouBrekkaSlimesLimpos = true;
        await dialogo.apresentar(DIALOGO_BREKKA_SLIMES_LIMPOS);
      }
    },
  });

  /**
   * @param {object} estagio
   * @param {object} [estadoFonte]
   */
  function coletarSpritesEstagio(estagio, estadoFonte = null) {
    const urls = [];
    if (estadoFonte?.unidades) {
      for (const u of estadoFonte.unidades) {
        if (u.sprite) urls.push(u.sprite);
      }
      urls.push(...coletarUrlsDirecionais(estadoFonte.unidades));
    }
    if (estadoFonte?.itensChao) {
      for (const item of estadoFonte.itensChao) {
        const url = item.sprite || obterSpriteItem(item.tipo);
        if (url) urls.push(url);
      }
      urls.push(SPRITE_SPARKLE);
    }
    if (estagio?.cenaAbertura === "portalSpit") {
      urls.push(
        "assets/fire-emblem/cat-womans/protagonist-young-man-piece-hurled-in-the-air.png",
        "assets/fire-emblem/cat-womans/protagonist-young-man-piece-fallen-on-ground.png",
        "assets/fire-emblem/cat-womans/protagonist-young-man-piece-down-on-knees.png",
        "assets/fire-emblem/cat-womans/isekai-sword-rusted-broken.png",
      );
    }
    for (const roteiro of [
      estagio?.dialogoIntro,
      estagio?.dialogoPosRevelacao,
      estagio?.dialogoAoConcluir,
    ]) {
      if (!roteiro) continue;
      if (roteiro.retrato) urls.push(roteiro.retrato);
      for (const linha of roteiro.linhas || []) {
        if (linha && typeof linha === "object" && linha.retrato) {
          urls.push(linha.retrato);
        }
      }
    }
    if (estagio?.criarUnidadesReveladas) {
      const lista = estagio.criarUnidadesReveladas();
      for (const u of lista) {
        if (u.sprite) urls.push(u.sprite);
      }
      urls.push(...coletarUrlsDirecionais(lista));
    }
    if (estagio?.criarUnidadesOnda2) {
      const lista = estagio.criarUnidadesOnda2();
      for (const u of lista) {
        if (u.sprite) urls.push(u.sprite);
      }
      urls.push(...coletarUrlsDirecionais(lista));
    }
    if (estagio?.criarUnidadesAoConcluir) {
      const lista = estagio.criarUnidadesAoConcluir();
      for (const u of lista) {
        if (u.sprite) urls.push(u.sprite);
      }
      urls.push(...coletarUrlsDirecionais(lista));
    }
    return [...new Set(urls.filter(Boolean))];
  }

  /**
   * Pré-aquece Image (2D) + textura GPU (3D).
   * @param {string[]} urls
   */
  function aquecerSpritesCompleto(urls) {
    aquecerSprites(urls);
    for (const url of urls || []) {
      if (url) void carregarTextura(url).catch(() => null);
    }
  }

  /**
   * Cena pré-diálogo (ex.: portal spit do prólogo).
   * @param {number} indice
   */
  /**
   * Antes do portal spit: peça some no 1º frame (snapVisual + cartão de capítulo).
   * @param {number} indice
   */
  function ocultarHeroiAntesDoPortal(indice) {
    const estagio = obterEstagio(indice);
    if (estagio?.cenaAbertura !== "portalSpit") return;
    const heroi = estado.unidades?.find((u) => u.id === "j1" && u.viva);
    if (heroi) heroi.ocultaAteCena = true;
    renderizador.travarUnidade("j1");
    renderizador.definirAlphaUnidade("j1", 0);
    renderizador.definirPosicaoVisual?.(
      "j1",
      heroi?.x ?? 1,
      heroi?.y ?? 5,
    );
  }

  async function apresentarCenaAberturaDoEstagio(indice) {
    const estagio = obterEstagio(indice);
    if (estagio?.cenaAbertura !== "portalSpit") return;

    ocultarHeroiAntesDoPortal(indice);

    await apresentarCenaPortalEstagio1({
      renderizador,
      estado,
      aoAtualizarEstado: aoAtualizarEstadoExibido,
      acrescentarEventosCena: (evs) => {
        acrescentarEventos(registro, evs);
        refrescarEstado();
      },
    });
  }

  /**
   * Emboscada cinemática: fade → sting → peças → OST de batalha → diálogo pós-revelação.
   * @param {object} estagio
   */
  async function revelarInimigosCinematicos(estagio) {
    if (!estagio?.criarUnidadesReveladas) return;

    // Fade da exploração — silêncio antes da emboscada
    if (estagio.ostBatalha) {
      await ost.fadeOut(900);
    }

    const novas = estagio.criarUnidadesReveladas();
    aquecerSprites([
      ...novas.map((u) => u.sprite).filter(Boolean),
      estagio.dialogoPosRevelacao?.retrato,
      ...(estagio.dialogoPosRevelacao?.linhas || [])
        .map((l) => (typeof l === "object" ? l.retrato : null))
        .filter(Boolean),
    ]);
    const eventos = [
      {
        tipo: TIPOS_EVENTO.UNIDADES_REVELADAS,
        unidades: novas.map((u) => ({ ...u })),
        motivo: "entradaCinematica",
        // Estágio 2: mantém aguarda até revelar irmãs + onda 2
        manterAguardaRevelacao: Boolean(estagio.criarUnidadesOnda2),
      },
    ];

    // Sting no silêncio, depois as peças + BGM de batalha
    tocarVioloncelloAtaque();
    await aguardarMs(620);

    if (estagio.ostBatalha) {
      ost.tocar(estagio.ostBatalha);
    }
    const apres = await diretor.apresentar(estado, eventos, {
      aoAtualizarEstado: aoAtualizarEstadoExibido,
    });
    if (!apres.cancelado) {
      acrescentarEventos(registro, eventos);
      refrescarEstado();
      renderizador.snapVisual(estado);
      sincronizarPinsAlcance(estado);
    } else {
      refrescarEstado();
      renderizador.snapVisual(estado);
    }

    if (estagio.dialogoPosRevelacao) {
      await dialogo.apresentar(estagio.dialogoPosRevelacao);
    }
  }

  /**
   * Parte o intro no cue `revelarInimigos` (ex.: estágio 5 em "Seis…").
   * @param {object} roteiro
   * @returns {{ antes: object, depois: object | null, temCue: boolean }}
   */
  function partirRoteiroNoCueRevelar(roteiro) {
    const linhas = roteiro?.linhas || [];
    const idx = linhas.findIndex(
      (l) => l && typeof l === "object" && l.cue === "revelarInimigos",
    );
    if (idx < 0) {
      return { antes: roteiro, depois: null, temCue: false };
    }
    return {
      temCue: true,
      antes: { ...roteiro, linhas: linhas.slice(0, idx + 1) },
      depois: {
        ...roteiro,
        id: `${roteiro.id || "intro"}-continua`,
        linhas: linhas.slice(idx + 1),
      },
    };
  }

  async function apresentarIntroDoEstagio(indice) {
    const geracao = geracaoEstagio;
    const estagio = obterEstagio(indice);
    const roteiro = estagio?.dialogoIntro;
    const precisaRevelar = Boolean(
      estagio?.revelarInimigosAposDialogo && estagio.criarUnidadesReveladas,
    );
    if (!roteiro && !precisaRevelar) return;

    const jaBloqueado = bloqueado;
    if (!jaBloqueado) definirBloqueio(true);

    const partes =
      precisaRevelar && roteiro
        ? partirRoteiroNoCueRevelar(roteiro)
        : { antes: roteiro, depois: null, temCue: false };

    if (partes.antes) {
      await dialogo.apresentar(partes.antes);
      if (geracao !== geracaoEstagio) return;
    }

    if (precisaRevelar) {
      await revelarInimigosCinematicos(estagio);
      if (geracao !== geracaoEstagio) return;
    }

    // Continua o corte da aldeia só depois da emboscada + falas dos rivais
    if (partes.depois?.linhas?.length) {
      await dialogo.apresentar(partes.depois);
      if (geracao !== geracaoEstagio) return;
    }

    // Início do turno do jogador (1ª fase do estágio)
    const key = estado.unidades.find((u) => u.id === "j1" && u.viva);
    if (key) {
      await renderizador.focarSuave(key.x + 0.5, key.y + 0.5, {
        fracaoX: 0.5,
        fracaoY: 0.5,
      });
      if (geracao !== geracaoEstagio) return;
    }

    if (!jaBloqueado) definirBloqueio(false);

    // Estágio 1: após intro, exploração livre para investigar/pegar a espada
    if (
      indice === 1 &&
      indiceEstagio === 1 &&
      geracao === geracaoEstagio &&
      estagio?.revelarAposColetarItem &&
      estado.aguardaRevelacao
    ) {
      await entrarExploracaoMissao(["inv-espada-isekai"], {
        mensagem: "Explore a clareira e investigue a espada no chão.",
      });
    }

    if (geracao !== geracaoEstagio) return;
    sincronizarHud();
  }

  function refrescarEstado() {
    if (
      camada === CAMADA.EXPLORACAO &&
      estadoExploracao &&
      !exploracaoMissao
    ) {
      estado = estadoExploracao;
      estadoExibido = estadoExploracao;
      return;
    }
    estado = estadoEm(registro, registro.cursor);
    estadoExibido = estado;
    if (exploracaoMissao) {
      estadoExploracao = null;
    }
  }

  function partyVivaDoEstado(est) {
    return (est?.unidades || []).filter(
      (u) =>
        u.viva &&
        !u.estrutura &&
        (u.equipe === "jogador" || u.equipe === "aliado"),
    );
  }

  function sincronizarMiniPortais() {
    if (camada !== CAMADA.EXPLORACAO || exploracaoMissao || !contextoArea?.area) {
      renderizador.definirMiniPortais?.([]);
      return;
    }
    const lista = (contextoArea.area.portais || []).map((p) => ({
      x: p.x,
      y: p.y,
      estado: estadoPortal(p, progressoMundo),
      rotulo: p.rotulo,
    }));
    renderizador.definirMiniPortais?.(lista);
  }

  /**
   * Exploração livre dentro do estágio atual (sem remontar mapa / sem portais).
   * Usado para pegar a espada, investigar a moita, etc.
   * @param {string[]} idsInvestigaveis
   * @param {{ mensagem?: string }} [opcoes]
   */
  async function entrarExploracaoMissao(idsInvestigaveis, opcoes = {}) {
    const ids = idsInvestigaveis || [];
    // POIs de missão são por estágio — ignora chamada atrasada após troca manual
    const soEspada = ids.includes("inv-espada-isekai");
    const soMoita =
      ids.includes("inv-moita-irmas") || ids.includes("inv-moita-irmas-sul");
    if (
      (soEspada && indiceEstagio !== 1) ||
      (soMoita && indiceEstagio !== 2)
    ) {
      return;
    }
    exploracaoMissao = true;
    estadoExploracao = null;
    contextoArea = {
      area: {
        id: `missao-${indiceEstagio}`,
        nome: obterEstagio(indiceEstagio)?.nome || "Exploração",
        portais: [],
        investigaveis: ids,
      },
      portaisPorTile: new Map(),
      investigaveisPorTile: indiceInvestigaveisPorTile(ids),
    };
    camada = CAMADA.EXPLORACAO;
    modo = MODO.LIVRE;
    selecionadaId = null;
    limparSelecaoVisual();
    tilesMovimento = null;
    tilesAtaque = null;
    caminhos = null;
    caminhoGhost = null;
    destinoGhost = null;
    pinsAlcanceInimigo?.limpar?.();
    renderizador.definirMiniPortais?.([]);
    // Fila contínua atrás do líder (não empilhada no tile).
    estado.exploracao = true;
    const liderMissao = liderExploracao(estado);
    if (liderMissao) {
      const party = partyEmFila(estado, liderMissao);
      const base = posContinuaUnidade(liderMissao);
      for (let i = 0; i < party.length; i++) {
        aplicarPosContinua(
          party[i],
          base.x,
          base.y + i * ESPACAMENTO_FILA_EXPLORACAO,
        );
      }
      estado.rastroParty = null;
      garantirRastroParty(estado, liderMissao, party);
      renderizador.snapVisual?.(estado);
    }
    void renderizador.definirCamadaCameraSuave?.(CAMADA.EXPLORACAO, {
      duracaoMs: 720,
    });
    raiz.classList.add("esta-exploracao");
    if (opcoes.mensagem) {
      hud.atualizarTooltipTile?.({
        html: `<strong>Exploração</strong><p class="bt-tip-meta">${opcoes.mensagem}</p>`,
        x: 0,
        y: 0,
      });
    }
    sincronizarHud();
  }

  async function sairExploracaoMissao() {
    if (!exploracaoMissao && camada !== CAMADA.EXPLORACAO) return;
    exploracaoMissao = false;
    camada = CAMADA.BATALHA;
    contextoArea = null;
    caminhoGhost = null;
    destinoGhost = null;
    if (estado) {
      estado.exploracao = false;
      estado.rastroParty = null;
      for (const u of estado.unidades || []) {
        if (!u || u.estrutura) continue;
        if (Number.isFinite(u.fx)) {
          u.x = Math.round(u.fx);
          u.y = Math.round(u.fy);
        }
        delete u.fx;
        delete u.fy;
      }
      renderizador.snapVisual?.(estado);
    }
    renderizador.definirMiniPortais?.([]);
    raiz.classList.remove("esta-exploracao");
    sincronizarHud();
    if (renderizador.definirCamadaCameraSuave) {
      await renderizador.definirCamadaCameraSuave(CAMADA.BATALHA, {
        duracaoMs: 720,
      });
    } else {
      renderizador.definirCamadaCamera?.(CAMADA.BATALHA);
    }
  }

  /**
   * Grava no registro a posição da fila após andar na missão.
   */
  function sincronizarPosicaoMissaoNoRegistro() {
    const base = estadoEm(registro, registro.cursor);
    const lider = liderExploracao(estado);
    const liderBase = base.unidades.find((u) => u.id === lider?.id && u.viva);
    if (!lider || !liderBase) return;

    const party = partyEmFila(estado, lider);
    /** @type {object[]} */
    const eventos = [];
    for (const u of party) {
      const ant = base.unidades.find((x) => x.id === u.id);
      if (!ant) continue;
      if (ant.x === u.x && ant.y === u.y) continue;
      eventos.push({
        tipo: TIPOS_EVENTO.UNIDADE_MOVIDA,
        unidadeId: u.id,
        deX: ant.x,
        deY: ant.y,
        paraX: u.x,
        paraY: u.y,
        movimentoGrupo: party.length > 1,
        exploracaoMissao: true,
      });
    }
    if (!eventos.length) return;
    acrescentarEventos(registro, eventos);
    refrescarEstado();
    // Mantém fila contínua após o rewind do registro.
    estado.exploracao = true;
    const liderNovo = liderExploracao(estado);
    if (liderNovo) {
      const partyNova = partyEmFila(estado, liderNovo);
      for (let i = 0; i < partyNova.length; i++) {
        const u = partyNova[i];
        const origem = party.find((p) => p.id === u.id);
        if (origem && Number.isFinite(origem.fx)) {
          aplicarPosContinua(u, origem.fx, origem.fy);
        }
      }
      estado.rastroParty = null;
      garantirRastroParty(estado, liderNovo, partyNova);
    }
    renderizador.snapVisual(estado);
  }

  /**
   * Entra na exploração da área (yaw 0°, sem HUD de combate).
   * @param {string} areaId
   * @param {{ x?: number, y?: number, party?: object[], fade?: boolean }} [opcoes]
   */
  async function entrarExploracao(areaId, opcoes = {}) {
    const area = obterArea(areaId);
    if (!area) return;

    exploracaoMissao = false;
    const party = opcoes.party || partyVivaDoEstado(estado);
    estadoExploracao = montarEstadoExploracao(areaId, party, {
      x: opcoes.x,
      y: opcoes.y,
    });
    progressoMundo.areaAtualId = areaId;
    contextoArea = obterContextoArea(areaId);
    camada = CAMADA.EXPLORACAO;
    modo = MODO.LIVRE;
    selecionadaId = null;
    limparSelecaoVisual();
    tilesMovimento = null;
    tilesAtaque = null;
    caminhos = null;
    caminhoGhost = null;
    destinoGhost = null;
    pinsAlcanceInimigo?.limpar?.();

    if (area.estagioIndice) indiceEstagio = area.estagioIndice;

    refrescarEstado();
    renderizador.organizar(estado.mapa, { recentrar: true });
    sincronizarZoomHud();
    renderizador.snapVisual(estado);
    sincronizarMiniPortais();
    void renderizador.definirCamadaCameraSuave?.(CAMADA.EXPLORACAO, {
      duracaoMs: 780,
    });

    const lider = estado.unidades.find((u) => u.id === "j1" && u.viva);
    if (lider) {
      void renderizador.focarSuave?.(lider.x + 0.5, lider.y + 0.5, {
        fracaoX: 0.5,
        fracaoY: 0.5,
        duracaoMinMs: 280,
        duracaoMaxMs: 480,
      });
    }

    const ostArea = obterEstagio(area.estagioIndice || indiceEstagio)?.ost;
    if (ostArea) {
      await ost.fadeOut(400);
      ost.tocar(ostArea);
    }
    raiz.classList.add("esta-exploracao");
    raiz.classList.remove("esta-mapa-mundo");
    if (estadoExploracao?.modoCidade) {
      const aldeia = garantirEstadoAldeiaNoProgresso(progressoMundo);
      sincronizarTrabalhadoresComParty(
        aldeia,
        partyVivaDoEstado(estadoExploracao),
      );
      posicionarVagantesAldeia(estadoExploracao, aldeia, (id, x, y) =>
        renderizador.definirPosicaoVisual?.(id, x, y),
      );
      // Fila só com quem está na Party.
      estadoExploracao.rastroParty = null;
      renderizador.snapVisual?.(estadoExploracao);
    }
    sincronizarHud();
    sincronizarHudAldeia();
  }

  /**
   * Carrega batalha tática a partir de um portal fronteira.
   * @param {number} indice
   */
  async function iniciarBatalhaPorPortal(indice) {
    missaoAtiva = null;
    if (faseMapaMundo?.estaAberta?.()) {
      await faseMapaMundo.fechar({ comCortina: false });
    }
    hudAldeia.definirVisivel(false);
    raiz.classList.remove("esta-mapa-mundo");
    const progresso = extrairProgressoProtagonista(
      estadoExploracao || estado,
    );
    await Promise.all([ost.fadeOut(700), hud.fadeTela?.(1, 650)]);

    camada = CAMADA.BATALHA;
    estadoExploracao = null;
    contextoArea = null;
    progressoMundo.areaAtualId = areaIdDoEstagio(indice);
    renderizador.definirMiniPortais?.([]);
    raiz.classList.remove("esta-exploracao");
    renderizador.definirCamadaCamera?.(CAMADA.BATALHA);

    registro = carregarEstagio(indice);
    aplicarProgressoProtagonista(registro, progresso);
    refrescarEstado();
    modo = MODO.LIVRE;
    tileHover = null;
    sincronizarModoRender(indice);
    renderizador.organizar(estado.mapa, { recentrar: true });
    sincronizarZoomHud();
    renderizador.limparTravas?.();
    prepararEntradaForaDaTela();
    aquecerSpritesCompleto(coletarSpritesEstagio(obterEstagio(indice), estado));
    sincronizarOstDoEstagio(indice);
    limparUiCena();
    sincronizarHud();

    await apresentarCartaoCapitulo(obterEstagio(indice));
    await hud.fadeTela?.(0, 700);
    await animarEntradaPelaEsquerda();
    await apresentarCenaAberturaDoEstagio(indice);
    await apresentarIntroDoEstagio(indice);
  }

  async function atravessarPortalExploracao(portal) {
    const resolucao = resolverTravessiaPortal(portal, progressoMundo);
    if (resolucao.tipo === "bloqueado") {
      hud.atualizarTooltipTile?.({
        html: `<strong>Saída</strong><p class="bt-tip-meta">${resolucao.mensagem || "Bloqueado"}</p>`,
        x: 0,
        y: 0,
      });
      return;
    }

    // Cabana / subzonas pacíficas: hop direto
    if (portal?.soExploracao && resolucao.tipo === "area" && resolucao.areaId) {
      definirBloqueio(true);
      await hud.fadeTela?.(1, 380);
      await entrarExploracao(resolucao.areaId, {
        x: resolucao.destinoX,
        y: resolucao.destinoY,
        party: partyVivaDoEstado(estado),
      });
      await hud.fadeTela?.(0, 420);
      definirBloqueio(false);
      sincronizarHud();
      return;
    }

    // Fronteiras e viagens entre estágios → mapa mundial
    let noAtualId = "cap-1";
    if (resolucao.tipo === "batalha" && resolucao.indiceBatalha) {
      noAtualId = noIdDoEstagio(resolucao.indiceBatalha);
    } else if (resolucao.areaId === ID_AREA_CIDADE) {
      noAtualId = "aldeia";
    } else if (resolucao.areaId) {
      const m = String(resolucao.areaId).match(/estagio-(\d+)/);
      noAtualId = m ? noIdDoEstagio(Number(m[1])) : noIdDoEstagio(indiceEstagio);
    } else if (progressoMundo.areaAtualId === ID_AREA_CIDADE) {
      noAtualId = "aldeia";
    } else {
      noAtualId = noIdDoEstagio(indiceEstagio);
    }

    definirBloqueio(true);
    await entrarMapaMundo({ noAtualId, comCortina: true });
    definirBloqueio(false);
    sincronizarHud();
  }

  async function apresentarInvestigacao(investigavel) {
    const dialogoInv = montarDialogoInvestigacao(
      investigavel,
      progressoMundo.investigacoesFeitas,
    );
    if (dialogoInv?.linhas?.length) {
      await dialogo.apresentar(dialogoInv);
    }
    if (!progressoMundo.investigacoesFeitas.includes(investigavel.id)) {
      progressoMundo.investigacoesFeitas.push(investigavel.id);
    }

    if (investigavel.acaoMissao === "coletarEspada") {
      await coletarEspadaPorInvestigacao();
      return;
    }
    if (investigavel.acaoMissao === "revelarMoita") {
      await revelarMoitaPorInvestigacao();
      return;
    }
    if (
      investigavel.acaoAldeia === "painelTrabalho" ||
      investigavel.acaoAldeia === "painelMissoes"
    ) {
      if (progressoMundo.estadoAldeia?.cidadeDesbloqueada) {
        if (investigavel.acaoAldeia === "painelMissoes") {
          hudAldeia.abrirMissoes();
        } else {
          hudAldeia.abrirTrabalho();
        }
      }
    }
  }

  async function coletarEspadaPorInvestigacao() {
    sincronizarPosicaoMissaoNoRegistro();
    const lider = estado.unidades.find((u) => u.id === "j1" && u.viva);
    const item = (estado.itensChao || []).find(
      (i) =>
        i.tipo === TIPOS_ITEM.ESPADA_ISEKAI &&
        !i.coletado &&
        i.x === 4 &&
        i.y === 5,
    );
    if (!lider || !item) {
      await sairExploracaoMissao();
      return;
    }

    definirBloqueio(true);
    const instancia = criarInstanciaItem({
      id: `inv-${item.id}`,
      tipo: item.tipo,
      nome: item.nome,
    });
    const eventos = [
      {
        tipo: TIPOS_EVENTO.ITEM_COLETADO,
        itemId: item.id,
        unidadeId: lider.id,
        tipoItem: item.tipo,
        nome: item.nome,
        instanciaId: instancia.id,
        instancia,
        x: item.x,
        y: item.y,
      },
    ];
    const apres = await diretor.apresentar(estado, eventos, {
      aoAtualizarEstado: aoAtualizarEstadoExibido,
    });
    if (!apres.cancelado) {
      acrescentarEventos(registro, eventos);
      refrescarEstado();
      renderizador.snapVisual(estado);
    }

    await sairExploracaoMissao();
    await tentarCenaRevelacaoAposItem(eventos);
    definirBloqueio(false);
    sincronizarHud();
  }

  async function revelarMoitaPorInvestigacao() {
    sincronizarPosicaoMissaoNoRegistro();
    await sairExploracaoMissao();
    // Garante orto de batalha antes da cutscene / onda 2
    renderizador.definirCamadaCamera?.(CAMADA.BATALHA);
    await tentarRevelarIrmasEOnda2Estagio2({ forcado: true });
  }

  function aoAtualizarEstadoExibido(proximo) {
    estadoExibido = proximo;
    // Atualiza ameaça no meio da animação (bloqueio por unidades que acabaram de mover)
    sincronizarPinsAlcance(proximo);
    hud.atualizarFase(proximo);
    hud.atualizarBanner(proximo, {
      estagioAtual: indiceEstagio,
      total: totalEstagios(),
      transicaoEstagio: avancandoEstagio,
    });
  }

  function extrairProgressoProtagonista(estadoAtual) {
    const u = estadoAtual.unidades.find((x) => x.id === "j1");
    if (!u) return null;
    const criaturas = estadoAtual.unidades
      .filter((x) => x.viva && x.equipe === "jogador" && x.capturada)
      .map((c) => ({
        id: c.id,
        nome: c.nome,
        classe: c.classe,
        nivel: c.nivel ?? 1,
        xp: c.xp ?? 0,
        hpMax: c.hpMax,
        hp: c.hpMax,
        atk: c.atk,
        def: c.def,
        spd: c.spd,
        mov: c.mov,
        alcanceMin: c.alcanceMin,
        alcanceMax: c.alcanceMax,
        sprite: c.sprite,
        capturada: true,
        naoMove: false,
      }));
    return {
      nivel: u.nivel ?? 1,
      xp: u.xp ?? 0,
      hpMax: u.hpMax,
      atk: u.atk,
      def: u.def,
      spd: u.spd,
      armaEquipada: u.armaEquipada ?? null,
      armaNome: u.armaNome ?? null,
      itens: Array.isArray(u.itens) ? u.itens.map((i) => ({ ...i })) : [],
      timelineDesbloqueada: Boolean(estadoAtual.timelineDesbloqueada),
      // Cura entre estágios
      hp: u.hpMax,
      criaturas,
    };
  }

  function aplicarProgressoProtagonista(reg, progresso) {
    if (!progresso) return;
    const aplicarEm = (lista) => {
      const u = lista.find((x) => x.id === "j1");
      if (!u) return;
      u.nivel = progresso.nivel;
      u.xp = progresso.xp;
      u.hpMax = progresso.hpMax;
      u.hp = progresso.hp;
      u.atk = progresso.atk;
      u.def = progresso.def;
      u.spd = progresso.spd;
      u.armaEquipada = progresso.armaEquipada ?? null;
      u.armaNome = progresso.armaNome ?? null;
      u.itens = Array.isArray(progresso.itens)
        ? progresso.itens.map((i) => ({ ...i }))
        : [];
      // Saves antigos: arma equipada sem slot de inventário
      if (
        u.armaEquipada &&
        !u.itens.some((i) => i.tipo === u.armaEquipada)
      ) {
        u.itens.push({
          id: `inv-legado-${u.armaEquipada}`,
          tipo: u.armaEquipada,
          nome: u.armaNome || "Arma",
        });
      }
      // Garante o relógio lendário no inventário entre estágios
      if (
        !u.itens.some((i) => i.tipo === TIPOS_ITEM.RELOGIO_TEMPORAL) &&
        u.itens.length < SLOTS_ITEM_MAX
      ) {
        u.itens.unshift({
          id: "inv-relogio-chaves",
          tipo: TIPOS_ITEM.RELOGIO_TEMPORAL,
          nome: "Legendary Time Clock",
        });
      }
    };
    aplicarEm(reg.estadoInicial.unidades);
    if (progresso.timelineDesbloqueada != null) {
      reg.estadoInicial.timelineDesbloqueada = Boolean(
        progresso.timelineDesbloqueada,
      );
      for (const snap of reg.instantaneos || []) {
        snap.estado.timelineDesbloqueada = Boolean(
          progresso.timelineDesbloqueada,
        );
      }
    }
    for (const snap of reg.instantaneos) {
      aplicarEm(snap.estado.unidades);
    }

    const criaturas = progresso.criaturas || [];
    if (!criaturas.length) return;
    const key = reg.estadoInicial.unidades.find((x) => x.id === "j1");
    if (!key) return;
    const offsets = [
      { dx: 0, dy: -1 },
      { dx: 0, dy: 1 },
      { dx: 1, dy: 0 },
      { dx: -1, dy: 0 },
      { dx: 1, dy: -1 },
      { dx: 1, dy: 1 },
    ];
    const ocupado = new Set(
      reg.estadoInicial.unidades
        .filter((x) => x.viva)
        .map((x) => chaveCelula(x.x, x.y)),
    );
    const mapa = reg.estadoInicial.mapa;
    const adicionadas = [];
    for (let i = 0; i < criaturas.length; i++) {
      const c = criaturas[i];
      let pos = null;
      for (const o of offsets) {
        const x = key.x + o.dx;
        const y = key.y + o.dy;
        if (x < 0 || y < 0 || x >= mapa.colunas || y >= mapa.linhas) continue;
        const ch = chaveCelula(x, y);
        if (ocupado.has(ch)) continue;
        pos = { x, y };
        ocupado.add(ch);
        break;
      }
      if (!pos) {
        pos = { x: key.x, y: key.y };
      }
      adicionadas.push({
        ...c,
        equipe: "jogador",
        x: pos.x,
        y: pos.y,
        jaAgida: false,
        viva: true,
        xpConcedida: 0,
      });
    }
    reg.estadoInicial.unidades.push(...adicionadas);
    for (const snap of reg.instantaneos) {
      snap.estado.unidades.push(...adicionadas.map((u) => ({ ...u })));
    }
  }

  /**
   * Key caminha para a direita e sai do mapa (transição → estágio seguinte).
   */
  async function animarSaidaParaDireita() {
    const key = estadoExibido.unidades.find((u) => u.id === "j1" && u.viva);
    if (!key) return;
    const y = key.y;
    const deX = renderizador.obterPosicaoVisual("j1")?.x ?? key.x;
    const paraX = estado.mapa.colunas + 1.35;
    const passos = Math.max(1, Math.ceil(paraX - deX));

    renderizador.travarUnidade("j1");
    for (let i = 1; i <= passos; i++) {
      const x0 = deX + (i - 1) * ((paraX - deX) / passos);
      const x1 = deX + i * ((paraX - deX) / passos);
      await aguardarMs(MS_POR_CELULA, (t) => {
        const s = suavizarEntradaSaida(t);
        const x = lerp(x0, x1, s);
        renderizador.definirPosicaoVisual("j1", x, y);
        renderizador.panPara(Math.min(x, estado.mapa.colunas - 0.5), y, 0.4);
      });
    }
    renderizador.definirPosicaoVisual("j1", paraX, y);
    await aguardarMs(260, (t) => {
      renderizador.definirAlphaUnidade("j1", 1 - t);
    });
    renderizador.destravarUnidade("j1");
  }

  /**
   * Coloca Key fora da tela à esquerda (antes da animação de chegada).
   */
  function prepararEntradaForaDaTela() {
    const key = estado.unidades.find((u) => u.id === "j1" && u.viva);
    if (!key) return;
    renderizador.travarUnidade("j1");
    renderizador.definirPosicaoVisual("j1", -1.35, key.y);
    renderizador.definirAlphaUnidade("j1", 0);
    renderizador.panPara(key.x, key.y, 1);
  }

  /**
   * Key entra pela esquerda no novo mapa (vindo da fase anterior).
   */
  async function animarEntradaPelaEsquerda() {
    const key = estado.unidades.find((u) => u.id === "j1" && u.viva);
    if (!key) return;
    const y = key.y;
    const deX = -1.35;
    const paraX = key.x;
    const passos = Math.max(1, Math.ceil(paraX - deX));

    renderizador.travarUnidade("j1");
    renderizador.definirPosicaoVisual("j1", deX, y);
    renderizador.definirAlphaUnidade("j1", 1);
    renderizador.panPara(Math.max(0, paraX * 0.35), y, 1);

    for (let i = 1; i <= passos; i++) {
      const x0 = deX + (i - 1) * ((paraX - deX) / passos);
      const x1 = deX + i * ((paraX - deX) / passos);
      await aguardarMs(MS_POR_CELULA, (t) => {
        const s = suavizarEntradaSaida(t);
        const x = lerp(x0, x1, s);
        renderizador.definirPosicaoVisual("j1", x, y);
        renderizador.panPara(x, y, 0.35);
      });
    }
    renderizador.definirPosicaoVisual("j1", paraX, y);
    renderizador.definirAlphaUnidade("j1", 1);
    renderizador.destravarUnidade("j1");
  }

  /**
   * Cenas de vínculo pós-captura pendentes neste estágio.
   * @param {number} indice
   * @returns {{ unidade: object, roteiro: object, marcar: () => void }[]}
   */
  function obterCenasCapturaPendentes(indice) {
    /** @type {{ unidade: object, roteiro: object, marcar: () => void }[]} */
    const pendentes = [];
    const capturadas = (estado.unidades || []).filter(
      (u) => u.viva && u.equipe === "jogador" && u.capturada,
    );

    if (indice === 2 && !jaFalouCenaSlimeCapturado) {
      const slime = capturadas.find((u) => u.classe === "slime");
      const roteiro = obterDialogoCenaCaptura("slime");
      if (slime && roteiro) {
        pendentes.push({
          unidade: slime,
          roteiro,
          marcar: () => {
            jaFalouCenaSlimeCapturado = true;
          },
        });
      }
    }

    if (indice === 3 && !jaFalouCenaSlimeGirlCapturada) {
      const girl = capturadas.find((u) => u.classe === "slimeGirl");
      const roteiro = obterDialogoCenaCaptura("slimeGirl");
      if (girl && roteiro) {
        pendentes.push({
          unidade: girl,
          roteiro,
          marcar: () => {
            jaFalouCenaSlimeGirlCapturada = true;
          },
        });
      }
    }

    return pendentes;
  }

  /**
   * @param {number} indice
   */
  async function aguardarCenasCapturaAoConcluir(indice) {
    const pendentes = obterCenasCapturaPendentes(indice);
    for (const cena of pendentes) {
      aquecerSprites([
        cena.roteiro.retrato,
        ...(cena.roteiro.linhas || [])
          .map((l) => (typeof l === "object" ? l.retrato : null))
          .filter(Boolean),
        cena.unidade.sprite,
      ]);
      await renderizador.focarSuave(
        cena.unidade.x + 0.5,
        cena.unidade.y + 0.5,
        { fracaoX: 0.5, fracaoY: 0.5 },
      );
      await dialogo.apresentar(cena.roteiro);
      cena.marcar();
    }
  }

  /**
   * Cena pós-vitória do estágio (ex.: Brekka no fim do 2) + vínculo de captura.
   * @param {number} indice
   */
  async function apresentarCenaAoConcluirEstagio(indice) {
    const estagio = obterEstagio(indice);
    const ocultasExistentes = (estado.unidades || []).filter(
      (u) => u.viva && u.ocultaAteCena,
    );
    const temCenaEstagio = Boolean(
      estagio?.dialogoAoConcluir ||
        estagio?.criarUnidadesAoConcluir ||
        ocultasExistentes.length,
    );
    const temCenaCaptura = obterCenasCapturaPendentes(indice).length > 0;
    if (!temCenaEstagio && !temCenaCaptura) {
      return;
    }

    limparUiCena();
    const key = estado.unidades.find((u) => u.id === "j1" && u.viva);

    if (estagio?.criarUnidadesAoConcluir) {
      const novas = estagio.criarUnidadesAoConcluir().map((u) => ({ ...u }));
      if (key) {
        const reservados = new Set();
        for (const u of novas) {
          const pos = encontrarTileSpawnLivre(estado, key, reservados);
          if (pos) {
            u.x = pos.x;
            u.y = pos.y;
            reservados.add(`${pos.x},${pos.y}`);
          } else {
            u.x = Math.min(estado.mapa.colunas - 1, key.x + 1);
            u.y = key.y;
          }
        }
      }

      aquecerSprites(novas.map((u) => u.sprite).filter(Boolean));
      const eventos = [
        {
          tipo: TIPOS_EVENTO.UNIDADES_REVELADAS,
          unidades: novas,
          motivo: "ocultaAteCena",
          manterAguardaRevelacao: true,
        },
      ];
      const apres = await diretor.apresentar(estado, eventos, {
        aoAtualizarEstado: aoAtualizarEstadoExibido,
      });
      if (!apres.cancelado) {
        acrescentarEventos(registro, eventos);
      }
      refrescarEstado();
      // snapVisual forçaria alpha 1 — mantém ocultas até revelarPeca no diálogo
      for (const u of novas) {
        const viva = estado.unidades.find((x) => x.id === u.id && x.viva);
        if (!viva) continue;
        renderizador.travarUnidade(viva.id);
        renderizador.definirPosicaoVisual(viva.id, viva.x, viva.y);
        renderizador.definirAlphaUnidade(viva.id, 0);
        renderizador.definirEscalaUnidade?.(viva.id, 0.92);
      }
      sincronizarPinsAlcance(estado);
    } else if (ocultasExistentes.length && key) {
      // Mantém espiãs na moita — o diálogo faz Chaves caminhar até lá (moverAte)
      for (const u of ocultasExistentes) {
        renderizador.travarUnidade(u.id);
        renderizador.definirPosicaoVisual(u.id, u.x, u.y);
        renderizador.definirAlphaUnidade(u.id, 0);
        renderizador.definirEscalaUnidade?.(u.id, 0.92);
      }
      sincronizarPinsAlcance(estado);
    }

    if (estagio?.dialogoAoConcluir) {
      aquecerSprites([
        estagio.dialogoAoConcluir.retrato,
        ...(estagio.dialogoAoConcluir.linhas || [])
          .map((l) => (typeof l === "object" ? l.retrato : null))
          .filter(Boolean),
      ]);
      await dialogo.apresentar(estagio.dialogoAoConcluir);
    }

    await aguardarCenasCapturaAoConcluir(indice);
  }

  async function tentarAvancarEstagio() {
    if (avancandoEstagio) return;
    if (camada === CAMADA.EXPLORACAO || camada === CAMADA.MAPA_MUNDO) return;
    if (!estado.encerrada || estado.vencedor !== "jogador") return;

    if (missaoAtiva) {
      avancandoEstagio = true;
      definirBloqueio(true);
      limparSelecaoVisual();
      selecionadaId = null;
      limparUiCena();
      await voltarDaMissaoParaCidade(true);
      avancandoEstagio = false;
      definirBloqueio(false);
      limparHoverJogador();
      sincronizarHud();
      return;
    }

    const indiceConcluido = indiceEstagio;
    avancandoEstagio = true;
    definirBloqueio(true);
    limparSelecaoVisual();
    selecionadaId = null;
    limparUiCena();

    await hud.mostrarBannerFase?.(
      `Estágio ${indiceConcluido} concluído`,
      "jogador",
      900,
    );
    hud.ocultarBannerFase?.();

    // Silêncio da batalha → OST de diálogo nas cenas pós-vitória
    const estagioConcluido = obterEstagio(indiceConcluido);
    const ostDialogo = faixaOstDialogoDoEstagio(indiceConcluido);
    await ost.fadeOut(900);
    const temCenaPos =
      Boolean(estagioConcluido?.dialogoAoConcluir) ||
      Boolean(estagioConcluido?.criarUnidadesAoConcluir) ||
      (estado.unidades || []).some((u) => u.viva && u.ocultaAteCena) ||
      obterCenasCapturaPendentes(indiceConcluido).length > 0;
    if (temCenaPos && ostDialogo) {
      ost.tocar(ostDialogo);
    }

    await apresentarCenaAoConcluirEstagio(indiceConcluido);

    marcarEstagioConcluido(progressoMundo, indiceConcluido);

    const aldeia = garantirEstadoAldeiaNoProgresso(progressoMundo);
    if (indiceConcluido >= 5) {
      desbloquearCidade(aldeia);
      marcarEstagioConcluido(progressoMundo, 6);
      registrarTurnoCidadeAposEstagio(aldeia, indiceConcluido);
    }

    await oferecerSaveEntreCapitulos();
    await autosaveSeHouverUltimoSlot();

    // Vitória → mapa mundial (aldeia / próximo capítulo escolhidos lá)
    const noMapa = deveEntrarModoCidade(progressoMundo)
      ? "aldeia"
      : noIdDoEstagio(indiceConcluido);
    await entrarMapaMundo({ noAtualId: noMapa, comCortina: true });

    avancandoEstagio = false;
    definirBloqueio(false);
    limparHoverJogador();
    sincronizarHud();
    sincronizarHudAldeia();
  }

  async function tentarRetornarMissaoSeDerrota() {
    if (!missaoAtiva) return;
    if (!estado.encerrada || estado.vencedor === "jogador") return;
    if (avancandoEstagio) return;
    avancandoEstagio = true;
    definirBloqueio(true);
    limparSelecaoVisual();
    selecionadaId = null;
    limparUiCena();
    await voltarDaMissaoParaCidade(false);
    avancandoEstagio = false;
    definirBloqueio(false);
    limparHoverJogador();
    sincronizarHud();
  }

  function definirBloqueio(ativo) {
    bloqueado = ativo;
    raiz.classList.toggle("esta-animando", ativo);
    if (ativo) limparHoverJogador();
    // Header (mute / estágio) permanece usável durante diálogo e animações
    hud.definirSeletorEstagioHabilitado?.(
      !avancandoEstagio && !uiSaves.estaAberto(),
    );
    sincronizarHud();
  }

  function limparSelecaoJogador() {
    tilesMovimento = null;
    caminhos = null;
    alcancesMovimento = null;
    tilesAtaque = null;
    caminhoGhost = null;
    destinoGhost = null;
    arrasteVisual = null;
    separarAlvoId = null;
    idsDestaqueSeparar = null;
    indiceItemCuraPendente = null;
  }

  function temMovimentoPendente() {
    if (!selecionadaId || !posOrigem || cursorAntesMovimentoPendente == null) {
      return false;
    }
    const u = estado.unidades.find((n) => n.id === selecionadaId);
    if (!u?.viva || u.jaAgida) return false;
    return u.x !== posOrigem.x || u.y !== posOrigem.y;
  }

  function sairModoSeparar() {
    separarAlvoId = null;
    idsDestaqueSeparar = null;
    const u = selecionadaId
      ? estado.unidades.find((n) => n.id === selecionadaId)
      : null;
    if (u && podeAgir(estado, u) && temMovimentoPendente()) {
      const origemGuardada = { x: posOrigem.x, y: posOrigem.y };
      entrarPosMovimento(u.id);
      posOrigem = origemGuardada;
      sincronizarHud();
      return;
    }
    if (u && podeAgir(estado, u)) {
      selecionarUnidade(u);
    } else {
      modo = MODO.LIVRE;
      limparSelecaoJogador();
      sincronizarHud();
    }
  }

  function limparSelecaoVisual() {
    limparSelecaoJogador();
    pinsAlcanceInimigo.limpar();
  }

  /**
   * Recalcula união dos pins a partir do estado lógico ou do exibido (animação).
   * @param {object} [estadoFonte]
   */
  function sincronizarPinsAlcance(estadoFonte = estado) {
    pinsAlcanceInimigo.sincronizar(estadoFonte);
  }

  /**
   * Toggle de pin sem derrubar os demais; permite múltiplos inimigos.
   * Com aliado ativo, só pina — não troca a seleção de movimento.
   */
  function alternarAlcanceInimigo(inimigo) {
    const ligado = pinsAlcanceInimigo.alternar(inimigo, estado);

    const aliadoAtivo =
      selecionadaId &&
      (() => {
        const s = estado.unidades.find((u) => u.id === selecionadaId);
        return s && s.equipe === "jogador" && podeAgir(estado, s);
      })();

    if (!aliadoAtivo) {
      if (ligado) {
        selecionadaId = inimigo.id;
        limparSelecaoJogador();
        modo = MODO.LIVRE;
        posOrigem = null;
      } else if (selecionadaId === inimigo.id) {
        selecionadaId = null;
        limparSelecaoJogador();
        modo = MODO.LIVRE;
        posOrigem = null;
      }
    }

    sincronizarHud();
  }

  function movimentoSelecao() {
    if (!caminhos || !alcancesMovimento) return null;
    return { alcances: alcancesMovimento, caminhos };
  }

  function planoAtaqueEmInimigo(selecionada, alvo) {
    if (!selecionada || !alvo) return null;
    return encontrarPosicaoAtaque(estado, selecionada, alvo, movimentoSelecao());
  }

  function selecionarUnidade(unidade) {
    const idAntes = selecionadaId;
    selecionadaId = unidade?.id ?? null;
    limparSelecaoJogador();
    modo = MODO.LIVRE;
    posOrigem = null;
    if (!unidade || unidade.id !== idAntes) {
      cursorAntesMovimentoPendente = null;
    }

    if (unidade && podeAgir(estado, unidade) && !bloqueado) {
      const mov = calcularMovimento(estado, unidade);
      tilesMovimento = new Set(mov.alcances.keys());
      caminhos = mov.caminhos;
      alcancesMovimento = mov.alcances;
      tilesAtaque = calcularTilesAtaqueDeMovimento(estado, unidade, mov.alcances);
      posOrigem = { x: unidade.x, y: unidade.y };
      if (
        ataquesBloqueadosPorCaptura() &&
        podeTentarCapturaAgora(estado, unidade)
      ) {
        modo = MODO.ESCOLHENDO_CAPTURA;
      }
    }

    if (!unidade || unidade.id !== idAntes) {
      hud.fecharMochila?.();
    }

    if (
      unidade?.viva &&
      unidade.equipe === "jogador" &&
      unidade.id !== idAntes &&
      renderizador.focarSuave
    ) {
      void renderizador.focarSuave(unidade.x + 0.5, unidade.y + 0.5, {
        fracaoX: 0.5,
        fracaoY: 0.5,
        duracaoMinMs: MS_CAMERA_SELECAO_MIN,
        duracaoMaxMs: MS_CAMERA_SELECAO_MAX,
        duracaoPorTile: MS_CAMERA_SELECAO_POR_TILE,
      });
    }

    sincronizarHud();
  }

  async function atacarComCaminho(selecionada, alvo) {
    if (ataquesBloqueadosPorCaptura()) {
      if (podeTentarCapturaAgora(estado, selecionada)) {
        await capturarComCaminho(selecionada, alvo);
      }
      return false;
    }
    const plano = planoAtaqueEmInimigo(selecionada, alvo);
    if (!plano) return false;

    const caminhosPreferidos = new Map();
    caminhosPreferidos.set(
      `${selecionada.id}:${plano.x},${plano.y}`,
      plano.caminho,
    );

    const ok = await emitirComando(
      {
        tipo: "moverAtacar",
        unidadeId: selecionada.id,
        x: plano.x,
        y: plano.y,
        alvoId: alvo.id,
      },
      { caminhosPreferidos },
    );
    if (ok) selecionarUnidade(null);
    return ok;
  }

  function sincronizarHud() {
    const emExploracao = camada === CAMADA.EXPLORACAO;
    const emMapa = camada === CAMADA.MAPA_MUNDO;
    const liderExp = emExploracao
      ? estado.unidades.find((u) => u.id === "j1" && u.viva)
      : null;
    const unidade = emExploracao
      ? liderExp
      : selecionadaId
        ? estado.unidades.find((u) => u.id === selecionadaId)
        : null;
    const estagio = obterEstagio(indiceEstagio);
    const area = contextoArea?.area;
    if (emMapa) {
      hud.atualizarTituloExploracao?.("Mapa mundial");
    } else if (emExploracao && area) {
      hud.atualizarTituloExploracao?.(area.nome || estagio?.nome);
    } else {
      hud.atualizarTitulo?.(estagio);
    }
    sincronizarFichaMundo();
    if (emMapa || emExploracao) {
      hud.atualizarFaseExploracao?.();
      hud.atualizarBanner?.(
        { ...estado, encerrada: false },
        {
          estagioAtual: indiceEstagio,
          total: totalEstagios(),
          transicaoEstagio: avancandoEstagio,
        },
      );
    } else {
      hud.atualizarFase(estado);
      hud.atualizarBanner(estado, {
        estagioAtual: indiceEstagio,
        total: totalEstagios(),
        transicaoEstagio: avancandoEstagio,
      });
    }
    hud.definirRewind(
      !emExploracao && !emMapa && !estaNoPresente(registro),
    );
    raiz.classList.toggle("esta-exploracao", emExploracao);
    raiz.classList.toggle("esta-mapa-mundo", emMapa);

    if (emMapa || emExploracao) {
      hud.atualizarTimelineVisivel?.(false);
      hud.atualizarBotoes({
        podeEsperar: false,
        podeSeparar: false,
        mostrarSeparar: false,
        podeTrocarLider: false,
        mostrarTrocarLider: false,
        podeCancelarMovimento: false,
        podeFimFase: false,
        noPresente: true,
        encerrada: true,
        mostrarCapturar: false,
        podeCapturar: false,
        mostrarFalar: false,
        podeFalar: false,
        mostrarMochila: Boolean(
          !emMapa &&
            unidade &&
            Array.isArray(unidade.itens) &&
            unidade.itens.length > 0,
        ),
        podeMochila: Boolean(
          !emMapa &&
            unidade &&
            !bloqueado &&
            Array.isArray(unidade.itens) &&
            unidade.itens.length > 0,
        ),
        podeSalvar: !avancandoEstagio && !uiSaves.estaAberto(),
        podeCarregar: !avancandoEstagio && !uiSaves.estaAberto(),
        podeReiniciar: !avancandoEstagio && !uiSaves.estaAberto(),
        podeEliminarInimigos: false,
        unidadeIdAcoesMapa: null,
      });
      sincronizarHudAldeia();
      return;
    }

    sincronizarHudAldeia();

    const noPresente = estaNoPresente(registro);
    const liderSel = unidade ? liderDoGrupo(estado, unidade) : null;
    const passageiroPodeEsperar =
      Boolean(unidade) &&
      Boolean(liderSel) &&
      liderSel.id !== unidade.id &&
      !unidade.jaAgida &&
      !grupoEstaAgido(estado, unidade) &&
      modo === MODO.POS_MOVIMENTO;
    const podeEsperar =
      !estado.encerrada &&
      !bloqueado &&
      unidade &&
      (passageiroPodeEsperar ||
        (podeAgir(estado, unidade) &&
          (modo === MODO.POS_MOVIMENTO ||
            modo === MODO.LIVRE ||
            modo === MODO.ESCOLHENDO_ATAQUE ||
            modo === MODO.ESCOLHENDO_CAPTURA)));

    const tamanhoGrupo = unidade ? listarGrupoDaUnidade(estado, unidade).length : 0;
    const emSeparar =
      modo === MODO.ESCOLHENDO_SEPARAR_MEMBRO ||
      modo === MODO.ESCOLHENDO_SEPARAR_TILE;
    const emTrocarLider = modo === MODO.ESCOLHENDO_LIDER;
    const podeSeparar =
      !estado.encerrada &&
      !bloqueado &&
      unidade &&
      podeAgir(estado, unidade) &&
      tamanhoGrupo >= 2 &&
      (modo === MODO.LIVRE ||
        modo === MODO.POS_MOVIMENTO ||
        modo === MODO.ESCOLHENDO_ATAQUE ||
        emSeparar);
    const podeTrocarLider =
      !estado.encerrada &&
      !bloqueado &&
      unidade &&
      podeAgir(estado, unidade) &&
      tamanhoGrupo >= 2 &&
      (modo === MODO.LIVRE ||
        modo === MODO.POS_MOVIMENTO ||
        modo === MODO.ESCOLHENDO_ATAQUE ||
        emTrocarLider);

    const podeCancelarMov =
      !estado.encerrada &&
      !bloqueado &&
      (podeCancelarMovimento() || emSeparar);

    const podeFim =
      !estado.encerrada && !bloqueado && estado.fase === "jogador";

    const mostrarCapturar = Boolean(
      unidade && podeTentarCapturaAgora(estado, unidade),
    );
    const livres = slotsCriaturaLivres(estado);
    const maxSlots = slotsCriaturaMax(estado);
    const podeCapturarBtn =
      mostrarCapturar &&
      !bloqueado &&
      podeAgir(estado, unidade) &&
      (modo === MODO.LIVRE ||
        modo === MODO.POS_MOVIMENTO ||
        modo === MODO.ESCOLHENDO_CAPTURA);

    const alvosTalk = unidade ? alvosFala(estado, unidade) : [];
    const mostrarFalar = alvosTalk.length > 0;
    const podeFalarBtn =
      mostrarFalar &&
      !bloqueado &&
      unidade &&
      podeAgir(estado, unidade) &&
      (modo === MODO.LIVRE ||
        modo === MODO.POS_MOVIMENTO ||
        modo === MODO.ESCOLHENDO_FALA);

    const mostrarMochila = Boolean(
      unidade &&
        unidade.equipe === "jogador" &&
        Array.isArray(unidade.itens) &&
        unidade.itens.length > 0,
    );
    const podeMochilaBtn =
      mostrarMochila &&
      !bloqueado &&
      !estado.encerrada &&
      (modo === MODO.LIVRE ||
        modo === MODO.POS_MOVIMENTO ||
        modo === MODO.ESCOLHENDO_ATAQUE ||
        modo === MODO.ESCOLHENDO_CAPTURA);

    hud.atualizarTimelineVisivel?.(Boolean(estado.timelineDesbloqueada), {
      forcarPresente: !noPresente,
    });

    hud.atualizarBotoes({
      podeEsperar: Boolean(podeEsperar),
      podeSeparar: Boolean(podeSeparar),
      mostrarSeparar: tamanhoGrupo >= 2,
      podeTrocarLider: Boolean(podeTrocarLider),
      mostrarTrocarLider: tamanhoGrupo >= 2,
      podeCancelarMovimento: Boolean(podeCancelarMov),
      podeFimFase: podeFim,
      noPresente,
      encerrada: estado.encerrada,
      mostrarCapturar,
      podeCapturar: Boolean(podeCapturarBtn),
      textoCapturar:
        maxSlots > 0 ? `Capturar (${livres}/${maxSlots})` : "Capturar",
      mostrarFalar,
      podeFalar: Boolean(podeFalarBtn),
      mostrarMochila,
      podeMochila: Boolean(podeMochilaBtn),
      podeSalvar: !avancandoEstagio && !uiSaves.estaAberto(),
      podeCarregar: !avancandoEstagio && !uiSaves.estaAberto(),
      podeReiniciar: !avancandoEstagio && !uiSaves.estaAberto(),
      podeEliminarInimigos: Boolean(
        !bloqueado &&
          !avancandoEstagio &&
          !estado.encerrada &&
          estado.fase === "jogador" &&
          listarInimigosEliminaveis(estado).length > 0,
      ),
      unidadeIdAcoesMapa: selecionadaId,
    });

    hud.atualizarScrubber({
      cursor: registro.cursor,
      head: indiceHead(registro),
      marcasFase: indicesFase(registro),
    });

    const ctxBag = {
      podeAgir: Boolean(
        unidade &&
          !bloqueado &&
          podeAgir(estado, unidade) &&
          !estado.encerrada,
      ),
      timelineDesbloqueada: Boolean(estado.timelineDesbloqueada),
    };
    if (hud.mochilaAberta?.()) {
      hud.sincronizarMochila?.(unidade?.viva ? unidade : null, ctxBag);
    }
  }

  function contextoMochilaAtual() {
    const unidade = selecionadaId
      ? estado.unidades.find((u) => u.id === selecionadaId)
      : null;
    return {
      unidade,
      ctx: {
        podeAgir: Boolean(
          unidade &&
            !bloqueado &&
            podeAgir(estado, unidade) &&
            !estado.encerrada,
        ),
        timelineDesbloqueada: Boolean(estado.timelineDesbloqueada),
      },
    };
  }

  function alternarMochila() {
    if (bloqueado || estado.encerrada) return;
    if (hud.mochilaAberta?.()) {
      hud.fecharMochila?.();
      return;
    }
    const { unidade, ctx } = contextoMochilaAtual();
    if (!unidade?.viva || unidade.equipe !== "jogador") return;
    hud.abrirMochila?.(unidade, ctx);
  }

  function todosAliadosAgiram(est) {
    const aliados = est.unidades.filter(
      (u) =>
        u.viva &&
        u.equipe === "jogador" &&
        !u.ocultaAteCena &&
        !u.estrutura,
    );
    return aliados.length > 0 && aliados.every((u) => u.jaAgida);
  }

  /**
   * Debug: derrota inimigos visíveis via pipeline de eventos (ondas/história seguem).
   */
  async function comandoEliminarInimigosVisiveis() {
    if (bloqueado || estado.encerrada || avancandoEstagio) return;
    if (estado.fase !== "jogador") return;

    prepararBranch(registro);
    refrescarEstado();
    const estadoAntes = estado;
    const resultado = eventosEliminarInimigosVisiveis(estadoAntes);
    if (!resultado.ok) {
      console.warn("[batalha-tatica]", resultado.erro);
      return;
    }
    if (!resultado.eventos.length) return;

    definirBloqueio(true);
    limparSelecaoJogador();
    selecionarUnidade(null);

    const apres = await diretor.apresentar(estadoAntes, resultado.eventos, {
      aoAtualizarEstado: aoAtualizarEstadoExibido,
    });
    if (apres.cancelado) {
      refrescarEstado();
      renderizador.snapVisual(estado);
      sincronizarPinsAlcance(estado);
      definirBloqueio(false);
      sincronizarHud();
      return;
    }

    acrescentarEventos(registro, resultado.eventos);
    refrescarEstado();
    renderizador.snapVisual(estado);
    sincronizarPinsAlcance(estado);

    await tentarRevelarOnda2SePendente();
    await tentarRevelarIrmasEOnda2Estagio2();
    await garantirOnda2SeAguardaSemInimigos();
    await tentarFugaRivalAposDerrota(resultado.eventos);

    definirBloqueio(false);
    sincronizarHud();

    if (estado.encerrada && estado.vencedor === "jogador") {
      await tentarAvancarEstagio();
    } else if (estado.encerrada) {
      await tentarRetornarMissaoSeDerrota();
    }
  }

  /**
   * Evita softlock: aguardaRevelacao sem inimigos vivos e sem onda 2 spawnada.
   */
  async function garantirOnda2SeAguardaSemInimigos() {
    if (!estado.aguardaRevelacao) return;
    const vivos = listarInimigosEliminaveis(estado);
    if (vivos.length) return;
    const estagio = obterEstagio(indiceEstagio);
    const novas = estagio?.criarUnidadesOnda2?.();
    if (!novas?.length) return;
    if (novas.every((u) => estado.unidades.some((x) => x.id === u.id))) {
      return;
    }
    // Estágio 2 tem cutscene própria; estágio 1 só spawna a onda
    if (indiceEstagio === 2) {
      await tentarRevelarIrmasEOnda2Estagio2();
      return;
    }
    await revelarOnda2Estagio();
  }

  /**
   * Resolve, anima e só então grava no histórico.
   * @param {object} comando
   * @param {{ caminhosPreferidos?: Map<string, object[]> }} [opcoes]
   */
  async function emitirComando(comando, opcoes = {}) {
    if (bloqueado) return false;

    prepararBranch(registro);
    refrescarEstado();
    const estadoAntes = estado;

    if (
      (comando.tipo === "atacar" || comando.tipo === "moverAtacar") &&
      ataquesBloqueadosPorCaptura()
    ) {
      console.warn("[batalha-tatica]", "Ataque bloqueado — use Capturar");
      return false;
    }

    let comandoFinal = comando;
    if (
      (comando.tipo === "atacar" || comando.tipo === "moverAtacar") &&
      comando.alvoId &&
      devePreservarUltimoSlimeParaCaptura(estadoAntes, comando.alvoId)
    ) {
      comandoFinal = { ...comando, hpMinimoRestante: 1 };
    }

    const resultado = resolverComando(estadoAntes, comandoFinal);
    if (!resultado.ok) {
      console.warn("[batalha-tatica]", resultado.erro);
      return false;
    }
    if (!resultado.eventos.length) return true;

    definirBloqueio(true);
    limparSelecaoJogador();

    const apres = await diretor.apresentar(estadoAntes, resultado.eventos, {
      ...opcoes,
      aoAtualizarEstado: aoAtualizarEstadoExibido,
    });

    if (apres.cancelado) {
      refrescarEstado();
      renderizador.snapVisual(estado);
      sincronizarPinsAlcance(estado);
      definirBloqueio(false);
      return false;
    }

    acrescentarEventos(registro, resultado.eventos);
    refrescarEstado();
    renderizador.snapVisual(estado);
    sincronizarPinsAlcance(estado);

    if (
      forcarCapturaAtivo &&
      resultado.eventos.some(
        (e) => e.tipo === TIPOS_EVENTO.CAPTURA_RESOLVIDA && e.sucesso,
      )
    ) {
      forcarCapturaAtivo = false;
    }

    await tentarCenaRevelacaoAposItem(resultado.eventos);
    await tentarRevelarOnda2SePendente();
    await tentarRevelarIrmasEOnda2Estagio2();
    await tentarFugaRivalAposDerrota(resultado.eventos);

    definirBloqueio(false);
    sincronizarHud();

    if (estado.encerrada && estado.vencedor === "jogador") {
      await tentarAvancarEstagio();
      return true;
    }
    if (estado.encerrada) {
      await tentarRetornarMissaoSeDerrota();
      return true;
    }

    if (
      estado.fase === "jogador" &&
      !estado.encerrada &&
      todosAliadosAgiram(estado)
    ) {
      selecionarUnidade(null);
      await comandoFimFase();
    }

    return true;
  }

  /**
   * @param {object} estadoFonte
   * @param {object} morta
   * @returns {object | null}
   */
  function acharRivalFugitiva(estadoFonte, morta) {
    if (!estadoFonte || morta?.classe !== "goblinRival") return null;
    return (
      estadoFonte.unidades.find(
        (u) =>
          u.viva &&
          u.classe === "goblinRival" &&
          !u.estrutura &&
          u.id !== morta.id,
      ) || null
    );
  }

  /**
   * Logo após a morte: rival viva fala (a fuga anima no fim do lote de eventos).
   * @param {object} estadoFonte
   * @param {object} morta
   */
  async function agendarDialogoFugaRival(estadoFonte, morta) {
    if (jaRivalFugiuAviso || pendenteFugaRivalId) return;
    if (indiceEstagio !== 5) return;
    const fugitiva = acharRivalFugitiva(estadoFonte, morta);
    if (!fugitiva) return;

    pendenteFugaRivalId = fugitiva.id;
    limparUiCena();
    if (renderizador.focarSuave) {
      await renderizador.focarSuave(fugitiva.x + 0.5, fugitiva.y + 0.5, {
        fracaoX: 0.5,
        fracaoY: 0.5,
      });
    }
    const retrato =
      obterRetratoUnidade(fugitiva) || DIALOGO_RIVAL_FUGE_AVISAR_CHEFE.retrato;
    const falante = fugitiva.nome || "Rival";
    const roteiro = {
      ...DIALOGO_RIVAL_FUGE_AVISAR_CHEFE,
      falante,
      retrato,
      linhas: (DIALOGO_RIVAL_FUGE_AVISAR_CHEFE.linhas || []).map((l) => {
        if (l?.modo === "narracao") {
          return { ...l, camera: fugitiva.id };
        }
        return {
          ...l,
          falante,
          retrato,
          camera: fugitiva.id,
        };
      }),
    };
    aquecerSprites([retrato, fugitiva.sprite].filter(Boolean));
    await dialogo.apresentar(roteiro);
    limparUiCena();
  }

  /**
   * Estágio 5: após o lote, a rival que avisou some (fade espelho da entrada).
   * @param {object[]} eventosRecentes
   */
  async function tentarFugaRivalAposDerrota(eventosRecentes) {
    if (jaRivalFugiuAviso) return;
    if (indiceEstagio !== 5) return;

    // Fallback se a morte não passou por aoAposDerrota (ex.: lote sem callback)
    if (!pendenteFugaRivalId) {
      const evMorte = (eventosRecentes || []).find((e) => {
        if (e.tipo !== TIPOS_EVENTO.UNIDADE_DERROTADA) return false;
        if (e.motivo === "fuga") return false;
        if (e.classe === "goblinRival") return true;
        const u = estado.unidades.find((n) => n.id === e.unidadeId);
        return u?.classe === "goblinRival";
      });
      if (evMorte) {
        const morta =
          estado.unidades.find((n) => n.id === evMorte.unidadeId) || {
            id: evMorte.unidadeId,
            classe: evMorte.classe || "goblinRival",
          };
        await agendarDialogoFugaRival(estado, morta);
      }
    }

    const idFuga = pendenteFugaRivalId;
    if (!idFuga) return;

    const fugitiva = estado.unidades.find(
      (u) => u.id === idFuga && u.viva && u.classe === "goblinRival",
    );
    if (!fugitiva) {
      pendenteFugaRivalId = null;
      return;
    }

    jaRivalFugiuAviso = true;
    pendenteFugaRivalId = null;
    definirBloqueio(true);

    const eventosFuga = [
      {
        tipo: TIPOS_EVENTO.UNIDADE_DERROTADA,
        unidadeId: fugitiva.id,
        classe: fugitiva.classe,
        motivo: "fuga",
      },
    ];
    const aindaInimigos = estado.unidades.some(
      (u) =>
        u.viva &&
        u.equipe === "inimigo" &&
        !u.estrutura &&
        u.id !== fugitiva.id,
    );
    if (!aindaInimigos && !estado.aguardaRevelacao) {
      eventosFuga.push({
        tipo: TIPOS_EVENTO.PARTIDA_ENCERRADA,
        vencedor: "jogador",
      });
    }

    const apres = await diretor.apresentar(estado, eventosFuga, {
      aoAtualizarEstado: aoAtualizarEstadoExibido,
    });
    if (!apres.cancelado) {
      acrescentarEventos(registro, eventosFuga);
      refrescarEstado();
      renderizador.snapVisual(estado);
      sincronizarPinsAlcance(estado);
    } else {
      jaRivalFugiuAviso = false;
      pendenteFugaRivalId = fugitiva.id;
      renderizador.destravarUnidade?.(fugitiva.id);
    }
  }

  /**
   * Estágio 1: coletar espada → diálogo (lâmina + status) → slime entra + diálogo.
   * @param {object[]} eventosRecentes
   */
  async function tentarCenaRevelacaoAposItem(eventosRecentes) {
    const estagio = obterEstagio(indiceEstagio);
    if (!estagio?.revelarAposColetarItem || !estagio.criarUnidadesReveladas) {
      return;
    }
    if (!estado.aguardaRevelacao) return;

    const tipoAlvo = estagio.revelarAposColetarItem;
    const coletou = (eventosRecentes || []).some(
      (e) =>
        e.tipo === TIPOS_EVENTO.ITEM_COLETADO && e.tipoItem === tipoAlvo,
    );
    if (!coletou) return;

    definirBloqueio(true);

    // Espada em mão: analisa lâmina + próprio status (antes do slime).
    if (estagio.dialogoAposColetarItem) {
      const heroi = estado.unidades.find((u) => u.id === "j1");
      if (heroi) {
        await renderizador.enquadrarSuave(heroi.x + 0.5, heroi.y + 0.5);
      }
      await dialogo.apresentar(estagio.dialogoAposColetarItem);
      limparUiCena();
    }

    const novas = estagio.criarUnidadesReveladas();
    if (!novas?.length) {
      definirBloqueio(false);
      return;
    }
    if (novas.every((u) => estado.unidades.some((x) => x.id === u.id))) {
      definirBloqueio(false);
      return;
    }

    const zoomAntes = renderizador.zoom;
    const eventos = [
      {
        tipo: TIPOS_EVENTO.UNIDADES_REVELADAS,
        unidades: novas.map((u) => ({ ...u })),
        motivo: "entradaCinematica",
        // Mantém aguarda até o 2º slime (onda 2) aparecer
        manterAguardaRevelacao: Boolean(estagio.criarUnidadesOnda2),
      },
    ];

    const estadoAntes = estado;
    const apres = await diretor.apresentar(estadoAntes, eventos, {
      aoAtualizarEstado: aoAtualizarEstadoExibido,
    });
    if (apres.cancelado) {
      refrescarEstado();
      renderizador.snapVisual(estado);
      return;
    }

    acrescentarEventos(registro, eventos);
    refrescarEstado();
    renderizador.snapVisual(estado);
    sincronizarPinsAlcance(estado);

    const foco = novas[0];
    if (foco) {
      await renderizador.enquadrarSuave(
        foco.x + 0.5,
        foco.y + 0.5,
        ZOOM_CENA_EMBOSCADA,
      );
    } else {
      await renderizador.definirZoomSuave(ZOOM_CENA_EMBOSCADA);
    }
    sincronizarZoomHud();

    if (estagio.dialogoAposRevelacaoItem) {
      await dialogo.apresentar(estagio.dialogoAposRevelacaoItem);
    }
    await garantirCenaAvancoSlimeAposDialogo();

    // Slime avançou na cutscene — marca ação dele e devolve o foco/turno ao jogador
    const slimeCena = estado.unidades.find(
      (u) => u.viva && foco && u.id === foco.id,
    );
    const heroi = estado.unidades.find((u) => u.id === "j1" && u.viva);
    if (slimeCena && !slimeCena.jaAgida) {
      const evAgida = [
        { tipo: TIPOS_EVENTO.UNIDADE_AGIDA, unidadeId: slimeCena.id },
      ];
      const apresAgida = await diretor.apresentar(estado, evAgida, {
        aoAtualizarEstado: aoAtualizarEstadoExibido,
      });
      if (!apresAgida.cancelado) {
        acrescentarEventos(registro, evAgida);
        refrescarEstado();
        renderizador.snapVisual(estado);
      }
    }
    if (heroi) {
      await renderizador.enquadrarSuave(
        heroi.x + 0.5,
        heroi.y + 0.5,
        zoomAntes,
        { fracaoX: 0.5, fracaoY: FRACAO_Y_FOCO_DIALOGO },
      );
      await hud.mostrarBannerFase?.(
        `Turno ${estado.turno}`,
        "jogador",
        1100,
        { subtitulo: "Fase do jogador" },
      );
      hud.ocultarBannerFase?.();
    } else {
      await renderizador.definirZoomSuave(zoomAntes);
    }
    sincronizarZoomHud();
  }

  /**
   * Estágio 1 — segundo slime entra após o diálogo "Vish…".
   */
  async function revelarOnda2Estagio() {
    const estagio = obterEstagio(indiceEstagio);
    const novas = estagio?.criarUnidadesOnda2?.();
    if (!novas?.length) return;
    if (novas.every((u) => estado.unidades.some((x) => x.id === u.id))) {
      return;
    }

    definirBloqueio(true);
    aquecerSprites(novas.map((u) => u.sprite).filter(Boolean));
    const zoomAntes = renderizador.zoom;
    const eventos = [
      {
        tipo: TIPOS_EVENTO.UNIDADES_REVELADAS,
        unidades: novas.map((u) => ({ ...u })),
        motivo: "entradaCinematica",
      },
    ];

    const apres = await diretor.apresentar(estado, eventos, {
      aoAtualizarEstado: aoAtualizarEstadoExibido,
    });
    if (apres.cancelado) {
      refrescarEstado();
      renderizador.snapVisual(estado);
      return;
    }

    acrescentarEventos(registro, eventos);
    refrescarEstado();
    renderizador.snapVisual(estado);
    sincronizarPinsAlcance(estado);

    const foco = estado.unidades.find((u) => u.viva && u.id === novas[0].id);
    if (foco) {
      await renderizador.enquadrarSuave(
        foco.x + 0.5,
        foco.y + 0.5,
        ZOOM_CENA_EMBOSCADA,
      );
      await aguardarMs(420);
      await renderizador.enquadrarSuave(
        foco.x + 0.5,
        foco.y + 0.5,
        zoomAntes,
      );
      sincronizarZoomHud();
    }
  }

  async function tentarRevelarOnda2SePendente() {
    if (!pendenteOnda2AposDialogo) return;
    pendenteOnda2AposDialogo = false;
    await revelarOnda2Estagio();
  }

  /**
   * Estágio 2 — limpa onda 1 → exploração livre na moita (ou cutscene se já investigou).
   * @param {{ forcado?: boolean }} [opcoes]
   */
  async function tentarRevelarIrmasEOnda2Estagio2(opcoes = {}) {
    if (indiceEstagio !== 2) return;
    if (!estado.aguardaRevelacao) return;
    const geracao = geracaoEstagio;
    const estagio = obterEstagio(indiceEstagio);
    const novas = estagio?.criarUnidadesOnda2?.();
    if (!novas?.length) return;
    if (novas.every((u) => estado.unidades.some((x) => x.id === u.id))) {
      return;
    }
    const inimigosVivos = estado.unidades.filter(
      (u) => u.viva && u.equipe === "inimigo" && !u.estrutura,
    );
    if (inimigosVivos.length) return;

    // Sem investigar ainda: abre exploração livre até a moita
    if (
      !opcoes.forcado &&
      !progressoMundo.investigacoesFeitas.includes("inv-moita-irmas")
    ) {
      await entrarExploracaoMissao(["inv-moita-irmas", "inv-moita-irmas-sul"], {
        mensagem: "Os slimes caíram. Investigue a moita onde o slime batia.",
      });
      if (geracao !== geracaoEstagio || indiceEstagio !== 2) return;
      const ostDialogo = faixaOstDialogoDoEstagio(2);
      if (ostDialogo) {
        await ost.fadeOut(600);
        if (geracao !== geracaoEstagio || indiceEstagio !== 2) return;
        ost.tocar(ostDialogo);
      }
      return;
    }

    definirBloqueio(true);
    limparUiCena();
    aquecerSprites([
      DIALOGO_ESTAGIO_2_REVELAR_IRMAS.retrato,
      ...(DIALOGO_ESTAGIO_2_REVELAR_IRMAS.linhas || [])
        .map((l) => (typeof l === "object" ? l.retrato : null))
        .filter(Boolean),
      ...novas.map((u) => u.sprite).filter(Boolean),
    ]);

    // Silêncio da batalha enquanto investiga a moita
    await ost.fadeOut(900);
    if (geracao !== geracaoEstagio || indiceEstagio !== 2) return;

    await dialogo.apresentar(DIALOGO_ESTAGIO_2_REVELAR_IRMAS);
    if (geracao !== geracaoEstagio || indiceEstagio !== 2) return;

    // Volta o BGM de luta com a onda 2
    await ost.fadeOut(700);
    if (geracao !== geracaoEstagio || indiceEstagio !== 2) return;
    if (estagio.ostBatalha) {
      ost.tocar(estagio.ostBatalha);
    }

    await revelarOnda2Estagio();
    if (geracao !== geracaoEstagio || indiceEstagio !== 2) return;

    // Volta à câmera tática (orto +45°) ao retomar o combate
    camada = CAMADA.BATALHA;
    exploracaoMissao = false;
    raiz.classList.remove("esta-exploracao");
    renderizador.definirCamadaCamera?.(CAMADA.BATALHA);

    const heroi = estado.unidades.find((u) => u.id === "j1" && u.viva);
    if (heroi) {
      await renderizador.enquadrarSuave(heroi.x + 0.5, heroi.y + 0.5, undefined, {
        fracaoX: 0.5,
        fracaoY: FRACAO_Y_FOCO_DIALOGO,
      });
      if (geracao !== geracaoEstagio || indiceEstagio !== 2) return;
      await hud.mostrarBannerFase?.(
        `Turno ${estado.turno}`,
        "jogador",
        1100,
        { subtitulo: "Fase do jogador" },
      );
      hud.ocultarBannerFase?.();
    }
    if (geracao !== geracaoEstagio || indiceEstagio !== 2) return;
    definirBloqueio(false);
    sincronizarHud();
  }

  /**
   * Hold Space / toque → 2× só durante a animação da fase inimiga.
   * @returns {() => void} soltar / limpar
   */
  function ativarHoldAceleracaoFaseInimiga() {
    let ativo = true;
    let espaco = false;
    let ponteiro = false;

    function sincronizar() {
      if (!ativo) return;
      if (dialogo.estaAberto()) {
        definirEscalaTempo(1);
        return;
      }
      definirEscalaTempo(espaco || ponteiro ? 2 : 1);
    }

    function aoKeyDown(ev) {
      if (!ativo || ev.repeat) return;
      if (ev.key !== " " && ev.code !== "Space") return;
      if (dialogo.estaAberto()) return;
      ev.preventDefault();
      espaco = true;
      sincronizar();
    }

    function aoKeyUp(ev) {
      if (ev.key !== " " && ev.code !== "Space") return;
      espaco = false;
      sincronizar();
    }

    function aoPointerDown(ev) {
      if (!ativo || ev.button !== 0) return;
      if (dialogo.estaAberto()) return;
      ponteiro = true;
      try {
        ev.currentTarget?.setPointerCapture?.(ev.pointerId);
      } catch {
        // ignore
      }
      sincronizar();
    }

    function aoPointerUp() {
      ponteiro = false;
      sincronizar();
    }

    function aoBlur() {
      espaco = false;
      ponteiro = false;
      sincronizar();
    }

    const arena = hud.el.arena;
    window.addEventListener("keydown", aoKeyDown, true);
    window.addEventListener("keyup", aoKeyUp, true);
    window.addEventListener("blur", aoBlur);
    arena?.addEventListener("pointerdown", aoPointerDown);
    arena?.addEventListener("pointerup", aoPointerUp);
    arena?.addEventListener("pointercancel", aoPointerUp);
    arena?.addEventListener("lostpointercapture", aoPointerUp);

    return () => {
      ativo = false;
      espaco = false;
      ponteiro = false;
      resetarEscalaTempo();
      window.removeEventListener("keydown", aoKeyDown, true);
      window.removeEventListener("keyup", aoKeyUp, true);
      window.removeEventListener("blur", aoBlur);
      arena?.removeEventListener("pointerdown", aoPointerDown);
      arena?.removeEventListener("pointerup", aoPointerUp);
      arena?.removeEventListener("pointercancel", aoPointerUp);
      arena?.removeEventListener("lostpointercapture", aoPointerUp);
    };
  }

  async function comandoFimFase() {
    if (bloqueado || estado.encerrada) return;
    if (estado.fase !== "jogador") return;

    selecionarUnidade(null);

    prepararBranch(registro);
    refrescarEstado();
    const estadoAntesFim = estado;
    const fim = resolverComando(estadoAntesFim, { tipo: "fimFase" });
    if (!fim.ok) return;

    definirBloqueio(true);
    const apresFim = await diretor.apresentar(estadoAntesFim, fim.eventos, {
      aoAtualizarEstado: aoAtualizarEstadoExibido,
    });
    if (apresFim.cancelado) {
      refrescarEstado();
      renderizador.snapVisual(estado);
      sincronizarPinsAlcance(estado);
      definirBloqueio(false);
      return;
    }
    acrescentarEventos(registro, fim.eventos);
    refrescarEstado();
    renderizador.snapVisual(estado);

    if (estado.fase === "aliado" && !estado.encerrada) {
      const faseAliada = resolverFaseAliadaCompleta(estado);
      if (faseAliada.ok && faseAliada.eventos.length) {
        const estadoAntesAliado = estado;
        const apresAliado = await diretor.apresentar(
          estadoAntesAliado,
          faseAliada.eventos,
          { aoAtualizarEstado: aoAtualizarEstadoExibido },
        );
        if (apresAliado.cancelado) {
          refrescarEstado();
          renderizador.snapVisual(estado);
          sincronizarPinsAlcance(estado);
          definirBloqueio(false);
          return;
        }
        acrescentarEventos(registro, faseAliada.eventos);
        refrescarEstado();
        renderizador.snapVisual(estado);
        await tentarFugaRivalAposDerrota(faseAliada.eventos);
      }
    }

    if (estado.fase === "inimigo" && !estado.encerrada) {
      const faseInimiga = resolverFaseInimigaCompleta(estado);
      if (faseInimiga.ok && faseInimiga.eventos.length) {
        const estadoAntesIa = estado;
        const soltarHold = ativarHoldAceleracaoFaseInimiga();
        let apresIa;
        try {
          apresIa = await diretor.apresentar(
            estadoAntesIa,
            faseInimiga.eventos,
            { aoAtualizarEstado: aoAtualizarEstadoExibido },
          );
        } finally {
          soltarHold();
        }
        if (apresIa.cancelado) {
          refrescarEstado();
          renderizador.snapVisual(estado);
          sincronizarPinsAlcance(estado);
          definirBloqueio(false);
          return;
        }
        acrescentarEventos(registro, faseInimiga.eventos);
        refrescarEstado();
        renderizador.snapVisual(estado);
        await tentarFugaRivalAposDerrota(faseInimiga.eventos);
      }
    }

    sincronizarPinsAlcance(estado);
    await tentarRevelarOnda2SePendente();
    await tentarRevelarIrmasEOnda2Estagio2();
    definirBloqueio(false);
    selecionarUnidade(null);
    sincronizarHud();

    if (estado.encerrada && estado.vencedor === "jogador") {
      await tentarAvancarEstagio();
    } else if (estado.encerrada) {
      await tentarRetornarMissaoSeDerrota();
    }
  }

  async function comandoEsperar() {
    if (!selecionadaId || bloqueado) return;
    const unidade = estado.unidades.find((u) => u.id === selecionadaId);
    if (!unidade) return;
    // Passageiro pós-join: pode esperar mesmo sem ser o “agir” do líder
    const lider = liderDoGrupo(estado, unidade);
    const souLider = !lider || lider.id === unidade.id;
    if (souLider) {
      if (!podeAgir(estado, unidade)) return;
    } else if (unidade.jaAgida || grupoEstaAgido(estado, unidade)) {
      return;
    }

    cursorAntesMovimentoPendente = null;
    const ok = await emitirComando({ tipo: "esperar", unidadeId: selecionadaId });
    if (ok) {
      const lead = liderDoGrupo(estado, unidade);
      if (lead && podeAgir(estado, lead) && lead.id !== unidade.id) {
        selecionarUnidade(lead);
      } else {
        selecionarUnidade(null);
      }
    }
  }

  function comandoSeparar() {
    if (!selecionadaId || bloqueado) return;
    const unidade = estado.unidades.find((u) => u.id === selecionadaId);
    if (!unidade || !podeAgir(estado, unidade)) return;
    const grupo = listarGrupoDaUnidade(estado, unidade);
    if (grupo.length < 2) return;

    // Se havia passo pendente, mantém a unidade no tile atual (split pós-movimento)
    modo = MODO.ESCOLHENDO_SEPARAR_MEMBRO;
    separarAlvoId = null;
    idsDestaqueSeparar = new Set(grupo.map((u) => u.id));
    tilesMovimento = null;
    caminhos = null;
    alcancesMovimento = null;
    tilesAtaque = null;
    caminhoGhost = null;
    destinoGhost = null;
    sincronizarHud();
  }

  function comandoTrocarLider() {
    if (!selecionadaId || bloqueado) return;
    const unidade = estado.unidades.find((u) => u.id === selecionadaId);
    if (!unidade || !podeAgir(estado, unidade)) return;
    const grupo = listarGrupoDaUnidade(estado, unidade);
    if (grupo.length < 2) return;

    modo = MODO.ESCOLHENDO_LIDER;
    idsDestaqueSeparar = new Set(grupo.map((u) => u.id));
    tilesMovimento = null;
    caminhos = null;
    alcancesMovimento = null;
    tilesAtaque = null;
    caminhoGhost = null;
    destinoGhost = null;
    sincronizarHud();
  }

  function sairModoLider() {
    idsDestaqueSeparar = null;
    const u = selecionadaId
      ? estado.unidades.find((n) => n.id === selecionadaId)
      : null;
    if (u && podeAgir(estado, u)) {
      selecionarUnidade(u);
    } else {
      modo = MODO.LIVRE;
      limparSelecaoJogador();
      sincronizarHud();
    }
  }

  /**
   * @param {number} indiceItem
   */
  async function comandoUsarItem(indiceItem) {
    if (!selecionadaId || bloqueado) return;
    const unidade = estado.unidades.find((u) => u.id === selecionadaId);
    if (!unidade || !podeAgir(estado, unidade)) return;
    if (!Number.isFinite(indiceItem) || indiceItem < 0) return;

    const instancia = unidade.itens?.[indiceItem];
    if (!instancia) return;
    const meta = obterDefItem(instancia.tipo);

    hud.fecharMochila?.();

    if (itemEhCura(meta)) {
      const alvos = alvosCura(estado, unidade, instancia.tipo);
      if (!alvos.length) return;

      if (alvos.length === 1) {
        const ok = await emitirComando({
          tipo: "usarItem",
          unidadeId: selecionadaId,
          indiceItem,
          alvoId: alvos[0].id,
        });
        if (ok) selecionarUnidade(null);
        return;
      }

      indiceItemCuraPendente = indiceItem;
      tilesAtaque = new Set(alvos.map((a) => chaveCelula(a.x, a.y)));
      tilesMovimento = null;
      caminhos = null;
      alcancesMovimento = null;
      modo = MODO.ESCOLHENDO_CURA;
      sincronizarHud();
      return;
    }

    const ok = await emitirComando({
      tipo: "usarItem",
      unidadeId: selecionadaId,
      indiceItem,
    });
    if (ok) selecionarUnidade(null);
  }

  /**
   * @param {number} indiceItem
   */
  async function comandoEquiparItem(indiceItem) {
    if (!selecionadaId || bloqueado) return;
    const unidade = estado.unidades.find((u) => u.id === selecionadaId);
    if (!unidade?.viva) return;
    if (!Number.isFinite(indiceItem) || indiceItem < 0) return;

    const ok = await emitirComando({
      tipo: "equiparItem",
      unidadeId: selecionadaId,
      indiceItem,
    });
    if (ok) {
      const { unidade: u2, ctx } = contextoMochilaAtual();
      hud.sincronizarMochila?.(u2?.viva ? u2 : null, ctx);
      sincronizarHud();
    }
  }

  function comandoCapturar() {
    if (!selecionadaId || bloqueado) return;
    const unidade = estado.unidades.find((u) => u.id === selecionadaId);
    if (!unidade || !podeAgir(estado, unidade)) return;
    if (!podeTentarCapturaAgora(estado, unidade)) return;

    if (modo === MODO.ESCOLHENDO_CAPTURA) {
      selecionarUnidade(unidade);
      return;
    }

    const mov =
      tilesMovimento && caminhos
        ? { alcances: alcancesMovimento, caminhos }
        : calcularMovimento(estado, unidade);
    tilesMovimento = new Set(mov.alcances.keys());
    caminhos = mov.caminhos;
    alcancesMovimento = mov.alcances;
    tilesAtaque = calcularTilesAtaqueDeMovimento(estado, unidade, mov.alcances);
    modo = MODO.ESCOLHENDO_CAPTURA;
    sincronizarHud();
  }

  async function comandoFalar() {
    if (!selecionadaId || bloqueado) return;
    const unidade = estado.unidades.find((u) => u.id === selecionadaId);
    if (!unidade || !podeAgir(estado, unidade)) return;
    const alvos = alvosFala(estado, unidade);
    if (!alvos.length) return;

    if (modo === MODO.ESCOLHENDO_FALA) {
      selecionarUnidade(unidade);
      return;
    }

    if (alvos.length === 1) {
      const ok = await emitirComando({
        tipo: "falar",
        unidadeId: unidade.id,
        alvoId: alvos[0].id,
      });
      if (ok) selecionarUnidade(null);
      return;
    }

    modo = MODO.ESCOLHENDO_FALA;
    tilesAtaque = new Set(alvos.map((a) => chaveCelula(a.x, a.y)));
    sincronizarHud();
  }

  async function capturarComCaminho(selecionada, alvo) {
    const plano = planoAtaqueEmInimigo(selecionada, alvo);
    if (!plano) return false;

    const caminhosPreferidos = new Map();
    caminhosPreferidos.set(
      `${selecionada.id}:${plano.x},${plano.y}`,
      plano.caminho,
    );

    const ok = await emitirComando(
      {
        tipo: "moverCapturar",
        unidadeId: selecionada.id,
        x: plano.x,
        y: plano.y,
        alvoId: alvo.id,
      },
      { caminhosPreferidos },
    );
    if (ok) selecionarUnidade(null);
    return ok;
  }

  function scrubPara(indice) {
    diretor.cancelar();
    definirBloqueio(false);
    definirCursor(registro, indice);
    refrescarEstado();
    renderizador.snapVisual(estado);
    modo = MODO.LIVRE;
    limparSelecaoJogador();
    selecionadaId = null;
    // Mantém pins e recalcula no instante histórico
    sincronizarPinsAlcance(estado);
    sincronizarHud();
  }

  function irAoPresente() {
    scrubPara(indiceHead(registro));
  }

  /**
   * Aplica nível/itens/flags como se os estágios anteriores tivessem sido zerados.
   * @param {number} alvo
   */
  function aplicarProgressoDebugSePular(alvo) {
    jaFalouPrimeiroNivel = false;
    jaFalouCaptura = false;
    jaFalouPrimeiroGolpeSlime = false;
    jaFalouAvisoOutroSlime = false;
    jaFalouForcarCaptura = false;
    forcarCapturaAtivo = false;
    jaNotouAtaqueMoita = false;
    jaFalouCenaSlimeCapturado = false;
    jaFalouCenaSlimeGirlCapturada = false;
    const pacote = progressoAoEntrarNoEstagio(alvo);
    if (!pacote) return;
    aplicarProgressoProtagonista(registro, pacote.progresso);
    jaFalouPrimeiroNivel = pacote.jaFalouPrimeiroNivel;
    jaFalouCaptura = pacote.jaFalouCaptura;
    jaFalouPrimeiroGolpeSlime = pacote.jaFalouPrimeiroGolpeSlime;
    jaFalouAvisoOutroSlime = pacote.jaFalouAvisoOutroSlime;
    // Estágio 3+: captura do slime do 2 já “aconteceu”
    jaFalouForcarCaptura = alvo > 2;
    jaFalouCenaSlimeCapturado = Boolean(pacote.jaFalouCenaSlimeCapturado);
    jaFalouCenaSlimeGirlCapturada = Boolean(
      pacote.jaFalouCenaSlimeGirlCapturada,
    );
  }

  let geracaoEstagio = 0;

  async function iniciarNoEstagio(indice) {
    const alvo = Math.max(1, Math.min(totalEstagios(), Number(indice) || 1));
    const geracao = ++geracaoEstagio;
    diretor.cancelar();
    dialogo.cancelar();
    cartaoCapitulo.cancelar();
    avancandoEstagio = false;
    jaFalouBrekkaSlimesLimpos = false;
    pendenteOnda2AposDialogo = false;
    jaRivalFugiuAviso = false;
    pendenteFugaRivalId = null;
    jaFalouBrikaCuraPropria = false;
    indiceReacaoSlimeGirl = 0;
    jaFalouForcarCaptura = false;
    forcarCapturaAtivo = false;
    jaFalouCenaSlimeCapturado = false;
    jaFalouCenaSlimeGirlCapturada = false;
    missaoAtiva = null;
    camada = CAMADA.BATALHA;
    estadoExploracao = null;
    contextoArea = null;
    exploracaoAndando = false;
    exploracaoMissao = false;
    progressoMundo.areaAtualId = areaIdDoEstagio(alvo);
    // Marca estágios anteriores como concluídos (seletor debug / pular)
    for (let i = 1; i < alvo; i++) marcarEstagioConcluido(progressoMundo, i);
    const aldeiaDbg = garantirEstadoAldeiaNoProgresso(progressoMundo);
    if (alvo >= 6) {
      desbloquearCidade(aldeiaDbg);
      marcarEstagioConcluido(progressoMundo, 6);
    }
    renderizador.definirMiniPortais?.([]);
    renderizador.definirCamadaCamera?.(CAMADA.BATALHA);
    raiz.classList.remove("esta-exploracao");
    hudAldeia.definirVisivel(false);
    void hud.fadeTela?.(0, 0);
    definirBloqueio(true);
    registro = carregarEstagio(alvo);
    aplicarProgressoDebugSePular(alvo);
    refrescarEstado();
    limparSelecaoVisual();
    selecionadaId = null;
    modo = MODO.LIVRE;
    tileHover = null;
    hud.atualizarTooltipTile(null);
    sincronizarModoRender(alvo);
    renderizador.organizar(estado.mapa, { recentrar: true });
    sincronizarZoomHud();
    renderizador.limparTravas?.();
    renderizador.snapVisual(estado);
    ocultarHeroiAntesDoPortal(alvo);
    aquecerSpritesCompleto(coletarSpritesEstagio(obterEstagio(alvo), estado));
    sincronizarOstDoEstagio(alvo);
    sincronizarHud();

    const estagioAlvo = obterEstagio(alvo);
    if (estagioAlvo?.somenteHub) {
      const party = partyVivaDoEstado(estado);
      await apresentarCartaoCapitulo(estagioAlvo);
      if (geracao !== geracaoEstagio) return;
      await hud.fadeTela?.(1, 400);
      await entrarExploracao(ID_AREA_CIDADE, { party });
      await hud.fadeTela?.(0, 450);
      definirBloqueio(false);
      sincronizarHud();
      sincronizarHudAldeia();
      return;
    }

    await apresentarCartaoCapitulo(estagioAlvo);
    if (geracao !== geracaoEstagio) return;
    await apresentarCenaAberturaDoEstagio(alvo);
    if (geracao !== geracaoEstagio) return;
    await apresentarIntroDoEstagio(alvo);
    if (geracao !== geracaoEstagio) return;
    // Estágio 2+ nunca deve herdar exploração de missão de intro atrasada
    if (alvo !== 1 && (exploracaoMissao || camada === CAMADA.EXPLORACAO)) {
      exploracaoMissao = false;
      camada = CAMADA.BATALHA;
      contextoArea = null;
      raiz.classList.remove("esta-exploracao");
      renderizador.definirMiniPortais?.([]);
      renderizador.definirCamadaCamera?.(CAMADA.BATALHA);
    } else if (!exploracaoMissao) {
      camada = CAMADA.BATALHA;
      renderizador.definirCamadaCamera?.(CAMADA.BATALHA);
    }
    definirBloqueio(false);
    sincronizarHud();
    sincronizarHudAldeia();
  }

  async function reiniciar() {
    await iniciarNoEstagio(indiceEstagio);
  }

  function aoInicioArraste(cel) {
    if (estado.encerrada || bloqueado) return null;
    if (estado.fase !== "jogador") return null;

    if (
      modo === MODO.ESCOLHENDO_ATAQUE ||
      modo === MODO.POS_MOVIMENTO ||
      modo === MODO.ESCOLHENDO_SEPARAR_MEMBRO ||
      modo === MODO.ESCOLHENDO_SEPARAR_TILE
    ) {
      return null;
    }

    const chave = chaveCelula(cel.x, cel.y);
    const selecionada = selecionadaId
      ? estado.unidades.find((u) => u.id === selecionadaId)
      : null;
    const noTile = obterUnidadesEm(estado, cel.x, cel.y);

    // Destino de movimento/join da seleção atual → clique trata em aoTocarCelula
    if (
      selecionada &&
      podeAgir(estado, selecionada) &&
      tilesMovimento?.has(chave) &&
      !noTile.some((u) => u.id === selecionada.id)
    ) {
      return null;
    }

    let unidade =
      (selecionadaId && noTile.find((u) => u.id === selecionadaId)) ||
      noTile.find((u) => podeAgir(estado, u)) ||
      noTile[0] ||
      null;
    if (!unidade || !podeAgir(estado, unidade)) return null;

    if (unidade.id !== selecionadaId && podeCancelarMovimento()) {
      reverterMovimentoPendente();
    }
    selecionarUnidade(unidade);
    return { unidade };
  }

  function aoMoverArraste(unidade, cel, tela) {
    arrasteVisual = { lx: tela.lx, ly: tela.ly, unidade };
    if (!tilesMovimento) return;

    const chave = chaveCelula(cel.x, cel.y);
    if (tilesMovimento.has(chave)) {
      destinoGhost = { x: cel.x, y: cel.y };
      caminhoGhost = caminhos?.get(chave) || null;
    } else {
      destinoGhost = null;
      caminhoGhost = null;
    }
  }

  /**
   * Recentra rápido na peça após mover ou cancelar movimento.
   * @param {{ x: number, y: number } | null | undefined} unidade
   */
  function focarPecaPosMovimento(unidade) {
    if (!unidade || !renderizador.focarSuave) return;
    void renderizador.focarSuave(unidade.x + 0.5, unidade.y + 0.5, {
      fracaoX: 0.5,
      fracaoY: 0.5,
      duracaoMinMs: MS_CAMERA_POS_MOV_MIN,
      duracaoMaxMs: MS_CAMERA_POS_MOV_MAX,
      duracaoPorTile: MS_CAMERA_POS_MOV_POR_TILE,
    });
  }

  function entrarPosMovimento(unidadeId) {
    const u = estado.unidades.find((n) => n.id === unidadeId);
    if (!u || u.jaAgida) {
      cursorAntesMovimentoPendente = null;
      selecionarUnidade(null);
      return;
    }

    selecionadaId = u.id;
    tilesMovimento = null;
    caminhos = null;
    alcancesMovimento = null;
    caminhoGhost = null;
    destinoGhost = null;

    // Passageiro que acabou de empilhar: só Esperar/Voltar (líder segue no tile)
    const lider = liderDoGrupo(estado, u);
    const souLider = !lider || lider.id === u.id;
    if (!souLider) {
      tilesAtaque = null;
      modo = MODO.POS_MOVIMENTO;
      focarPecaPosMovimento(u);
      sincronizarHud();
      return;
    }

    const alcance = alcanceAtaqueEfetivo(u);
    const atk = calcularAlcanceAtaque(
      estado,
      u.x,
      u.y,
      alcance.min,
      alcance.max,
      u.equipe,
    );
    tilesAtaque = atk.tiles;
    if (
      ataquesBloqueadosPorCaptura() &&
      podeTentarCapturaAgora(estado, u) &&
      atk.alvos.length
    ) {
      modo = MODO.ESCOLHENDO_CAPTURA;
    } else {
      modo = atk.alvos.length ? MODO.ESCOLHENDO_ATAQUE : MODO.POS_MOVIMENTO;
    }
    focarPecaPosMovimento(u);
    sincronizarHud();
  }

  /**
   * Peça moveu e ainda não encerrou a ação (pode desfazer o passo).
   */
  function podeCancelarMovimento() {
    if (!selecionadaId || !posOrigem) return false;
    if (
      modo !== MODO.POS_MOVIMENTO &&
      modo !== MODO.ESCOLHENDO_ATAQUE &&
      modo !== MODO.ESCOLHENDO_CAPTURA &&
      modo !== MODO.ESCOLHENDO_FALA &&
      modo !== MODO.ESCOLHENDO_CURA
    ) {
      return false;
    }
    const u = estado.unidades.find((n) => n.id === selecionadaId);
    if (!u?.viva || u.jaAgida || u.equipe !== "jogador") return false;
    return u.x !== posOrigem.x || u.y !== posOrigem.y;
  }

  /**
   * Desfaz só o passo pendente (sem reabrir seleção).
   * @returns {boolean}
   */
  function reverterMovimentoPendente() {
    if (bloqueado || !podeCancelarMovimento()) return false;
    const cursorVolta = cursorAntesMovimentoPendente;
    cursorAntesMovimentoPendente = null;
    if (cursorVolta != null) {
      diretor.cancelar();
      truncar(registro, cursorVolta);
      refrescarEstado();
      renderizador.snapVisual(estado);
      sincronizarPinsAlcance(estado);
    }
    return true;
  }

  /**
   * Desfaz o movimento pendente e reabre o alcance de movimento.
   */
  function cancelarMovimentoPendente() {
    if (bloqueado || !podeCancelarMovimento()) return false;
    const unidadeId = selecionadaId;
    reverterMovimentoPendente();
    const u = estado.unidades.find((n) => n.id === unidadeId && n.viva);
    if (u && podeAgir(estado, u)) {
      selecionarUnidade(u);
      focarPecaPosMovimento(u);
    } else {
      selecionarUnidade(null);
    }
    return true;
  }

  function cancelarOuSairSeparar() {
    if (
      modo === MODO.ESCOLHENDO_SEPARAR_MEMBRO ||
      modo === MODO.ESCOLHENDO_SEPARAR_TILE
    ) {
      sairModoSeparar();
      return true;
    }
    if (modo === MODO.ESCOLHENDO_LIDER) {
      sairModoLider();
      return true;
    }
    return cancelarMovimentoPendente();
  }

  /**
   * Troca para outra unidade jogável; se havia passo pendente, desfaz antes.
   * @param {object | null} unidade
   */
  function selecionarUnidadeJogador(unidade) {
    if (
      unidade &&
      selecionadaId &&
      unidade.id !== selecionadaId &&
      podeCancelarMovimento()
    ) {
      reverterMovimentoPendente();
    }
    selecionarUnidade(unidade);
  }

  async function moverParaTile(unidade, cel, caminhoPreferido = null) {
    const chave = chaveCelula(cel.x, cel.y);
    if (!tilesMovimento?.has(chave)) return false;

    const moveu = !(cel.x === posOrigem?.x && cel.y === posOrigem?.y);
    if (moveu) {
      const caminho =
        caminhoPreferido || caminhos?.get(chave) || null;
      const caminhosPreferidos = new Map();
      if (caminho?.length) {
        caminhosPreferidos.set(`${unidade.id}:${cel.x},${cel.y}`, caminho);
      }
      const origemGuardada = posOrigem
        ? { x: posOrigem.x, y: posOrigem.y }
        : { x: unidade.x, y: unidade.y };
      cursorAntesMovimentoPendente = registro.cursor;
      const ok = await emitirComando(
        {
          tipo: "mover",
          unidadeId: unidade.id,
          x: cel.x,
          y: cel.y,
        },
        { caminhosPreferidos },
      );
      if (!ok) {
        cursorAntesMovimentoPendente = null;
        selecionarUnidade(unidade);
        return false;
      }
      // emitirComando limpa overlays; preserva origem para cancelar
      posOrigem = origemGuardada;
    } else {
      cursorAntesMovimentoPendente = null;
    }

    entrarPosMovimento(unidade.id);
    return true;
  }

  async function aoFimArraste(unidade, cel, meta) {
    const caminhoSolto = caminhoGhost;
    arrasteVisual = null;
    caminhoGhost = null;
    destinoGhost = null;

    if (meta?.cancelado || !cel || bloqueado) {
      selecionarUnidade(unidade);
      return;
    }

    // Clique curto: join / ciclo / ataque via o mesmo pipeline de toque
    if (!meta.moveu) {
      await aoTocarCelula(cel);
      return;
    }

    if (!tilesMovimento?.has(chaveCelula(cel.x, cel.y))) {
      selecionarUnidade(unidade);
      return;
    }

    await moverParaTile(unidade, cel, caminhoSolto);
  }

  async function aoTocarCelulaExploracao(cel) {
    if (
      !podeExplorar({
        camada,
        bloqueado: bloqueado || exploracaoAndando,
        dialogoAberto: dialogo.estaAberto(),
        estado,
        areaSegura: true,
        exploracaoMissao,
      })
    ) {
      return;
    }
    exploracaoAndando = true;
    try {
      const resultado = await processarCliqueExploracao(
        {
          renderizador,
          aoAtualizar: (est) => {
            if (!exploracaoMissao) estadoExploracao = est;
            estado = est;
            estadoExibido = est;
          },
          foiCancelado: () =>
            bloqueado || andarExploracaoFoiCancelado(estado),
          estadoAldeia: progressoMundo.estadoAldeia,
        },
        {
          estado,
          cel,
          portaisPorTile: contextoArea?.portaisPorTile,
          investigaveisPorTile: contextoArea?.investigaveisPorTile,
          progresso: progressoMundo,
          investigacoesFeitas: progressoMundo.investigacoesFeitas,
        },
      );

      if (resultado.mensagem) {
        hud.atualizarTooltipTile?.({
          html: `<strong>Exploração</strong><p class="bt-tip-meta">${resultado.mensagem}</p>`,
          x: 0,
          y: 0,
        });
      }
      if (resultado.acao === "falar" && resultado.unidadeFala) {
        const rngFala = criarRng(
          (Date.now() ^ String(resultado.unidadeFala.id).length * 997) >>> 0,
        );
        const dialogoFala = montarDialogoFalaExploracao(
          resultado.unidadeFala,
          rngFala,
        );
        if (dialogoFala?.linhas?.length) {
          await dialogo.apresentar(dialogoFala);
        }
      } else if (resultado.acao === "investigar" && resultado.investigavel) {
        await apresentarInvestigacao(resultado.investigavel);
      } else if (resultado.acao === "portal" && resultado.portal) {
        await atravessarPortalExploracao(resultado.portal);
      }
    } finally {
      exploracaoAndando = false;
      sincronizarHud();
    }
  }

  async function aoTocarCelula(cel) {
    if (camada === CAMADA.MAPA_MUNDO) return;
    if (camada === CAMADA.EXPLORACAO) {
      await aoTocarCelulaExploracao(cel);
      return;
    }
    if (bloqueado || estado.encerrada) return;
    if (estado.fase !== "jogador") return;

    const unidade = obterUnidadeEm(estado, cel.x, cel.y);
    const selecionada = selecionadaId
      ? estado.unidades.find((u) => u.id === selecionadaId)
      : null;

    if (modo === MODO.ESCOLHENDO_LIDER) {
      if (!selecionada) {
        sairModoLider();
        return;
      }
      const noTile = obterUnidadesEm(estado, cel.x, cel.y);
      const membro = noTile.find((u) => idsDestaqueSeparar?.has(u.id));
      if (!membro) {
        sairModoLider();
        return;
      }
      const ok = await emitirComando({
        tipo: "definirLider",
        unidadeId: selecionada.id,
        alvoId: membro.id,
      });
      idsDestaqueSeparar = null;
      if (ok) {
        const novo = estado.unidades.find((u) => u.id === membro.id && u.viva);
        if (novo && podeAgir(estado, novo)) {
          selecionarUnidade(novo);
        } else {
          selecionarUnidade(null);
        }
      } else {
        sairModoLider();
      }
      return;
    }

    if (modo === MODO.ESCOLHENDO_SEPARAR_MEMBRO) {
      if (!selecionada) {
        sairModoSeparar();
        return;
      }
      const noTile = obterUnidadesEm(estado, cel.x, cel.y);
      const membro = noTile.find((u) => idsDestaqueSeparar?.has(u.id));
      if (!membro) {
        sairModoSeparar();
        return;
      }
      const tiles = tilesSeparacaoValidos(estado, membro);
      if (!tiles.length) {
        hud.atualizarTooltipTile?.({
          html: `<strong>${membro.nome}</strong><p class="bt-tip-meta">Sem tile adjacente livre</p>`,
          x: 0,
          y: 0,
        });
        return;
      }
      separarAlvoId = membro.id;
      modo = MODO.ESCOLHENDO_SEPARAR_TILE;
      idsDestaqueSeparar = new Set([membro.id]);
      tilesMovimento = new Set(tiles.map((t) => chaveCelula(t.x, t.y)));
      tilesAtaque = null;
      caminhos = null;
      alcancesMovimento = null;
      sincronizarHud();
      return;
    }

    if (modo === MODO.ESCOLHENDO_SEPARAR_TILE) {
      if (!selecionada || !separarAlvoId) {
        sairModoSeparar();
        return;
      }
      const chave = chaveCelula(cel.x, cel.y);
      if (!tilesMovimento?.has(chave)) {
        sairModoSeparar();
        return;
      }
      const leadId = selecionada.id;
      const origemGuardada = posOrigem
        ? { x: posOrigem.x, y: posOrigem.y }
        : null;
      const cursorGuardado = cursorAntesMovimentoPendente;
      const ok = await emitirComando({
        tipo: "separar",
        unidadeId: leadId,
        alvoId: separarAlvoId,
        x: cel.x,
        y: cel.y,
      });
      separarAlvoId = null;
      idsDestaqueSeparar = null;
      if (ok) {
        const lead = estado.unidades.find((u) => u.id === leadId && u.viva);
        if (lead && podeAgir(estado, lead)) {
          if (cursorGuardado != null && origemGuardada) {
            cursorAntesMovimentoPendente = cursorGuardado;
            entrarPosMovimento(lead.id);
            posOrigem = origemGuardada;
            sincronizarHud();
          } else {
            selecionarUnidade(lead);
          }
        } else {
          selecionarUnidade(null);
        }
      } else {
        sairModoSeparar();
      }
      return;
    }

    if (modo === MODO.ESCOLHENDO_CAPTURA) {
      if (!selecionada) {
        selecionarUnidade(null);
        return;
      }
      if (
        unidade &&
        unidade.equipe === "inimigo" &&
        tilesAtaque?.has(chaveCelula(cel.x, cel.y))
      ) {
        cursorAntesMovimentoPendente = null;
        await capturarComCaminho(selecionada, unidade);
        return;
      }
      if (unidade && podeAgir(estado, unidade) && unidade.id !== selecionadaId) {
        selecionarUnidadeJogador(unidade);
        return;
      }
      if (unidade && unidade.equipe === "inimigo") {
        alternarAlcanceInimigo(unidade);
        return;
      }
      if (podeCancelarMovimento()) {
        cancelarMovimentoPendente();
        return;
      }
      return;
    }

    if (modo === MODO.ESCOLHENDO_FALA) {
      if (!selecionada) {
        selecionarUnidade(null);
        return;
      }
      if (
        unidade &&
        alvosFala(estado, selecionada).some((a) => a.id === unidade.id)
      ) {
        const ok = await emitirComando({
          tipo: "falar",
          unidadeId: selecionada.id,
          alvoId: unidade.id,
        });
        if (ok) selecionarUnidade(null);
        return;
      }
      if (unidade && podeAgir(estado, unidade) && unidade.id !== selecionadaId) {
        selecionarUnidadeJogador(unidade);
        return;
      }
      return;
    }

    if (modo === MODO.ESCOLHENDO_CURA) {
      if (!selecionada || indiceItemCuraPendente == null) {
        indiceItemCuraPendente = null;
        selecionarUnidade(null);
        return;
      }
      const instCura = selecionada.itens?.[indiceItemCuraPendente];
      if (
        unidade &&
        instCura &&
        alvosCura(estado, selecionada, instCura.tipo).some(
          (a) => a.id === unidade.id,
        )
      ) {
        const idx = indiceItemCuraPendente;
        indiceItemCuraPendente = null;
        const ok = await emitirComando({
          tipo: "usarItem",
          unidadeId: selecionada.id,
          indiceItem: idx,
          alvoId: unidade.id,
        });
        if (ok) selecionarUnidade(null);
        return;
      }
      if (unidade && podeAgir(estado, unidade) && unidade.id !== selecionadaId) {
        indiceItemCuraPendente = null;
        selecionarUnidadeJogador(unidade);
        return;
      }
      return;
    }

    if (modo === MODO.ESCOLHENDO_ATAQUE || modo === MODO.POS_MOVIMENTO) {
      if (!selecionada) {
        selecionarUnidade(null);
        return;
      }

      if (
        unidade &&
        unidade.equipe === "inimigo" &&
        tilesAtaque?.has(chaveCelula(cel.x, cel.y))
      ) {
        cursorAntesMovimentoPendente = null;
        if (ataquesBloqueadosPorCaptura()) {
          await capturarComCaminho(selecionada, unidade);
          return;
        }
        await emitirComando({
          tipo: "atacar",
          unidadeId: selecionada.id,
          alvoId: unidade.id,
        });
        selecionarUnidade(null);
        return;
      }

      if (unidade && podeAgir(estado, unidade) && unidade.id !== selecionadaId) {
        selecionarUnidadeJogador(unidade);
        return;
      }
      if (unidade && unidade.equipe === "inimigo") {
        alternarAlcanceInimigo(unidade);
        return;
      }
      // Clique vazio / na própria peça: cancela movimento se moveu
      if (podeCancelarMovimento()) {
        cancelarMovimentoPendente();
        return;
      }
      if (unidade && unidade.id === selecionadaId) {
        selecionarUnidade(selecionada);
      }
      return;
    }

    // Aliado selecionado: clicar inimigo atacável (com ou sem mover) = caminho + ataque
    if (
      selecionada &&
      podeAgir(estado, selecionada) &&
      unidade &&
      unidade.equipe === "inimigo" &&
      tilesAtaque?.has(chaveCelula(cel.x, cel.y))
    ) {
      await atacarComCaminho(selecionada, unidade);
      return;
    }

    // Clique em tile de movimento (vazio ou aliado com capacidade) = andar até lá
    if (
      selecionada &&
      podeAgir(estado, selecionada) &&
      tilesMovimento?.has(chaveCelula(cel.x, cel.y)) &&
      (!unidade ||
        (unidade.equipe === selecionada.equipe &&
          unidade.id !== selecionada.id))
    ) {
      await moverParaTile(selecionada, cel);
      return;
    }

    if (unidade && unidade.equipe === "jogador") {
      const lead = liderDoGrupo(estado, unidade) || unidade;
      selecionarUnidadeJogador(lead);
      return;
    }

    if (unidade && unidade.equipe === "aliado") {
      // NPC aliado: só inspeciona (sem movimento/ataque)
      selecionadaId = unidade.id;
      limparSelecaoJogador();
      modo = MODO.LIVRE;
      posOrigem = null;
      sincronizarHud();
      return;
    }

    if (unidade && unidade.equipe === "inimigo") {
      // Sem ataque pendente: pin/unpin (funciona com ou sem aliado selecionado)
      alternarAlcanceInimigo(unidade);
      return;
    }

    selecionarUnidade(null);
  }

  /** Cache do índice de investigáveis do estágio atual (batalha). */
  let cacheInvEstagio = -1;
  /** @type {Map<string, object> | null} */
  let cacheInvPorTile = null;

  /**
   * Nome/POI do tile (ruína, árvore…) — escopo da área/estágio atual.
   * @param {number} x
   * @param {number} y
   */
  function resolverInvestigavelHover(x, y) {
    const chave = `${x},${y}`;
    const doCtx = contextoArea?.investigaveisPorTile?.get(chave);
    if (doCtx) return doCtx;
    if (cacheInvEstagio !== indiceEstagio) {
      cacheInvEstagio = indiceEstagio;
      const area = obterArea(areaIdDoEstagio(indiceEstagio));
      cacheInvPorTile = indiceInvestigaveisPorTile(area?.investigaveis || []);
    }
    return cacheInvPorTile?.get(chave) || null;
  }

  /**
   * Escolhe a peça sob o ponteiro (stack: pe mais próximo do cursor).
   * @param {object} estadoFonte
   * @param {{ x: number, y: number }} cel
   * @param {{ lx: number, ly: number } | null | undefined} tela
   */
  function resolverUnidadeHover(estadoFonte, cel, tela) {
    const noTile = obterUnidadesEm(estadoFonte, cel.x, cel.y);
    if (!noTile.length) {
      return obterUnidadeEm(estadoFonte, cel.x, cel.y);
    }
    if (noTile.length === 1 || !tela || !renderizador.celulaParaTela) {
      return noTile[0];
    }
    let melhor = noTile[0];
    let melhorDist = Infinity;
    for (const u of noTile) {
      const visu = renderizador.obterPosicaoVisual?.(u.id) || u;
      const grupo = listarGrupoDaUnidade(estadoFonte, u);
      const slot =
        grupo.length > 1
          ? offsetSlotGrupo(indiceNoGrupo(estadoFonte, u), grupo.length)
          : { dx: 0, dy: 0 };
      const pe = renderizador.celulaParaTela(
        visu.x + 0.5 + slot.dx,
        visu.y + 0.5 + slot.dy,
      );
      const dx = pe.x - tela.lx;
      const dy = pe.y - tela.ly;
      const d = dx * dx + dy * dy;
      if (d < melhorDist) {
        melhorDist = d;
        melhor = u;
      }
    }
    return melhor;
  }

  function aoHoverCelula(cel, tela) {
    if (
      dialogo.estaAberto() ||
      tooltipCenaAtivo ||
      bloqueado ||
      avancandoEstagio ||
      exploracaoAndando
    ) {
      return;
    }

    if (!cel) {
      tileHover = null;
      unidadeHoverId = null;
      pinsAlcanceInimigo.definirHover(null, estadoExibido);
      if (!arrasteVisual) {
        caminhoGhost = null;
        destinoGhost = null;
      }
      hud.atualizarTooltipTile(null);
      sincronizarFichaMundo();
      return;
    }

    const mapa = estadoExibido.mapa;
    if (
      cel.x < 0 ||
      cel.y < 0 ||
      cel.x >= mapa.colunas ||
      cel.y >= mapa.linhas
    ) {
      tileHover = null;
      unidadeHoverId = null;
      pinsAlcanceInimigo.definirHover(null, estadoExibido);
      if (!arrasteVisual) {
        caminhoGhost = null;
        destinoGhost = null;
      }
      hud.atualizarTooltipTile(null);
      sincronizarFichaMundo();
      return;
    }

    tileHover = { x: cel.x, y: cel.y };

    if (camada === CAMADA.EXPLORACAO) {
      const chave = `${cel.x},${cel.y}`;
      const portal = contextoArea?.portaisPorTile?.get(chave);
      const inv = resolverInvestigavelHover(cel.x, cel.y);
      const liderHover = liderExploracao(estadoExibido);
      const falaHover = liderHover
        ? unidadeFalavelNoClique(estadoExibido, cel, liderHover)
        : null;
      const emVilaHover = Boolean(estadoExibido?.modoCidade);
      const temAlvo = Boolean(portal || inv || falaHover || emVilaHover);
      const caminho = previewCaminhoExploracao(estadoExibido, cel, {
        temAlvo,
      });
      caminhoGhost = caminho;
      destinoGhost = caminho ? { x: cel.x, y: cel.y } : null;

      let html = "";
      if (portal) {
        const est = estadoPortal(portal, progressoMundo);
        const rotuloEstado =
          est === "fronteira"
            ? "Fronteira — entrar inicia a próxima batalha"
            : est === "bloqueado"
              ? "Ainda não é seguro"
              : "Saída · clique para atravessar";
        html += `<strong>${portal.rotulo || "Mini-portal"}</strong>`;
        html += `<p class="bt-tip-meta">${rotuloEstado}</p>`;
      } else if (inv) {
        html += `<strong>${inv.titulo}</strong>`;
        const resumo = resumoInvestigavel(inv);
        if (resumo) html += `<p class="bt-tip-meta">${resumo}</p>`;
        html += `<p class="bt-tip-meta">Investigar · ${inv.tipo}</p>`;
      } else if (falaHover) {
        html += `<strong>${falaHover.nome || falaHover.id}</strong>`;
        html += `<p class="bt-tip-meta">Clique para falar</p>`;
      } else {
        const celula = mapa.celulas[cel.y * mapa.colunas + cel.x];
        const terreno = obterTerreno(celula.terrenoId);
        html += `<strong>${terreno.nome}</strong>`;
        if (terreno.descricao) {
          html += `<p class="bt-tip-meta">${terreno.descricao}</p>`;
        }
        html += emVilaHover
          ? `<p class="bt-tip-meta">Clique para andar · WASD pan</p>`
          : `<p class="bt-tip-meta">WASD andar · botão do meio olhar</p>`;
      }
      hud.atualizarTooltipTile({ html });
      sincronizarFichaMundo();
      return;
    }

    const celula = mapa.celulas[cel.y * mapa.colunas + cel.x];
    const terreno = obterTerreno(celula.terrenoId);
    const inv = resolverInvestigavelHover(cel.x, cel.y);
    const unidade = resolverUnidadeHover(estadoExibido, cel, tela);
    unidadeHoverId = unidade?.viva ? unidade.id : null;
    pinsAlcanceInimigo.definirHover(
      unidade?.equipe === "inimigo" ? unidade : null,
      estadoExibido,
    );
    const custoTxt = terreno.bloqueia
      ? "Impassável"
      : `Custo de movimento: ${terreno.custo}`;
    const nomeTile = inv?.titulo || terreno.nome;
    const descTile = resumoInvestigavel(inv) || terreno.descricao || "";

    let html = "";
    if (terreno.imagem) {
      html += `<div class="bt-tip-terreno-linha">`;
      html += `<img class="bt-tip-terreno" src="${terreno.imagem}" alt="" draggable="false" />`;
      html += `<div class="bt-tip-terreno-texto">`;
    }
    html += `<strong>${nomeTile}</strong>`;
    if (descTile) html += `<p class="bt-tip-meta">${descTile}</p>`;
    if (inv && inv.titulo !== terreno.nome) {
      html += `<p class="bt-tip-meta">${terreno.nome} · ${custoTxt} · (${cel.x}, ${cel.y})</p>`;
    } else {
      html += `<p class="bt-tip-meta">${custoTxt} · (${cel.x}, ${cel.y})</p>`;
    }
    if (terreno.imagem) {
      html += `</div></div>`;
    }

    const itemChao = (estadoExibido.itensChao || []).find(
      (i) => !i.coletado && !i.ocultoCena && i.x === cel.x && i.y === cel.y,
    );
    if (itemChao) {
      const dicaItem =
        itemChao.tipo === TIPOS_ITEM.ERVA_HP
          ? `Consumível · cura HP ao usar (inventário ${SLOTS_ITEM_MAX} slots)`
          : itemChao.tipo === TIPOS_ITEM.TOTEM_ANCESTRAL
            ? "Cura · uso ilimitado em si ou aliado adjacente"
          : itemChao.tipo === TIPOS_ITEM.RELOGIO_TEMPORAL
            ? "Chave · ativa a linha do tempo"
          : itemChao.tipo === TIPOS_ITEM.ESPADA_ISEKAI ||
              itemChao.tipo === TIPOS_ITEM.BASTAO ||
              itemChao.tipo === TIPOS_ITEM.FACA_OSSO ||
              itemChao.tipo === TIPOS_ITEM.LANCA_TRIBAL
            ? "Arma · equipe e ocupa 1 slot do inventário"
            : "Item no chão · ocupa 1 slot do inventário";
      html += `<div class="bt-tip-unidade">`;
      html += `<strong>${itemChao.nome}</strong>`;
      html += `<p class="bt-tip-meta">${dicaItem}</p>`;
      html += `</div>`;
    }

    // Preview do caminho / captura
    if (!arrasteVisual && (modo === MODO.LIVRE || modo === MODO.ESCOLHENDO_CAPTURA)) {
      const selecionada = selecionadaId
        ? estado.unidades.find((u) => u.id === selecionadaId)
        : null;
      if (
        selecionada &&
        podeAgir(estado, selecionada) &&
        unidade?.viva &&
        unidade.equipe === "inimigo" &&
        tilesAtaque?.has(chaveCelula(cel.x, cel.y))
      ) {
        const plano = planoAtaqueEmInimigo(selecionada, unidade);
        if (plano) {
          caminhoGhost = plano.caminho;
          destinoGhost = { x: plano.x, y: plano.y };
          if (modo === MODO.ESCOLHENDO_CAPTURA) {
            const chance = chanceCaptura(unidade, selecionada);
            html += `<p class="bt-tip-meta">Clique para capturar · ${chance}% · ${Math.max(0, plano.passos - 1)} passo(s)</p>`;
          } else {
            html += `<p class="bt-tip-meta">Clique para atacar · ${Math.max(0, plano.passos - 1)} passo(s)</p>`;
          }
        }
      } else if (
        modo === MODO.LIVRE &&
        tilesMovimento?.has(chaveCelula(cel.x, cel.y))
      ) {
        caminhoGhost = caminhos?.get(chaveCelula(cel.x, cel.y)) || null;
        destinoGhost = { x: cel.x, y: cel.y };
      } else if (modo !== MODO.ESCOLHENDO_CAPTURA) {
        caminhoGhost = null;
        destinoGhost = null;
      }
    }

    hud.atualizarTooltipTile({ html });
    sincronizarFichaMundo();
  }

  function sincronizarZoomHud() {
    hud.atualizarZoom?.(renderizador.zoom);
  }

  const tecladoCamera = criarTecladoCamera();

  /** Vila (modoCidade) e batalha: pan livre. Missão/aventura: terceira pessoa. */
  function emModoVila() {
    return Boolean(estado?.modoCidade || estadoExploracao?.modoCidade);
  }

  function emAventuraTerceiraPessoa() {
    return camada === CAMADA.EXPLORACAO && !emModoVila();
  }

  /** WASD: pan na batalha/vila; locomoção do herói na aventura. */
  function podeTecladoWasd() {
    if (dialogo.estaAberto() || uiSaves.estaAberto()) return false;
    if (avancandoEstagio) return false;
    if (camada === CAMADA.EXPLORACAO) {
      // exploracaoAndando não bloqueia — WASD cancela o path de clique.
      return podeExplorar({
        camada,
        bloqueado,
        dialogoAberto: dialogo.estaAberto(),
        estado,
        areaSegura: true,
        exploracaoMissao,
      });
    }
    if (bloqueado || exploracaoAndando) return false;
    return true;
  }

  entradaPonteiro = criarEntrada({
    canvas: hud.el.canvas,
    renderizador,
    obterEstado: () => estado,
    obterCamadaCamera: () =>
      camada === CAMADA.EXPLORACAO ? "exploracao" : "batalha",
    permitePanLivre: () =>
      camada === CAMADA.BATALHA || emModoVila(),
    podeInteragir: () => {
      if (bloqueado || exploracaoAndando) return false;
      if (camada === CAMADA.MAPA_MUNDO) return false;
      if (camada === CAMADA.EXPLORACAO) {
        return podeExplorar({
          camada,
          bloqueado,
          dialogoAberto: dialogo.estaAberto(),
          estado,
          areaSegura: true,
          exploracaoMissao,
        });
      }
      return !estado.encerrada && estado.fase === "jogador";
    },
    aoTocarCelula: (cel) => void aoTocarCelula(cel),
    aoCliqueDireito: () => {
      if (camada === CAMADA.EXPLORACAO) return;
      if (dialogo.estaAberto() || bloqueado || avancandoEstagio) return;
      if (
        modo === MODO.ESCOLHENDO_SEPARAR_MEMBRO ||
        modo === MODO.ESCOLHENDO_SEPARAR_TILE
      ) {
        sairModoSeparar();
        return;
      }
      if (modo === MODO.ESCOLHENDO_LIDER) {
        sairModoLider();
        return;
      }
      if (podeCancelarMovimento()) reverterMovimentoPendente();
      if (!selecionadaId) return;
      selecionarUnidade(null);
      sincronizarHud();
    },
    aoInicioArraste: (...a) => {
      if (camada === CAMADA.EXPLORACAO) return;
      return aoInicioArraste(...a);
    },
    aoMoverArraste: (...a) => {
      if (camada === CAMADA.EXPLORACAO) return;
      return aoMoverArraste(...a);
    },
    aoFimArraste: (u, cel, meta) => {
      if (camada === CAMADA.EXPLORACAO) return;
      return void aoFimArraste(u, cel, meta);
    },
    aoHoverCelula,
    aoZoomMudou: () => sincronizarZoomHud(),
  });

  function redimensionar() {
    renderizador.organizar(estado.mapa);
    sincronizarZoomHud();
  }

  /** Coalesce HUD layout thrash (mostrar Separar etc.) para um único organize. */
  let resizeHudTimer = 0;
  const ro = new ResizeObserver(() => {
    window.clearTimeout(resizeHudTimer);
    resizeHudTimer = window.setTimeout(redimensionar, 0);
  });
  ro.observe(hud.el.arena);
  redimensionar();
  aplicarProgressoDebugSePular(indiceEstagio);
  refrescarEstado();
  renderizador.snapVisual(estado);
  ocultarHeroiAntesDoPortal(indiceEstagio);
  aquecerSpritesCompleto(coletarSpritesEstagio(obterEstagio(indiceEstagio), estado));
  sincronizarOstDoEstagio(indiceEstagio);
  sincronizarHud();

  const desbloquearOstUmaVez = () => {
    ost.desbloquearComGesto();
    ambience.desbloquearComGesto();
    window.removeEventListener("pointerdown", desbloquearOstUmaVez);
    window.removeEventListener("keydown", desbloquearOstUmaVez);
  };
  window.addEventListener("pointerdown", desbloquearOstUmaVez);
  window.addEventListener("keydown", desbloquearOstUmaVez);

  window.addEventListener("keydown", (ev) => {
    if (tecladoCamera.emKeyDown(ev, { ativo: podeTecladoWasd() })) {
      return;
    }
    if (ev.key !== "Escape") return;
    if (dialogo.estaAberto() || bloqueado || avancandoEstagio) return;
    if (
      modo === MODO.ESCOLHENDO_SEPARAR_MEMBRO ||
      modo === MODO.ESCOLHENDO_SEPARAR_TILE
    ) {
      ev.preventDefault();
      sairModoSeparar();
      return;
    }
    if (!podeCancelarMovimento()) return;
    ev.preventDefault();
    cancelarMovimentoPendente();
  });

  window.addEventListener("keyup", (ev) => {
    tecladoCamera.emKeyUp(ev);
  });
  window.addEventListener("blur", () => tecladoCamera.limpar());

  void (async () => {
    const geracaoBoot = ++geracaoEstagio;
    const estagioBoot = indiceEstagio;
    definirBloqueio(true);
    await apresentarCartaoCapitulo(obterEstagio(estagioBoot));
    if (geracaoBoot !== geracaoEstagio) return;
    await apresentarCenaAberturaDoEstagio(estagioBoot);
    if (geracaoBoot !== geracaoEstagio) return;
    await apresentarIntroDoEstagio(estagioBoot);
    if (geracaoBoot !== geracaoEstagio) return;
    definirBloqueio(false);
    sincronizarHud();
  })();

  let ultimoFrameCamera = performance.now();

  function frame() {
    const agoraFrame = performance.now();
    const dtCamera = Math.min(48, agoraFrame - ultimoFrameCamera);
    ultimoFrameCamera = agoraFrame;

    const emExploracao = camada === CAMADA.EXPLORACAO;
    const aventura3p = emAventuraTerceiraPessoa();
    if (podeTecladoWasd() && tecladoCamera.temMovimento()) {
      const eixos = tecladoCamera.lerEixos();
      if (aventura3p) {
        const estMove = estadoExploracao || estado;
        tickLocomocaoWasd({
          estado: estMove,
          frente: eixos.frente,
          lado: eixos.lado,
          yaw: renderizador.yaw ?? 0,
          dtMs: dtCamera,
          estadoAldeia: progressoMundo.estadoAldeia,
          definirVisual: (id, x, y) =>
            renderizador.definirPosicaoVisual?.(id, x, y),
        });
        estado = estMove;
        estadoExibido = estMove;
      } else {
        // Batalha e vila: pan livre da câmera.
        renderizador.panTeclado?.(eixos.frente, eixos.lado, dtCamera);
      }
    } else if (!podeTecladoWasd()) {
      tecladoCamera.limpar();
    }

    if (aventura3p) {
      const liderCam = liderExploracao(estadoExploracao || estado);
      if (liderCam) {
        const pCam = posContinuaUnidade(liderCam);
        renderizador.seguirUnidade?.(pCam.x, pCam.y, dtCamera);
      }
    }

    if (
      emExploracao &&
      !exploracaoAndando &&
      (estado?.modoCidade || estadoExploracao?.modoCidade)
    ) {
      const estCidade = estadoExploracao || estado;
      const aldeiaTick = garantirEstadoAldeiaNoProgresso(progressoMundo);
      atualizarVagarAldeia(
        estCidade,
        aldeiaTick,
        dtCamera,
        (id, x, y) => renderizador.definirPosicaoVisual?.(id, x, y),
      );
      const diaTick = atualizarDiaAldeia(aldeiaTick);
      if (diaTick.avancou && diaTick.resultado?.ok && diaTick.resultado.ganhos) {
        hud.atualizarTooltipTile?.({
          html: `<strong>Dia ${diaTick.resultado.dia}</strong><p class="bt-tip-meta">+${diaTick.resultado.ganhos.madeira} madeira · +${diaTick.resultado.ganhos.comida} comida</p>`,
          x: 0,
          y: 0,
        });
        hudAldeia.sincronizar();
        void autosaveSeHouverUltimoSlot();
      } else if (hudAldeia.estaVisivel?.()) {
        hudAldeia.atualizarRelogioDia?.();
      }
    }

    const pins = emExploracao
      ? {
          tilesMovimento: null,
          tilesAtaque: null,
          pesoMovimento: 0,
          pesoAtaque: 0,
        }
      : pinsAlcanceInimigo.obterTiles();
    renderizador.desenhar(estadoExibido, {
      tilesMovimento: emExploracao ? null : tilesMovimento,
      tilesAtaque: emExploracao ? null : tilesAtaque,
      tilesMovimentoInimigo: pins.tilesMovimento,
      tilesAtaqueInimigo: pins.tilesAtaque,
      pesoMovimentoInimigo: pins.pesoMovimento,
      pesoAtaqueInimigo: pins.pesoAtaque,
      idsAlcanceInimigo: emExploracao ? null : pinsAlcanceInimigo.obterIds(),
      idsDestaqueSeparar: emExploracao ? null : idsDestaqueSeparar,
      caminho: caminhoGhost,
      destinoGhost,
      selecionadaId: emExploracao ? "j1" : selecionadaId,
      unidadeHoverId: emExploracao ? null : unidadeHoverId,
      arrasteVisual: emExploracao ? null : arrasteVisual,
      tileHover,
      // Só some em diálogo/cena falada — permanece durante animações de combate
      ocultarBarrasCombate:
        Boolean(dialogo.estaAberto()) || emExploracao,
    });
    if (!emExploracao) hud.rastrearAcoesMapa?.(renderizador);
    posicionarFichaSobreUnidade(resolverUnidadeFichaMundo());
    hud.atualizarBussola?.(renderizador.yaw);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

iniciar();
