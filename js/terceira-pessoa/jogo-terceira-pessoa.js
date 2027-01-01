import * as THREE from "three";
import { capturarPose, criarRetargetMixamo, lerFonteMixamo } from "../manequim-lowpoly/retarget-mixamo.js";
import {
  carregarPackBorda,
  carregarPackCombate,
  carregarPackEscada,
  carregarPackExtras,
  carregarPackFala,
  carregarPackLanca,
  carregarPackLocomocao,
  carregarPackPilotagem,
  escalarClipes,
  prepararClipes,
} from "./animacao/preparar-clipes.js";
import { TRANSICAO_BORDA, TRANSICOES_ESCALADA, criarGrafoLocomocao } from "./animacao/grafo-locomocao.js";
import { criarSistemaBorda } from "./bordas/sistema-borda.js";
import { criarSistemaEscalada } from "./escalada/sistema-escalada.js";
import { criarCamadaSuperior, criarReprodutorCombate } from "./animacao/camada-superior.js";
import { criarPlacarAlvos } from "./alvos/placar-alvos.js";
import { criarCombateBraco } from "./combate/combate-braco.js";
import { criarCombateCauda } from "./combate/cauda/combate-cauda.js";
import { criarCombateCorpoACorpo } from "./combate/corpo-a-corpo/combate-corpo-a-corpo.js";
import { criarCombateGlacia } from "./combate/gelo/combate-glacia.js";
import { criarCombateLanca } from "./combate/lanca/combate-lanca.js";
import { criarCombateEspadaEscudo } from "./combate/espada-escudo/combate-espada-escudo.js";
import { danoAposBloqueio } from "./combate/espada-escudo/bloqueio.js";
import { carregarPackEspada, prepararClipesEspada, prefixarEspada } from "./animacao/pack-espada-escudo.js";
import { anexarKitEspadaEscudo } from "../manequim-lowpoly/espada-escudo.js";
import { criarCamadaArremesso, criarReprodutorArremesso } from "./combate/lanca/animacao-arremesso.js";
import { criarCameraEspectador } from "./camera-espectador.js";
import { criarCameraOrbital } from "./camera-orbital.js";
import { criarCenario } from "./cenario.js";
import { criarControladorMovimento, ganhoArDe } from "./controlador-movimento.js";
import { movimentoNoMapa } from "./pulo/perfis-pulo.js";
import { criarEfeitosMundo } from "./efeitos-mundo.js";
import { criarEntradaControle } from "./entrada-controle.js";
import { criarEfeitosPropulsao } from "./extras/efeitos-propulsao.js";
import { criarIkPes } from "./extras/ik-pes.js";
import { criarInclinacao } from "./extras/inclinacao.js";
import { criarFisicaPersonagem } from "./fisica-personagem.js";
import { criarHudDepuracao } from "./hud-depuracao.js";
import { criarHudCombustivel } from "./pulo/hud-combustivel.js";
import { criarSistemaMapa } from "./hud/mapa/sistema-mapa.js";
import { MAPAS } from "./mapas.js";
import { criarSistemaInteracao } from "./interacao/sistema-interacao.js";
import { criarSistemaInventario } from "./inventario/sistema-inventario.js";
import { criarSistemaPilotagem } from "./naves/pilotagem/sistema-pilotagem.js";
import { criarAgacharJogador } from "./jogador/agachar-jogador.js";
import { aplicarKitFoguete } from "./jogador/kit-botas.js";
import { equiparPropulsoresBotas } from "./jogador/propulsores-botas.js";
import { criarJogadorCombate } from "./jogador/jogador-combate.js";
import { criarPosProcesso } from "./pos-processo.js";
import { clone as clonarEsqueleto } from "three/examples/jsm/utils/SkeletonUtils.js";

const PASTA_LOCOMOCAO = new URL("../../assets/mixamo/locomocao-feminina", import.meta.url).href;
const DT_MAXIMO = 1 / 30;
/** Degrau subido pelo autostep: o corpo acompanha com mola em vez de pular de uma vez. */
const SUAVIZAR_DEGRAU = 18;
const DEGRAU_MAXIMO = 0.5;
/** A cabeça só acompanha a câmera quando ela olha mais ou menos para a frente do corpo. */
const OLHAR_ANGULO_MAX = THREE.MathUtils.degToRad(105);
const VELOCIDADE_NULA = Object.freeze({ x: 0, y: 0, z: 0 });

/** Rumo entre `de` e `para` pelo lado mais curto. */
function misturarRumo(de, para, t) {
  return de + Math.atan2(Math.sin(para - de), Math.cos(para - de)) * t;
}

/**
 * Jogo de teste em terceira pessoa: entrada, câmera, cápsula, grafo de animação no esqueleto
 * Mixamo fonte, retarget para o corpo, IK dos pés, inclinação e extras do corpo.
 * @param {{
 *   canvas: HTMLCanvasElement,
 *   hud?: HTMLElement | null,
 *   aoAvisar?: (texto: string) => void,
 *   mapa?: keyof typeof import("./mapas.js").MAPAS,
 *   elementosCombate?: Parameters<typeof criarCombateBraco>[0]["elementos"],
 *   placar?: HTMLElement | null,
 *   opcoesInimigos?: { inimigos?: boolean, dificuldade?: string },
 * }} opcoes
 *   elementosCombate: retícula, marcador de acerto, painel de armas, status e trava (só com corpo armado)
 *   placar: placar do parque de tiro (só aparece em mapa com alvos)
 *   opcoesInimigos: liga/desliga as inimigas dos mapas que têm e escolhe a dificuldade
 */
