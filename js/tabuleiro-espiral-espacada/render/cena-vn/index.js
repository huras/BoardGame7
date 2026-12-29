/**
 * Cena de visual novel da conversa (Talk).
 *
 * Ciclo: `abrir(retangulo)` nasce exatamente sobre o canvas (corte casado com o
 * último quadro do mergulho) e expande para a tela cheia → `conversar()` →
 * `recolher(retangulo)` volta ao retângulo do canvas com o fundo no mesmo
 * enquadramento → `destruir()` revela o canvas sem salto.
 */

import { PARAMETROS as P } from "../../dados/parametros.js";
import { criarHistorico } from "./historico.js";
import { criarMaquinaEscrever } from "./maquina-escrever.js";

/** Transições internas (UI, personagem, drift de volta ao neutro). */
const TRANSICAO_UI_MS = 380;
const EASING_PALCO = "cubic-bezier(0.65, 0, 0.35, 1)";
const CLASSE_HUD = "vitrine--cena-vn";

/** @param {number} ms */
function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Pré-decodifica para o primeiro quadro da cena não piscar.
 * @param {string | null | undefined} url
 */
async function decodificar(url) {
  if (!url) return;
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    // Falha de rede: a cena segue sem a imagem.
  }
}

/**
 * @param {DOMRect | { left: number, top: number, width: number, height: number }} r
 */
function quadroDoRetangulo(r) {
  return {
    left: `${r.left}px`,
    top: `${r.top}px`,
    width: `${r.width}px`,
    height: `${r.height}px`,
  };
}

const QUADRO_CHEIO = Object.freeze({ left: "0px", top: "0px", width: "100%", height: "100%" });

/**
 * @param {HTMLElement} raiz
 * @param {{
 *   fundoUrl: string,
 *   fundoQuadrado?: boolean,
 *   personagem: { nome?: string, url?: string | null },
 *   falas: string[],
 *   rodape?: string | null,
 *   reduzirMovimento?: boolean,
 *   elHud?: HTMLElement | null,
 * }} opcoes
 */
