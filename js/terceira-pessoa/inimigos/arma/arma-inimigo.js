import * as THREE from "three";
import { NIVEIS } from "../../combate/armas/gatilho-canhao.js";
import { pontoMirado } from "./erro-mira.js";
import { criarGatilhoInimigo } from "./gatilho-inimigo.js";
import { CORES_INIMIGA } from "./projeteis-inimigos.js";

/** Abrir/fechar o canhão (1/s) e queda da mola do coice (1/s). */
const RITMO_FORMA = 3.2;
const QUEDA_RECUO = 11;
/** O cano precisa estar quase no alvo para soltar o tiro (cosseno). */
const ALINHAMENTO_MINIMO = 0.93;

/**
 * Canhão de uma inimiga: abre o braço em combate, rajadas e tiro carregado com aviso (o cano
 * brilha e zumbe), erro de mira com tiros de raspão no começo do contato e coice na mira procedural.
 * @param {{
 *   chave: object,
 *   canhao: ReturnType<typeof import("../../../manequim-lowpoly/canhao-braco.js").criarCanhaoBraco>,
 *   projeteis: ReturnType<typeof import("./projeteis-inimigos.js").criarProjeteisInimigos>,
 *   efeitos: ReturnType<typeof import("../../efeitos-mundo.js").criarEfeitosMundo>,
 *   audio: ReturnType<typeof import("../audio-inimigos.js").criarAudioInimigos>,
 *   dificuldade: import("../dificuldade-inimigos.js").Dificuldade,
 *   sorteio: () => number,
 * }} opcoes chave: identifica o zumbido de carga desta inimiga no áudio
 */
export function criarArmaInimigo({ chave, canhao, projeteis, efeitos, audio, dificuldade, sorteio }) {
  const gatilho = criarGatilhoInimigo({ sorteio, chanceCarregado: dificuldade.carregado, multiplicadorPausa: dificuldade.pausa });
  const boca = new THREE.Vector3();
  const mirado = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const corCarga = new THREE.Color(CORES_INIMIGA[2]);
  const corRepouso = new THREE.Color(CORES_INIMIGA[0]);
  const entradaErro = {
    atirador: boca,
    alvo: null,
    velocidade: null,
    velocidadeTiro: 0,
    tempoNoAlvo: 0,
    tiroNoContato: 0,
    multiplicador: dificuldade.espalhamento,
    sorteio,
  };
  const saida = { forma: 0, recuo: 0, disparou: false, carregando: false, raspao: false };
  let tiroNoContato = 0;

  function disparar(nivel, alvo) {
    canhao.boca.getWorldPosition(boca);
    entradaErro.alvo = alvo.peito;
    entradaErro.velocidade = alvo.velocidade;
    entradaErro.velocidadeTiro = NIVEIS[nivel].velocidade;
    entradaErro.tempoNoAlvo = alvo.tempoNoAlvo;
    entradaErro.tiroNoContato = tiroNoContato;
    const { raspao } = pontoMirado(entradaErro, mirado);
    dir.subVectors(mirado, boca).normalize();
    projeteis.disparar(nivel, boca, dir);
    canhao.dispararFlash(1 + nivel * 0.6);
    efeitos.vfx.clarao(boca, dir, CORES_INIMIGA[nivel], { escala: 0.9 + nivel * 0.7, faiscas: 3 + nivel * 4, luz: 0.9 + nivel * 0.6 });
    audio.tiro(boca, nivel);
    saida.recuo += NIVEIS[nivel].recuo;
    saida.disparou = true;
    saida.raspao = raspao;
    tiroNoContato += 1;
  }

  /**
   * @param {number} dt
   * @param {{
   *   armar: boolean, querAtirar: boolean, alinhamento: number,
   *   alvo: { peito: THREE.Vector3, velocidade: THREE.Vector3, tempoNoAlvo: number },
   * }} e
   *   armar: em combate (o canhão abre) · querAtirar: alvo à vista e com ficha de ataque
   */
  function atualizar(dt, e) {
    saida.disparou = false;
    saida.raspao = false;
    const alvoForma = e.armar ? 1 : 0;
    saida.forma += THREE.MathUtils.clamp(alvoForma - saida.forma, -RITMO_FORMA * dt, RITMO_FORMA * dt);
    saida.recuo *= Math.exp(-QUEDA_RECUO * dt);

    const pronto = saida.forma >= 0.98 && e.alinhamento >= ALINHAMENTO_MINIMO;
    const eventos = gatilho.atualizar(dt, e.querAtirar && pronto);
    for (const ev of eventos) {
      if (ev.tipo === "iniciouCarga") audio.iniciarCarga(chave, canhao.boca.getWorldPosition(boca));
      else if (ev.tipo === "cancelouCarga") audio.pararCarga(chave);
      else if (ev.tipo === "disparou") {
        if (ev.nivel > 0) audio.pararCarga(chave);
        disparar(ev.nivel, e.alvo);
      }
    }
    const fracao = gatilho.fracaoCarga;
    saida.carregando = fracao > 0;
    canhao.definirCarga(fracao, fracao > 0 ? corCarga : corRepouso, fracao > 0.6);
    if (saida.carregando) audio.moverCarga(chave, canhao.boca.getWorldPosition(boca));
    return saida;
  }

  return {
    atualizar,
    saida,
    /** Começo de um contato novo: os primeiros tiros voltam a ser de raspão. */
    novoContato() {
      tiroNoContato = 0;
    },
    get estado() {
      return gatilho.estado;
    },
    get fracaoCarga() {
      return gatilho.fracaoCarga;
    },
    /** Para a rajada/carga (perdeu o alvo, morreu). */
    cancelar() {
      if (gatilho.cancelar()) audio.pararCarga(chave);
      canhao.definirCarga(0, corCarga, false);
    },
    reiniciar() {
      gatilho.reiniciar();
      audio.pararCarga(chave);
      canhao.definirCarga(0, corCarga, false);
      saida.forma = 0;
      saida.recuo = 0;
      tiroNoContato = 0;
    },
  };
}
