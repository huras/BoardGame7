import { ATRIBUTOS_CRESCIMENTO } from "../motor/crescimento.js";
import { obterRetratoUnidade } from "../dados/dialogos-intro.js";

const ROTULO_ATR = Object.freeze({
  hpMax: "HP",
  atk: "ATK",
  def: "DEF",
  spd: "SPD",
});

const BARRA_REF = Object.freeze({
  hpMax: 40,
  atk: 20,
  def: 16,
  spd: 16,
});

/**
 * Overlay unificado de level-up (retrato + fala + LV + ficha).
 * @param {HTMLElement} arenaEl
 */
export function criarNivelUp(arenaEl) {
  const raiz = document.createElement("div");
  raiz.className = "bt-nivel-up";
  raiz.hidden = true;
  raiz.setAttribute("aria-hidden", "true");
  raiz.innerHTML = `
    <div class="bt-nivel-up-fundo"></div>
    <div class="bt-nivel-up-painel" role="dialog" aria-modal="true" aria-label="Subiu de nível">
      <div class="bt-nivel-up-esquerda">
        <img class="bt-nivel-up-retrato" data-nu-retrato alt="" draggable="false" />
        <div class="bt-nivel-up-dialogo">
          <p class="bt-nivel-up-falante" data-nu-falante></p>
          <p class="bt-nivel-up-texto" data-nu-texto></p>
        </div>
      </div>
      <div class="bt-nivel-up-direita">
        <div class="bt-nivel-up-badge" data-nu-badge>LV 1</div>
        <p class="bt-nivel-up-classe" data-nu-classe></p>
        <ul class="bt-nivel-up-stats" data-nu-stats></ul>
        <p class="bt-nivel-up-dica">Clique ou Enter</p>
      </div>
    </div>
  `;
  arenaEl.appendChild(raiz);

  const el = {
    retrato: raiz.querySelector("[data-nu-retrato]"),
    falante: raiz.querySelector("[data-nu-falante]"),
    texto: raiz.querySelector("[data-nu-texto]"),
    badge: raiz.querySelector("[data-nu-badge]"),
    classe: raiz.querySelector("[data-nu-classe]"),
    stats: raiz.querySelector("[data-nu-stats]"),
  };

  /** @type {null | { resolver: () => void, animacaoPronta: boolean, pularAnimacao: boolean }} */
  let sessao = null;
  let geracao = 0;

  function limparSessao() {
    window.removeEventListener("keydown", noKey);
    raiz.removeEventListener("click", avancarOuFechar);
  }

  function fechar() {
    geracao += 1;
    limparSessao();
    raiz.hidden = true;
    raiz.setAttribute("aria-hidden", "true");
    raiz.classList.remove("esta-visivel", "esta-pronto");
    if (sessao) {
      const r = sessao.resolver;
      sessao = null;
      r();
    }
  }

  function noKey(e) {
    if (!sessao) return;
    if (e.key === "Enter" || e.key === " " || e.key === "Escape") {
      e.preventDefault();
      avancarOuFechar();
    }
  }

  function revelarTudoImediato() {
    el.badge?.classList.add("esta-visivel");
    for (const li of el.stats?.querySelectorAll(".bt-nivel-up-stat") || []) {
      li.classList.add("esta-visivel");
      const pill = li.querySelector(".bt-nivel-up-pill:not(.bt-nivel-up-pill-vazia)");
      if (pill) pill.classList.add("esta-visivel");
    }
  }

  function avancarOuFechar() {
    if (!sessao) return;
    if (!sessao.animacaoPronta) {
      sessao.pularAnimacao = true;
      revelarTudoImediato();
      sessao.animacaoPronta = true;
      raiz.classList.add("esta-pronto");
      return;
    }
    fechar();
  }

  /**
   * @param {number} ms
   * @param {{ geracao: number, pular: () => boolean, cancelado?: () => boolean }} ctx
   */
  function esperar(ms, ctx) {
    return new Promise((resolver) => {
      const t0 = performance.now();
      const tick = (agora) => {
        if (ctx.geracao !== geracao || ctx.pular() || ctx.cancelado?.()) {
          resolver();
          return;
        }
        if (agora - t0 >= ms) {
          resolver();
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  /**
   * @param {{
   *   unidade: object,
   *   evento: object,
   *   cancelado?: () => boolean,
   * }} opcoes
   */
  async function apresentar(opcoes) {
    const { unidade, evento, cancelado } = opcoes;
    if (!unidade || !evento) return;
    if (cancelado?.()) return;

    if (sessao) fechar();
    const minhaGeracao = ++geracao;

    const ganhos = evento.ganhos || {};
    const fala = evento.falaNivel || {
      texto: "…",
      retrato: obterRetratoUnidade(unidade),
    };
    const retratoSrc =
      fala.retrato || obterRetratoUnidade(unidade) || unidade.sprite || "";

    el.retrato.src = retratoSrc;
    el.retrato.hidden = !retratoSrc;
    el.falante.textContent = unidade.nome || "Unidade";
    el.texto.textContent = fala.texto || "…";
    el.badge.textContent = `LV ${evento.nivelDepois}`;
    el.badge.classList.remove("esta-visivel");
    el.classe.textContent = `${unidade.classe || ""} · Nv. ${evento.nivelDepois}`;

    const valores = {
      hpMax: unidade.hpMax ?? 0,
      atk: unidade.atk ?? 0,
      def: unidade.def ?? 0,
      spd: unidade.spd ?? 0,
    };

    el.stats.innerHTML = "";
    for (const atr of ATRIBUTOS_CRESCIMENTO) {
      const ganho = ganhos[atr] | 0;
      const valor = valores[atr] | 0;
      const ref = BARRA_REF[atr] || 20;
      const pct = Math.min(100, Math.round((valor / ref) * 100));
      const li = document.createElement("li");
      li.className = "bt-nivel-up-stat";
      li.dataset.atr = atr;
      li.innerHTML = `
        <span class="bt-nivel-up-stat-nome">${ROTULO_ATR[atr] || atr}</span>
        <span class="bt-nivel-up-stat-valor">${valor}</span>
        <span class="bt-nivel-up-barra"><span style="width:${pct}%"></span></span>
        ${
          ganho > 0
            ? `<span class="bt-nivel-up-pill">+${ganho}</span>`
            : `<span class="bt-nivel-up-pill bt-nivel-up-pill-vazia"></span>`
        }
      `;
      el.stats.appendChild(li);
    }

    raiz.hidden = false;
    raiz.setAttribute("aria-hidden", "false");
    void raiz.offsetWidth;
    raiz.classList.add("esta-visivel");
    raiz.classList.remove("esta-pronto");

    await new Promise((resolver) => {
      sessao = {
        resolver,
        animacaoPronta: false,
        pularAnimacao: false,
      };
      window.addEventListener("keydown", noKey);
      raiz.addEventListener("click", avancarOuFechar);

      void (async () => {
        const ctx = {
          geracao: minhaGeracao,
          pular: () => Boolean(sessao?.pularAnimacao),
          cancelado,
        };
        await esperar(180, ctx);
        if (ctx.geracao !== geracao || cancelado?.()) {
          if (ctx.geracao === geracao) fechar();
          return;
        }
        el.badge.classList.add("esta-visivel");
        await esperar(280, ctx);

        for (const li of el.stats.querySelectorAll(".bt-nivel-up-stat")) {
          if (ctx.geracao !== geracao || cancelado?.()) break;
          li.classList.add("esta-visivel");
          const atr = li.dataset.atr;
          const ganho = ganhos[atr] | 0;
          await esperar(90, ctx);
          if (ganho > 0) {
            li.querySelector(".bt-nivel-up-pill")?.classList.add("esta-visivel");
            await esperar(160, ctx);
          } else {
            await esperar(50, ctx);
          }
        }

        if (ctx.geracao === geracao && sessao) {
          sessao.animacaoPronta = true;
          raiz.classList.add("esta-pronto");
        }
        if (cancelado?.() && ctx.geracao === geracao) fechar();
      })();
    });
  }

  function destruir() {
    fechar();
    raiz.remove();
  }

  return { apresentar, destruir, fechar };
}
