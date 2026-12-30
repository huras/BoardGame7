import * as THREE from "three";
import { criarHudVida } from "./hud-vida.js";
import { criarVidaJogador } from "./vida-jogador.js";

/** Corpo do jogador para os tiros das inimigas: cápsula em pé um pouco mais gorda que a do controlador. */
const HITBOX = { meiaAltura: 0.5, raio: 0.32, centro: 0.86 };
/** Agachada: a hitbox encolhe e desce, e olho e peito (alvo e visada das inimigas) baixam. */
const HITBOX_AGACHADA = { meiaAltura: 0.24, centro: 0.6 };
const ALTURA_OLHO = 1.52;
const ALTURA_PEITO = 1.15;
const ALTURA_OLHO_AGACHADA = 0.98;
const ALTURA_PEITO_AGACHADA = 0.72;
const ROTACAO_NULA = { x: 0, y: 0, z: 0, w: 1 };

/**
 * O jogador como alvo das inimigas: hitbox só de consulta presa à cápsula, vida com escudo e o
 * HUD de vida. As inimigas leem posição, olho, peito, velocidade e postura e chamam `receberDano`.
 * @param {{
 *   fisica: Awaited<ReturnType<typeof import("../fisica-personagem.js").criarFisicaPersonagem>>,
 *   capsula: { posicao: { x: number, y: number, z: number } },
 *   pai: HTMLElement | null,
 *   tremer: (forca: number) => void,
 * }} opcoes
 */
export function criarJogadorCombate({ fisica, capsula, pai, tremer }) {
  const vida = criarVidaJogador();
  const hud = criarHudVida(pai);
  const colisor = fisica.adicionarHitbox({ tipo: "capsula", meiaAltura: HITBOX.meiaAltura, raio: HITBOX.raio }, "jogador");
  const centroHitbox = { x: 0, y: 0, z: 0 };
  const olho = new THREE.Vector3();
  const peito = new THREE.Vector3();
  const velocidade = new THREE.Vector3();
  /** Algum mapa com inimigas está ativo: sem elas, o HUD de vida some. */
  let emCombate = false;
  /** 0 em pé, 1 agachada (segue a animação). */
  let fracaoAgachada = 0;
  let meiaAlturaAtual = HITBOX.meiaAltura;
  /** @type {null | ((valor: number, origem: {x:number,z:number} | null) => number)} */
  let mitigar = null;

  function posicionar() {
    const p = capsula.posicao;
    const k = fracaoAgachada;
    const meia = THREE.MathUtils.lerp(HITBOX.meiaAltura, HITBOX_AGACHADA.meiaAltura, k);
    if (Math.abs(meia - meiaAlturaAtual) > 0.005) {
      meiaAlturaAtual = meia;
      colisor.setHalfHeight(meia);
    }
    centroHitbox.x = p.x;
    centroHitbox.y = p.y + THREE.MathUtils.lerp(HITBOX.centro, HITBOX_AGACHADA.centro, k);
    centroHitbox.z = p.z;
    fisica.posicionarColisor(colisor, centroHitbox, ROTACAO_NULA);
    olho.set(p.x, p.y + THREE.MathUtils.lerp(ALTURA_OLHO, ALTURA_OLHO_AGACHADA, k), p.z);
    peito.set(p.x, p.y + THREE.MathUtils.lerp(ALTURA_PEITO, ALTURA_PEITO_AGACHADA, k), p.z);
  }
  posicionar();

  /**
   * Golpe de uma inimiga (ou explosão). `origem`: de onde veio, para a seta do HUD.
   * @returns {ReturnType<ReturnType<typeof criarVidaJogador>["receberDano"]> | null}
   *   o resultado (reaproveitado) se o dano valeu; null se estava abatido ou invulnerável
   */
  function receberDano(valor, origem = null, forca = 0.5) {
    const aplicado = mitigar ? mitigar(valor, origem) : valor;
    const r = vida.receberDano(aplicado);
    if (!r.aplicado) return null;
    hud.registrarDano(origem ? origem.x : null, origem ? origem.z : 0, forca);
    tremer(0.05 + forca * 0.18 + (r.morreu ? 0.3 : 0));
    return r;
  }

  /**
   * @param {number} dt
   * @param {{ velocidade: { x: number, y: number, z: number }, camera: THREE.Camera, combate: boolean, agachado?: number }} quadro
   *   combate: o mapa atual tem inimigas (liga o HUD e a regeneração); agachado: 0..1 da animação
   */
  function atualizar(dt, { velocidade: v, camera, combate, agachado = 0 }) {
    emCombate = combate;
    velocidade.set(v.x, v.y, v.z);
    fracaoAgachada = agachado;
    posicionar();
    fisica.ativarColisor(colisor, combate && vida.vivo);
    vida.limparEventos();
    const eventos = combate ? vida.atualizar(dt) : vida.eventos;
    if (eventos.renasceu) hud.limpar();
    hud.atualizar(dt, { vida, camera, posicao: capsula.posicao, ativo: combate });
    return eventos;
  }

  /** Abatido não anda, não pula nem atira; a câmera continua girando. Muda a entrada no lugar. */
  function filtrarEntrada(e) {
    if (vida.vivo) return e;
    e.mover.x = 0;
    e.mover.y = 0;
    e.correr = false;
    e.pular = false;
    e.dash = false;
    e.pularSegurando = false;
    e.mirar = false;
    e.atirar = false;
    e.descer = false;
    e.agachar = false;
    e.detonar = false;
    e.arma = -1;
    e.trocarArma = 0;
    return e;
  }

  function reiniciar() {
    vida.reiniciar();
    hud.limpar();
  }

  return {
    vida,
    colisor,
    posicao: capsula.posicao,
    olho,
    peito,
    velocidade,
    receberDano,
    definirMitigar(fn) {
      mitigar = fn;
    },
    atualizar,
    filtrarEntrada,
    reiniciar,
    /** Cortina de tela para o renascer fora do combate. */
    transicao: hud.transicao,
    definirTextoRenascer: hud.definirTextoRenascer,
    /** O colisor atingido é o corpo do jogador? */
    ehCorpo(c) {
      return !!c && c.handle === colisor.handle;
    },
    get vivo() {
      return vida.vivo;
    },
    get emCombate() {
      return emCombate;
    },
    /** Agachada (mais da metade do caminho): as inimigas a enxergam pior. */
    get agachado() {
      return fracaoAgachada > 0.5;
    },
    liberar() {
      fisica.removerColisor(colisor);
      hud.liberar();
    },
  };
}
