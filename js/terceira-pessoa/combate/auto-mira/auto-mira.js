import * as THREE from "three";
import { suavizarMola } from "../../camera-orbital.js";
import { COM_ALVOS } from "../../fisica-personagem.js";
import { centroDaParte } from "../armas/misseis.js";
import { CONFIG_AUTO_MIRA, criarEstadoSelecao, escolherAlvo } from "./selecao-auto-mira.js";

const CONFIG = {
  /** Raios de linha de visada por quadro e por quanto tempo cada resposta vale (s). */
  raiosPorQuadro: 2,
  validadeVisada: 0.1,
  /** Suavização do ponto mirado (s): a troca de alvo desliza em vez de dar tranco no braço. */
  tempoPonto: 0.06,
  /** Suavização da velocidade medida do alvo (1/s) e teto da antecipação (m). */
  filtroVelocidade: 10,
  antecipacaoMaxima: 2,
  /** Distância (m) entre o ponto suavizado e o alvo real abaixo da qual o tiro pode sair. */
  assentado: 0.35,
};

/**
 * Auto-mira do tiro do quadril (estilo Metroid Other M): sem o botão de mirar, escolhe o peito
 * travável mais conveniente à frente da câmera e perto do jogador, com linha de visada do peito
 * dele, e devolve um ponto suavizado (com antecipação para projéteis) e o rumo para o corpo.
 * Os candidatos vêm de `alvos().travaveis` (peito das inimigas e drones do parque de tiro).
 * @param {{
 *   fisica: Awaited<ReturnType<typeof import("../../fisica-personagem.js").criarFisicaPersonagem>>,
 *   articulacoes: Record<string, THREE.Object3D>,
 *   alvos: () => ({ travaveis?: { parte: object, colisor: object }[], parteDoColisor?: (colisor: object) => object | null } | null),
 * }} opcoes
 */
