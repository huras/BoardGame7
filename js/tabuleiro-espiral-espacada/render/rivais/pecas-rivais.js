/**
 * Peças dos rivais: recorte em pé (mesmo peão do jogador com a arte da carta),
 * balão "..." de missão na cabeça e placa Lv/HP projetada na tela.
 * Em casa com névoa a peça (e a placa) ficam ocultas.
 */

import * as THREE from "three";
import { EMOCAO, criarBalaoEmocao } from "../balao-emocao.js";
import { criarPeao } from "../peao.js";

const TAMANHO_BALAO = 0.2 * (1 / 3);
/** Rabicho padrão (0.3, 0.04) deslocado 1 largura pra direita e meia altura pra cima. */
const ANCORA_BALAO = { x: 0.3 - 1, y: 0.04 - 0.5 };
/** Placa um pouco acima da cabeça (px). */
const PLACA_ACIMA_PX = 6;

const _cabeca = new THREE.Vector3();

/** @typedef {import("../../dados/rivais.js").Rival} Rival */
/** @typedef {Awaited<ReturnType<typeof criarPeao>>} Peao */
/** @typedef {NonNullable<Awaited<ReturnType<typeof criarBalaoEmocao>>>} Balao */
/**
 * @typedef {{
 *   rival: Rival,
 *   peao: Peao,
 *   suporteBalao: THREE.Group,
 *   balao: Balao | null,
 *   criandoBalao: boolean,
 *   placa: HTMLElement,
 *   placaTexto: HTMLElement,
 *   placaHp: HTMLElement,
 *   placaX: number,
 *   placaY: number,
 *   naNevoa: boolean,
 *   oculto: boolean,
 * }} PecaRival
 */

/**
 * @param {{
 *   cena: THREE.Scene,
 *   raizUi: HTMLElement,
 *   canvas: HTMLCanvasElement,
 *   pedirQuadro: () => void,
 *   temMissao?: (carta: object) => boolean,
 *   casaRevelada?: (idCasa: number) => boolean,
 *   reduzirMovimento?: () => boolean,
 *   aoMudarOcupacao?: (idCasa: number) => void,
 * }} opcoes
 */
