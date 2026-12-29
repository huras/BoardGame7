import * as THREE from "three";
import { criarCombateDrone } from "../drone/combate-drone.js";
import { criarDroneCompanheiro } from "../drone/drone-companheiro.js";
import { SO_CENARIO } from "../fisica-personagem.js";
import { criarMinigameHack } from "../hack/minigame-hack.js";
import { criarHudInteracao } from "./hud-interacao.js";

const CONFIG = {
  /** Altura dos olhos (m acima dos pés) para a linha de visão até o painel. */
  olhos: 1.5,
  /** Folga da linha de visão: bater na própria parede do painel ainda conta como visível. */
  folgaVisao: 0.35,
  /** Afastou-se mais que isto do painel enquanto o drone ia: a invasão é cancelada. */
  distanciaCancelar: 9,
  /** Alcance da varredura (m em volta do drone). */
  alcanceVarredura: 30,
  corPadrao: 0x5ff6ff,
};

const SEM_CAPACIDADE = new Set();
const COM_DRONE = new Set(["drone"]);

/**
 * Orquestra a interação com o mapa e o drone da Androide Hacker: aviso "[E] Invadir painel",
 * drone voando até o painel, minigame de invasão (que toma a entrada enquanto aberto),
 * varredura, lanterna e o combate do drone. O jogo só chama as três etapas do quadro.
 * @param {{
 *   pai: HTMLElement | null,
 *   cena: THREE.Scene,
 *   fisica: any,
 *   camera: THREE.Camera,
 *   efeitosMundo: ReturnType<typeof import("../efeitos-mundo.js").criarEfeitosMundo>,
 *   alvos: () => any,
 *   elementos?: { mira?: HTMLElement | null, acerto?: HTMLElement | null },
 *   tremer?: (forca: number) => void,
 * }} p
 */
