/**
 * Dica flutuante do tile: tipo, regra e quem está nele (rival e/ou carta).
 * Ancorada no centro do tile projetado na tela e presa à viewport.
 */

import * as THREE from "three";
import { tipoDaCasa } from "../dados/tipos-tile.js";
import { formatarComida } from "../dados/sobrevivencia.js";
import { preencherComIconeComida } from "./icone-comida.js";

/** Folga da dica até as bordas da viewport (px). */
const MARGEM_TELA = 8;
/** Distância da dica acima do ponto do tile (px). */
const AFASTAMENTO_Y = 18;

const _ponto = new THREE.Vector3();

/**
 * @typedef {{
 *   rival?: { nome: string, nivel: number, hp: number, hpMax: number, str: number, desmaiado?: boolean } | null,
 *   carta?: { nome?: string, str?: number | null, comida?: number, tipo?: string } | null,
 * }} OcupantesTile
 */

/**
 * @param {{
 *   raiz: HTMLElement,
 *   canvas: HTMLCanvasElement,
 *   camera: THREE.Camera,
 *   obterCasa: (idCasa: number) => object | undefined,
 *   ocupantes: (idCasa: number) => OcupantesTile,
 * }} opcoes
 */
export function criarDicaTile({ raiz, canvas, camera, obterCasa, ocupantes }) {
  const el = document.createElement("aside");
  el.className = "dica-tile";
  el.setAttribute("role", "tooltip");
  el.hidden = true;

  const elTipo = document.createElement("p");
  elTipo.className = "dica-tile__tipo";
  const elDescricao = document.createElement("p");
  elDescricao.className = "dica-tile__descricao";
  const elOcupantes = document.createElement("ul");
  elOcupantes.className = "dica-tile__ocupantes";
  el.append(elTipo, elDescricao, elOcupantes);
  raiz.appendChild(el);

  /** @type {number | null} */
  let idAtual = null;
  let ultimoX = NaN;
  let ultimoY = NaN;

  /**
   * @param {string} classe
   * @param {string} texto
   */
  function criarLinha(classe, texto) {
    const li = document.createElement("li");
    li.className = `dica-tile__ocupante ${classe}`;
    preencherComIconeComida(li, texto);
    return li;
  }

  /** @param {OcupantesTile} quem */
  function preencherOcupantes(quem) {
    /** @type {HTMLLIElement[]} */
    const linhas = [];
    const { rival, carta } = quem;
    if (rival) {
      const estado = rival.desmaiado ? " · desmaiado" : "";
      linhas.push(
        criarLinha(
          "dica-tile__ocupante--rival",
          `Rival: ${rival.nome} · Lv.${rival.nivel} · HP ${rival.hp}/${rival.hpMax} · STR ${rival.str}${estado}`,
        ),
      );
    }
    if (carta) {
      const partes = [`Carta: ${carta.nome ?? "?"}`];
      if (carta.tipo !== "objeto" && carta.str != null) partes.push(`STR ${carta.str}`);
      if (carta.comida) partes.push(`+${formatarComida(carta.comida)} comida`);
      linhas.push(criarLinha("dica-tile__ocupante--carta", partes.join(" · ")));
    }
    elOcupantes.replaceChildren(...linhas);
    elOcupantes.hidden = linhas.length === 0;
  }

  /**
   * Mostra a dica do tile (ou esconde se o tile não tem tipo).
   * @param {number | null} idCasa
   */
  function mostrar(idCasa) {
    const casa = idCasa == null ? null : obterCasa(idCasa);
    const tipo = tipoDaCasa(casa);
    if (!casa || !tipo) {
      esconder();
      return;
    }
    idAtual = idCasa;
    elTipo.textContent = tipo.nome;
    elDescricao.textContent = tipo.descricao;
    preencherOcupantes(ocupantes(idCasa));
    el.hidden = false;
    ultimoX = NaN;
    posicionar();
  }

  function esconder() {
    idAtual = null;
    el.hidden = true;
  }

  /** Reposiciona só quando o ponto projetado muda (câmera/pan). */
  function posicionar() {
    if (idAtual == null) return;
    const casa = obterCasa(idAtual);
    if (!casa) return;
    const m = casa.mundo;
    _ponto.set(m.x, casa.plano === "xz" ? 0 : m.y, m.z).project(camera);
    if (_ponto.z > 1) {
      el.style.visibility = "hidden";
      return;
    }
    const ret = canvas.getBoundingClientRect();
    const x = ret.left + ((_ponto.x + 1) / 2) * ret.width;
    const y = ret.top + ((1 - _ponto.y) / 2) * ret.height;
    if (Math.abs(x - ultimoX) < 0.5 && Math.abs(y - ultimoY) < 0.5) return;
    ultimoX = x;
    ultimoY = y;

    const largura = el.offsetWidth;
    const altura = el.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const esquerda = Math.min(Math.max(MARGEM_TELA, x - largura / 2), vw - largura - MARGEM_TELA);
    let topo = y - altura - AFASTAMENTO_Y;
    if (topo < MARGEM_TELA) topo = Math.min(vh - altura - MARGEM_TELA, y + AFASTAMENTO_Y);
    el.style.visibility = "visible";
    el.style.transform = `translate(${Math.round(esquerda)}px, ${Math.round(topo)}px)`;
  }

  /** Refaz o conteúdo (ocupantes mudaram: rival andou, carta saiu). */
  function atualizarConteudo() {
    if (idAtual != null) mostrar(idAtual);
  }

  function destruir() {
    el.remove();
  }

  return Object.freeze({
    mostrar,
    esconder,
    posicionar,
    atualizarConteudo,
    destruir,
    get idAtual() {
      return idAtual;
    },
  });
}