export async function criarJogoTerceiraPessoa({
  canvas,
  hud = null,
  aoAvisar = () => {},
  mapa,
  elementosCombate = {},
  placar = null,
  opcoesInimigos = {},
}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, 1, 0.05, 200);

  const posProcesso = criarPosProcesso(renderer, cena, camera);

  /** Fundo, neblina, exposição, reflexo e pós-processamento vêm do mapa. */
  function aplicarAmbiente(ambiente) {
    cena.background = ambiente.fundo;
    const n = ambiente.neblina;
    cena.fog = n.tipo === "exponencial" ? new THREE.FogExp2(n.cor, n.densidade) : new THREE.Fog(n.cor, n.perto, n.longe);
    renderer.toneMappingExposure = ambiente.exposicao;
    cena.environment = ambiente.reflexo ?? null;
    cena.environmentIntensity = ambiente.intensidadeReflexo ?? 1;
    posProcesso.configurar(ambiente.posProcesso);
    camera.near = ambiente.visao?.perto ?? 0.05;
    camera.far = ambiente.visao?.longe ?? 200;
    camera.updateProjectionMatrix();
  }

  aoAvisar("Carregando física…");
  const fisica = await criarFisicaPersonagem();
  /** VFX, fumaça, som e explosões do mundo: usados pelo combate e pelo cenário (tambores). */
  const efeitos = criarEfeitosMundo({
    cena,
    camera,
    tremer: (forca) => cameraOrbital.tremer(forca),
    alvos: () => cenario.alvos,
  });

  aoAvisar("Carregando animações…");
  const [pack, clipesCombate, clipesExtras, clipesPilotagem, clipesEscada, clipesBorda, clipesLanca, clipesEspada, clipesFala] = await Promise.all([
    carregarPackLocomocao(PASTA_LOCOMOCAO),
    carregarPackCombate(),
    carregarPackExtras(),
    carregarPackPilotagem(),
    carregarPackEscada(),
    carregarPackBorda(),
    carregarPackLanca(),
    carregarPackEspada(),
    carregarPackFala(),
  ]);
  for (const [nome, clipe] of [...clipesExtras, ...clipesPilotagem, ...clipesEscada, ...clipesBorda, ...clipesFala]) pack.clipes.set(nome, clipe);
  const fonte = lerFonteMixamo(pack.raiz);
  // O reprodutor e as inimigas clonam o esqueleto ainda em repouso, antes de o grafo tocar nele.
  const reprodutor = clipesCombate.size ? criarReprodutorCombate(pack.raiz, clipesCombate) : null;
  const clipeArremesso = clipesLanca.get("arremessar-lanca");
  const reprodutorArremesso = clipeArremesso ? criarReprodutorArremesso(pack.raiz, clipeArremesso) : null;
  const moldeInimigas = clonarEsqueleto(pack.raiz);
  const analise = prepararClipes(pack.raiz, pack.clipes);
  const analiseEspada = prepararClipesEspada(pack.raiz, clipesEspada);

  const capsula = fisica.criarCapsula();
  const jogador = criarJogadorCombate({
    fisica,
    capsula,
    pai: canvas.parentElement,
    tremer: (forca) => cameraOrbital.tremer(forca),
  });
  let botasColetadas = false;
  let kitPendente = false;
  let vestirCorpo = () => false;
  const contextoCenario = {
    renderer,
    efeitos,
    jogador,
    animacao: { molde: moldeInimigas, analise },
    opcoes: { inimigos: true, dificuldade: "normal", cena: "", ...opcoesInimigos },
    botasColetadas: () => botasColetadas,
    vestir: (id) => vestirCorpo(id),
    obterGuinada: () => cameraOrbital?.guinada ?? 0,
    obterCorpoJogador: () => atual,
    levarJogador: (posicao, rumo) => levarPara(posicao, rumo),
    aoGanharFoguete() {
      botasColetadas = true;
      const personagem = atual?.personagem;
      if (!personagem) return;
      if (aplicarKitFoguete(personagem)) {
        equiparPropulsoresBotas(personagem);
        kitPendente = true;
      }
    },
  };
  let cenario = criarCenario(fisica, mapa, contextoCenario);
  aplicarAmbiente(cenario.ambiente);
  cena.add(cenario.grupo);
  jogador.definirTextoRenascer(cenario.textoRenascer);
  capsula.teleportar(cenario.pontoInicial.x, cenario.pontoInicial.y, cenario.pontoInicial.z);
  const entrada = criarEntradaControle(canvas);
  const cameraOrbital = criarCameraOrbital(camera, fisica);
  // Câmera atrás do corpo, olhando para onde o mapa manda começar.
  if (cenario.rumoInicial != null) cameraOrbital.definirGuinada(cenario.rumoInicial - Math.PI);
  const espectador = criarCameraEspectador(camera);
  const depuracao = criarHudDepuracao(hud, cena, capsula);
  const hudPlacar = criarPlacarAlvos(placar);
  const hudCombustivel = criarHudCombustivel(canvas.parentElement);
  /** Minimapa no canto superior esquerdo (some na pilotagem) e mapa aberto com M. */
  const sistemaMapa = criarSistemaMapa({ pai: canvas.parentElement, entrada, renderer, cena });
  sistemaMapa.definirCenario(cenario, MAPAS[cenario.id].rotulo);
  const quadroMinimapa = { camera, posicao: capsula.posicao, rumo: 0, inimigas: null, ativo: false };
  /** O combate pega o campo do mapa atual na hora (o mapa pode trocar). */
  const alvosAtuais = () => cenario.alvos;
  /** Painéis do mapa, minigame de invasão e o drone da Androide Hacker. */
  const interacao = criarSistemaInteracao({
    pai: canvas.parentElement,
    cena,
    fisica,
    camera,
    efeitosMundo: efeitos,
    alvos: alvosAtuais,
    elementos: elementosCombate,
    tremer: (forca) => cameraOrbital.tremer(forca),
  });
  /** Inventário (tecla I): equipa e desequipa as peças do corpo. */
  const inventario = criarSistemaInventario({ pai: canvas.parentElement, entrada, camera: cameraOrbital });
  vestirCorpo = inventario.vestir;
  /** Nave pilotável do mapa (Estrela de Fogo na galeria): embarque, voo, pouso e desembarque. */
  const pilotagem = criarSistemaPilotagem({ pai: canvas.parentElement, camera, fisica });
  // Mapa com nave chegando: começa sentada na cabine, o pouso é automático.
  pilotagem.iniciarChegada(cenario.veiculo);
  /** Escadas de marinheiro do mapa: agarrar, subir, descer, pular e sair por cima. */
  const escalada = criarSistemaEscalada({ fisica, capsula });
  escalada.definirCenario(cenario);
  /** Bordas: agarra no pulo, pendura, sobe com W/Espaço ou solta com S/C. */
  const borda = criarSistemaBorda({ fisica, capsula, permitir: (achada) => cenario.permiteBorda?.(achada.labio) ?? true });
  const acoesInteracao = {
    embarcar() {
      if (pilotagem.embarcar(cenario.veiculo, cameraOrbital.guinada)) interacao.reiniciar();
    },
    escalar(escada, ponta) {
      escalada.pedir(escada, ponta);
    },
  };

  /** Tudo que depende do corpo atual (retarget, grafo, IK...). */
  let atual = null;
  /** Postura do jogador (tecla C): recriada com o corpo, que diz se há clipes de agachar. */
  let agachar = criarAgacharJogador(capsula, false);
  /** Pose de repouso de cada corpo, lida na primeira vez (antes de qualquer animação). */
  const poses = new WeakMap();

  /** Corpo sem arma luta no corpo a corpo nos mapas que pedem, ou quando traz uma machadinha. */
  function criarCorpoACorpo(personagem) {
    if (personagem.braco || personagem.cauda || personagem.lanca || personagem.drone) return null;
    if (personagem.poderGelo) {
      const mapa = cenario;
      return criarCombateGlacia({
        cena,
        fisica,
        camera,
        personagem,
        efeitosMundo: efeitos,
        alvos: alvosAtuais,
        elementos: elementosCombate,
        tremer: cameraOrbital.tremer,
        bloqueado: () => mapa.poderesBloqueados?.() ?? false,
      });
    }
    if (!cenario.corpoACorpo && !personagem.machadinha) return null;
    return criarCombateCorpoACorpo({
      fisica,
      camera,
      personagem,
      efeitosMundo: efeitos,
      alvos: alvosAtuais,
      elementos: elementosCombate,
      tremer: cameraOrbital.tremer,
    });
  }

  /** @param {import("./personagem-jogavel.js").PersonagemJogavel} personagem */
  function trocarPersonagem(personagem) {
    const rumo = atual?.controlador.rumo ?? cenario.rumoInicial ?? Math.PI;
    if (atual) {
      cena.remove(atual.personagem.grupo);
      atual.grafo.liberar();
      liberarCombates(atual);
      atual.efeitosPropulsao?.liberar();
    }
    // Antes do combate do braço: os dois usam a mesma retícula.
    interacao.definirDrone(!!personagem.drone, capsula.posicao);
    anexarKitEspadaEscudo(personagem);
    inventario.definirPersonagem(personagem);
    const { grupo, articulacoes } = personagem;
    grupo.position.set(0, 0, 0);
    grupo.rotation.set(0, 0, 0);
    grupo.updateMatrixWorld(true);
    poses.set(personagem, poses.get(personagem) ?? capturarPose(articulacoes));
    const opcoesRetarget = { ...personagem.opcoesRetarget, poseRepouso: poses.get(personagem) };
    const retarget = criarRetargetMixamo(personagem, fonte, opcoesRetarget);
    const combate = criarCombateDoPersonagem(personagem, opcoesRetarget);
    const info = escalarClipes(analise, retarget.escala);
    const infoEspada = analiseEspada ? escalarClipes(analiseEspada, retarget.escala) : null;
    if (infoEspada) Object.assign(info, prefixarEspada(infoEspada));
    escalada.definirCorpo(info);
    borda.definirCorpo(info);
    if (botasColetadas) {
      aplicarKitFoguete(personagem);
      equiparPropulsoresBotas(personagem);
    }
    const grafo = criarGrafoLocomocao(pack.raiz, info, infoEspada);
    const controlador = criarControladorMovimento(capsula, grafo.velocidades, { ...movimentoNoMapa(personagem.movimento, cenario.pulo), corridaPadrao: true, ganhoAr: ganhoArDe(personagem) });
    const combateBase = combate;
    agachar.reiniciar();
    agachar = criarAgacharJogador(capsula, grafo.temAgachar);
    controlador.teleportar(capsula.posicao.x, capsula.posicao.y, capsula.posicao.z, rumo);
    atual = {
      personagem,
      retarget,
      grafo,
      controlador,
      ik: criarIkPes(articulacoes, fisica),
      inclinacao: criarInclinacao(articulacoes),
      combate,
      combateBase,
      combateEspada: null,
      infoEspada,
      opcoesRetarget,
      efeitosPropulsao: criarEfeitosPropulsao({ cena, personagem, tremer: cameraOrbital.tremer }),
      info,
      yVisual: capsula.posicao.y,
      apoiado: true,
      fracaoAgachado: 0,
      /** Saída do controlador no último quadro de locomoção (agarrar no ar lê a velocidade). */
      mov: null,
    };
    cena.add(grupo);
    sincronizarKitEspada();
    if (pilotagem.sentada) grafo.tocarEspecial("sentada", { repetir: true });
    if (import.meta.env.DEV) {
      window.__terceiraPessoa = { ...atual, fisica, capsula, camera, cameraOrbital, espectador, analise, pack, fonte, passo, alvos: alvosAtuais, cenario: () => cenario, efeitos, jogador, interacao, inventario, pilotagem, escalada, borda, levarPara, agachar: () => agachar };
    }
  }

  function criarCombateDoPersonagem(personagem, opcoesRetarget) {
    if (personagem.braco) {
      return criarCombateBraco({
        cena,
        fisica,
        camera,
        personagem,
        reprodutor,
        camada: reprodutor ? criarCamadaSuperior(reprodutor, personagem, opcoesRetarget) : null,
        elementos: elementosCombate,
        alvos: alvosAtuais,
        tremer: cameraOrbital.tremer,
        efeitosMundo: efeitos,
      });
    }
    if (personagem.cauda) {
      return criarCombateCauda({
        cena,
        fisica,
        camera,
        personagem,
        efeitosMundo: efeitos,
        alvos: alvosAtuais,
        elementos: elementosCombate,
        tremer: cameraOrbital.tremer,
      });
    }
    if (personagem.lanca) {
      return criarCombateLanca({
        fisica,
        camera,
        personagem,
        camada: reprodutorArremesso ? criarCamadaArremesso(reprodutorArremesso, personagem, opcoesRetarget) : null,
        efeitosMundo: efeitos,
        alvos: alvosAtuais,
        elementos: elementosCombate,
        tremer: cameraOrbital.tremer,
      });
    }
    return criarCorpoACorpo(personagem);
  }

  function liberarCombates(alvo) {
    if (!alvo) return;
    alvo.combateBase?.liberar?.();
    alvo.combateEspada?.liberar?.();
    if (alvo.combate && alvo.combate !== alvo.combateBase && alvo.combate !== alvo.combateEspada) alvo.combate.liberar();
  }

  function guardarKitEspada() {
    if (!atual?.personagem.kitEspada) return;
    atual.combateEspada?.guardar?.();
    atual.combateBase?.guardar?.();
    atual.grafo.definirPosturaEspada(false);
    atual.controlador.definirVelocidades(atual.grafo.velocidades);
  }

  function reagirAoDano() {
    const eventos = jogador.vida.eventos;
    if (eventos.morreu) atual?.combate?.morrer?.();
    else if (eventos.recebeuDano) atual?.combate?.receberGolpe?.();
  }

  function aplicarRaizEspada(anim) {
    if (!atual?.grafo.posturaEspada) return;
    const lx = THREE.MathUtils.clamp(anim.raizEspecial.x, -0.07, 0.07);
    const lz = THREE.MathUtils.clamp(anim.raizEspecial.z, -0.07, 0.07);
    if (!lx && !lz) return;
    const r = atual.controlador.rumo;
    capsula.mover(lx * Math.cos(r) + lz * Math.sin(r), 0, -lx * Math.sin(r) + lz * Math.cos(r));
  }

  function sincronizarKitEspada() {
    if (!atual) return;
    const ligado = inventario.kitEspadaEscudo() && atual.infoEspada && atual.personagem.kitEspada;
    if (ligado && !atual.combateEspada) {
      atual.combateEspada = criarCombateEspadaEscudo({
        fisica,
        camera,
        personagem: atual.personagem,
        grafo: atual.grafo,
        info: atual.info,
        efeitosMundo: efeitos,
        alvos: alvosAtuais,
        elementos: elementosCombate,
        tremer: cameraOrbital.tremer,
      });
    }
    if (ligado && atual.combate !== atual.combateEspada) {
      atual.combateBase?.guardar?.();
      atual.combate = atual.combateEspada;
      atual.combateEspada.ativar();
    } else if (!ligado && atual.combateEspada && atual.combate === atual.combateEspada) {
      atual.combateEspada.guardar();
      atual.combateEspada.liberar();
      atual.combateEspada = null;
      atual.combateBase?.liberar?.();
      atual.combateBase = criarCombateDoPersonagem(atual.personagem, atual.opcoesRetarget);
      atual.combate = atual.combateBase;
      atual.grafo.definirPosturaEspada(false);
    }
    atual.controlador.definirVelocidades(atual.grafo.velocidades);
    if (import.meta.env.DEV && window.__terceiraPessoa) {
      window.__terceiraPessoa.combate = atual.combate;
      window.__terceiraPessoa.combateEspada = atual.combateEspada;
    }
  }

  jogador.definirMitigar((valor, origem) => {
    const combate = atual?.combate;
    if (!combate?.bloqueando) return valor;
    const rumo = atual.controlador.rumo;
    const p = capsula.posicao;
    return danoAposBloqueio(valor, {
      bloqueando: true,
      frenteX: Math.sin(rumo),
      frenteZ: Math.cos(rumo),
      origemX: origem?.x ?? null,
      origemZ: origem?.z ?? null,
      corpoX: p.x,
      corpoZ: p.z,
    });
  });

  /** Troca o mapa em tempo real e leva o personagem ao ponto inicial do novo mapa. */
  function trocarMapa(id) {
    if (id === cenario.id) return;
    inventario.fechar();
    pilotagem.reiniciar();
    atual?.grafo.soltarEspecial();
    const puloAnterior = cenario.pulo;
    cenario.liberar();
    cenario = criarCenario(fisica, id, contextoCenario);
    if (cenario.pulo !== puloAnterior) refazerMovimento();
    if (atual) {
      const p = atual.personagem;
      if (!p.braco && !p.cauda && !p.lanca) {
        atual.combateBase?.liberar();
        atual.combateBase = criarCorpoACorpo(p);
        if (atual.combateEspada && inventario.kitEspadaEscudo()) {
          atual.combate = atual.combateEspada;
          atual.combateEspada.ativar();
        } else {
          atual.combate = atual.combateBase;
        }
        if (import.meta.env.DEV && window.__terceiraPessoa) window.__terceiraPessoa.combate = atual.combate;
      }
    }
    cenario.definirDepuracao?.(depuracao.ligada);
    escalada.definirCenario(cenario);
    aplicarAmbiente(cenario.ambiente);
    cena.add(cenario.grupo);
    jogador.reiniciar();
    jogador.definirTextoRenascer(cenario.textoRenascer);
    quedaMarcada = false;
    agachar.reiniciar();
    levarPara(cenario.pontoInicial, cenario.rumoInicial);
    if (cenario.rumoInicial != null) cameraOrbital.definirGuinada(cenario.rumoInicial - Math.PI);
    interacao.reiniciar(cenario.pontoInicial);
    sistemaMapa.definirCenario(cenario, MAPAS[cenario.id].rotulo);
    if (pilotagem.iniciarChegada(cenario.veiculo)) {
      agachar.reiniciar();
      atual?.grafo.tocarEspecial("sentada", { repetir: true });
    }
  }

  /** Lava, jato, queda: com inimigas, dói (e pode abater); de todo jeito volta ao checkpoint. */
  function tratarPerigo(risco) {
    const golpe = cenario.inimigos?.ativo ? jogador.receberDano(risco.dano, null, 0.9) : null;
    if (golpe?.morreu) atual?.combate?.morrer?.();
    else if (golpe) atual?.combate?.receberGolpe?.();
    marcarQueda("perigo");
    if (golpe?.morreu) return;
    jogador.transicao();
    voltarAoCheckpoint();
  }

  /** O destino do renascer é decidido no instante da queda (sala, arena) e vai para a tela de abatida. */
  let quedaMarcada = false;
  function marcarQueda(motivo) {
    quedaMarcada = true;
    const { texto } = cenario.checkpoint.marcarQueda(motivo);
    jogador.definirTextoRenascer(texto ?? cenario.textoRenascer);
  }

  function voltarAoCheckpoint() {
    quedaMarcada = false;
    const destino = cenario.checkpoint.retornar();
    agachar.reiniciar();
    levarPara(destino.posicao, destino.rumo);
    if (destino.rumo != null) cameraOrbital.definirGuinada(destino.rumo - Math.PI);
    interacao.reiniciar(destino.posicao);
  }

  /** Teleporta cápsula, controlador e corpo juntos (rumo nulo: mantém o atual). */
  function levarPara({ x, y, z }, rumo) {
    escalada.soltar();
    borda.soltar();
    capsula.teleportar(x, y, z);
    if (atual) {
      atual.combate?.recolher?.();
      atual.grafo.sairEscalada("locomocao", 0, true);
      atual.grafo.sairBorda("locomocao", 0, true);
      atual.controlador.teleportar(x, y, z, rumo ?? atual.controlador.rumo);
      atual.yVisual = y;
    }
  }

  const tamanho = { largura: 1, altura: 1 };
  function redimensionar() {
    const ret = canvas.getBoundingClientRect();
    tamanho.largura = Math.max(1, Math.floor(ret.width));
    tamanho.altura = Math.max(1, Math.floor(ret.height));
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(tamanho.largura, tamanho.altura, false);
    posProcesso.redimensionar(tamanho.largura, tamanho.altura);
    camera.aspect = tamanho.largura / tamanho.altura;
    camera.updateProjectionMatrix();
  }
  const observador = new ResizeObserver(redimensionar);
  observador.observe(canvas.parentElement ?? canvas);
  redimensionar();

  const frente = new THREE.Vector3();
  const pontoOlhar = new THREE.Vector3();
  const base = new THREE.Vector3();
  /** Câmera (observador do LOD) e foco (presença da jogadora) para o cenário. */
  const quadroCenario = { camera, foco: new THREE.Vector3() };

  /** Depois da câmera deste quadro: o LOD acompanha o que se vê, não o corpo na cabine. */
  function sincronizarVistaCenario() {
    cenario.sincronizarVista?.(quadroCenario);
  }
  /** Quanto a plataforma sob os pés andou neste quadro (preenchido pelo cenário). */
  const arrasto = { x: 0, y: 0, z: 0 };
  const balanco = { x: 0, y: 0, z: 0 };
  const postura = { agachado: false, semPulo: false };
  const entradaGrafo = {
    velocidadeLocal: null,
    modoMira: false,
    apoiado: true,
    velocidadeVertical: 0,
    flutuando: false,
    agachado: false,
  };

  function refazerMovimento() {
    if (!atual) return;
    const rumo = atual.controlador.rumo;
    const { x, y, z } = capsula.posicao;
    atual.efeitosPropulsao?.liberar();
    atual.controlador = criarControladorMovimento(capsula, atual.grafo.velocidades, {
      ...movimentoNoMapa(atual.personagem.movimento, cenario.pulo),
      corridaPadrao: true,
      ganhoAr: ganhoArDe(atual.personagem),
    });
    atual.controlador.teleportar(x, y, z, rumo);
    atual.efeitosPropulsao = criarEfeitosPropulsao({ cena, personagem: atual.personagem, tremer: cameraOrbital.tremer });
  }

  const contextoInventario = { podeAbrir: false, rumo: 0 };
  /** O mapa está com a entrada (uma conversa, por exemplo). */
  let entradaNoCenario = false;
  let mouseTravadoAntes = false;

  function passo(dt) {
    if (kitPendente) {
      kitPendente = false;
      refazerMovimento();
    }
    const { personagem, retarget, grafo, controlador, ik, inclinacao } = atual;
    let combate = atual.combate;
    const e = jogador.filtrarEntrada(entrada.lerEntrada(dt));
    const capturada = !espectador.ativo && !!cenario.capturarEntrada?.(dt, e);
    if (capturada !== entradaNoCenario) {
      entradaNoCenario = capturada;
      if (capturada) {
        mouseTravadoAntes = entrada.travado;
        inventario.fechar();
        sistemaMapa.fechar();
      }
      entrada.definirMenuAberto(capturada);
      if (!capturada && mouseTravadoAntes) entrada.travarMouse();
    }
    contextoInventario.podeAbrir = jogador.vivo && !espectador.ativo && !pilotagem.controlando && !interacao.capturando && !capturada;
    contextoInventario.rumo = personagem.grupo.rotation.y;
    sistemaMapa.controlar(dt, e, contextoInventario.podeAbrir && !inventario.aberto);
    inventario.atualizar(e, contextoInventario);
    sincronizarKitEspada();
    combate = atual.combate;
    atual.combateEspada?.preparar?.(e);
    if (e.alternarDepuracao) {
      depuracao.alternar();
      cenario.definirDepuracao?.(depuracao.ligada);
    }
    if (e.zerarPlacar) {
      cenario.alvos?.zerar();
      if (cenario.inimigos) jogador.reiniciar();
      quedaMarcada = false;
    }
    if (e.alternarEspectador) espectador.alternar();
    // Corpos dinâmicos (caixas, tambores, destroços) andam em passo fixo antes do mapa desenhá-los.
    fisica.simular(dt);
    if (espectador.ativo) {
      // Voo livre: o mapa segue vivo em volta da câmera e o personagem fica congelado.
      espectador.atualizar(dt, e);
      quadroCenario.foco.copy(camera.position);
      cenario.atualizar(dt, quadroCenario);
      sincronizarVistaCenario();
      efeitos.atualizar(dt);
      base.set(camera.position.x, 0, camera.position.z);
      cenario.seguirSombra(base);
      return;
    }
    // Pilotagem: a máquina roda até clarear a tela; enquanto ela comanda, o corpo fica sentado.
    const pil = pilotagem.atualizar(dt, e);
    if (pil.evento === "sentou") {
      agachar.reiniciar();
      guardarKitEspada();
      grafo.tocarEspecial("sentada", { repetir: true });
    } else if (pil.evento === "saindo") {
      // Com o clipe, ela levanta na cabine enquanto a escada desce; sem ele, segue sentada.
      grafo.tocarEspecial("sair-cabine");
    } else if (pil.evento === "saiu") {
      grafo.soltarEspecial();
      levarPara(pil.posicao, pil.rumo);
      // Atrás dela fica o casco: a câmera entraria nos colisores da nave. Vai à frente, de viés.
      cameraOrbital.definirGuinada(pil.rumo - 0.6);
      pilotagem.iniciarMistura();
    }
    if (pilotagem.controlando) {
      passoPilotando(dt, e);
      return;
    }
    // Escada: agarra andando para o pé dela, no ar ou pela borda de cima (ou pelo E do aviso).
    corpoAtual.posicao.copy(personagem.grupo.position);
    corpoAtual.rumo = personagem.grupo.rotation.y;
    const agarrou =
      !escalada.ativa &&
      escalada.tentarAgarrar(dt, {
        e,
        guinadaCamera: cameraOrbital.guinada,
        apoiado: atual.apoiado,
        velocidade: atual.mov?.velocidade ?? VELOCIDADE_NULA,
        corpo: corpoAtual,
      });
    if (agarrou) {
      agachar.reiniciar();
      guardarKitEspada();
    }
    if (escalada.ativa) {
      passoEscalando(dt, e);
      return;
    }
    const agarrouBorda =
      !borda.ativa &&
      borda.tentarAgarrar(dt, {
        e,
        guinadaCamera: cameraOrbital.guinada,
        apoiado: atual.apoiado,
        velocidade: atual.mov?.velocidade ?? VELOCIDADE_NULA,
        corpo: corpoAtual,
      });
    if (agarrouBorda) {
      agachar.reiniciar();
      guardarKitEspada();
    }
    if (borda.ativa) {
      passoBorda(dt, e);
      return;
    }
    // Com o minigame de invasão aberto, a entrada do corpo e da câmera chega zerada.
    const decisaoDrone = interacao.antesDoMovimento(dt, e, {
      posicao: capsula.posicao,
      campo: cenario.interacao,
      escuridaoEm: cenario.escuridaoEm,
      acoes: acoesInteracao,
    });
    cameraOrbital.girar(e);
    // Alvos andam antes: a mira e os tiros deste quadro enxergam a pose nova.
    quadroCenario.foco.copy(capsula.posicao);
    cenario.atualizar(dt, quadroCenario);
    // Plataforma móvel: anda junto por teleporte (o controlador come parte do deslocamento ao
    // resolver o contato com o colisor que já se moveu, e o jogador escorrega para fora). Não exige
    // `apoiado`: com o colisor andando, o controlador perde o chão em alguns quadros.
    if (cenario.arrastoChao?.(capsula.posicao, arrasto)) {
      const p = capsula.posicao;
      capsula.teleportar(p.x + arrasto.x, p.y + arrasto.y, p.z + arrasto.z);
      atual.yVisual += arrasto.y;
    }

    const decisao = combate?.decidir(dt, e) ?? decisaoDrone;
    postura.semPulo = agachar.atualizar(e, atual.apoiado);
    postura.agachado = agachar.agachado;
    const mov = controlador.atualizar(dt, e, cameraOrbital.guinada, grafo, decisao?.forcarMira, postura, decisao?.rumoMira ?? null);
    atual.mov = mov;
    atual.apoiado = mov.apoiado;
    if (mov.pulou) grafo.pular(mov.vPulo);
    if (mov.pedirVirada) grafo.virar(mov.pedirVirada);
    entradaGrafo.velocidadeLocal = mov.velocidadeLocal;
    entradaGrafo.modoMira = mov.modoMira;
    entradaGrafo.apoiado = mov.apoiado;
    entradaGrafo.velocidadeVertical = mov.velocidade.y;
    entradaGrafo.flutuando = mov.pulo.fase === "flutuando";
    entradaGrafo.agachado = agachar.agachado;
    const anim = grafo.atualizar(dt, entradaGrafo);
    atual.fracaoAgachado = anim.fracaoAgachado;
    if (anim.giroRaiz) controlador.aplicarGiroRaiz(anim.giroRaiz);
    aplicarRaizEspada(anim);

    // Corpo nos pés da cápsula; no chão, a altura segue com mola (degraus do autostep).
    const p = capsula.posicao;
    const dy = p.y - atual.yVisual;
    if (!mov.apoiado || Math.abs(dy) > DEGRAU_MAXIMO) atual.yVisual = p.y;
    else atual.yVisual += dy * (1 - Math.exp(-SUAVIZAR_DEGRAU * dt));
    personagem.grupo.position.set(p.x, atual.yVisual, p.z);
    // Zera X e Z também: sentada na nave a pose vem de uma matriz e pode decompor como
    // (π, θ, π), o que espelha a guinada (ela anda de costas).
    personagem.grupo.rotation.set(0, controlador.rumo, 0);
    // Largando a escada: o corpo sai do último alvo dela no mesmo passo do crossfade.
    const pesoEscada = grafo.pesoEscalada;
    if (pesoEscada > 1e-3) {
      personagem.grupo.position.lerp(escalada.alvo.posicao, pesoEscada);
      personagem.grupo.rotation.y = misturarRumo(controlador.rumo, escalada.alvo.rumo, pesoEscada);
    }
    const pesoBorda = grafo.pesoBorda;
    if (pesoBorda > 1e-3) {
      personagem.grupo.position.lerp(borda.alvo.posicao, pesoBorda);
      personagem.grupo.rotation.y = misturarRumo(controlador.rumo, borda.alvo.rumo, pesoBorda);
    }
    personagem.grupo.updateMatrixWorld(true);
    base.set(p.x, atual.yVisual, p.z);

    // A câmera só depende da base: posicionada antes, a mira e o olhar usam a deste quadro.
    // O zoom de mira segue o botão; o tiro do quadril vira o corpo mas não aproxima a câmera.
    cameraOrbital.atualizar(dt, {
      alvo: base,
      mirando: e.mirar,
      correndo: mov.correndo,
      rumo: controlador.rumo,
      recentrar: e.dispositivo === "controle",
      movendo: mov.movendo,
      agachado: anim.fracaoAgachado,
    });
    sincronizarVistaCenario();
    pilotagem.misturar(dt);
    pilotagem.atualizarHud(e.dispositivo);
    interacao.depoisDaCamera(dt, { dono: base, escuridaoEm: cenario.escuridaoEm });

    personagem.antesDaPose();
    // Os clipes já vêm sem deriva (root motion extraído): o balanço do quadril fica.
    retarget.aplicar(false);
    personagem.grupo.updateMatrixWorld(true);
    combate?.posAnimacao(dt);

    inclinacao.atualizar(dt, {
      rumo: controlador.rumo,
      velocidade: mov.velocidade,
      apoiado: mov.apoiado,
      arranque: mov.dash?.empuxo ?? 0,
    });
    frente.set(Math.sin(controlador.rumo), 0, Math.cos(controlador.rumo));
    ik.atualizar(dt, { base, apoiado: mov.apoiado, frente });
    borda.avancarSaida(dt);
    borda.assentarSaida(personagem);
    // Depois do IK dos pés, que se apoiam no colisor parado.
    if (cenario.balancoChao?.(capsula.posicao, balanco)) {
      personagem.grupo.position.x += balanco.x;
      personagem.grupo.position.y += balanco.y;
      personagem.grupo.position.z += balanco.z;
    }
    personagem.grupo.updateMatrixWorld(true);
    combate?.atualizar(dt, { rumo: controlador.rumo, dePe: mov.apoiado && !agachar.agachado });
    reagirAoDano();
    const eventosVida = jogador.atualizar(dt, {
      velocidade: mov.velocidade,
      camera,
      combate: !!cenario.inimigos?.ativo,
      agachado: anim.fracaoAgachado,
    });
    if (!jogador.vivo && !quedaMarcada) marcarQueda("batalha");
    if (eventosVida.renasceu) {
      // A cortina esconde o carregamento do checkpoint (arena recomeçando, teleporte).
      jogador.transicao();
      voltarAoCheckpoint();
    }
    cenario.inimigos?.eventosJogador(eventosVida);
    efeitos.atualizar(dt);
    atual.efeitosPropulsao?.atualizar(dt, mov);
    hudCombustivel.atualizar(mov);
    quadroMinimapa.rumo = controlador.rumo;
    quadroMinimapa.inimigas = cenario.inimigos?.inimigas ?? null;
    quadroMinimapa.ativo = true;
    sistemaMapa.atualizar(dt, quadroMinimapa);

    // Com alvo da auto-mira, a cabeça olha para ele; senão, para onde a câmera mira.
    const alvoAuto = combate?.alvoAuto ?? null;
    if (inventario.aberto) pontoOlhar.copy(camera.position);
    else if (alvoAuto) pontoOlhar.copy(alvoAuto);
    else cameraOrbital.pontoMirado(25, pontoOlhar);
    const paraCamera = Math.atan2(pontoOlhar.x - p.x, pontoOlhar.z - p.z);
    const desvio = Math.abs(Math.atan2(Math.sin(paraCamera - controlador.rumo), Math.cos(paraCamera - controlador.rumo)));
    personagem.depoisDaPose(dt, { olharPara: desvio < OLHAR_ANGULO_MAX ? pontoOlhar : null });

    cenario.seguirSombra(base);
    hudPlacar.atualizar(cenario.alvos?.placar ?? null);
    if (jogador.vivo) {
      const risco = cenario.perigo?.(capsula.posicao);
      if (risco) tratarPerigo(risco);
    }
    depuracao.atualizar(dt, { mov, anim, grafo, ik, inclinacao, entrada: e, camera: cameraOrbital, combate, agachar, escalada, borda });
  }

  const assento = new THREE.Vector3();
  const alvoNave = new THREE.Vector3();
  const paradaGrafo = { x: 0, z: 0 };
  const corpoAtual = { posicao: new THREE.Vector3(), rumo: 0 };
  const quadril = new THREE.Vector3();

  /**
   * Quadro na escada: a máquina de escalada manda na pose (fase travada nos degraus) e o corpo vai
   * da pose de locomoção ao alvo da escada no peso do crossfade; a cápsula segue o quadril. Sem
   * locomoção, combate, IK nem inclinação.
   */
  function passoEscalando(dt, e) {
    const { personagem, retarget, grafo, controlador } = atual;
    interacao.antesDoMovimento(dt, e, {
      posicao: capsula.posicao,
      campo: null,
      escuridaoEm: cenario.escuridaoEm,
      acoes: acoesInteracao,
    });
    cameraOrbital.girar(e);
    quadroCenario.foco.copy(capsula.posicao);
    cenario.atualizar(dt, quadroCenario);

    const s = escalada.passo(dt, e);
    const d = escalada.destino;
    if (s.eventos.saiuTopo || s.eventos.saiuBase) {
      controlador.teleportar(d.posicao.x, d.posicao.y, d.posicao.z, d.rumo);
      atual.yVisual = d.posicao.y;
      atual.apoiado = true;
      grafo.sairEscalada("locomocao");
    } else if (s.eventos.pulou) {
      capsula.teleportar(d.posicao.x, d.posicao.y, d.posicao.z);
      controlador.impulsionar(d.velocidade.x, d.velocidade.y, d.velocidade.z, d.rumo);
      atual.yVisual = d.posicao.y;
      atual.apoiado = false;
      grafo.sairEscalada("pulo", d.velocidade.y);
    } else {
      grafo.posarEscalada(s.clipe, s.clipe === "topo" ? "sair-escada-topo" : "subir-escada", s.tempoClipe, TRANSICOES_ESCALADA.entreClipes);
    }

    entradaGrafo.velocidadeLocal = paradaGrafo;
    entradaGrafo.modoMira = false;
    entradaGrafo.apoiado = true;
    entradaGrafo.velocidadeVertical = 0;
    entradaGrafo.flutuando = false;
    entradaGrafo.agachado = false;
    const anim = grafo.atualizar(dt, entradaGrafo);
    atual.fracaoAgachado = 0;

    const peso = grafo.pesoEscalada;
    const { origem, alvo } = escalada;
    personagem.grupo.position.lerpVectors(origem.posicao, alvo.posicao, peso);
    personagem.grupo.rotation.set(0, misturarRumo(origem.rumo, alvo.rumo, peso), 0);
    personagem.grupo.updateMatrixWorld(true);

    personagem.antesDaPose();
    retarget.aplicar(false);
    personagem.grupo.updateMatrixWorld(true);
    atual.combate?.guardar?.(dt);
    personagem.articulacoes.Hips?.getWorldPosition(quadril);
    escalada.acompanharQuadril(quadril);
    base.copy(capsula.posicao);

    cameraOrbital.atualizar(dt, {
      alvo: base,
      mirando: false,
      correndo: 0,
      rumo: personagem.grupo.rotation.y,
      recentrar: false,
      movendo: false,
      agachado: 0,
    });
    sincronizarVistaCenario();
    pilotagem.misturar(dt);
    pilotagem.atualizarHud(e.dispositivo);
    interacao.depoisDaCamera(dt, { dono: base, escuridaoEm: cenario.escuridaoEm });

    reagirAoDano();
    const eventosVida = jogador.atualizar(dt, {
      velocidade: VELOCIDADE_NULA,
      camera,
      combate: !!cenario.inimigos?.ativo,
      agachado: 0,
    });
    if (!jogador.vivo && !quedaMarcada) marcarQueda("batalha");
    if (eventosVida.renasceu) {
      jogador.transicao();
      voltarAoCheckpoint();
    }
    cenario.inimigos?.eventosJogador(eventosVida);
    efeitos.atualizar(dt);
    atual.efeitosPropulsao?.apagar(dt);
    quadroMinimapa.rumo = personagem.grupo.rotation.y;
    quadroMinimapa.inimigas = cenario.inimigos?.inimigas ?? null;
    quadroMinimapa.ativo = true;
    sistemaMapa.atualizar(dt, quadroMinimapa);

    personagem.depoisDaPose(dt, { olharPara: null });
    cenario.seguirSombra(base);
    hudPlacar.atualizar(cenario.alvos?.placar ?? null);
    if (atual.mov) {
      depuracao.atualizar(dt, { mov: atual.mov, anim, grafo, ik: atual.ik, inclinacao: atual.inclinacao, entrada: e, camera: cameraOrbital, combate: atual.combate, agachar, escalada, borda });
    }
  }

  /** Quadro na borda: agarre, pendurada, deslocamento, subida, descida ou pulo da parede. */
  function passoBorda(dt, e) {
    const { personagem, retarget, grafo, controlador } = atual;
    interacao.antesDoMovimento(dt, e, {
      posicao: capsula.posicao,
      campo: null,
      escuridaoEm: cenario.escuridaoEm,
      acoes: acoesInteracao,
    });
    cameraOrbital.girar(e);
    quadroCenario.foco.copy(capsula.posicao);
    cenario.atualizar(dt, quadroCenario);

    const s = borda.passo(dt, e, cameraOrbital.guinada);
    const d = borda.destino;
    if (s.eventos.subiu) {
      controlador.teleportar(d.posicao.x, d.posicao.y, d.posicao.z, d.rumo);
      atual.yVisual = d.posicao.y;
      atual.apoiado = true;
      grafo.sairBorda("locomocao");
    } else if (s.eventos.soltou || s.eventos.pulou) {
      capsula.teleportar(d.posicao.x, d.posicao.y, d.posicao.z);
      controlador.impulsionar(d.velocidade.x, d.velocidade.y, d.velocidade.z, d.rumo);
      atual.yVisual = d.posicao.y;
      atual.apoiado = false;
      grafo.sairBorda("pulo", d.velocidade.y);
    } else {
      const nome = s.clipe;
      grafo.posarBorda(nome, nome, s.tempoClipe, TRANSICAO_BORDA);
    }

    entradaGrafo.velocidadeLocal = paradaGrafo;
    entradaGrafo.modoMira = false;
    entradaGrafo.apoiado = true;
    entradaGrafo.velocidadeVertical = 0;
    entradaGrafo.flutuando = false;
    entradaGrafo.agachado = false;
    const anim = grafo.atualizar(dt, entradaGrafo);
    atual.fracaoAgachado = 0;

    const peso = grafo.pesoBorda;
    personagem.grupo.position.lerpVectors(borda.origem.posicao, borda.alvo.posicao, peso);
    personagem.grupo.rotation.set(0, misturarRumo(borda.origem.rumo, borda.alvo.rumo, peso), 0);
    personagem.grupo.updateMatrixWorld(true);

    personagem.antesDaPose();
    retarget.aplicar(false);
    personagem.grupo.updateMatrixWorld(true);
    borda.encaixarMaos(personagem, peso);
    personagem.grupo.updateMatrixWorld(true);
    borda.assentarNoTopo(personagem, peso);
    personagem.grupo.updateMatrixWorld(true);
    borda.avancarSaida(dt);
    borda.assentarSaida(personagem);
    personagem.grupo.updateMatrixWorld(true);
    atual.combate?.guardar?.(dt);
    personagem.articulacoes.Hips?.getWorldPosition(quadril);
    borda.acompanharQuadril(quadril);
    base.copy(capsula.posicao);

    cameraOrbital.atualizar(dt, {
      alvo: base,
      mirando: false,
      correndo: 0,
      rumo: personagem.grupo.rotation.y,
      recentrar: false,
      movendo: false,
      agachado: 0,
    });
    sincronizarVistaCenario();
    pilotagem.misturar(dt);
    pilotagem.atualizarHud(e.dispositivo);
    interacao.depoisDaCamera(dt, { dono: base, escuridaoEm: cenario.escuridaoEm });

    reagirAoDano();
    const eventosVida = jogador.atualizar(dt, {
      velocidade: VELOCIDADE_NULA,
      camera,
      combate: !!cenario.inimigos?.ativo,
      agachado: 0,
    });
    if (!jogador.vivo && !quedaMarcada) marcarQueda("batalha");
    if (eventosVida.renasceu) {
      jogador.transicao();
      voltarAoCheckpoint();
    }
    cenario.inimigos?.eventosJogador(eventosVida);
    efeitos.atualizar(dt);
    atual.efeitosPropulsao?.apagar(dt);
    quadroMinimapa.rumo = personagem.grupo.rotation.y;
    quadroMinimapa.inimigas = cenario.inimigos?.inimigas ?? null;
    quadroMinimapa.ativo = true;
    sistemaMapa.atualizar(dt, quadroMinimapa);

    personagem.depoisDaPose(dt, { olharPara: null });
    cenario.seguirSombra(base);
    hudPlacar.atualizar(cenario.alvos?.placar ?? null);
    if (atual.mov) {
      depuracao.atualizar(dt, {
        mov: atual.mov,
        anim,
        grafo,
        ik: atual.ik,
        inclinacao: atual.inclinacao,
        entrada: e,
        camera: cameraOrbital,
        combate: atual.combate,
        agachar,
        escalada,
        borda,
      });
    }
  }

  /**
   * Quadro com a pilotagem no comando: o mapa move a nave, o corpo vai sentado no assento (ou de
   * pé parado no começo do embarque), a câmera é a da nave e a locomoção, o combate e os perigos
   * ficam de fora.
   */
  function passoPilotando(dt, e) {
    const { personagem, retarget, grafo, controlador } = atual;
    quadroCenario.foco.copy(capsula.posicao);
    cenario.atualizar(dt, quadroCenario);

    if (pilotagem.sentada) {
      pilotagem.poseAssento(personagem.grupo);
      pilotagem.pontoAssento(assento);
      capsula.teleportar(assento.x, assento.y, assento.z);
      atual.yVisual = assento.y;
    } else {
      const p = capsula.posicao;
      personagem.grupo.position.set(p.x, atual.yVisual, p.z);
      personagem.grupo.rotation.set(0, controlador.rumo, 0);
    }
    personagem.grupo.updateMatrixWorld(true);
    base.copy(personagem.grupo.position);

    entradaGrafo.velocidadeLocal = paradaGrafo;
    entradaGrafo.modoMira = false;
    entradaGrafo.apoiado = true;
    entradaGrafo.velocidadeVertical = 0;
    entradaGrafo.flutuando = false;
    entradaGrafo.agachado = false;
    grafo.atualizar(dt, entradaGrafo);

    pilotagem.atualizarCamera(dt, pilotagem.posicaoNave(alvoNave));
    sincronizarVistaCenario();
    pilotagem.misturar(dt);
    pilotagem.atualizarHud(e.dispositivo);
    quadroMinimapa.ativo = false;
    sistemaMapa.atualizar(dt, quadroMinimapa);

    personagem.antesDaPose();
    retarget.aplicar(false);
    personagem.grupo.updateMatrixWorld(true);
    atual.combate?.guardar?.(dt);
    efeitos.atualizar(dt);
    personagem.depoisDaPose(dt, { olharPara: pilotagem.pontoMirado(40, pontoOlhar) });
    cenario.seguirSombra(base);
    hudPlacar.atualizar(cenario.alvos?.placar ?? null);
  }

  let idQuadro = 0;
  let ultimo = performance.now();
  function quadro(agora) {
    const dt = Math.min(DT_MAXIMO, (agora - ultimo) / 1000);
    ultimo = agora;
    if (atual && dt > 0) passo(dt);
    posProcesso.renderizar(dt);
    idQuadro = requestAnimationFrame(quadro);
  }

  function iniciar() {
    ultimo = performance.now();
    idQuadro = requestAnimationFrame(quadro);
  }

  function liberar() {
    cancelAnimationFrame(idQuadro);
    observador.disconnect();
    atual?.grafo.liberar();
    liberarCombates(atual);
    atual?.efeitosPropulsao?.liberar();
    interacao.liberar();
    inventario.liberar();
    pilotagem.liberar();
    hudCombustivel.liberar();
    sistemaMapa.liberar();
    jogador.liberar();
    reprodutor?.liberar();
    reprodutorArremesso?.liberar();
    cenario.liberar();
    efeitos.liberar();
    posProcesso.liberar();
    depuracao.liberar();
    renderer.dispose();
  }

  return {
    trocarPersonagem,
    trocarMapa,
    get mapa() {
      return cenario.id;
    },
    iniciar,
    liberar,
    cena,
    get personagem() {
      return atual?.personagem ?? null;
    },
  };
}