export function criarPecasRivais({
  cena,
  raizUi,
  canvas,
  pedirQuadro,
  temMissao = () => false,
  casaRevelada = () => true,
  reduzirMovimento = () => false,
  aoMudarOcupacao = () => {},
}) {
  /** @type {Map<number, PecaRival>} */
  const porCasa = new Map();

  /** @param {PecaRival} item */
  function aplicarVisibilidade(item) {
    const visivel = !item.naNevoa && !item.oculto;
    item.peao.grupo.visible = visivel;
    item.suporteBalao.visible = visivel;
    item.placa.hidden = !visivel;
    if (visivel) item.placaX = NaN;
  }

  /** @param {PecaRival} item */
  function preencherPlaca(item) {
    const { rival } = item;
    item.placaTexto.textContent = rival.desmaiado
      ? `${rival.nome} · Lv.${rival.nivel} · desmaiado`
      : `${rival.nome} · Lv.${rival.nivel}`;
    item.placaHp.style.transform = `scaleX(${Math.max(0, rival.hp) / Math.max(1, rival.hpMax)})`;
    item.placa.classList.toggle("placa-rival--desmaiado", rival.desmaiado);
    item.placa.setAttribute(
      "aria-label",
      `${rival.nome}, nível ${rival.nivel}, HP ${rival.hp} de ${rival.hpMax}`,
    );
  }

  /** @param {PecaRival} item */
  async function mostrarBalao(item) {
    if (item.balao || item.criandoBalao) return;
    item.criandoBalao = true;
    const balao = await criarBalaoEmocao({
      linha: EMOCAO.RETICENCIAS,
      tamanho: TAMANHO_BALAO,
      ancora: ANCORA_BALAO,
      reduzirMovimento,
    });
    item.criandoBalao = false;
    if (!balao) return;
    if (!item.suporteBalao.parent || !temMissao(item.rival.carta)) {
      balao.destruir();
      return;
    }
    item.suporteBalao.add(balao.objeto);
    item.balao = balao;
    pedirQuadro();
  }

  /** Reavalia o balão "..." de todos (chame quando missões mudarem). */
  function atualizarMissoes() {
    for (const item of porCasa.values()) {
      if (temMissao(item.rival.carta)) mostrarBalao(item);
      else if (item.balao) {
        item.balao.destruir();
        item.balao = null;
        pedirQuadro();
      }
    }
  }

  /**
   * Cria a peça do rival na casa dele.
   * @param {Rival} rival
   * @param {{ casas: object[] }} mapa
   */
  async function criar(rival, mapa) {
    remover(rival.idCasa);
    const peao = await criarPeao(cena, {
      imagemPeca: rival.carta.imagemPeca,
      nome: `rival-${rival.carta.id}`,
    });
    peao.posicionarEm(rival.idCasa, mapa);

    const suporteBalao = new THREE.Group();
    suporteBalao.name = "balao-rival";
    cena.add(suporteBalao);

    const placa = document.createElement("div");
    placa.className = "placa-rival";
    placa.setAttribute("role", "img");
    const placaTexto = document.createElement("span");
    const trilho = document.createElement("span");
    trilho.className = "placa-rival__hp";
    const placaHp = document.createElement("span");
    placaHp.className = "placa-rival__hp-preenchimento";
    trilho.append(placaHp);
    placa.append(placaTexto, trilho);
    raizUi.appendChild(placa);

    /** @type {PecaRival} */
    const item = {
      rival,
      peao,
      suporteBalao,
      balao: null,
      criandoBalao: false,
      placa,
      placaTexto,
      placaHp,
      placaX: NaN,
      placaY: NaN,
      naNevoa: !casaRevelada(rival.idCasa),
      oculto: false,
    };
    preencherPlaca(item);
    aplicarVisibilidade(item);
    porCasa.set(rival.idCasa, item);
    atualizarMissoes();
    pedirQuadro();
    aoMudarOcupacao(rival.idCasa);
    return item;
  }

  /** @param {number} idCasa */
  function remover(idCasa) {
    const item = porCasa.get(idCasa);
    if (!item) return;
    item.peao.destruir();
    item.balao?.destruir();
    cena.remove(item.suporteBalao);
    item.placa.remove();
    porCasa.delete(idCasa);
    pedirQuadro();
    aoMudarOcupacao(idCasa);
  }

  /**
   * Troca a casa do rival (a animação fica com quem chama).
   * @param {number} idOrigem
   * @param {number} idDestino
   */
  function trocarCasa(idOrigem, idDestino) {
    const item = porCasa.get(idOrigem);
    if (!item || idOrigem === idDestino) return;
    porCasa.delete(idOrigem);
    item.rival.idCasa = idDestino;
    porCasa.set(idDestino, item);
    aoMudarOcupacao(idOrigem);
    aoMudarOcupacao(idDestino);
  }

  /**
   * Esconde/mostra a peça (cinemáticas) sem mexer na névoa.
   * @param {number} idCasa
   * @param {boolean} visivel
   */
  function definirVisivel(idCasa, visivel) {
    const item = porCasa.get(idCasa);
    if (!item) return;
    item.oculto = !visivel;
    aplicarVisibilidade(item);
    pedirQuadro();
  }

  /** Reavalia a névoa de todos (casa revelada ou rival andou). */
  function sincronizarNevoa() {
    for (const [idCasa, item] of porCasa) {
      const naNevoa = !casaRevelada(idCasa);
      if (naNevoa === item.naNevoa) continue;
      item.naNevoa = naNevoa;
      aplicarVisibilidade(item);
      pedirQuadro();
    }
  }

  /** @param {number} idCasa */
  function atualizarPlaca(idCasa) {
    const item = porCasa.get(idCasa);
    if (item) preencherPlaca(item);
  }

  /**
   * Por quadro: recorte encara a câmera, balão e placa seguem a cabeça.
   * @param {THREE.Camera} camera
   */
  function atualizar(camera) {
    if (!porCasa.size) return;
    const ret = canvas.getBoundingClientRect();
    for (const item of porCasa.values()) {
      if (!item.peao.grupo.visible) continue;
      item.peao.atualizar(camera);
      const p = item.peao.grupo.position;
      _cabeca.set(p.x, p.y + item.peao.obterAlturaCabeca(), p.z);
      if (item.balao) {
        item.balao.posicionar(_cabeca);
        item.balao.atualizar();
      }
      _cabeca.project(camera);
      if (_cabeca.z > 1) {
        item.placa.style.visibility = "hidden";
        continue;
      }
      const x = Math.round(ret.left + ((_cabeca.x + 1) / 2) * ret.width);
      const y = Math.round(ret.top + ((1 - _cabeca.y) / 2) * ret.height) - PLACA_ACIMA_PX;
      if (x === item.placaX && y === item.placaY) continue;
      item.placaX = x;
      item.placaY = y;
      item.placa.style.visibility = "visible";
      item.placa.style.transform = `translate(-50%, -100%) translate(${x}px, ${y}px)`;
    }
  }

  /** @param {number} idCasa */
  function obter(idCasa) {
    return porCasa.get(idCasa) ?? null;
  }

  /** @param {number} idCasa */
  function tem(idCasa) {
    return porCasa.has(idCasa);
  }

  /** @returns {Rival[]} */
  function listar() {
    return [...porCasa.values()].map((item) => item.rival);
  }

  function destruirTudo() {
    for (const id of [...porCasa.keys()]) remover(id);
  }

  /**
   * Esconde todas as placas (encontro aberto: a carta fica na frente).
   * @param {boolean} ocultas
   */
  function definirPlacasOcultas(ocultas) {
    raizUi.classList.toggle("placas-rivais--ocultas", ocultas);
  }

  return Object.freeze({
    criar,
    definirPlacasOcultas,
    remover,
    trocarCasa,
    definirVisivel,
    sincronizarNevoa,
    atualizarPlaca,
    atualizarMissoes,
    atualizar,
    obter,
    tem,
    listar,
    destruirTudo,
  });
}