export function criarSistemaInteracao({ pai, cena, fisica, camera, efeitosMundo, alvos, elementos = {}, tremer = () => {} }) {
  const hud = criarHudInteracao(pai);
  const minigame = criarMinigameHack(pai, { sintetizador: efeitosMundo.sintetizador });

  /** @type {ReturnType<typeof criarDroneCompanheiro> | null} */
  let drone = null;
  /** @type {ReturnType<typeof criarCombateDrone> | null} */
  let combate = null;
  /** Painel esperando o drone chegar; depois, o que está no minigame. */
  let pendente = null;
  let emJogo = null;
  const donoAtual = new THREE.Vector3();

  const frente = { x: 0, z: 1 };
  const olhos = new THREE.Vector3();
  const alvoVisao = new THREE.Vector3();
  const dirVisao = new THREE.Vector3();

  function linhaDeVisao(item) {
    alvoVisao.set(item.posicao.x, item.posicao.y, item.posicao.z);
    dirVisao.subVectors(alvoVisao, olhos);
    const distancia = dirVisao.length();
    if (distancia < 1e-3) return true;
    dirVisao.divideScalar(distancia);
    const hit = fisica.lancarRaio(olhos, dirVisao, distancia, SO_CENARIO);
    return !hit || hit.distancia >= distancia - CONFIG.folgaVisao;
  }

  /** Zera o que moveria o corpo ou dispararia enquanto o minigame está aberto. */
  function neutralizar(e) {
    e.mover.x = 0;
    e.mover.y = 0;
    e.olhar.x = 0;
    e.olhar.y = 0;
    e.zoom = 0;
    e.pular = false;
    e.pularSegurando = false;
    e.dash = false;
    e.correr = false;
    e.descer = false;
    e.mirar = false;
    e.atirar = false;
    e.arma = -1;
    e.trocarArma = 0;
    e.detonar = false;
  }

  function cancelarPendente() {
    pendente?.cancelarInvasao();
    pendente = null;
    drone?.encerrarHack();
  }

  function invadir(painel) {
    if (!drone || pendente || emJogo) return;
    if (!drone.mandarHackear(painel.pontoPairar, painel.posicaoTela)) return;
    painel.comecarInvasao();
    pendente = painel;
  }

  function abrirMinigame(dispositivo) {
    emJogo = pendente;
    pendente = null;
    if (document.pointerLockElement) document.exitPointerLock?.();
    const painel = emJogo;
    minigame.abrir({
      nivel: painel.nivel,
      rotulo: `Painel · ${painel.rotulo}`,
      dispositivo,
      aoConcluir({ sucesso, motivo }) {
        if (motivo === "cancelado") painel.cancelarInvasao();
        else painel.terminarInvasao(sucesso, donoAtual);
        drone?.encerrarHack();
        emJogo = null;
      },
    });
  }

  let ultimoDispositivo = "teclado";

  return {
    /** Liga (corpo com drone) ou desliga o drone junto da dona. */
    definirDrone(ligado, posicao) {
      if (!!drone === ligado) return;
      if (!ligado) {
        minigame.abortar();
        cancelarPendente();
        combate?.liberar();
        drone?.liberar();
        combate = null;
        drone = null;
        return;
      }
      drone = criarDroneCompanheiro({ cena, fisica, sintetizador: efeitosMundo.sintetizador, inicio: posicao });
      combate = criarCombateDrone({ cena, fisica, camera, drone, efeitosMundo, alvos, elementos, tremer });
    },

    get drone() {
      return drone;
    },

    /** O minigame está aberto (a câmera e o corpo não recebem entrada). */
    get capturando() {
      return minigame.aberto;
    },

    /**
     * Antes do controlador: minigame, escolha do interagível, invasão, varredura e lanterna.
     * Com o minigame aberto, neutraliza a entrada do corpo.
     * @param {number} dt
     * @param {import("../entrada-controle.js").EntradaQuadro} e
     * @param {{ posicao: THREE.Vector3, campo: any, escuridaoEm: ((p: THREE.Vector3) => number) | null, acoes?: Record<string, () => void> }} ctx
     *   acoes: o que o jogo oferece aos interagíveis além da invasão (ex.: `embarcar` na nave)
     * @returns {{ forcarMira: boolean } | null}
     */
    antesDoMovimento(dt, e, { posicao, campo, escuridaoEm, acoes = null }) {
      ultimoDispositivo = e.dispositivo ?? ultimoDispositivo;
      donoAtual.copy(posicao);
      if (minigame.aberto) {
        minigame.atualizar(dt, e);
        emJogo?.definirProgresso(minigame.progresso);
        neutralizar(e);
        hud.esconder();
        return null;
      }

      if (pendente) {
        const longe = Math.hypot(pendente.posicaoTela.x - posicao.x, pendente.posicaoTela.z - posicao.z) > CONFIG.distanciaCancelar;
        if (e.cancelar || longe) cancelarPendente();
      }

      camera.getWorldDirection(dirVisao);
      const n = Math.hypot(dirVisao.x, dirVisao.z) || 1;
      frente.x = dirVisao.x / n;
      frente.z = dirVisao.z / n;
      olhos.set(posicao.x, posicao.y + CONFIG.olhos, posicao.z);
      const escolha =
        campo && !pendente ? campo.escolher({ posicao, frente, capacidades: drone ? COM_DRONE : SEM_CAPACIDADE, linhaDeVisao }) : null;
      hud.atualizar(escolha, e.dispositivo);
      if (e.interagir && escolha && !escolha.bloqueado) escolha.item.interagir({ invadir, ...acoes });

      if (drone) {
        if (e.escanear) {
          const achados = (campo?.proximos(drone.malha.raiz.position, CONFIG.alcanceVarredura) ?? []).map((item) => ({
            posicao: item.posicao,
            cor: item.cor?.() ?? CONFIG.corPadrao,
          }));
          drone.escanear(achados);
        }
        if (e.lanterna) drone.alternarLanterna(escuridaoEm?.(drone.malha.raiz.position) ?? 0);
      }
      return combate?.decidir(dt, e) ?? null;
    },

    /**
     * Com a câmera do quadro pronta: o drone se move (seguindo, mirando ou indo ao painel) e atira.
     * @param {number} dt
     * @param {{ dono: THREE.Vector3, escuridaoEm: ((p: THREE.Vector3) => number) | null }} ctx
     */
    depoisDaCamera(dt, { dono, escuridaoEm }) {
      if (!drone) return;
      combate.medir();
      const pedido = combate.pedidoDrone(dono);
      const evento = drone.atualizar(dt, {
        dono,
        fixo: pedido.fixo,
        olharPara: pedido.olharPara,
        escuridao: escuridaoEm?.(drone.malha.raiz.position) ?? 0,
      });
      if (evento === "chegou" && pendente) abrirMinigame(ultimoDispositivo);
      combate.atualizar(dt);
    },

    /** Troca de mapa ou renascer: fecha tudo e traz o drone para perto. */
    reiniciar(posicao) {
      minigame.abortar();
      cancelarPendente();
      hud.esconder();
      if (posicao) drone?.teleportar(posicao);
    },

    liberar() {
      this.definirDrone(false);
      hud.liberar();
      minigame.liberar();
    },
  };
}
