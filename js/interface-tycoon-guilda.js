import { resultadoAbortado } from "./fluxo.js";
import { ENERGIA_MAX } from "./tycoon/estado.js";
import {
  LOCAL_DEFAULT,
  LOCAIS_VALE,
  localEstaBloqueado,
  obterLocal,
} from "./tycoon/mapa.js";
import { listarQuestsDisponiveis } from "./tycoon/quests.js";
import {
  etapasParaHud,
  formatarCusto,
  inspecionarTrabalho,
  obterEtapaAtual,
} from "./tycoon/sede.js";

const ARCO_ROTULO = {
  obra: "Vale Cinza · erga a sede ou afunde tentando",
  guilda: "Guild aberta · ouro, missões, olhares",
  mineral: "Boato no vale · mineral sob a cidade",
  "fim-v1": "Cliffhanger · as irmãs já sabem",
};

/**
 * Hub tycoon · mapa + inspetor (estilo Civ).
 */
export class InterfaceTycoonGuilda {
  #overlay;
  #arcoEl;
  #pipsEl;
  #mapaLocaisEl;
  #inspetorTituloEl;
  #inspetorHintEl;
  #etapasEl;
  #acoesEl;
  #vazioEl;
  #feedbackEl;
  #logEl;
  #resEls = new Map();
  #chipEls = new Map();
  #resolvendo = null;
  #montado = false;
  #ultimoRecursos = null;
  #delegationPronta = false;
  #localSelecionado = LOCAL_DEFAULT;
  #mapaPronto = false;

