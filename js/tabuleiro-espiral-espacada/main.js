import * as THREE from "three";
import { ativarMapaHud } from "../compartilhado/mapa-hud.js";
import { criarAnimador, suavizar } from "../vitrine-tabuleiro/nucleo/animador.js";
import { gerarSemente, lerSementeDaUrl } from "../vitrine-tabuleiro/nucleo/aleatorio.js";
import { carregarTexturas } from "../vitrine-tabuleiro/render/carregador.js";
import { criarCena } from "../vitrine-tabuleiro/render/cena.js";
import { ativarPonteiro } from "../vitrine-tabuleiro/interacao/ponteiro.js";
import { ativarTeclado } from "../vitrine-tabuleiro/interacao/teclado.js";
import { ativarGiroCamera } from "./interacao/giro-camera.js";
import { carregarAreas } from "./dados/areas.js";
import {
  aplicarDesfechoLuta,
  criarEstadoJogador,
  custoExpParaSubir,
  podeSubirNivel,
  vincularFundoDoTile,
} from "./dados/combate.js";
import {
  LIMITE_OBJETOS,
  bonusStrDosObjetos,
  cartaNovaNoTile,
  ehObjeto,
  strEfetiva,
  temLancaCaca,
} from "./dados/objetos.js";
import { PARAMETROS as P } from "./dados/parametros.js";
import { cartaDeCombateDoRival, criarRival, ehCartaDeRival } from "./dados/rivais.js";
import { ehPlanicie } from "./dados/tipos-tile.js";
import {
  acampar,
  aplicarCaca,
  formatarComida,
  passarTurno,
  previaAcampar,
  resolverCaptura,
} from "./dados/sobrevivencia.js";
import { criarImagens } from "./nucleo/estado.js";
import {
  construirMapa,
  limitarQuantidade,
  vizinhaNoCaminhoLocal,
} from "./nucleo/espiral-espacada.js";
import { eixosVisuaisDaCasa } from "./nucleo/eixos-visuais.js";
import {
  caminhoMaisCurto,
  cruzaPortal,
  descricaoCasa,
  nomePlano,
  rolarMovimento,
  rotasComQuique,
  subgrafoDeCasas,
} from "./nucleo/movimento.js";
import { vagasNaCasa } from "./nucleo/vagas-casa.js";
import { aplicarAmbienteEspacial } from "./render/ambiente-espacial.js";
import { criarCeuEstrelado } from "./render/ceu-estrelado.js";
import { criarHolofotesDestino } from "./render/holofotes-destino.js";
import { criarCombateHud } from "./render/combate-hud.js";
import { DURACAO_HP_GOLPE_MS } from "./render/deck-cartas/constantes.js";
import {
  criarCartasResiduais,
  criarEncontroNoTabuleiro,
  reproduzirGolpeDerrota,
  reproduzirGolpeVitoria,
} from "./render/deck-cartas/index.js";
import {
  aguardarDescarteObjeto,
  criarPainelInventario,
} from "./render/inventario-objetos.js";
import { criarPainelSkills } from "./render/painel-skills.js";
import { aguardarFimDeTurno } from "./render/fim-turno.js";
import { aguardarBotaoEncontro } from "./render/pre-encontro.js";
import { ID_PECA_JOGADOR, imagemPecaTabuleiro } from "./dados/pecas-tabuleiro.js";
import { jogarMinigameCaca } from "./render/minigame-caca.js";
import { criarCenaVn } from "./render/cena-vn/index.js";
import { criarMergulhoNoTile } from "./render/mergulho-tile/index.js";
import { criarSlotsSalvamento } from "./render/slots-salvamento.js";
import {
  aplicarJogadorSalvo,
  cartaDoCatalogo,
  gravarSlot,
  lerSlot,
  rivaisEResiduosDoSave,
  serializarJogo,
} from "./dados/salvamento.js";
import {
  conversarComTribo,
  progressoMissao,
  registrarAbateNaMissao,
  temMissaoPendente,
} from "./dados/missoes.js";
import { criarPeao } from "./render/peao.js";
import { criarDicaTile } from "./render/dica-tile.js";
import { criarPecasRivais } from "./render/rivais/pecas-rivais.js";
import { criarTurnoRivais } from "./render/rivais/turno-rivais.js";
import {
  animarBarraHp,
  montarBarraExp,
  montarBolinhasStr,
  preencherBarraHp,
} from "./render/status-visuais.js";
import { enquadramentoDoTabuleiro, montarTabuleiro3d } from "./render/tabuleiro3d.js";

const TECLAS_PAN = new Set(["KeyW", "KeyA", "KeyS", "KeyD"]);
const ROTULO_DADO = `1d${P.dadoMovimentoFaces}`;

const elCanvas = document.querySelector("[data-canvas]");
const elCarregando = document.querySelector("[data-carregando]");
const elRolar = document.querySelector('[data-acao="rolar"]');
if (elRolar) elRolar.textContent = `Rolar ${ROTULO_DADO}`;
const elCacarTile = document.querySelector('[data-acao="cacar-tile"]');
const elMais = document.querySelector('[data-acao="aumentar"]');
const elMenos = document.querySelector('[data-acao="diminuir"]');
const elContador = document.querySelector("[data-contador]");
const elSemente = document.querySelector("[data-semente]");
const elAnuncio = document.querySelector("[data-anuncio]");
const elDado = document.querySelector("[data-dado]");
const elStatus = document.querySelector("[data-status]");
const elZoom = document.querySelector("[data-zoom]");
const elInfo = document.querySelector("[data-info]");
const elPlano = document.querySelector("[data-plano]");
const elHeroiNivel = document.querySelector("[data-heroi-nivel]");
const elHeroiHp = document.querySelector("[data-heroi-hp]");
const elHeroiHpMax = document.querySelector("[data-heroi-hp-max]");
const elHeroiHpBarra = document.querySelector("[data-heroi-hp-barra]");
const elHeroiHpMeter = document.querySelector("[data-heroi-hp-meter]");
const elHeroiStrBolinhas = document.querySelector("[data-heroi-str-bolinhas]");
const elHeroiExp = document.querySelector("[data-heroi-exp]");
const elHeroiExpProx = document.querySelector("[data-heroi-exp-prox]");
const elHeroiExpTrilho = document.querySelector("[data-heroi-exp-trilho]");
const elHeroiExpMeter = document.querySelector("[data-heroi-exp-meter]");
const elHeroiComida = document.querySelector("[data-heroi-comida]");
const elHeroiTurno = document.querySelector("[data-heroi-turno]");

const movimentoReduzido = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function anunciar(texto) {
  elAnuncio.textContent = texto;
}

function sincronizarUrl(casas, semente) {
  const url = new URL(window.location.href);
  url.searchParams.set("casas", String(casas));
  url.searchParams.set("semente", String(semente));
  window.history.replaceState(null, "", url);
}

function lerCasasDaUrl(parametros) {
  const bruto = Number.parseInt(parametros.get("casas") ?? "", 10);
  return limitarQuantidade(Number.isFinite(bruto) ? bruto : P.casasInicial);
}

function mostrarZoom(nivel) {
  if (elZoom) elZoom.textContent = `${Math.round(nivel * 100)}%`;
}

function mostrarContador(n) {
  if (elContador) elContador.textContent = `${n} casas`;
}

function mostrarPlano(nome) {
  if (elPlano) elPlano.textContent = nome;
}

/** Definida em iniciar(): há presa caçável no tile do peão e o jogador tem a lança? */
let verificarCacaNoTile = () => false;

function atualizarControles(ocupado, aguardando, n) {
  if (elRolar) elRolar.hidden = ocupado || aguardando;
  if (elCacarTile) elCacarTile.hidden = ocupado || aguardando || !verificarCacaNoTile();
  if (elMais) elMais.disabled = ocupado || aguardando || n >= P.casasMaximo;
  if (elMenos) elMenos.disabled = ocupado || aguardando || n <= P.casasMinimo;
}

/**
 * Posição do peão no mundo (com offset visual no plano).
 * @param {object} casa
 */
function pontoPeao(casa) {
  const m = casa.mundo;
  if (casa.plano !== "xz") {
    return { x: m.x, y: m.y, z: m.z, plano: casa.plano };
  }
  return { x: m.x, y: 0, z: m.z, plano: "xz" };
}

