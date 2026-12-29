import * as THREE from "three";
import { suavizarMola } from "../camera-orbital.js";
import { COM_ALVOS } from "../fisica-personagem.js";
import { criarArmas } from "./armas/registro-armas.js";
import { criarAutoMira } from "./auto-mira/auto-mira.js";
import { criarAudioArmas } from "./audio/audio-armas.js";
import { criarAudioCanhao } from "./audio/audio-canhao.js";
import { criarSintetizador } from "./audio/sintetizador.js";
import { criarExplosoes } from "./efeitos/explosoes.js";
import { criarFumaca } from "./efeitos/fumaca.js";
import { criarTracadores } from "./efeitos/tracadores.js";
import { criarVfxArmas } from "./efeitos/vfx-armas.js";
import { FASE, criarEstadoBraco } from "./estado-braco.js";
import { criarHudArmas } from "./hud-armas.js";
import { criarHudAutoMira } from "./hud-auto-mira.js";
import { criarHudMira } from "./hud-mira.js";
import { criarMiraProcedural } from "./mira-procedural.js";
import { criarMolaRecuo } from "./mola-recuo.js";

const CONFIG = {
  /** Alcance do raio da câmera que acha o ponto mirado (m). */
  alcance: 80,
  /** Tempo de assentamento do peso da mira (s). */
  tempoPeso: 0.09,
  /** Só dispara com o braço quase todo erguido e o cano a menos disso do alvo. */
  pesoParaDisparar: 0.85,
  desvioParaDisparar: THREE.MathUtils.degToRad(6),
  /** Se o alvo convergido sair muito do eixo do cano (alvo colado na câmera), o tiro segue o cano. */
  desvioMaximoTiro: THREE.MathUtils.degToRad(25),
  /** Impulso da mola de coice por unidade de recuo e empurrão nas físicas secundárias. */
  impulsoRecuo: 12,
  empurraoRecuo: 0.4,
  volume: 0.42,
};

/**
 * Combate do braço armado: a máquina de estados do braço (transformar, recolher, trocar de
 * arma), as quatro armas, a camada de clipes, a mira procedural, o coice e os serviços
 * compartilhados (VFX, fumaça, traçadores, explosões, áudio, HUD).
 * Uso por quadro: `decidir` antes do controlador (pode forçar a mira), `posAnimacao` logo depois
 * do retarget e `atualizar` com a pose e a câmera do quadro prontas.
 * @param {{
 *   cena: THREE.Scene,
 *   fisica: Awaited<ReturnType<typeof import("../fisica-personagem.js").criarFisicaPersonagem>>,
 *   camera: THREE.Camera,
 *   personagem: import("../personagem-jogavel.js").PersonagemJogavel,
 *   reprodutor?: ReturnType<typeof import("../animacao/camada-superior.js").criarReprodutorCombate> | null,
 *   camada?: ReturnType<typeof import("../animacao/camada-superior.js").criarCamadaSuperior> | null,
 *   elementos?: {
 *     mira?: HTMLElement | null,
 *     acerto?: HTMLElement | null,
 *     armas?: HTMLElement | null,
 *     statusArma?: HTMLElement | null,
 *     trava?: HTMLElement | null,
 *     autoMira?: HTMLElement | null,
 *   },
 *   alvos?: () => (ReturnType<typeof import("../alvos/campo-alvos.js").criarCampoAlvos> | null),
 *   tremer?: (forca: number) => void,
 *   efeitosMundo?: ReturnType<typeof import("../efeitos-mundo.js").criarEfeitosMundo> | null,
 * }} opcoes
 *   alvos: campo de alvos do mapa atual (muda com o mapa, por isso é uma função)
 *   tremer: tremor da câmera (explosões, metralhadora)
 *   efeitosMundo: VFX/fumaça/áudio do mundo; sem ele o combate cria e atualiza os próprios
 */