  constructor(overlayEl) {
    this.#overlay = overlayEl;
    this.#arcoEl = overlayEl?.querySelector("[data-tycoon-arco]");
    this.#pipsEl = overlayEl?.querySelector("[data-tycoon-pips]");
    this.#mapaLocaisEl = overlayEl?.querySelector("[data-tycoon-mapa-locais]");
    this.#inspetorTituloEl = overlayEl?.querySelector(
      "[data-tycoon-inspetor-titulo]"
    );
    this.#inspetorHintEl = overlayEl?.querySelector(
      "[data-tycoon-inspetor-hint]"
    );
    this.#etapasEl = overlayEl?.querySelector("[data-tycoon-etapas]");
    this.#acoesEl = overlayEl?.querySelector("[data-tycoon-inspetor-acoes]");
    this.#vazioEl = overlayEl?.querySelector("[data-tycoon-inspetor-vazio]");
    this.#feedbackEl = overlayEl?.querySelector("[data-tycoon-feedback]");
    this.#logEl = overlayEl?.querySelector("[data-tycoon-log]");
    overlayEl?.querySelectorAll("[data-tycoon-res]").forEach((el) => {
      this.#resEls.set(el.getAttribute("data-tycoon-res"), el);
    });
    overlayEl?.querySelectorAll("[data-tycoon-chip]").forEach((el) => {
      this.#chipEls.set(el.getAttribute("data-tycoon-chip"), el);
    });
    this.#ligarDelegation();
  }

  get estaAtiva() {
    return Boolean(this.#resolvendo) || this.#montado;
  }

  serializar() {
    if (!this.#resolvendo && !this.#montado) return null;
    return { tipo: "tycoon-guilda" };
  }

  abortar() {
    if (this.#resolvendo) {
      const resolver = this.#resolvendo;
      this.#resolvendo = null;
      resolver(resultadoAbortado());
    }
    this.#localSelecionado = LOCAL_DEFAULT;
    this.#esconder();
  }

  /**
   * @param {object} estado
   * @param {{ feedback?: string }} [opts]
   */
  async pedirAcao(estado, opts = {}) {
    if (!this.#overlay) return resultadoAbortado();
    if (this.#resolvendo) {
      const ant = this.#resolvendo;
      this.#resolvendo = null;
      ant(resultadoAbortado());
    }

    this.#mostrar();
    this.#garantirMapa();
    this.#render(estado, {
      feedback: opts.feedback || "",
    });

    return new Promise((resolver) => {
      this.#resolvendo = resolver;
    });
  }

  #ligarDelegation() {
    if (!this.#overlay || this.#delegationPronta) return;
    this.#overlay.addEventListener("click", (ev) => {
      const localBtn = ev.target?.closest?.("[data-tycoon-local]");
      if (localBtn) {
        if (localBtn.disabled) return;
        const id = localBtn.getAttribute("data-tycoon-local");
        if (!id || id === this.#localSelecionado) return;
        this.#localSelecionado = id;
        this.#atualizarSelecaoMapa();
        // Re-render inspetor com último estado via dataset no overlay
        const estado = this.#overlay.__tycoonEstado;
        if (estado) this.#renderInspetor(estado);
        return;
      }

      const btn = ev.target?.closest?.("[data-tycoon-acao]");
      if (!btn || btn.disabled || !this.#resolvendo) return;
      const acaoId = btn.getAttribute("data-tycoon-acao");
      if (!acaoId) return;
      const questId = btn.getAttribute("data-tycoon-quest") || null;
      const payload = { acaoId };
      if (questId) payload.questId = questId;
      this.#resolver(payload);
    });
    this.#delegationPronta = true;
  }

  #mostrar() {
    this.#montado = true;
    this.#overlay.hidden = false;
    this.#overlay.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
      this.#overlay.classList.add("esta-visivel");
    });
  }

  #esconder() {
    this.#montado = false;
    this.#overlay?.classList.remove("esta-visivel");
    this.#overlay?.setAttribute("aria-hidden", "true");
    if (this.#overlay) {
      this.#overlay.hidden = true;
      this.#overlay.__tycoonEstado = null;
    }
  }

  #resolver(resultado) {
    if (!this.#resolvendo) return;
    const resolver = this.#resolvendo;
    this.#resolvendo = null;
    resolver(resultado);
  }

  #garantirMapa() {
    if (!this.#mapaLocaisEl || this.#mapaPronto) return;
    this.#mapaLocaisEl.replaceChildren();
    for (const local of LOCAIS_VALE) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tycoon-guilda__local";
      btn.dataset.tycoonLocal = local.id;
      btn.style.left = `${local.pos.x}%`;
      btn.style.top = `${local.pos.y}%`;
      const nome = document.createElement("span");
      nome.className = "tycoon-guilda__local-nome";
      nome.textContent = local.nome;
      const badge = document.createElement("span");
      badge.className = "tycoon-guilda__local-badge";
      badge.dataset.tycoonBadge = local.id;
      badge.hidden = true;
      btn.append(nome, badge);
      this.#mapaLocaisEl.appendChild(btn);
    }
    this.#mapaPronto = true;
  }

  #atualizarSelecaoMapa() {
    if (!this.#mapaLocaisEl) return;
    this.#mapaLocaisEl
      .querySelectorAll("[data-tycoon-local]")
      .forEach((btn) => {
        btn.classList.toggle(
          "esta-selecionado",
          btn.getAttribute("data-tycoon-local") === this.#localSelecionado
        );
      });
  }

  #render(estado, { feedback = "" } = {}) {
    this.#overlay.__tycoonEstado = estado;
    this.#renderRecursos(estado);
    this.#renderMapaBadges(estado);
    this.#atualizarSelecaoMapa();
    this.#renderInspetor(estado);
    this.#renderLog(estado);
    this.#renderFeedback(feedback);
    if (this.#arcoEl) {
      this.#arcoEl.textContent =
        ARCO_ROTULO[estado.arco] || ARCO_ROTULO.obra;
    }
  }

  #setRes(chave, valorTexto, flashKey) {
    const el = this.#resEls.get(chave);
    if (!el) return;
    const prev = el.textContent;
    el.textContent = String(valorTexto);
    if (flashKey && prev !== String(valorTexto) && this.#ultimoRecursos) {
      const chip = this.#chipEls.get(flashKey);
      if (chip) {
        chip.classList.remove("esta-flash");
        void chip.offsetWidth;
        chip.classList.add("esta-flash");
      }
    }
  }

  #renderRecursos(estado) {
    this.#setRes("dia", estado.dia, "dia");
    this.#setRes("madeira", estado.madeira, "madeira");
    this.#setRes("pedra", estado.pedra, "pedra");
    this.#setRes("ferro", estado.ferro, "ferro");
    this.#setRes("ouro", estado.ouro, "ouro");
    this.#setRes("notoriedade", estado.notoriedade, "fama");
    this.#setRes(
      "sede-resumo",
      `${estado.sede || 0}% · Nv${estado.sedeNivel || 0}`,
      "sede"
    );

    if (this.#pipsEl) {
      if (this.#pipsEl.childElementCount !== ENERGIA_MAX) {
        this.#pipsEl.replaceChildren();
        for (let i = 0; i < ENERGIA_MAX; i += 1) {
          const pip = document.createElement("span");
          pip.className = "tycoon-guilda__pip";
          this.#pipsEl.appendChild(pip);
        }
      }
      this.#pipsEl.querySelectorAll(".tycoon-guilda__pip").forEach((pip, i) => {
        pip.classList.toggle("esta-cheia", i < estado.energia);
      });
    }

    this.#ultimoRecursos = {
      madeira: estado.madeira,
      pedra: estado.pedra,
      ferro: estado.ferro,
      ouro: estado.ouro,
      energia: estado.energia,
    };
  }

  #renderMapaBadges(estado) {
    if (!this.#mapaLocaisEl) return;
    const quests = listarQuestsDisponiveis(estado);

    for (const local of LOCAIS_VALE) {
      const btn = this.#mapaLocaisEl.querySelector(
        `[data-tycoon-local="${local.id}"]`
      );
      if (!btn) continue;
      const bloqueado = localEstaBloqueado(local, estado);
      btn.disabled = bloqueado;
      btn.classList.toggle("esta-bloqueado", bloqueado);
      btn.title = bloqueado
        ? "Conclua o Balcão da sede para abrir a guilda."
        : local.hint;

      const badge = btn.querySelector("[data-tycoon-badge]");
      if (!badge) continue;
      badge.classList.remove("esta-alerta");
      if (local.id === "lote") {
        badge.hidden = false;
        badge.textContent = `${estado.sede || 0}%`;
      } else if (local.id === "guilda" && estado.flags.sedeAberta && quests.length) {
        badge.hidden = false;
        badge.classList.add("esta-alerta");
        badge.textContent = `${quests.length}!`;
      } else if (local.id === "montanha") {
        badge.hidden = false;
        badge.textContent = "risco";
      } else {
        badge.hidden = true;
      }
    }
  }

  #renderInspetor(estado) {
    const local = obterLocal(this.#localSelecionado) || obterLocal(LOCAL_DEFAULT);
    if (!local) return;

    if (this.#inspetorTituloEl) this.#inspetorTituloEl.textContent = local.nome;
    if (this.#inspetorHintEl) this.#inspetorHintEl.textContent = local.hint;

    const bloqueado = localEstaBloqueado(local, estado);
    if (this.#etapasEl) this.#etapasEl.hidden = true;
    if (this.#acoesEl) this.#acoesEl.replaceChildren();
    if (this.#vazioEl) {
      this.#vazioEl.hidden = true;
      this.#vazioEl.textContent = "";
    }

    if (bloqueado) {
      if (this.#vazioEl) {
        this.#vazioEl.hidden = false;
        this.#vazioEl.textContent =
          "A guilda só abre depois do Balcão e quadro (etapa 3 da sede).";
      }
      return;
    }

    if (local.tipoPainel === "lote") {
      if (this.#etapasEl) this.#etapasEl.hidden = false;
      this.#renderSede(estado);
      this.#renderAcoesLote(estado);
      return;
    }
    if (local.tipoPainel === "campo-floresta") {
      this.#renderAcoesFloresta(estado);
      return;
    }
    if (local.tipoPainel === "campo-montanha") {
      this.#renderAcoesMontanha(estado);
      return;
    }
    if (local.tipoPainel === "mercado") {
      this.#renderAcoesMercado(estado);
      return;
    }
    if (local.tipoPainel === "guilda") {
      this.#renderQuests(estado);
    }
  }

  #renderSede(estado) {
    if (!this.#etapasEl) return;
    const etapas = etapasParaHud(estado);
    const existentes = new Map(
      [...this.#etapasEl.querySelectorAll("[data-etapa]")].map((n) => [
        n.getAttribute("data-etapa"),
        n,
      ])
    );

    for (const etapa of etapas) {
      let node = existentes.get(etapa.id);
      if (!node) {
        node = this.#criarNoEtapa(etapa.id);
        this.#etapasEl.appendChild(node);
      }
      existentes.delete(etapa.id);
      this.#atualizarNoEtapa(node, etapa);
    }
    for (const sobra of existentes.values()) sobra.remove();
  }

  #criarNoEtapa(id) {
    const article = document.createElement("article");
    article.className = "tycoon-guilda__etapa";
    article.dataset.etapa = id;
    article.innerHTML = `
      <div class="tycoon-guilda__etapa-topo">
        <h4 class="tycoon-guilda__etapa-nome" data-etapa-nome></h4>
        <p class="tycoon-guilda__etapa-status" data-etapa-status></p>
      </div>
      <p class="tycoon-guilda__etapa-desc" data-etapa-desc></p>
      <div class="tycoon-guilda__barra" data-etapa-barra>
        <div class="tycoon-guilda__barra-fill" data-etapa-fill></div>
        <span class="tycoon-guilda__etapa-pct" data-etapa-pct></span>
      </div>
      <div class="tycoon-guilda__etapa-custos" data-etapa-custos></div>
    `;
    return article;
  }

  #atualizarNoEtapa(node, etapa) {
    node.dataset.status = etapa.status;
    node.querySelector("[data-etapa-nome]").textContent = etapa.nome;
    const statusEl = node.querySelector("[data-etapa-status]");
    statusEl.textContent =
      etapa.status === "atual"
        ? "Em obra"
        : etapa.status === "concluida"
          ? "Concluída"
          : "Bloqueada";
    node.querySelector("[data-etapa-desc]").textContent = etapa.descricao;
    node.querySelector("[data-etapa-fill]").style.width = `${etapa.pct}%`;
    node.querySelector("[data-etapa-pct]").textContent = `${etapa.pct}%`;

    const custos = node.querySelector("[data-etapa-custos]");
    custos.replaceChildren();
    if (etapa.status === "bloqueada") {
      const p = document.createElement("p");
      p.className = "tycoon-guilda__custo-linha";
      p.innerHTML = `<span>Custo:</span> ${etapa.custoManualTexto} · −${etapa.energiaManual} energia · +${etapa.ganhoManualPct}%`;
      custos.appendChild(p);
      return;
    }
    if (etapa.status === "concluida") {
      const p = document.createElement("p");
      p.className = "tycoon-guilda__custo-linha";
      p.textContent = "Etapa finalizada.";
      custos.appendChild(p);
      return;
    }

    const manual = document.createElement("p");
    manual.className = "tycoon-guilda__custo-linha";
    if (etapa.faltasManual?.length) manual.classList.add("esta-falta");
    const prevM =
      etapa.previewManual != null ? ` → ${etapa.previewManual}%` : "";
    manual.innerHTML = `<span>Você:</span> ${etapa.custoManualTexto} · −${etapa.energiaManual} energia · +${etapa.ganhoManualPct}%${prevM}`;
    if (etapa.faltasManual?.length) {
      manual.innerHTML += ` · faltam ${etapa.faltasManual.join(", ")}`;
    }
    custos.appendChild(manual);

    const cons = document.createElement("p");
    cons.className = "tycoon-guilda__custo-linha";
    if (etapa.faltasConstrutores?.length) cons.classList.add("esta-falta");
    const prevC =
      etapa.previewConstrutores != null
        ? ` → ${etapa.previewConstrutores}%`
        : "";
    cons.innerHTML = `<span>Construtores:</span> ${etapa.custoConstrutoresTexto} · +${etapa.ganhoConstrutoresPct}%${prevC}`;
    if (etapa.faltasConstrutores?.length) {
      cons.innerHTML += ` · faltam ${etapa.faltasConstrutores.join(", ")}`;
    }
    custos.appendChild(cons);
  }

  #card(acaoId, titulo, meta, { disabled = false, falta = false, questId = null } = {}) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tycoon-guilda__card";
    btn.dataset.tycoonAcao = acaoId;
    if (questId) btn.dataset.tycoonQuest = questId;
    btn.disabled = Boolean(disabled);
    const t = document.createElement("span");
    t.className = "tycoon-guilda__card-titulo";
    t.textContent = titulo;
    const m = document.createElement("span");
    m.className = "tycoon-guilda__card-meta";
    if (falta) m.classList.add("esta-falta");
    m.textContent = meta;
    btn.append(t, m);
    return btn;
  }

  #renderAcoesLote(estado) {
    if (!this.#acoesEl) return;
    const manual = inspecionarTrabalho(estado, "manual");
    const construtores = inspecionarTrabalho(estado, "construtores");
    const etapa = obterEtapaAtual(estado);
    const metaObra = etapa
      ? `${formatarCusto(etapa.custoManual)} · −${etapa.energiaManual} · +${etapa.ganhoManualPct}%`
      : "Sede concluída";
    const metaCons = etapa
      ? `${formatarCusto(etapa.custoConstrutores)} · +${etapa.ganhoConstrutoresPct}%`
      : "Sede concluída";
    this.#acoesEl.replaceChildren(
      this.#card("obra", "Trabalhar na obra", metaObra, {
        disabled: !manual.ok,
        falta: !manual.ok && Boolean(etapa),
      }),
      this.#card("construtores", "Pagar construtores", metaCons, {
        disabled: !construtores.ok,
        falta: !construtores.ok && Boolean(etapa),
      })
    );
  }

  #renderAcoesFloresta(estado) {
    if (!this.#acoesEl) return;
    this.#acoesEl.replaceChildren(
      this.#card("floresta", "Cortar madeira", "−1 energia · +2–4 madeira", {
        disabled: (estado.energia || 0) < 1,
      })
    );
  }

  #renderAcoesMontanha(estado) {
    if (!this.#acoesEl) return;
    this.#acoesEl.replaceChildren(
      this.#card(
        "montanha",
        "Explorar pedreira",
        "−2 energia · +1–3 pedra · ferro · risco de lobo",
        { disabled: (estado.energia || 0) < 2 }
      )
    );
  }

  #renderAcoesMercado(estado) {
    if (!this.#acoesEl) return;
    this.#acoesEl.replaceChildren(
      this.#card("mercado-comprar-madeira", "Comprar madeira", "8 ouro → 3 madeira", {
        disabled: estado.ouro < 8,
        falta: estado.ouro < 8,
      }),
      this.#card("mercado-comprar-pedra", "Comprar pedra", "10 ouro → 2 pedra", {
        disabled: estado.ouro < 10,
        falta: estado.ouro < 10,
      }),
      this.#card("mercado-comprar-ferro", "Comprar ferro", "14 ouro → 1 ferro", {
        disabled: estado.ouro < 14,
        falta: estado.ouro < 14,
      }),
      this.#card("mercado-vender-madeira", "Vender madeira", "3 madeira → 4 ouro", {
        disabled: estado.madeira < 3,
        falta: estado.madeira < 3,
      }),
      this.#card("mercado-vender-pedra", "Vender pedra", "2 pedra → 5 ouro", {
        disabled: estado.pedra < 2,
        falta: estado.pedra < 2,
      }),
      this.#card("mercado-vender-ferro", "Vender ferro", "1 ferro → 7 ouro", {
        disabled: estado.ferro < 1,
        falta: estado.ferro < 1,
      })
    );
  }

  #renderQuests(estado) {
    if (!this.#acoesEl) return;
    const quests = listarQuestsDisponiveis(estado);
    if (!quests.length) {
      this.#acoesEl.replaceChildren();
      if (this.#vazioEl) {
        this.#vazioEl.hidden = false;
        this.#vazioEl.textContent = "Nenhuma quest pendente.";
      }
      return;
    }
    this.#acoesEl.replaceChildren(
      ...quests.map((q) =>
        this.#card(
          "quest",
          q.titulo,
          `−${q.custoEnergia} energia · +${q.ouro} ouro · +${q.notoriedade} fama`,
          {
            disabled: estado.energia < q.custoEnergia,
            questId: q.id,
          }
        )
      )
    );
  }

  #renderLog(estado) {
    if (!this.#logEl) return;
    const linhas = (estado.log || []).slice(-3);
    this.#logEl.replaceChildren(
      ...linhas.map((t) => {
        const p = document.createElement("p");
        p.textContent = t;
        return p;
      })
    );
  }

  #renderFeedback(texto) {
    if (!this.#feedbackEl) return;
    const next = texto || "Escolha um local no mapa, depois uma ação.";
    if (this.#feedbackEl.textContent !== next) {
      this.#feedbackEl.textContent = next;
      this.#feedbackEl.classList.remove("esta-pulse");
      void this.#feedbackEl.offsetWidth;
      this.#feedbackEl.classList.add("esta-pulse");
    }
  }
}