export function criarAutoMira({ fisica, articulacoes, alvos }) {
  const peito = articulacoes.Spine2 ?? articulacoes.Spine1 ?? articulacoes.Hips;
  const selecao = criarEstadoSelecao();
  /** @type {{ chave: { parte: object, colisor: object }, x: number, y: number, z: number, pontuacao: number, visto: boolean, visada: boolean, visadaAte: number }[]} */
  let candidatos = [];
  /** Candidatos atingíveis do quadro (vetor reaproveitado). */
  const ativos = [];
  let listaFonte = null;
  let tempo = 0;
  let raiosQuadro = 0;

  /** @type {{ parte: object, colisor: object } | null} */
  let alvo = null;
  let rumo = null;
  const origem = new THREE.Vector3();
  const centro = new THREE.Vector3();
  const centroAnterior = new THREE.Vector3();
  const velocidadeAlvo = new THREE.Vector3();
  const bruto = new THREE.Vector3();
  const ponto = new THREE.Vector3();
  const velPonto = { x: { v: 0 }, y: { v: 0 }, z: { v: 0 } };
  const direcao = new THREE.Vector3();
  const ctx = { origem, frente: { x: 0, z: 1 }, comando: { x: 0, z: 0 } };

  function sincronizarLista() {
    const lista = alvos()?.travaveis ?? null;
    if (lista === listaFonte) return;
    listaFonte = lista;
    candidatos = (lista ?? []).map((chave) => ({ chave, x: 0, y: 0, z: 0, pontuacao: 0, visto: false, visada: false, visadaAte: -1 }));
    largar();
  }

  /** O colisor atingido é a própria parte ou outra parte do mesmo dono (braço na frente do peito). */
  function mesmoDono(colisor, entrada) {
    if (colisor.handle === entrada.colisor.handle) return true;
    const dona = entrada.parte.dona;
    return !!dona && alvos()?.parteDoColisor?.(colisor)?.dona === dona;
  }

  /** Visada do peito do jogador até o candidato, com cache curto e orçamento de raios. */
  function visivel(c) {
    if (c.visadaAte >= tempo) return c.visada;
    if (raiosQuadro >= CONFIG.raiosPorQuadro) return c.visadaAte >= 0 && c.visada;
    raiosQuadro += 1;
    direcao.set(c.x - origem.x, c.y - origem.y, c.z - origem.z);
    const distancia = direcao.length();
    if (distancia < 1e-3) {
      c.visada = true;
    } else {
      direcao.divideScalar(distancia);
      const hit = fisica.lancarRaio(origem, direcao, distancia + 0.3, COM_ALVOS);
      c.visada = !hit || mesmoDono(hit.colisor, c.chave);
    }
    c.visadaAte = tempo + CONFIG.validadeVisada;
    return c.visada;
  }

  function largar() {
    alvo = null;
    rumo = null;
    selecao.atual = null;
    selecao.tempoComAtual = 0;
  }

  /**
   * @param {number} dt
   * @param {{ ativo: boolean, frenteCamera: THREE.Vector3, comando: { x: number, z: number }, velocidadeProjetil: number }} e
   *   ativo: tiro do quadril em curso ou braço armado sem mirar
   *   comando: direcional no mundo (zero ou unitário)
   *   velocidadeProjetil: m/s do tiro da arma atual (0 = instantâneo, sem antecipação)
   */
  function atualizar(dt, e) {
    tempo += dt;
    raiosQuadro = 0;
    sincronizarLista();
    if (!e.ativo || !peito || candidatos.length === 0) {
      largar();
      return;
    }

    peito.getWorldPosition(origem);
    const fx = e.frenteCamera.x;
    const fz = e.frenteCamera.z;
    const n = Math.hypot(fx, fz) || 1;
    ctx.frente.x = fx / n;
    ctx.frente.z = fz / n;
    ctx.comando.x = e.comando.x;
    ctx.comando.z = e.comando.z;

    ativos.length = 0;
    for (const c of candidatos) {
      if (!c.chave.parte.atingivel) continue;
      centroDaParte(c.chave.parte, centro);
      c.x = centro.x;
      c.y = centro.y;
      c.z = centro.z;
      ativos.push(c);
    }

    const anterior = alvo;
    const escolhido = escolherAlvo(selecao, ativos, ctx, dt, visivel, CONFIG_AUTO_MIRA);
    alvo = escolhido?.chave ?? null;
    if (!escolhido) {
      rumo = null;
      return;
    }

    centro.set(escolhido.x, escolhido.y, escolhido.z);
    if (alvo !== anterior) {
      velocidadeAlvo.set(0, 0, 0);
      // Adquirido do nada: o ponto nasce no alvo (o braço tem a própria mola para subir).
      if (!anterior) {
        ponto.copy(centro);
        velPonto.x.v = velPonto.y.v = velPonto.z.v = 0;
      }
    } else if (dt > 0) {
      const k = 1 - Math.exp(-CONFIG.filtroVelocidade * dt);
      direcao.subVectors(centro, centroAnterior).divideScalar(dt);
      velocidadeAlvo.lerp(direcao, k);
    }
    centroAnterior.copy(centro);

    bruto.copy(centro);
    if (e.velocidadeProjetil > 0) {
      const voo = origem.distanceTo(centro) / e.velocidadeProjetil;
      direcao.copy(velocidadeAlvo).multiplyScalar(voo).clampLength(0, CONFIG.antecipacaoMaxima);
      bruto.add(direcao);
    }
    ponto.x = suavizarMola(ponto.x, bruto.x, velPonto.x, CONFIG.tempoPonto, dt);
    ponto.y = suavizarMola(ponto.y, bruto.y, velPonto.y, CONFIG.tempoPonto, dt);
    ponto.z = suavizarMola(ponto.z, bruto.z, velPonto.z, CONFIG.tempoPonto, dt);
    rumo = Math.atan2(ponto.x - origem.x, ponto.z - origem.z);
  }

  return {
    atualizar,
    /** Entrada travável do alvo (`{ parte, colisor }`) ou null. */
    get alvo() {
      return alvo;
    },
    /** Ponto mirado suavizado (só vale com `alvo`). */
    ponto,
    /** Rumo do corpo até o alvo (null sem alvo). */
    get rumo() {
      return rumo;
    },
    /** O ponto suavizado já chegou ao alvo: o tiro pode sair sem errar na troca. */
    get assentado() {
      return alvo !== null && ponto.distanceTo(bruto) < CONFIG.assentado;
    },
    get depuracao() {
      if (!alvo) return "auto-mira: livre";
      return `auto-mira: ${alvo.parte.nome ?? "alvo"} a ${origem.distanceTo(centro).toFixed(1)} m · ${selecao.tempoComAtual.toFixed(1)} s`;
    },
    zerar() {
      largar();
      velocidadeAlvo.set(0, 0, 0);
    },
  };
}