export function criarCenaVn(raiz, opcoes) {
  const {
    fundoUrl,
    fundoQuadrado = false,
    personagem,
    falas,
    rodape = null,
    reduzirMovimento = false,
    elHud = null,
  } = opcoes;
  const nome = personagem.nome ?? "";

  const el = document.createElement("div");
  el.className = "cena-vn";
  if (fundoQuadrado) el.classList.add("cena-vn--quadrado");
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-label", `Conversa com ${nome || "personagem"}`);
  el.tabIndex = -1;
  el.style.setProperty("--vn-transicao", `${TRANSICAO_UI_MS}ms`);
  el.innerHTML = `
    <div class="cena-vn__palco" data-vn-palco>
      <div class="cena-vn__fundo" data-vn-fundo></div>
      <div class="cena-vn__fundo-nitido" data-vn-fundo-nitido></div>
      <div class="cena-vn__personagem" data-vn-personagem>
        <img class="cena-vn__personagem-img" alt="" draggable="false" data-vn-personagem-img />
      </div>
      <div class="cena-vn__vinheta" aria-hidden="true"></div>
    </div>
    <p class="cena-vn__rodape" data-vn-rodape hidden></p>
    <div class="cena-vn__interface">
      <div class="cena-vn__caixa" data-vn-caixa>
        <p class="cena-vn__nome" data-vn-nome></p>
        <p class="cena-vn__texto" aria-hidden="true" data-vn-texto></p>
        <p class="visually-hidden" aria-live="polite" data-vn-leitor></p>
        <span class="cena-vn__indicador" aria-hidden="true" data-vn-indicador></span>
      </div>
      <div class="cena-vn__controles">
        <button type="button" class="cena-vn__controle" data-vn-auto aria-pressed="false" aria-keyshortcuts="A">
          Auto
        </button>
        <button type="button" class="cena-vn__controle" data-vn-log aria-keyshortcuts="L">
          Log
        </button>
      </div>
    </div>
  `;

  const elPalco = el.querySelector("[data-vn-palco]");
  const elFundo = el.querySelector("[data-vn-fundo]");
  const elPersonagem = el.querySelector("[data-vn-personagem]");
  const elPersonagemImg = el.querySelector("[data-vn-personagem-img]");
  const elRodape = el.querySelector("[data-vn-rodape]");
  const elCaixa = el.querySelector("[data-vn-caixa]");
  const elNome = el.querySelector("[data-vn-nome]");
  const elIndicador = el.querySelector("[data-vn-indicador]");
  const btnAuto = el.querySelector("[data-vn-auto]");
  const btnLog = el.querySelector("[data-vn-log]");

  el.style.setProperty("--vn-fundo", `url("${fundoUrl}")`);
  elNome.textContent = nome;
  elNome.hidden = !nome;
  if (personagem.url) elPersonagemImg.src = personagem.url;
  else elPersonagem.hidden = true;

  const maquina = criarMaquinaEscrever({
    elVisivel: el.querySelector("[data-vn-texto]"),
    elLeitor: el.querySelector("[data-vn-leitor]"),
    msPorCaractere: P.vnMsPorCaractere,
    instantaneo: reduzirMovimento,
  });
  const historico = criarHistorico(el, { aoFechar: () => el.focus() });

  /** @type {Element | null} */
  let focoAnterior = null;
  /** @type {Animation | null} */
  let deriva = null;
  let auto = false;
  let linhaCompleta = false;
  let idAuto = 0;
  /** @type {(() => void) | null} */
  let liberarAvanco = null;

  function duracao(ms) {
    return reduzirMovimento ? 0 : ms;
  }

  function agendarAuto() {
    clearTimeout(idAuto);
    if (!auto || !linhaCompleta || !liberarAvanco) return;
    const fala = falas[indiceAtual] ?? "";
    idAuto = window.setTimeout(() => liberarAvanco?.(), P.vnAutoMs + fala.length * 18);
  }

  function alternarAuto() {
    auto = !auto;
    btnAuto.setAttribute("aria-pressed", String(auto));
    btnAuto.classList.toggle("cena-vn__controle--ativo", auto);
    agendarAuto();
  }

  function avancar() {
    if (historico.aberto) return;
    if (maquina.escrevendo) {
      maquina.completar();
      return;
    }
    liberarAvanco?.();
  }

  /** @param {KeyboardEvent} ev */
  function aoTecla(ev) {
    if (ev.key === "Escape" && historico.aberto) {
      ev.preventDefault();
      historico.fechar();
      return;
    }
    if (historico.aberto) return;
    if (ev.key === "Enter" || ev.key === " ") {
      if (ev.target instanceof HTMLButtonElement) return;
      ev.preventDefault();
      avancar();
    } else if (ev.key === "a" || ev.key === "A") {
      ev.preventDefault();
      alternarAuto();
    } else if (ev.key === "l" || ev.key === "L") {
      ev.preventDefault();
      historico.abrir();
    }
  }

  /** @param {MouseEvent} ev */
  function aoClicar(ev) {
    const alvo = /** @type {HTMLElement} */ (ev.target);
    if (alvo.closest("button, .cena-vn__historico")) return;
    avancar();
  }

  /** @param {WheelEvent} ev */
  function aoRolar(ev) {
    if (ev.deltaY < 0 && !historico.aberto) historico.abrir();
  }

  btnAuto.addEventListener("click", alternarAuto);
  btnLog.addEventListener("click", () => historico.abrir());

  let indiceAtual = 0;

  /**
   * @param {DOMRect | { left: number, top: number, width: number, height: number }} retangulo
   *   área do canvas no corte (mesmo enquadramento do último quadro 3D)
   */
  async function abrir(retangulo) {
    await Promise.all([decodificar(fundoUrl), decodificar(personagem.url)]);
    focoAnterior = document.activeElement;
    raiz.appendChild(el);
    const expansao = elPalco.animate(
      [quadroDoRetangulo(retangulo), QUADRO_CHEIO],
      { duration: duracao(P.vnExpandirMs), easing: EASING_PALCO, fill: "both" },
    );
    elHud?.classList.add(CLASSE_HUD);
    await expansao.finished;

    el.classList.add("cena-vn--aberta");
    if (!reduzirMovimento) {
      deriva = elFundo.animate(
        [
          { transform: "scale(1)" },
          { transform: "scale(1.045) translate(-0.6%, -0.4%)" },
        ],
        { duration: 24000, direction: "alternate", iterations: Infinity, easing: "ease-in-out" },
      );
    }
    document.addEventListener("keydown", aoTecla);
    el.addEventListener("click", aoClicar);
    el.addEventListener("wheel", aoRolar, { passive: true });
    el.focus({ preventScroll: true });
    await esperar(duracao(TRANSICAO_UI_MS));
  }

  /** @returns {Promise<void>} resolve após o jogador passar a última fala */
  async function conversar() {
    for (let i = 0; i < falas.length; i += 1) {
      indiceAtual = i;
      const ultima = i === falas.length - 1;
      const fala = falas[i] ?? "";
      linhaCompleta = false;
      elCaixa.classList.remove("cena-vn__caixa--pronta", "cena-vn__caixa--fim");
      elRodape.hidden = !ultima || !rodape;
      elRodape.textContent = ultima ? rodape ?? "" : "";
      historico.registrar(nome, fala);

      const avancou = new Promise((resolve) => {
        liberarAvanco = resolve;
      });
      await maquina.escrever(`“${fala}”`);
      linhaCompleta = true;
      elCaixa.classList.add("cena-vn__caixa--pronta");
      if (ultima) elCaixa.classList.add("cena-vn__caixa--fim");
      agendarAuto();
      await avancou;
      clearTimeout(idAuto);
      liberarAvanco = null;
    }
  }

  /**
   * @param {DOMRect | { left: number, top: number, width: number, height: number }} retangulo
   */
  async function recolher(retangulo) {
    document.removeEventListener("keydown", aoTecla);
    el.removeEventListener("click", aoClicar);
    el.removeEventListener("wheel", aoRolar);
    clearTimeout(idAuto);
    historico.fechar();
    el.classList.remove("cena-vn--aberta");
    elRodape.hidden = true;

    if (deriva) {
      const atual = getComputedStyle(elFundo).transform;
      deriva.cancel();
      deriva = null;
      await elFundo.animate(
        [{ transform: atual === "none" ? "scale(1)" : atual }, { transform: "none" }],
        { duration: duracao(TRANSICAO_UI_MS), easing: "ease-out" },
      ).finished;
    } else {
      await esperar(duracao(TRANSICAO_UI_MS));
    }

    elHud?.classList.remove(CLASSE_HUD);
    await elPalco.animate(
      [QUADRO_CHEIO, quadroDoRetangulo(retangulo)],
      { duration: duracao(P.vnExpandirMs * 0.85), easing: EASING_PALCO, fill: "both" },
    ).finished;
  }

  function destruir() {
    maquina.destruir();
    clearTimeout(idAuto);
    document.removeEventListener("keydown", aoTecla);
    elHud?.classList.remove(CLASSE_HUD);
    el.remove();
    if (focoAnterior instanceof HTMLElement) focoAnterior.focus({ preventScroll: true });
  }

  return Object.freeze({ abrir, conversar, recolher, destruir });
}