export function criarCombateBraco({
  cena,
  fisica,
  camera,
  personagem,
  reprodutor = null,
  camada = null,
  elementos = {},
  alvos = () => null,
  tremer = () => {},
  efeitosMundo = null,
}) {
  const { braco, articulacoes } = personagem;
  const mira = criarMiraProcedural(articulacoes, { lado: "Right" });
  const mola = criarMolaRecuo();
  const efeitosProprios = !efeitosMundo;
  const sintetizador = efeitosMundo?.sintetizador ?? criarSintetizador(CONFIG.volume);
  const audioCanhao = criarAudioCanhao(sintetizador);
  const audio = efeitosMundo?.audio ?? criarAudioArmas(sintetizador);
  const vfx = efeitosMundo?.vfx ?? criarVfxArmas(cena);
  const fumaca = efeitosMundo?.fumaca ?? criarFumaca(cena, 1200);
  const tracadores = criarTracadores(cena);
  const hud = criarHudMira(elementos.mira ?? null, elementos.acerto ?? null);
  const marcarAcerto = (tipo) => hud.marcarAcerto(tipo);
  efeitosMundo?.definirMarcador(marcarAcerto);
  const explosoes = criarExplosoes({ vfx, fumaca, audio, camera, tremer, alvos, marcarAcerto });
  const empurrao = new THREE.Vector3();

  /** @type {import("./armas/registro-armas.js").ServicosArma} */
  const servicos = {
    cena,
    fisica,
    vfx,
    fumaca,
    tracadores,
    explosoes,
    audio,
    audioCanhao,
    alvos,
    marcarAcerto,
    tremer,
    reprodutor,
    coice(recuo, direcao) {
      mola.chutar(recuo * CONFIG.impulsoRecuo);
      personagem.empurrar?.(empurrao.copy(direcao).multiplyScalar(-recuo * CONFIG.empurraoRecuo));
    },
  };
  const armas = criarArmas(servicos, braco.morfos);
  const hudArmas = criarHudArmas(
    { painel: elementos.armas ?? null, status: elementos.statusArma ?? null, trava: elementos.trava ?? null },
    armas,
  );
  const autoMira = criarAutoMira({ fisica, articulacoes, alvos });
  const hudAutoMira = criarHudAutoMira(elementos.autoMira ?? null);
  let indice = 0;
  const estado = criarEstadoBraco(armas[indice].id);

  const cosDisparar = Math.cos(CONFIG.desvioParaDisparar);
  const cosTiro = Math.cos(CONFIG.desvioMaximoTiro);
  const pesoMira = { valor: 0, vel: { v: 0 } };
  let mirando = false;
  /** Sem o botão de mirar, com o braço em uso ou armado: a auto-mira escolhe o alvo. */
  let querAuto = false;
  let disparandoQuadril = false;
  const mover = { x: 0, y: 0 };
  const comando = { x: 0, z: 0 };
  const decisao = { forcarMira: false, rumoMira: null };

  const origemCamera = new THREE.Vector3();
  const frenteCamera = new THREE.Vector3();
  const alvoCamera = new THREE.Vector3();
  const pontoMira = new THREE.Vector3();
  const pCotovelo = new THREE.Vector3();
  const pBoca = new THREE.Vector3();
  const eixoCano = new THREE.Vector3();

  /** Posição da boca e direção do tiro até o ponto mirado, limitada ao eixo do cano. */
  function direcaoDaBoca(boca, pos, dir) {
    articulacoes.RightForeArm.getWorldPosition(pCotovelo);
    boca.getWorldPosition(pos);
    eixoCano.subVectors(pos, pCotovelo).normalize();
    dir.subVectors(alvoCamera, pos);
    if (dir.lengthSq() < 1e-6 || dir.normalize().dot(eixoCano) < cosTiro) dir.copy(eixoCano);
  }

  /** @type {import("./armas/registro-armas.js").QuadroArma} */
  const quadro = { selecionada: false, armado: false, mirando: false, origemCamera, frenteCamera, alvoCamera, colisorCamera: null, autoMira: null, direcaoDaBoca };

  const armaAtual = () => armas[indice];

  function selecionar(novo) {
    const alvo = ((novo % armas.length) + armas.length) % armas.length;
    if (alvo === indice) return;
    armaAtual().aoDesequipar();
    indice = alvo;
    estado.selecionar(armaAtual().id);
    audio.selecionar();
  }

  function tratarEventos(eventos) {
    for (const ev of eventos) {
      if (ev.tipo === "iniciouTransformacao") {
        audioCanhao.transformar(true);
        reprodutor?.tocarUmaVez("transformar");
      } else if (ev.tipo === "iniciouRecolher") {
        audioCanhao.transformar(false);
      }
    }
  }

  /**
   * Antes do controlador: troca de arma, detonação, gatilho e estado do braço.
   * @param {number} dt
   * @param {{ mirar: boolean, atirar: boolean, arma: number, trocarArma: number, detonar: boolean, mover: { x: number, y: number } }} entrada
   * @returns {{ forcarMira: boolean, rumoMira: number | null }}
   *   rumoMira: no tiro do quadril com alvo automático, o corpo vira para ele (não para a câmera)
   */
  function decidir(dt, entrada) {
    mirando = entrada.mirar;
    mover.x = entrada.mover.x;
    mover.y = entrada.mover.y;
    if (entrada.arma >= 0 && entrada.arma < armas.length) selecionar(entrada.arma);
    else if (entrada.trocarArma) selecionar(indice + entrada.trocarArma);
    // Detonação remota vale com qualquer arma na mão.
    if (entrada.detonar) for (const arma of armas) arma.aoDetonar?.();

    const arma = armaAtual();
    // Com alvo automático, o tiro espera o ponto terminar de deslizar numa troca de alvo.
    const autoPronto = mirando || !autoMira.alvo || autoMira.assentado;
    const pronto = pesoMira.valor >= CONFIG.pesoParaDisparar && mira.alinhamento >= cosDisparar && autoPronto;
    arma.gatilho(dt, { atirar: entrada.atirar, armado: estado.armado, pronto, manterArmado: estado.manterArmado });
    tratarEventos(estado.atualizar(dt, entrada.mirar || arma.ocupada));

    const forcar = estado.mantendo || arma.ocupada;
    const alvoPeso = estado.fase !== FASE.GUARDADO && (mirando || forcar) ? 1 : 0;
    pesoMira.valor = THREE.MathUtils.clamp(suavizarMola(pesoMira.valor, alvoPeso, pesoMira.vel, CONFIG.tempoPeso, dt), 0, 1);

    disparandoQuadril = !mirando && (entrada.atirar || forcar);
    querAuto = !mirando && (disparandoQuadril || estado.fase !== FASE.GUARDADO);
    decisao.forcarMira = forcar;
    decisao.rumoMira = forcar && !mirando ? autoMira.rumo : null;
    return decisao;
  }

  /** Logo depois do retarget: clipes de combate por cima da locomoção. */
  function posAnimacao(dt) {
    if (!reprodutor || reprodutor.vazio) return;
    reprodutor.tocarLaco(pesoMira.valor > 0.01 ? (armaAtual().carregando ? "carregando" : "mira-parada") : null);
    reprodutor.atualizar(dt);
    camada?.mesclar(pesoMira.valor * reprodutor.cobertura);
  }

  function medirAlvo() {
    camera.getWorldPosition(origemCamera);
    camera.getWorldDirection(frenteCamera);
    const hit = fisica.lancarRaio(origemCamera, frenteCamera, CONFIG.alcance, COM_ALVOS);
    if (hit) alvoCamera.set(hit.ponto.x, hit.ponto.y, hit.ponto.z);
    else alvoCamera.copy(origemCamera).addScaledVector(frenteCamera, CONFIG.alcance);
    quadro.colisorCamera = hit?.colisor ?? null;
  }

  /** Direcional no mundo, relativo à câmera (frente da câmera no plano + a direita dela). */
  function medirComando() {
    const n = Math.hypot(frenteCamera.x, frenteCamera.z);
    const intensidade = Math.hypot(mover.x, mover.y);
    if (n < 1e-4 || intensidade < 0.2) {
      comando.x = 0;
      comando.z = 0;
      return comando;
    }
    const fx = frenteCamera.x / n;
    const fz = frenteCamera.z / n;
    comando.x = (-fz * mover.x + fx * mover.y) / intensidade;
    comando.z = (fx * mover.x + fz * mover.y) / intensidade;
    return comando;
  }

  /** Tiro do quadril: a auto-mira troca o ponto e o colisor mirados pelo peito do alvo. */
  function aplicarAutoMira(dt, arma) {
    autoMira.atualizar(dt, {
      ativo: querAuto,
      frenteCamera,
      comando: medirComando(),
      velocidadeProjetil: arma.velocidadeProjetil ?? 0,
    });
    quadro.autoMira = autoMira.alvo;
    if (!autoMira.alvo) return;
    alvoCamera.copy(autoMira.ponto);
    quadro.colisorCamera = autoMira.alvo.colisor;
  }

  /**
   * Com a pose final e a câmera do quadro prontas.
   * @param {number} dt
   * @param {{ rumo: number }} contexto
   */
  function atualizar(dt, { rumo }) {
    medirAlvo();
    const arma = armaAtual();
    aplicarAutoMira(dt, arma);
    const alvoMira = arma.pontoMira ? arma.pontoMira(alvoCamera, pontoMira) : alvoCamera;
    const recuo = mola.atualizar(dt);
    mira.atualizar(dt, { alvo: alvoMira, peso: pesoMira.valor, rumo, recuo });
    braco.definirForma(estado.montada, estado.progresso);

    quadro.mirando = mirando;
    for (const a of armas) {
      quadro.selecionada = a === arma;
      quadro.armado = quadro.selecionada && estado.armado;
      a.atualizar(dt, quadro);
    }
    braco.atualizar(dt);

    const bocaCarga = arma.bocaCarga && estado.montada === arma.id ? arma.bocaCarga.getWorldPosition(pBoca) : null;
    if (efeitosProprios) {
      vfx.atualizar(dt, bocaCarga);
      fumaca.atualizar(dt);
    } else {
      efeitosMundo.boca = bocaCarga;
    }
    tracadores.atualizar(dt);
    hud.atualizarAcerto(dt);

    const h = arma.hud();
    const mirandoArmado = estado.armado && pesoMira.valor > 0.5;
    hudAutoMira.atualizar({ alvo: autoMira.alvo, ponto: autoMira.ponto, camera, disparando: disparandoQuadril });
    hud.atualizar({
      visivel: true,
      // Com alvo automático o tiro não vai para o centro: a retícula fica apagada.
      repouso: !mirandoArmado || autoMira.alvo !== null,
      anel: h.anel,
      cor: h.cor,
      pulsando: h.pulsando,
      arma: arma.id,
      giro: h.giro,
    });
    hudArmas.atualizar({
      selecionada: arma.id,
      trocando: estado.montada !== estado.selecionada,
      status: h.status,
      alerta: Boolean(h.alerta),
      trava: h.trava ?? null,
      camera,
      miraVisivel: mirandoArmado,
    });
  }

  return {
    decidir,
    posAnimacao,
    atualizar,
    armas,
    selecionar,
    get armaAtual() {
      return armaAtual();
    },
    /** Peito do alvo da auto-mira (a cabeça olha para ele) ou null. */
    get alvoAuto() {
      return autoMira.alvo ? autoMira.ponto : null;
    },
    /** Resumo para o HUD de depuração. */
    get depuracao() {
      const arma = armaAtual();
      return {
        arma: arma.nome,
        montada: estado.montada,
        fase: estado.fase,
        progresso: estado.progresso,
        peso: pesoMira.valor,
        alinhamento: mira.alinhamento,
        detalhe: arma.depuracao,
        fumaca: fumaca.total,
        slots: reprodutor?.slots ?? [],
        cobertura: reprodutor?.cobertura ?? 0,
        autoMira: autoMira.depuracao,
      };
    },
    liberar() {
      for (const arma of armas) arma.liberar();
      audio.pararMotor();
      audioCanhao.pararCarga();
      if (efeitosProprios) {
        sintetizador.liberar();
        vfx.liberar();
        fumaca.liberar();
      } else {
        efeitosMundo.boca = null;
        efeitosMundo.definirMarcador(null);
        vfx.definirCarga(0, 0xffffff, false);
      }
      tracadores.liberar();
      hud.esconder();
      hudArmas.esconder();
      hudAutoMira.esconder();
      autoMira.zerar();
      quadro.autoMira = null;
      estado.reiniciar();
      mola.zerar();
      mira.zerar();
      braco.reiniciar();
    },
  };
}