async function iniciar() {
  const parametros = new URLSearchParams(window.location.search);
  let quantidade = lerCasasDaUrl(parametros);
  let semente = lerSementeDaUrl(parametros) ?? gerarSemente();
  const areas = carregarAreas();

  const palco = criarCena(elCanvas, {
    permitirPan: true,
    azimuteLivre: true,
    panNoPlanoDaTela: true,
    faixaZoom: P.faixaZoom,
    anguloPolarInicial: P.anguloPolarInicial,
    anguloPolarMin: P.anguloPolarMin,
    anguloPolarMax: P.anguloPolarMax,
    sombras: false,
  });
  const ambienteEspacial = aplicarAmbienteEspacial(palco);
  const holofotes = criarHolofotesDestino(palco.cena, ambienteEspacial);
  const ceu = criarCeuEstrelado(palco.cena, palco.camera, { semente });
  const animador = criarAnimador(palco.pedirQuadro);
  let ultimoZoom = -1;

  function atualizarZoomUi() {
    const nivel = palco.obterNivelZoom();
    const arred = Math.round(nivel * 100);
    if (arred === ultimoZoom) return;
    ultimoZoom = arred;
    mostrarZoom(nivel);
  }
  palco.controles.addEventListener("change", atualizarZoomUi);

  const texturas = new Map();
  async function garantirTexturas() {
    const pool = [
      ...areas.aneis.flatMap((a) => a.imagens),
      ...(areas.savannah?.imagens ?? []),
    ];
    const faltantes = pool.filter((img) => img && !texturas.has(img.id));
    if (!faltantes.length) return;
    // Tampo = quadrado central do fundo VN: o mergulho no tile abre a mesma imagem
    const fontes = faltantes.map((img) => ({ id: img.id, url: img.fundoVnUrl ?? img.url }));
    const novas = await carregarTexturas(fontes, palco.renderer);
    for (const [id, r] of novas) texturas.set(id, r);
  }

  let mapa = construirMapa(quantidade);
  let imagens = [];
  let tabuleiro = null;
  let peao = null;
  let destaqueId = null;
  let focoId = null;
  let ocupado = true;
  /** Escolha de Camp/End turn aberta: libera o pan mesmo ocupado. */
  let escolhendoFimDeTurno = false;
  /** @type {number | null} */
  let resultadoDado = null;
  /** @type {Set<number>} */
  let casasDestino = new Set();
  /** Caminho com quique por destino do dado atual. */
  /** @type {Map<number, number[]>} */
  let rotasPorDestino = new Map();
  let selecionado = null;

  const malhas = [];
  const teclasPan = new Set();
  const eixoFrente = new THREE.Vector3();
  const eixoDireita = new THREE.Vector3();
  const eixoCima = new THREE.Vector3(0, 1, 0);
  const _cima0 = new THREE.Vector3();
  const _cima1 = new THREE.Vector3();
  const _cimaLerp = new THREE.Vector3();
  // Norte do sobresolo no topo da tela desde o início
  palco.camera.up.set(0, 0, -1);
  palco.controles.update();

  function casaDoPeao() {
    return peao ? mapa.casas[peao.obterCasa()] ?? null : null;
  }

  const _frenteCamera = new THREE.Vector3();
  /**
   * "Cima" da tela projetado no plano da face (segue o giro da câmera).
   * De cima usa camera.up; inclinada, a direção pra onde a câmera olha.
   * @param {THREE.Vector3} normal
   * @param {THREE.Vector3} saida
   */
  function cimaDaTelaNoPlano(normal, saida) {
    saida.copy(palco.camera.up).projectOnPlane(normal);
    if (saida.lengthSq() < 0.09) {
      palco.camera.getWorldDirection(_frenteCamera);
      saida.copy(_frenteCamera).projectOnPlane(normal);
    }
    if (saida.lengthSq() < 1e-6) saida.set(0, 0, -1).projectOnPlane(normal);
    return saida.normalize();
  }

  const giroCamera = ativarGiroCamera({
    canvas: elCanvas,
    camera: palco.camera,
    controles: palco.controles,
    obterEixo: () => eixosVisuaisDaCasa(casaDoPeao() ?? { plano: "xz" }).normal,
    pedirQuadro: palco.pedirQuadro,
    inclinacaoMinDeg: P.cameraInclinacaoMinDeg,
    inclinacaoMaxDeg: P.cameraInclinacaoMaxDeg,
    inclinacaoInicialDeg: P.cameraInclinacaoInicialDeg,
    podeGirar: () => !hud.menuAberto(),
    reduzirMovimento: movimentoReduzido,
  });
  /** @type {ReturnType<typeof criarSlotsSalvamento> | null} */
  let slotsSave = null;
  const hud = ativarMapaHud({
    aoMudarMenu: (aberto) => {
      if (aberto) {
        teclasPan.clear();
        slotsSave?.atualizar();
      }
    },
  });
  const combateHud = criarCombateHud(document.querySelector("main.vitrine") ?? document.body);
  const jogador = criarEstadoJogador();
  /** Casas já pisadas — o resto fica sob névoa procedural. */
  const casasVisitadas = new Set();
  /** @type {ReturnType<typeof criarEncontroNoTabuleiro> | null} */
  let encontroAtivo = null;
  const residuos = criarCartasResiduais({
    cena: palco.cena,
    pedirQuadro: palco.pedirQuadro,
    casaRevelada: (idCasa) => casasVisitadas.has(idCasa),
    aoMudarOcupacao: (idCasa) => arrumarCasa(idCasa),
  });
  const raizUiPecas = document.querySelector("main.vitrine") ?? document.body;
  const pecasRivais = criarPecasRivais({
    cena: palco.cena,
    raizUi: raizUiPecas,
    canvas: elCanvas,
    pedirQuadro: palco.pedirQuadro,
    temMissao: (carta) => temMissaoPendente(jogador, carta),
    casaRevelada: (idCasa) => casasVisitadas.has(idCasa),
    reduzirMovimento: movimentoReduzido,
    aoMudarOcupacao: (idCasa) => arrumarCasa(idCasa),
  });

  /** Tile com encontro aberto: as peças dele ficam com a cinemática. */
  let casaEmEncontro = null;

  /** @param {number} idCasa */
  function ocupacaoDaCasa(idCasa) {
    return {
      jogador: peao?.obterCasa() === idCasa,
      rival: pecasRivais.tem(idCasa),
      carta: residuos.tem(idCasa),
    };
  }

  /**
   * Ponto da vaga de quem está (ou vai estar) no tile deitado.
   * @param {object} casa
   * @param {"jogador" | "rival"} quem
   */
  function pontoNaVaga(casa, quem) {
    const vaga = vagasNaCasa({ ...ocupacaoDaCasa(casa.id), [quem]: true })[quem];
    return { x: casa.mundo.x + vaga.dx, y: 0, z: casa.mundo.z + vaga.dz, plano: "xz" };
  }

  /**
   * Reparte o tile entre peão, rival e carta deitada (sem sobreposição).
   * @param {number} idCasa
   */
  function arrumarCasa(idCasa) {
    const casa = mapa?.casas[idCasa];
    if (!casa || casa.plano !== "xz" || idCasa === casaEmEncontro) return;
    const ocupacao = ocupacaoDaCasa(idCasa);
    const vagas = vagasNaCasa(ocupacao);
    const m = casa.mundo;
    if (vagas.jogador) {
      peao.definirPosicao({ x: m.x + vagas.jogador.dx, y: 0, z: m.z + vagas.jogador.dz, plano: "xz" });
    }
    if (vagas.rival) {
      pecasRivais
        .obter(idCasa)
        ?.peao.definirPosicao({ x: m.x + vagas.rival.dx, y: 0, z: m.z + vagas.rival.dz, plano: "xz" });
    }
    if (vagas.carta) residuos.deslocar(idCasa, vagas.carta);
    palco.pedirQuadro();
  }
  const dicaTile = criarDicaTile({
    raiz: raizUiPecas,
    canvas: elCanvas,
    camera: palco.camera,
    obterCasa: (idCasa) => mapa?.casas[idCasa],
    ocupantes: (idCasa) => {
      if (!casasVisitadas.has(idCasa)) return {};
      const rival = pecasRivais.obter(idCasa)?.rival ?? null;
      return {
        rival: rival && { ...rival, str: strEfetiva(rival) },
        carta: residuos.obterCarta(idCasa),
      };
    },
  });

  const turnoRivais = criarTurnoRivais({
    palco,
    canvas: elCanvas,
    raizUi: raizUiPecas,
    animador,
    residuos,
    pecasRivais,
    combateHud,
    obterMapa: () => mapa,
    obterGrafo: () => grafoPecas,
    casaDoJogador: () => peao?.obterCasa() ?? null,
    casaRevelada: (idCasa) => casasVisitadas.has(idCasa),
    reduzirMovimento: movimentoReduzido,
    anunciar,
    definirStatus: (texto) => {
      if (elStatus) elStatus.textContent = texto;
    },
    definirDado: (texto) => {
      if (elDado) elDado.textContent = texto;
    },
    focarCasa: (casa) => transicionarCamera(casa, 3.5),
    aproximarEncontro,
    afastarEncontro,
    voltarAoJogador: async () => {
      const casa = casaDoPeao();
      if (casa) await transicionarCamera(casa, 3.5);
    },
    vincularFundo: (carta, casa) => vincularFundoDoTile(carta, imagens[casa.id], casa.id),
    pontoNaVaga,
    definirEncontroAtivo: (encontro) => {
      encontroAtivo = encontro;
    },
    aoMudar: () => dicaTile.atualizarConteudo(),
  });

  /**
   * Carta que fica no tile: personagem da tribo vira rival (se o tile ainda
   * não tem um); o resto vira carta residual.
   * @param {object} casa
   * @param {object} carta
   */
  async function deixarNoTileOuVirarRival(casa, carta) {
    if (ehCartaDeRival(carta) && !pecasRivais.tem(casa.id)) {
      residuos.remover(casa.id);
      await pecasRivais.criar(criarRival(carta, casa.id), mapa);
      anunciar(`${carta.nome ?? "Rival"} agora joga no tabuleiro como rival.`);
      return;
    }
    await residuos.deixarNoTile(casa, carta);
  }
  /** Grafo das casas de peça; refeito a cada `construir`. */
  let grafoPecas = { vizinhos: [] };

  function atualizarHudJogador() {
    if (elHeroiNivel) elHeroiNivel.textContent = String(jogador.nivel);
    if (elHeroiHp) elHeroiHp.textContent = String(jogador.hp);
    if (elHeroiHpMax) elHeroiHpMax.textContent = String(jogador.hpMax);
    preencherBarraHp(elHeroiHpBarra, jogador.hp, jogador.hpMax);
    if (elHeroiHpMeter) {
      elHeroiHpMeter.setAttribute("aria-valuenow", String(jogador.hp));
      elHeroiHpMeter.setAttribute("aria-valuemax", String(jogador.hpMax));
      elHeroiHpMeter.setAttribute(
        "aria-valuetext",
        `${jogador.hp} de ${jogador.hpMax}`,
      );
    }
    montarBolinhasStr(elHeroiStrBolinhas, jogador.str, bonusStrDosObjetos(jogador));
    const custoExp = custoExpParaSubir(jogador.nivel);
    if (elHeroiExp) elHeroiExp.textContent = String(jogador.exp);
    if (elHeroiExpProx) elHeroiExpProx.textContent = String(custoExp);
    montarBarraExp(elHeroiExpTrilho, jogador.exp, custoExp);
    if (elHeroiExpMeter) {
      elHeroiExpMeter.setAttribute("aria-valuenow", String(jogador.exp));
      elHeroiExpMeter.setAttribute("aria-valuemax", String(custoExp));
      elHeroiExpMeter.setAttribute(
        "aria-valuetext",
        `${jogador.exp} de ${custoExp}`,
      );
    }
    if (elHeroiComida) {
      elHeroiComida.textContent = formatarComida(jogador.comida ?? 0);
    }
    if (elHeroiTurno) {
      elHeroiTurno.textContent = String(jogador.turnos ?? 0);
    }
    painelSkills?.atualizar();
    painelItems?.atualizar();
  }

  const raizUiGlobal = document.querySelector("main.vitrine") ?? document.body;
  const painelSkills = criarPainelSkills(
    document.querySelector("[data-slot-skills]") ?? raizUiGlobal,
    () => jogador,
  );
  const painelItems = criarPainelInventario(
    document.querySelector("[data-slot-items]") ?? raizUiGlobal,
    () => jogador,
  );
  atualizarHudJogador();

  /**
   * Guarda objeto; se passar de 5, obriga a deixar um no tile atual.
   * @param {object} casa
   * @param {object} carta
   */
  async function guardarObjetoNoInventario(casa, carta) {
    const objs = jogador.objetos ?? (jogador.objetos = []);
    if (objs.length < LIMITE_OBJETOS) {
      objs.push(carta);
      residuos.remover(casa.id);
      return { descartada: null };
    }
    const candidatos = [...objs, carta];
    const { descartada, indice } = await aguardarDescarteObjeto(
      raizUiGlobal,
      candidatos,
    );
    jogador.objetos = candidatos.filter((_, i) => i !== indice);
    await residuos.deixarNoTile(casa, descartada);
    return { descartada };
  }

  /**
   * Fim de turno: o jogador escolhe Camp (comida → HP) ou End turn.
   */
  async function escolherFimDeTurno() {
    if (elStatus) elStatus.textContent = "Fim de turno · Camp ou End turn";
    anunciar("Fim de turno. Camp para curar com comida, ou End turn.");
    escolhendoFimDeTurno = true;
    const escolha = await aguardarFimDeTurno(raizUiGlobal, {
      previa: previaAcampar(jogador),
    });
    escolhendoFimDeTurno = false;

    let texto;
    if (escolha === "acampar") {
      const hpAntes = jogador.hp;
      const { cura, comidaGasta } = acampar(jogador);
      if (cura > 0) {
        await animarBarraHp({
          elBarra: elHeroiHpBarra,
          elNumero: elHeroiHp,
          elMeter: elHeroiHpMeter,
          hpDe: hpAntes,
          hpPara: jogador.hp,
          hpMax: jogador.hpMax,
          ms: DURACAO_HP_GOLPE_MS,
          reduzirMovimento: movimentoReduzido(),
        });
        texto = `Acampou: +${cura} HP · −${formatarComida(comidaGasta)} comida`;
      } else {
        texto = "Acampou sem curar";
      }
    } else {
      texto = "Turno encerrado";
    }

    const turno = passarTurno(jogador);
    atualizarHudJogador();
    texto += ` · turno ${turno}`;
    anunciar(texto);
    if (elStatus) elStatus.textContent = texto;

    const controlesLigados = palco.controles.enabled;
    palco.controles.enabled = false;
    try {
      await turnoRivais.executar();
    } finally {
      palco.controles.enabled = controlesLigados;
    }
    dicaTile.atualizarConteudo();
    if (elStatus) elStatus.textContent = texto;
  }

  palco.aoQuadro((dt) => {
    animador.atualizar();
    if (tabuleiro) tabuleiro.atualizar(dt);
    peao?.atualizar?.(palco.camera);
    pecasRivais.atualizar(palco.camera);
    dicaTile.posicionar();
    holofotes.atualizar(dt);
    if (encontroAtivo) encontroAtivo.atualizar(dt);
    ceu.atualizar(dt, palco.renderer);
    giroCamera.atualizar(dt);
    if (teclasPan.size && (!ocupado || escolhendoFimDeTurno) && !hud.menuAberto()) {
      let mx = 0;
      let my = 0;
      if (teclasPan.has("KeyA")) mx -= 1;
      if (teclasPan.has("KeyD")) mx += 1;
      if (teclasPan.has("KeyW")) my += 1;
      if (teclasPan.has("KeyS")) my -= 1;
      if (mx || my) {
        const vel = palco.controles.getDistance() * P.velocidadePanWasd * dt;
        const len = Math.hypot(mx, my) || 1;
        const casaPeao = casaDoPeao();
        const noOrtogonal = casaPeao && casaPeao.plano !== "xz";
        const { normal } = eixosVisuaisDaCasa(casaPeao ?? { plano: "xz" });
        eixoFrente.set(normal.x, normal.y, normal.z);
        cimaDaTelaNoPlano(eixoFrente, eixoCima);
        if (noOrtogonal) {
          // Pan no plano da face: W/S = cima da tela, A/D = lateral
          eixoDireita.crossVectors(eixoCima, eixoFrente).normalize();
          const sx = ((eixoDireita.x * mx + eixoCima.x * my) / len) * vel;
          const sy = ((eixoDireita.y * mx + eixoCima.y * my) / len) * vel;
          const sz = ((eixoDireita.z * mx + eixoCima.z * my) / len) * vel;
          palco.controles.target.x += sx;
          palco.controles.target.y += sy;
          palco.controles.target.z += sz;
          palco.camera.position.x += sx;
          palco.camera.position.y += sy;
          palco.camera.position.z += sz;
          palco.pedirQuadro();
        } else {
          // Sobresolo: W/S = cima da tela no plano XZ (segue o giro), A/D lateral
          eixoDireita.crossVectors(eixoCima, eixoFrente).normalize();
          if (eixoDireita.lengthSq() < 1e-6) eixoDireita.set(1, 0, 0);
          palco.panar(
            ((eixoDireita.x * mx + eixoCima.x * my) / len) * vel,
            ((eixoDireita.z * mx + eixoCima.z * my) / len) * vel,
          );
        }
      }
    }
    atualizarZoomUi();
    // Céu estrelado cintila em idle — laço contínuo neste mapa
    return true;
  });

  /**
   * @param {number|null} [idCasa]
   */
  function sincronizarVisibilidadeAnexo(idCasa = null) {
    if (!tabuleiro || !mapa) return;
    const id = idCasa ?? peao?.obterCasa() ?? mapa.idInicial;
    const casa = mapa.casas[id];
    const dungeonId =
      casa && casa.plano !== "xz" ? casa.dungeonId ?? null : null;
    tabuleiro.definirAnexoVisivel(dungeonId);
  }

  function sincronizar() {
    /** @type {Set<number>} */
    let idsVisuais = casasDestino;
    if (resultadoDado != null && casasDestino.size > 0) {
      idsVisuais = new Set(casasDestino);
      for (const d of casasDestino) {
        const dung = mapa.casas[d]?.dungeonId;
        if (!dung) continue;
        const portal = mapa.portais.find((p) => p.dungeonId === dung);
        if (portal) idsVisuais.add(portal.idPortal);
      }
    }
    tabuleiro.definirAlvos({
      destaqueId,
      focoId,
      selecionadoId: resultadoDado == null ? selecionado : null,
      idsDestino: idsVisuais,
    });
    holofotes.definirDestinos(
      resultadoDado != null ? idsVisuais : [],
      (id) => {
        const casa = mapa.casas[id];
        if (!casa) return null;
        return { casa, peca: tabuleiro?.obterPeca(id) ?? null };
      },
    );
    if (movimentoReduzido()) tabuleiro.aplicarAlvosImediato();
    palco.pedirQuadro();
  }

  function limparMovimento() {
    resultadoDado = null;
    casasDestino = new Set();
    rotasPorDestino = new Map();
    holofotes.limpar();
    if (elDado) elDado.textContent = "—";
    if (elStatus) elStatus.textContent = "Role o dado para mover o peão.";
  }

  /**
   * Clique no chanfro (botão) → entrada daquele dungeon.
   * @param {number} id
   * @returns {number|null}
   */
  function entradaDoChanfro(id) {
    const casa = mapa.casas[id];
    if (!casa?.botaoEntrada && !casa?.chanfro) return null;
    const portal = mapa.portais.find((p) => p.idChanfro === id);
    return portal?.idEntrada ?? null;
  }

  /**
   * Destino do clique: dourada, portal lilás, ou botão chanfro → entrada.
   * @param {number|null} id
   * @returns {number|null}
   */
  function resolverDestinoDoClique(id) {
    if (id == null) return null;
    const viaChanfro = entradaDoChanfro(id);
    if (viaChanfro != null) return viaChanfro;
    if (casasDestino.has(id)) return id;
    const casa = mapa.casas[id];
    if (!casa?.portal || !casa.dungeonId) return null;
    const dentro = [...casasDestino].filter(
      (d) => mapa.casas[d]?.dungeonId === casa.dungeonId,
    );
    if (!dentro.length) return null;
    dentro.sort(
      (a, b) =>
        (mapa.casas[a].indiceLocal ?? 0) - (mapa.casas[b].indiceLocal ?? 0),
    );
    return dentro[0];
  }

  /**
   * Câmera inclinada a partir da normal da face, recuada para o "sul" da
   * tela; up = norte do tile (com o giro do jogador) no topo da tela.
   * @param {object} casa
   * @param {number} [raio]
   */
  function poseCameraParaCasa(casa, raio = 4) {
    const m = casa.mundo;
    const alvo = new THREE.Vector3(m.x, casa.plano !== "xz" ? m.y : 0, m.z);
    const { normal, cima } = eixosVisuaisDaCasa(casa);
    const dist = Math.max(3.5, raio * 1.6);
    const normalV = new THREE.Vector3(normal.x, normal.y, normal.z);
    // Mantém o giro que o jogador deu na mesa
    const cimaV = new THREE.Vector3(cima.x, cima.y, cima.z).applyAxisAngle(
      normalV,
      giroCamera.angulo,
    );
    const inclinacao = giroCamera.inclinacao;
    const cam = alvo
      .clone()
      .addScaledVector(normalV, Math.cos(inclinacao) * dist)
      .addScaledVector(cimaV, -Math.sin(inclinacao) * dist);
    return { alvo, cam, cima: cimaV, dist };
  }

  /**
   * Vista de mesa: tabuleiro no chão, câmera inclinada (não top-down).
   * @param {object} casa
   */
  function poseCameraEncontro(casa) {
    const m = casa.mundo;
    const alvo = new THREE.Vector3(m.x, 0.12, m.z);
    const dist = P.cameraDistEncontro ?? 2.55;
    const ang =
      ((P.cameraInclinacaoEncontroDeg ?? 58) * Math.PI) / 180;
    const horiz = dist * Math.sin(ang);
    const elev = Math.max(0.55, dist * Math.cos(ang));
    // Vem de “sul” (+Z) com leve offset lateral — horizonte horizontal (up = +Y)
    const cam = new THREE.Vector3(m.x + 0.35, elev, m.z + horiz);
    return {
      alvo,
      cam,
      cima: new THREE.Vector3(0, 1, 0),
      dist,
    };
  }

  /**
   * @param {THREE.Vector3} cima
   */
  function aplicarCimaCamera(cima) {
    palco.camera.up.copy(cima);
    palco.controles.update();
  }

  /**
   * @param {object} casa
   * @param {number} [raio]
   */
  async function transicionarCamera(casa, raio = 4) {
    giroCamera.parar();
    const { alvo, cam, cima } = poseCameraParaCasa(casa, raio);
    const alvo0 = palco.controles.target.clone();
    const cam0 = palco.camera.position.clone();
    _cima0.copy(palco.camera.up).normalize();
    _cima1.copy(cima).normalize();
    if (movimentoReduzido()) {
      palco.controles.target.copy(alvo);
      palco.camera.position.copy(cam);
      aplicarCimaCamera(cima);
      atualizarZoomUi();
      return;
    }
    const qId = new THREE.Quaternion();
    const qDelta = new THREE.Quaternion().setFromUnitVectors(_cima0, _cima1);
    const qPasso = new THREE.Quaternion();
    await animador.iniciar({
      duracao: P.cameraTransicaoMs,
      easing: suavizar.entradaSaidaCubica,
      aoQuadro: (e) => {
        palco.controles.target.lerpVectors(alvo0, alvo, e);
        palco.camera.position.lerpVectors(cam0, cam, e);
        qPasso.slerpQuaternions(qId, qDelta, e);
        _cimaLerp.copy(_cima0).applyQuaternion(qPasso).normalize();
        aplicarCimaCamera(_cimaLerp);
        atualizarZoomUi();
        palco.pedirQuadro();
      },
    });
    palco.controles.target.copy(alvo);
    palco.camera.position.copy(cam);
    aplicarCimaCamera(cima);
  }

  /**
   * @param {number} destino
   */
  /**
   * @param {number} idCasa
   */
  function revelarCasa(idCasa) {
    casasVisitadas.add(idCasa);
    tabuleiro?.marcarVisitada(idCasa);
    residuos.sincronizarNevoa();
    pecasRivais.sincronizarNevoa();
  }

  async function moverPeaoPara(destino) {
    if (!peao || ocupado) return;
    ocupado = true;
    dicaTile.esconder();
    atualizarControles(true, false, mapa.quantidadePrincipal);

    const origem = peao.obterCasa();
    const caminho =
      rotasPorDestino.get(destino) ?? caminhoMaisCurto(mapa, origem, destino);
    limparMovimento();
    sincronizar();

    const zoomAlvo = P.zoomDuranteMovimento;
    const zoomInicial = palco.obterNivelZoom();
    let cruzou = false;

    if (caminho.length < 2 || movimentoReduzido()) {
      peao.posicionarEm(destino, mapa);
      arrumarCasa(origem);
      arrumarCasa(destino);
      revelarCasa(destino);
      sincronizarVisibilidadeAnexo(destino);
      await transicionarCamera(mapa.casas[destino], 3.5);
    } else {
      for (let i = 1; i < caminho.length; i += 1) {
        const deId = caminho[i - 1];
        const paraId = caminho[i];
        const trocaPlano = cruzaPortal(mapa, deId, paraId);
        const casaPara = mapa.casas[paraId];
        const de = i === 1 && !trocaPlano ? peao.obterPos() : pontoPeao(mapa.casas[deId]);
        const para =
          i === caminho.length - 1 && casaPara.plano === "xz"
            ? pontoNaVaga(casaPara, "jogador")
            : pontoPeao(casaPara);

        // Revela o anexo ao entrar; esconde ao voltar ao sobresolo
        if (casaPara.plano !== "xz") {
          sincronizarVisibilidadeAnexo(paraId);
        } else if (mapa.casas[deId]?.plano !== "xz") {
          sincronizarVisibilidadeAnexo(paraId);
        }

        if (trocaPlano && !cruzou) {
          cruzou = true;
        }

        const camPromise =
          trocaPlano ? transicionarCamera(mapa.casas[paraId], 4) : null;

        await Promise.all([
          animador.iniciar({
            duracao: P.movimentoMsPorCasa * (trocaPlano ? 1.45 : 1),
            easing: suavizar.entradaSaidaCubica,
            aoQuadro: (e) => {
              const arco = Math.sin(e * Math.PI) * (trocaPlano ? 0.12 : 0.22);
              const x = de.x + (para.x - de.x) * e;
              const y = de.y + (para.y - de.y) * e + (trocaPlano ? 0 : arco);
              const z = de.z + (para.z - de.z) * e;
              const plano = e > 0.5 ? para.plano : de.plano;
              peao.definirPosicao({ x, y, z, plano });
              if (!trocaPlano) {
                const progresso = (i - 1 + e) / (caminho.length - 1);
                const tZoom = Math.min(1, progresso / 0.35);
                const zoom = zoomInicial + (zoomAlvo - zoomInicial) * tZoom;
                palco.focarComZoom({ x, z }, zoom);
                if (plano !== "xz") palco.controles.target.y = y;
                atualizarZoomUi();
              }
            },
          }),
          camPromise,
        ]);
      }
      peao.posicionarEm(destino, mapa);
      arrumarCasa(origem);
      arrumarCasa(destino);
      // Só a casa de parada (encontro) conta como descoberta
      revelarCasa(destino);
      sincronizarVisibilidadeAnexo(destino);
      await transicionarCamera(mapa.casas[destino], 3.5);
    }

    sincronizarVisibilidadeAnexo(destino);
    mostrarPlano(nomePlano(mapa, destino));
    anunciar(`Peão em ${descricaoCasa(mapa, destino)}.`);
    if (elStatus) {
      elStatus.textContent = `${nomePlano(mapa, destino)} · ${descricaoCasa(
        mapa,
        destino,
      )}`;
    }
    if (elInfo) elInfo.textContent = descricaoCasa(mapa, destino);
    palco.pedirQuadro();

    // Tile sem carta → oferece comprar; com residual → reencontro (1 carta por tile).
    const casaDestino = mapa.casas[destino];
    if (ehPlanicie(casaDestino) && jogador.hp > 0) {
      atualizarControles(true, false, mapa.quantidadePrincipal);
      await executarEncontroSavannah(casaDestino);
    }

    await escolherFimDeTurno();

    ocupado = false;
    atualizarControles(false, false, mapa.quantidadePrincipal);
  }

  /**
   * Minigame de arremesso + recompensa. Acerto remove a presa; erro a deixa no tile.
   * @param {object} casa
   * @param {object} carta
   */
  async function executarCaca(casa, carta) {
    anunciar("Caça. Segure para mirar e carregar a força, solte para arremessar.");
    if (elStatus) elStatus.textContent = "Caça · arremesse a lança";
    const arremesso = await jogarMinigameCaca(raizUiGlobal, {
      carta,
      imagemFundo: imagens[casa.id]?.url ?? null,
      imagemCacador: imagemPecaTabuleiro(jogador.id ?? ID_PECA_JOGADOR),
      nivelCaca: jogador.cacaNivel ?? 0,
      arremessos: temLancaCaca(jogador) ? 2 : 1,
    });
    const caca = aplicarCaca(jogador, carta, arremesso.acertou);
    atualizarHudJogador();
    const arremessosTxt = `${arremesso.tentativas} arremesso${arremesso.tentativas === 1 ? "" : "s"}`;
    let detalhe = caca.sucesso
      ? `Caça ok: lança no alvo (${arremessosTxt})`
      : `Caça falhou: lança errou (${arremessosTxt})`;
    if (caca.comidaGanha) {
      detalhe += ` · +${formatarComida(caca.comidaGanha)} comida`;
    }
    detalhe += " · +1 EXP caça";
    if (caca.subiuCaca) {
      detalhe += ` · caça Lv.${caca.nivelCacaNovo}`;
    }
    if (caca.sucesso) {
      residuos.remover(casa.id);
      detalhe += " · presa abatida";
    } else {
      await residuos.deixarNoTile(casa, carta);
      detalhe += " · presa permanece";
    }
    anunciar(detalhe);
    if (elStatus) elStatus.textContent = detalhe;
  }

  /**
   * Mergulho no tile (janela) → cena VN com o fundo 16:9 do tile → volta ao tabuleiro.
   * Sem tampo deitado (xz) não há janela: a cena abre direto sobre o canvas.
   * @param {object} casa
   * @param {object} carta
   * @param {string[]} falas
   * @param {string | null} rodape
   */
  async function apresentarConversa(casa, carta, falas, rodape) {
    const imagemTile = imagens[casa.id] ?? null;
    const fundoVnUrl = imagemTile?.fundoVnUrl ?? carta.fundoVnUrl ?? null;
    const peca = casa.plano === "xz" ? tabuleiro?.obterPeca(casa.id) ?? null : null;
    const reduzir = movimentoReduzido();
    const mergulho = peca
      ? criarMergulhoNoTile({
          palco,
          animador,
          peca,
          fundoUrl: fundoVnUrl,
          esmaecer: [peao?.grupo],
          reduzirMovimento: reduzir,
        })
      : null;
    const retanguloCanvas = () => elCanvas.getBoundingClientRect();

    try {
      await mergulho?.entrar();
      const fundoUsado = mergulho ? mergulho.urlDoFundo() : fundoVnUrl;
      const cena = criarCenaVn(raizUiGlobal, {
        fundoUrl: fundoUsado ?? imagemTile?.url ?? carta.fundoUrl ?? "",
        fundoQuadrado: !fundoUsado,
        personagem: { nome: carta.nome, url: carta.url },
        falas,
        rodape,
        reduzirMovimento: reduzir,
        elHud: raizUiGlobal,
      });
      try {
        await cena.abrir(retanguloCanvas());
        await cena.conversar();
        await mergulho?.reenquadrar();
        await cena.recolher(retanguloCanvas());
      } finally {
        cena.destruir();
      }
      await mergulho?.sair();
    } finally {
      mergulho?.destruir();
    }
  }

  /**
   * Conversa com a tribo: abre ou avança missões. A carta permanece no tile
   * (vira rival); com rival no tile, ele só volta a aparecer.
   * @param {object} casa
   * @param {object} carta
   * @param {import("./dados/rivais.js").Rival | null} [rival]
   */
  async function executarConversa(casa, carta, rival = null) {
    if (elStatus) elStatus.textContent = `Conversa · ${carta.nome ?? "personagem"}`;
    const conversa = conversarComTribo(jogador, carta);
    let rodape = null;
    if (conversa.evento === "iniciada") rodape = `Nova missão: ${conversa.missao.titulo}`;
    else if (conversa.evento === "avancou") {
      rodape = `${conversa.missao.titulo} · ${progressoMissao(conversa.missao)}`;
    } else if (conversa.evento === "concluida") {
      rodape = `Missão concluída: ${conversa.missao.titulo} · +${conversa.expGanha} EXP`;
    }
    await apresentarConversa(casa, carta, conversa.falas, rodape);
    if (rival) {
      pecasRivais.definirVisivel(casa.id, true);
      pecasRivais.atualizarMissoes();
    } else {
      await deixarNoTileOuVirarRival(casa, carta);
    }

    while (podeSubirNivel(jogador)) {
      const escolha = await combateHud.escolherAtributoNivel(jogador);
      anunciar(`Nível ${jogador.nivel}! +1 ${escolha === "hp" ? "HP" : "STR"}.`);
    }
    atualizarHudJogador();

    const detalhe = `Conversou com ${carta.nome ?? "personagem"}${rodape ? ` · ${rodape}` : ""}`;
    anunciar(detalhe);
    if (elStatus) elStatus.textContent = detalhe;
  }

  /**
   * Presa caçável parada no tile do peão — só com a lança de caça no inventário.
   * @returns {{ casa: object, carta: object } | null}
   */
  function presaNoTileAtual() {
    if (!peao || !mapa || !temLancaCaca(jogador) || jogador.hp <= 0) return null;
    const casa = mapa.casas[peao.obterCasa()];
    const carta = casa ? residuos.obterCarta(casa.id) : null;
    if (!carta || ehObjeto(carta) || !carta.cacavel) return null;
    return { casa, carta };
  }
  verificarCacaNoTile = () => presaNoTileAtual() != null;
  /**
   * Zoom no tile + peão menor + baralho (ou carta residual) → combate.
   * Sem carta no tile: oferece comprar de novo. Com residual: reencontro.
   * 1 carta por tile. Vitória/caça ok: remove; derrota/empate/caça falha: fica.
   * @param {object} casa
   */
  /**
   * Peça menor no canto do tile + câmera de mesa (jogador ou rival).
   * @param {object} casa
   * @param {Awaited<ReturnType<typeof criarPeao>>} peca
   */
  async function aproximarEncontro(casa, peca) {
    casaEmEncontro = casa.id;
    pecasRivais.definirPlacasOcultas(true);
    const escala0 = peca.obterEscala();
    const pos0 = peca.obterPos();
    const escalaEncontro = P.peaoEscalaEncontro ?? 0.55;
    const canto = {
      x: casa.mundo.x - 0.34,
      y: 0,
      z: casa.mundo.z - 0.34,
      plano: "xz",
    };

    const pose = poseCameraEncontro(casa);
    const alvo0 = palco.controles.target.clone();
    const cam0 = palco.camera.position.clone();
    _cima0.copy(palco.camera.up).normalize();
    _cima1.copy(pose.cima).normalize();

    if (movimentoReduzido()) {
      palco.controles.target.copy(pose.alvo);
      palco.camera.position.copy(pose.cam);
      aplicarCimaCamera(pose.cima);
    } else {
      const qId = new THREE.Quaternion();
      const qDelta = new THREE.Quaternion().setFromUnitVectors(_cima0, _cima1);
      const qPasso = new THREE.Quaternion();
      await animador.iniciar({
        duracao: P.peaoEncontroDuracaoMs ?? 700,
        easing: suavizar.entradaSaidaCubica,
        aoQuadro: (e) => {
          peca.definirEscala(escala0 + (escalaEncontro - escala0) * e);
          peca.definirPosicao({
            x: pos0.x + (canto.x - pos0.x) * e,
            y: 0,
            z: pos0.z + (canto.z - pos0.z) * e,
            plano: "xz",
          });
          palco.controles.target.lerpVectors(alvo0, pose.alvo, e);
          palco.camera.position.lerpVectors(cam0, pose.cam, e);
          qPasso.slerpQuaternions(qId, qDelta, e);
          _cimaLerp.copy(_cima0).applyQuaternion(qPasso).normalize();
          aplicarCimaCamera(_cimaLerp);
          atualizarZoomUi();
          palco.pedirQuadro();
        },
      });
    }
    peca.definirEscala(escalaEncontro);
    peca.definirPosicao(canto);
  }

  /**
   * Devolve a peça à vaga dela no tile, no tamanho normal.
   * @param {object} casa
   * @param {Awaited<ReturnType<typeof criarPeao>>} peca
   */
  async function afastarEncontro(casa, peca) {
    const escalaNormal = P.peaoEscala ?? 2 / 3;
    const posVolta = pontoNaVaga(casa, peca === peao ? "jogador" : "rival");
    if (!movimentoReduzido()) {
      const escAgora = peca.obterEscala();
      const pAgora = peca.obterPos();
      await animador.iniciar({
        duracao: 420,
        easing: suavizar.entradaSaidaCubica,
        aoQuadro: (e) => {
          peca.definirEscala(escAgora + (escalaNormal - escAgora) * e);
          peca.definirPosicao({
            x: pAgora.x + (posVolta.x - pAgora.x) * e,
            y: 0,
            z: pAgora.z + (posVolta.z - pAgora.z) * e,
            plano: "xz",
          });
          palco.pedirQuadro();
        },
      });
    }
    peca.definirEscala(escalaNormal);
    peca.definirPosicao(posVolta);
    pecasRivais.definirPlacasOcultas(false);
    casaEmEncontro = null;
    arrumarCasa(casa.id);
  }

  async function executarEncontroSavannah(casa) {
    const controlesLigados = palco.controles.enabled;
    palco.controles.enabled = false;

    const rival = pecasRivais.obter(casa.id)?.rival ?? null;
    const reencontro = rival != null || residuos.tem(casa.id);
    const carta = rival
      ? cartaDeCombateDoRival(rival, strEfetiva(rival))
      : residuos.obterCarta(casa.id) ??
        vincularFundoDoTile(cartaNovaNoTile(casa), imagens[casa.id], casa.id);

    await aproximarEncontro(casa, peao);

    if (rival) {
      pecasRivais.definirVisivel(casa.id, false);
      residuos.definirVisivel(casa.id, false);
      anunciar(`Rival no tile: ${rival.nome} (Lv.${rival.nivel}, HP ${rival.hp}/${rival.hpMax}).`);
      if (elStatus) elStatus.textContent = `Rival · ${rival.nome}`;
    } else if (reencontro) {
      residuos.definirVisivel(casa.id, false);
      anunciar(
        ehObjeto(carta)
          ? "Há um objeto neste tile."
          : "A carta inimiga ainda está no tile.",
      );
      if (elStatus) {
        elStatus.textContent = ehObjeto(carta)
          ? "Reencontro · objeto no tile"
          : "Reencontro · inspecione a carta";
      }
    } else {
      anunciar("Clique no baralho para comprar a carta.");
      if (elStatus) {
        elStatus.textContent = "Clique no baralho · inspecione a carta";
      }
    }

    encontroAtivo = criarEncontroNoTabuleiro({
      cena: palco.cena,
      camera: palco.camera,
      canvas: elCanvas,
      casa,
      carta,
      pedirQuadro: palco.pedirQuadro,
      controles: palco.controles,
      reduzirMovimento: movimentoReduzido(),
      pularBaralho: reencontro,
    });

    try {
      await encontroAtivo.executar();
    } catch (erro) {
      encontroAtivo?.destruir();
      encontroAtivo = null;
      throw erro;
    }

    const raizUi = document.querySelector("main.vitrine") ?? document.body;

    if (ehObjeto(carta)) {
      anunciar("Objeto. Pressione Take para guardar.");
      if (elStatus) elStatus.textContent = "Pré-encontro · Take";
      await aguardarBotaoEncontro(raizUi, { objeto: true });
      await encontroAtivo?.restaurarVista();
      encontroAtivo?.destruir();
      encontroAtivo = null;
      const { descartada } = await guardarObjetoNoInventario(casa, carta);
      atualizarHudJogador();
      let detalheObj = `Pegou ${carta.nome ?? "objeto"}`;
      if (descartada) {
        detalheObj += ` · deixou ${descartada.nome ?? "objeto"} no tile`;
      }
      anunciar(detalheObj);
      if (elStatus) elStatus.textContent = detalheObj;
    } else {
      const podeCacar = !rival && Boolean(carta.cacavel) && temLancaCaca(jogador);
      const podeCapturar = !rival && Boolean(carta.capturavel);
      const opcoesAnimal = [];
      if (carta.conversavel) opcoesAnimal.push("Talk");
      if (podeCacar) opcoesAnimal.push("Hunt");
      if (podeCapturar) opcoesAnimal.push("Capture");
      anunciar(
        opcoesAnimal.length
          ? `Pré-encontro. Encounter / ${opcoesAnimal.join(" / ")}.`
          : "Pré-encontro. Pressione Encounter.",
      );
      if (elStatus) {
        elStatus.textContent = opcoesAnimal.length
          ? `Pré-encontro · Encounter / ${opcoesAnimal.join(" / ")}`
          : "Pré-encontro · Encounter";
      }

      const escolhaPre = await aguardarBotaoEncontro(raizUi, {
        cacavel: podeCacar,
        capturavel: podeCapturar,
        conversavel: Boolean(carta.conversavel),
      });

      await encontroAtivo?.restaurarVista();
      encontroAtivo?.destruir();
      encontroAtivo = null;

      if (escolhaPre === "conversa") {
        await executarConversa(casa, carta, rival);
      } else if (escolhaPre === "caca") {
        await executarCaca(casa, carta);
    } else if (escolhaPre === "captura") {
      const captura = resolverCaptura(jogador, carta);
      atualizarHudJogador();
      let detalheCap = captura.sucesso
        ? `Captura ok: ${captura.skill}+${captura.dadoJog}=${captura.totalJog} × 1d${captura.facesAlvo}=${captura.dadoAlvo}`
        : `Captura falhou: ${captura.skill}+${captura.dadoJog}=${captura.totalJog} × 1d${captura.facesAlvo}=${captura.dadoAlvo}`;
      detalheCap += " · +1 EXP captura";
      if (captura.subiuCaptura) {
        detalheCap += ` · captura Lv.${captura.nivelCapturaNovo}`;
      }
      if (captura.sucesso) {
        residuos.remover(casa.id);
        detalheCap += " · animal capturado";
      } else {
        await residuos.deixarNoTile(casa, carta);
        detalheCap += " · animal permanece";
      }
      anunciar(detalheCap);
      if (elStatus) elStatus.textContent = detalheCap;
    } else {
      anunciar("Encontro!");
      if (elStatus) elStatus.textContent = "Encontro · enfrentamento";

      const luta = await combateHud.enfrentar(casa, jogador, carta);
      const hpAntes = jogador.hp;
      const efeitos = aplicarDesfechoLuta(jogador, luta);
      /** @type {import("./dados/missoes.js").Missao | null} */
      let missaoFalhou = null;

      if (luta.resultado === "derrota") {
        await reproduzirGolpeDerrota({
          cena: palco.cena,
          camera: palco.camera,
          casa,
          carta,
          peao,
          pedirQuadro: palco.pedirQuadro,
          reduzirMovimento: movimentoReduzido(),
          aoImpacto: () =>
            animarBarraHp({
              elBarra: elHeroiHpBarra,
              elNumero: elHeroiHp,
              elMeter: elHeroiHpMeter,
              hpDe: hpAntes,
              hpPara: jogador.hp,
              hpMax: jogador.hpMax,
              ms: DURACAO_HP_GOLPE_MS,
              reduzirMovimento: movimentoReduzido(),
            }),
        });
      } else if (luta.resultado === "vitoria") {
        await reproduzirGolpeVitoria({
          cena: palco.cena,
          camera: palco.camera,
          casa,
          carta,
          peao,
          pedirQuadro: palco.pedirQuadro,
          reduzirMovimento: movimentoReduzido(),
          aoImpacto: atualizarHudJogador,
        });
      }

      if (efeitos.descartou) {
        if (rival) await removerRivalDerrotado(casa, rival);
        else residuos.remover(casa.id);
        missaoFalhou = registrarAbateNaMissao(jogador, rival?.carta ?? carta);
        if (missaoFalhou) pecasRivais.atualizarMissoes();
      } else if (rival) {
        pecasRivais.definirVisivel(casa.id, true);
      } else {
        await deixarNoTileOuVirarRival(casa, carta);
      }

      while (podeSubirNivel(jogador)) {
        const escolha = await combateHud.escolherAtributoNivel(jogador);
        anunciar(
          `Nível ${jogador.nivel}! +1 ${escolha === "hp" ? "HP" : "STR"}.`,
        );
      }
      atualizarHudJogador();

      const rotulo =
        luta.resultado === "vitoria"
          ? "Vitória"
          : luta.resultado === "derrota"
            ? "Derrota"
            : "Empate";
      let detalhe = `${rotulo}: você ${luta.jogador.total} × ${carta.nome ?? "inimigo"} ${luta.inimigo.total}`;
      if (efeitos.expGanha) detalhe += ` · +${efeitos.expGanha} EXP`;
      if (efeitos.comidaGanha) {
        detalhe += ` · +${formatarComida(efeitos.comidaGanha)} comida`;
      }
      if (efeitos.dano) detalhe += ` · −${efeitos.dano} HP`;
      if (efeitos.descartou) detalhe += " · carta descartada";
      else detalhe += " · carta permanece no tile";
      if (missaoFalhou) detalhe += ` · missão "${missaoFalhou.titulo}" falhou`;
      if (jogador.hp <= 0) detalhe += " · HP esgotado";
      anunciar(detalhe);
      if (elStatus) elStatus.textContent = detalhe;
    }
    } // fim animal (não-objeto)

    if (rival && residuos.tem(casa.id)) residuos.definirVisivel(casa.id, true);
    await afastarEncontro(casa, peao);
    dicaTile.atualizarConteudo();

    palco.controles.enabled = controlesLigados;
    palco.pedirQuadro();
  }

  /**
   * Rival derrotado pelo jogador sai do tabuleiro; um objeto dele cai no
   * tile se o tile estiver livre.
   * @param {object} casa
   * @param {import("./dados/rivais.js").Rival} rival
   */
  async function removerRivalDerrotado(casa, rival) {
    pecasRivais.remover(casa.id);
    const largado = rival.objetos[0];
    if (largado && !residuos.tem(casa.id)) await residuos.deixarNoTile(casa, largado);
    anunciar(
      largado
        ? `${rival.nome} saiu do tabuleiro e deixou ${largado.nome ?? "um objeto"}.`
        : `${rival.nome} saiu do tabuleiro.`,
    );
  }

  /**
   * @param {number} n
   * @param {number} novaSemente
   * @param {{ preservarVista?: boolean, idPeaoInicial?: number }} [opcoes]
   */
  async function construir(
    n,
    novaSemente,
    { preservarVista = false, idPeaoInicial } = {},
  ) {
    ocupado = true;
    atualizarControles(true, false, n);
    destaqueId = null;
    focoId = null;
    selecionado = null;
    limparMovimento();

    /** @type {{ alvo: THREE.Vector3, cam: THREE.Vector3, cima: THREE.Vector3, offset: THREE.Vector3, idPeao: number } | null} */
    let vista = null;
    if (preservarVista && peao) {
      const alvo = palco.controles.target.clone();
      const cam = palco.camera.position.clone();
      vista = {
        alvo,
        cam,
        cima: palco.camera.up.clone(),
        offset: cam.clone().sub(alvo),
        idPeao: peao.obterCasa(),
      };
    }

    encontroAtivo?.destruir();
    encontroAtivo = null;
    residuos.destruirTudo();
    pecasRivais.destruirTudo();
    dicaTile.esconder();
    holofotes.limpar();
    tabuleiro?.destruir();
    tabuleiro = null;
    peao?.destruir();
    peao = null;
    malhas.length = 0;

    quantidade = limitarQuantidade(n);
    semente = novaSemente;
    mapa = construirMapa(quantidade);
    grafoPecas = subgrafoDeCasas(mapa, ehPlanicie);
    await garantirTexturas();
    imagens = criarImagens(mapa, areas, semente);

    if (!casasVisitadas.size) casasVisitadas.add(mapa.idInicial);
    casasVisitadas.add(mapa.idInicial);

    tabuleiro = montarTabuleiro3d(palco.cena, mapa, areas, texturas, imagens, {
      visitadas: casasVisitadas,
    });
    malhas.push(...tabuleiro.malhas);

    // Peão: mantém casa do sobresolo se ainda existir; senão centro
    let idPeao = mapa.idInicial;
    if (
      vista &&
      Number.isFinite(vista.idPeao) &&
      vista.idPeao >= 0 &&
      vista.idPeao < mapa.quantidadePrincipal
    ) {
      idPeao = vista.idPeao;
    }
    if (
      Number.isInteger(idPeaoInicial) &&
      idPeaoInicial >= 0 &&
      idPeaoInicial < mapa.quantidade
    ) {
      idPeao = idPeaoInicial;
    }

    peao = await criarPeao(palco.cena, { idPeca: jogador.id ?? ID_PECA_JOGADOR });
    peao.posicionarEm(idPeao, mapa);
    revelarCasa(idPeao);
    sincronizarVisibilidadeAnexo(idPeao);

    palco.definirEnquadramento(enquadramentoDoTabuleiro(mapa.extensao));
    mostrarContador(mapa.quantidadePrincipal);
    mostrarPlano(nomePlano(mapa, idPeao));
    if (elSemente) elSemente.textContent = String(semente);
    sincronizarUrl(mapa.quantidadePrincipal, semente);
    sincronizar();

    if (vista) {
      // definirEnquadramento recentra — devolve pan/zoom anteriores
      const len = Math.max(1e-6, vista.offset.length());
      const dir = vista.offset.clone().multiplyScalar(1 / len);
      palco.controles.target.copy(vista.alvo);
      palco.camera.position.copy(vista.alvo).addScaledVector(dir, len);
      aplicarCimaCamera(vista.cima);
    } else {
      await transicionarCamera(mapa.casas[idPeao], mapa.extensaoXZ / 2);
    }
    atualizarZoomUi();

    const nPortais = mapa.portais.length;
    anunciar(
      `Espiral no espaço · ${mapa.quantidadePrincipal} casas · ${nPortais} portal(is).`,
    );
    if (elStatus) {
      elStatus.textContent = vista
        ? `${nomePlano(mapa, idPeao)} · ${mapa.quantidadePrincipal} casas.`
        : `Peão no centro. Role ${ROTULO_DADO} ou entre por um portal lilás.`;
    }
    if (elInfo) {
      elInfo.textContent = `Espiral espaçada · ${mapa.quantidadePrincipal} casas · portais caverna/vila`;
    }
    ocupado = false;
    atualizarControles(false, false, mapa.quantidadePrincipal);
  }

  await construir(quantidade, semente);

  function salvarNoSlot(slot) {
    if (ocupado || resultadoDado != null || !peao) return;
    gravarSlot(
      slot,
      serializarJogo({
        casas: mapa.quantidadePrincipal,
        semente,
        idPeao: peao.obterCasa(),
        visitadas: casasVisitadas,
        jogador,
        residuos: residuos.listar(),
        rivais: pecasRivais.listar(),
      }),
    );
    anunciar(`Jogo salvo no slot ${slot}.`);
    if (elStatus) elStatus.textContent = `Salvo no slot ${slot}`;
  }

  async function carregarDoSlot(slot) {
    if (ocupado || resultadoDado != null) return;
    const dados = lerSlot(slot);
    if (!dados) return;
    hud.definirMenuAberto(false);

    aplicarJogadorSalvo(jogador, dados.jogador);
    casasVisitadas.clear();
    for (const id of dados.visitadas) casasVisitadas.add(id);
    await construir(dados.casas, dados.semente, { idPeaoInicial: dados.idPeao });

    ocupado = true;
    atualizarControles(true, false, mapa.quantidadePrincipal);
    const salvos = rivaisEResiduosDoSave(dados);
    await Promise.all([
      ...salvos.residuos.map(({ idCasa, idCarta, idCasaFundo }) => {
        const casa = mapa.casas[idCasa];
        const carta = cartaDoCatalogo(idCarta);
        if (!casa || !carta) return null;
        const idFundo = imagens[idCasaFundo] ? idCasaFundo : idCasa;
        return residuos.deixarNoTile(
          casa,
          vincularFundoDoTile(carta, imagens[idFundo], idFundo),
        );
      }),
      ...salvos.rivais.map(({ rival, idCasaFundo }) => {
        if (!mapa.casas[rival.idCasa]) return null;
        const idFundo = imagens[idCasaFundo] ? idCasaFundo : rival.idCasa;
        rival.carta = vincularFundoDoTile(rival.carta, imagens[idFundo], idFundo);
        return pecasRivais.criar(rival, mapa);
      }),
    ]);
    ocupado = false;
    atualizarControles(false, false, mapa.quantidadePrincipal);
    atualizarHudJogador();

    const texto = `Slot ${slot} carregado · turno ${jogador.turnos ?? 0}`;
    anunciar(texto);
    if (elStatus) elStatus.textContent = texto;
  }

  slotsSave = criarSlotsSalvamento(document.querySelector("[data-slots-save]"), {
    aoSalvar: salvarNoSlot,
    aoCarregar: carregarDoSlot,
    podeAgir: () => !ocupado && resultadoDado == null,
  });
  elCarregando.remove();
  elCanvas.setAttribute("aria-busy", "false");

  function alvoTecladoEhCampo(alvo) {
    return (
      alvo instanceof HTMLInputElement ||
      alvo instanceof HTMLTextAreaElement ||
      alvo instanceof HTMLSelectElement ||
      (alvo instanceof HTMLElement && alvo.isContentEditable)
    );
  }

  window.addEventListener("keydown", (ev) => {
    if (
      !TECLAS_PAN.has(ev.code) ||
      alvoTecladoEhCampo(ev.target) ||
      hud.menuAberto()
    ) {
      return;
    }
    ev.preventDefault();
    if (!teclasPan.has(ev.code)) {
      teclasPan.add(ev.code);
      palco.pedirQuadro();
    }
  });
  window.addEventListener("keydown", (ev) => {
    if (
      ev.code !== "KeyR" ||
      ev.repeat ||
      !elRolar ||
      elRolar.hidden ||
      alvoTecladoEhCampo(ev.target) ||
      hud.menuAberto()
    ) {
      return;
    }
    ev.preventDefault();
    elRolar.click();
  });
  window.addEventListener("keydown", (ev) => {
    if (
      ev.code !== "KeyH" ||
      ev.repeat ||
      !elCacarTile ||
      elCacarTile.hidden ||
      alvoTecladoEhCampo(ev.target) ||
      hud.menuAberto()
    ) {
      return;
    }
    ev.preventDefault();
    elCacarTile.click();
  });
  window.addEventListener("keyup", (ev) => {
    if (TECLAS_PAN.has(ev.code)) teclasPan.delete(ev.code);
  });
  window.addEventListener("blur", () => teclasPan.clear());

  ativarPonteiro({
    canvas: elCanvas,
    camera: palco.camera,
    malhas,
    aoDestacar: (id) => {
      destaqueId = id;
      if (tabuleiro) sincronizar();
      if (ocupado || id == null) dicaTile.esconder();
      else dicaTile.mostrar(id);
    },
    aoClicar: (id) => {
      if (ocupado) return;
      focoId = null;
      if (id == null) {
        dicaTile.esconder();
        return;
      }
      dicaTile.mostrar(id);

      // Chanfro = botão de entrada (não é casa do caminho)
      const entradaChanfro = entradaDoChanfro(id);
      if (entradaChanfro != null) {
        if (resultadoDado != null) limparMovimento();
        anunciar(`Entrando em ${nomePlano(mapa, entradaChanfro)}…`);
        moverPeaoPara(entradaChanfro);
        return;
      }

      if (resultadoDado != null) {
        const destino = resolverDestinoDoClique(id);
        if (destino == null) {
          anunciar("Clique numa casa dourada, no portal ou no chanfro.");
          return;
        }
        moverPeaoPara(destino);
        return;
      }
      selecionado = selecionado === id ? null : id;
      sincronizar();
      anunciar(descricaoCasa(mapa, id));
    },
  });

  ativarTeclado(elCanvas, {
    aoFocar: (ativo = true) => {
      if (ocupado) return;
      focoId = ativo ? (focoId ?? mapa.idInicial) : null;
      sincronizar();
      if (focoId != null) {
        anunciar(descricaoCasa(mapa, focoId));
        dicaTile.mostrar(focoId);
      } else {
        dicaTile.esconder();
      }
    },
    aoMover: (dLinha, dColuna) => {
      if (ocupado) return;
      const atual = focoId ?? mapa.idInicial;
      const delta = dColuna !== 0 ? dColuna : dLinha;
      focoId = vizinhaNoCaminhoLocal(mapa, atual, delta);
      sincronizar();
      anunciar(descricaoCasa(mapa, focoId));
      dicaTile.mostrar(focoId);
    },
    aoAtivar: () => {
      if (ocupado || focoId == null) return;
      if (resultadoDado != null) {
        const destino = resolverDestinoDoClique(focoId);
        if (destino != null) moverPeaoPara(destino);
        return;
      }
      selecionado = selecionado === focoId ? null : focoId;
      sincronizar();
    },
    aoLimpar: () => {
      if (hud.menuAberto() || ocupado) return;
      if (resultadoDado != null) {
        limparMovimento();
        sincronizar();
        atualizarControles(false, false, mapa.quantidadePrincipal);
        anunciar("Movimento cancelado.");
        return;
      }
      selecionado = null;
      sincronizar();
    },
  });

  /**
   * Distância de câmera para caber `raio` no FOV atual (alto/largo/responsivo).
   * @param {number} raio
   */
  function distanciaParaEnquadrar(raio) {
    const cam = palco.camera;
    const fovV = THREE.MathUtils.degToRad(cam.fov);
    const fovH = 2 * Math.atan(Math.tan(fovV * 0.5) * cam.aspect);
    const metade = Math.min(fovV, fovH) * 0.5;
    return Math.max(1.2, raio / Math.max(1e-4, Math.sin(metade)));
  }

  /**
   * Após o dado: centra peão + casas douradas e afasta o zoom o bastante
   * para tudo caber na viewport (portrait, landscape ou janela estreita).
   * @param {number[]} destinos
   */
  async function focarPeaoComDestinos(destinos) {
    if (!peao) return;

    const pontos = [pontoPeao(mapa.casas[peao.obterCasa()])];
    for (const id of destinos) {
      const casa = mapa.casas[id];
      if (casa) pontos.push(pontoPeao(casa));
    }

    let minX = Infinity;
    let minY = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let maxZ = -Infinity;
    for (const p of pontos) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      minZ = Math.min(minZ, p.z);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
      maxZ = Math.max(maxZ, p.z);
    }

    const alvo = new THREE.Vector3(
      (minX + maxX) * 0.5,
      (minY + maxY) * 0.5,
      (minZ + maxZ) * 0.5,
    );

    const folga = P.folgaFocoDestinos ?? 1.45;
    const margemTile = 0.85;
    let raio = 1.2;
    for (const p of pontos) {
      raio = Math.max(
        raio,
        Math.hypot(p.x - alvo.x, p.y - alvo.y, p.z - alvo.z) + margemTile,
      );
    }
    raio *= folga;

    const dist = distanciaParaEnquadrar(raio);
    const alvo0 = palco.controles.target.clone();
    const cam0 = palco.camera.position.clone();
    const offset = cam0.clone().sub(alvo0);
    if (offset.lengthSq() < 1e-6) offset.set(0, 1, 0.08);
    offset.setLength(dist);
    const cam1 = alvo.clone().add(offset);

    // Permite afastar além do maxDistance do mapa se o lance precisar
    const maxAntes = palco.controles.maxDistance;
    if (Number.isFinite(maxAntes) && dist > maxAntes) {
      palco.controles.maxDistance = dist * 1.05;
    }

    if (movimentoReduzido()) {
      palco.controles.target.copy(alvo);
      palco.camera.position.copy(cam1);
      palco.controles.update();
      atualizarZoomUi();
      return;
    }

    await animador.iniciar({
      duracao: P.cameraTransicaoMs,
      easing: suavizar.entradaSaidaCubica,
      aoQuadro: (e) => {
        palco.controles.target.lerpVectors(alvo0, alvo, e);
        palco.camera.position.lerpVectors(cam0, cam1, e);
        palco.controles.update();
        atualizarZoomUi();
        palco.pedirQuadro();
      },
    });
    palco.controles.target.copy(alvo);
    palco.camera.position.copy(cam1);
    palco.controles.update();
    atualizarZoomUi();
  }

  elRolar?.addEventListener("click", async () => {
    if (ocupado || !peao || resultadoDado != null) return;
    ocupado = true;
    atualizarControles(true, false, mapa.quantidadePrincipal);

    resultadoDado = rolarMovimento(P.dadoMovimentoFaces);
    const origem = peao.obterCasa();
    const rotas = rotasComQuique(mapa, origem, resultadoDado);
    rotasPorDestino = new Map(rotas.map((r) => [r.destino, r.caminho]));
    const destinos = rotas.map((r) => r.destino);
    casasDestino = new Set(destinos);
    if (elDado) elDado.textContent = String(resultadoDado);

    if (!destinos.length) {
      if (elStatus) elStatus.textContent = `Tirou ${resultadoDado}, sem destino.`;
      anunciar(`${ROTULO_DADO} = ${resultadoDado}. Sem destinos.`);
      limparMovimento();
      sincronizar();
      ocupado = false;
      atualizarControles(false, false, mapa.quantidadePrincipal);
      return;
    }

    const temEntrada = destinos.some((d) => {
      const c = mapa.casas[d];
      return c && c.plano !== "xz";
    });
    if (elStatus) {
      elStatus.textContent = temEntrada
        ? `${ROTULO_DADO} = ${resultadoDado}. Clique na dourada ou no portal lilás para entrar.`
        : `${ROTULO_DADO} = ${resultadoDado}. Clique numa casa dourada (pode quicar na ponta).`;
    }
    anunciar(
      temEntrada
        ? `${ROTULO_DADO} = ${resultadoDado}. Portal lilás ou casa dourada para entrar.`
        : `${ROTULO_DADO} = ${resultadoDado}. Escolha o lado — na ponta o peão volta contando os passos.`,
    );
    selecionado = null;
    sincronizar();
    await focarPeaoComDestinos(destinos);
    ocupado = false;
    atualizarControles(false, true, mapa.quantidadePrincipal);
  });

  elCacarTile?.addEventListener("click", async () => {
    if (ocupado || resultadoDado != null) return;
    const presa = presaNoTileAtual();
    if (!presa) return;
    ocupado = true;
    atualizarControles(true, false, mapa.quantidadePrincipal);
    residuos.definirVisivel(presa.casa.id, false);
    await executarCaca(presa.casa, presa.carta);
    await escolherFimDeTurno();
    ocupado = false;
    atualizarControles(false, false, mapa.quantidadePrincipal);
  });

  elMais?.addEventListener("click", async () => {
    if (ocupado || resultadoDado != null) return;
    if (mapa.quantidadePrincipal >= P.casasMaximo) return;
    await construir(mapa.quantidadePrincipal + 1, semente, {
      preservarVista: true,
    });
    anunciar(`Espiral com ${mapa.quantidadePrincipal} casas.`);
  });

  elMenos?.addEventListener("click", async () => {
    if (ocupado || resultadoDado != null) return;
    if (mapa.quantidadePrincipal <= P.casasMinimo) return;
    await construir(mapa.quantidadePrincipal - 1, semente, {
      preservarVista: true,
    });
    anunciar(`Espiral com ${mapa.quantidadePrincipal} casas.`);
  });
}

iniciar().catch((erro) => {
  console.error("Falha ao iniciar espiral espaçada", erro);
  elCarregando.hidden = false;
  elCarregando.textContent =
    "Não foi possível iniciar o tabuleiro 3D (WebGL indisponível?).";
});
