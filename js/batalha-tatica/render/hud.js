import { ESTAGIOS } from "../dados/estagios.js";
import { obterRotuloClasse } from "../dados/unidades.js";
import { SLOTS_ITEM_MAX } from "../params.js";
import { xpNecessarioParaSubir } from "../motor/experiencia.js";
import { aguardarMs } from "../utilitarios.js";
import { criarAcoesPosMovimento } from "./acoes-pos-movimento.js";
import { criarBagHud } from "./bag-hud.js";

/**
 * HUD DOM: ficha, ações, mochila, scrubber de timeline.
 */
export function criarHud(raiz, callbacks) {
  const opcoesEstagio = ESTAGIOS.map(
    (e) =>
      `<option value="${e.indice}">${e.indice}. ${e.nome}</option>`,
  ).join("");

  raiz.innerHTML = `
    <header class="bt-topo">
      <button type="button" class="bt-botao-menu" data-menu aria-haspopup="dialog" aria-expanded="false" title="Menu" aria-label="Abrir menu">
        <span class="bt-botao-menu-icone" aria-hidden="true"></span>
        <span class="bt-botao-menu-texto">Menu</span>
      </button>
    </header>
    <div class="bt-menu-modal" data-menu-modal hidden>
      <button type="button" class="bt-menu-modal-fundo" data-menu-fechar aria-label="Fechar menu"></button>
      <div class="bt-menu-painel" role="dialog" aria-modal="true" aria-labelledby="bt-menu-titulo">
        <h2 class="bt-menu-titulo" id="bt-menu-titulo">Menu</h2>
        <div class="bt-menu-meta">
          <h1 class="bt-titulo" data-titulo-fase>Batalha Tática</h1>
          <div class="bt-fase" data-fase>Turno <strong>1</strong> · Fase do jogador</div>
          <label class="bt-seletor-estagio">
            <span class="bt-seletor-estagio-rotulo">Estágio</span>
            <select data-seletor-estagio aria-label="Escolher estágio">
              ${opcoesEstagio}
            </select>
          </label>
          <div class="bt-menu-linha-util">
            <div class="bt-zoom" data-zoom title="Zoom">Zoom <strong>100%</strong></div>
            <button type="button" class="bt-botao-mute" data-mute aria-pressed="false" title="Som" aria-label="Alternar som">
              <span class="bt-mute-icone" data-mute-icone aria-hidden="true">🔊</span>
              <span class="bt-mute-rotulo" data-mute-rotulo>Som</span>
            </button>
          </div>
          <button type="button" class="bt-botao-topo bt-botao-eliminar-inimigos" data-eliminar-inimigos title="Derrota inimigos visíveis (debug)" disabled>
            Derrotar inimigos
          </button>
        </div>
        <div class="bt-menu-acoes">
          <button type="button" class="bt-botao" data-acao="salvar">Salvar</button>
          <button type="button" class="bt-botao" data-acao="carregar">Carregar</button>
          <button type="button" class="bt-botao perigo" data-acao="reiniciar">Reiniciar</button>
          <button type="button" class="bt-botao primario" data-menu-fechar>Continuar</button>
        </div>
      </div>
    </div>
    <div class="bt-arena" data-arena>
      <canvas data-canvas></canvas>
      <div class="bt-arena-info">
        <div class="bt-bussola" data-bussola title="Norte" aria-label="Norte">
          <div class="bt-bussola-rosa" data-bussola-rosa aria-hidden="true">
            <span class="bt-bussola-n" data-bussola-n>N</span>
            <span class="bt-bussola-agulha"></span>
          </div>
        </div>
      </div>
      <div class="bt-ficha" data-ficha hidden aria-live="polite">
        <p class="bt-ficha-vazia">Status</p>
      </div>
      <div class="bt-overlay-rewind" aria-hidden="true"></div>
      <div class="bt-fase-wipe" data-banner-fase aria-hidden="true">
        <div class="bt-fase-wipe-backdrop" aria-hidden="true"></div>
        <div class="bt-fase-wipe-raios" aria-hidden="true"></div>
        <div class="bt-fase-wipe-faixa">
          <p class="bt-fase-wipe-titulo" data-banner-fase-titulo></p>
          <p class="bt-fase-wipe-sub" data-banner-fase-sub></p>
        </div>
        <div class="bt-fase-wipe-corte" aria-hidden="true"></div>
      </div>
      <div class="bt-banner-fim" data-banner></div>
      <div class="bt-tooltip-tile" data-tooltip-tile hidden></div>
    </div>
    <footer class="bt-hud">
      <div class="bt-hud-linha">
        <aside class="bt-selecao" data-selecao hidden aria-live="polite">
          <p class="bt-selecao-vazia">Nenhuma unidade</p>
        </aside>
        <div class="bt-hud-direita">
          <div class="bt-bag-host" data-bag-host></div>
          <div class="bt-acoes">
            <div class="bt-acoes-grupo bt-acoes-combate">
              <button type="button" class="bt-botao" data-acao="capturar" disabled hidden>Capturar</button>
              <button type="button" class="bt-botao" data-acao="falar" disabled hidden>Falar</button>
              <button type="button" class="bt-botao" data-acao="mochila" disabled hidden>Mochila</button>
              <button type="button" class="bt-botao" data-acao="cancelar-mov" disabled hidden>Voltar</button>
              <button type="button" class="bt-botao" data-acao="separar" disabled hidden>Separar</button>
              <button type="button" class="bt-botao" data-acao="trocar-lider" disabled hidden>Trocar líder</button>
              <button type="button" class="bt-botao" data-acao="esperar" disabled>Esperar</button>
              <button type="button" class="bt-botao primario" data-acao="fim-fase" disabled>Fim da fase</button>
            </div>
            <div class="bt-acoes-grupo bt-acoes-meta">
              <button type="button" class="bt-botao" data-acao="presente" disabled hidden>Ao presente</button>
            </div>
          </div>
        </div>
      </div>
      <div class="bt-scrubber" data-scrubber-bloco hidden>
        <span class="bt-scrubber-rotulo">Tempo</span>
        <div class="bt-scrubber-pista" data-pista>
          <div class="bt-scrubber-preenchimento" data-preenchimento></div>
          <div class="bt-scrubber-marcas" data-marcas></div>
          <input class="bt-scrubber-input" data-scrubber type="range" min="0" max="1" value="1" step="1" aria-label="Linha do tempo" />
        </div>
        <span class="bt-scrubber-indice" data-indice>1 / 1</span>
      </div>
    </footer>
  `;

  const fadeTelaEl = document.createElement("div");
  fadeTelaEl.className = "bt-fade-tela";
  fadeTelaEl.setAttribute("aria-hidden", "true");
  raiz.appendChild(fadeTelaEl);

  const el = {
    fase: raiz.querySelector("[data-fase]"),
    zoom: raiz.querySelector("[data-zoom]"),
    btnMute: raiz.querySelector("[data-mute]"),
    muteIcone: raiz.querySelector("[data-mute-icone]"),
    btnEliminarInimigos: raiz.querySelector("[data-eliminar-inimigos]"),
    btnMenu: raiz.querySelector("[data-menu]"),
    menuModal: raiz.querySelector("[data-menu-modal]"),
    seletorEstagio: raiz.querySelector("[data-seletor-estagio]"),
    arena: raiz.querySelector("[data-arena]"),
    canvas: raiz.querySelector("[data-canvas]"),
    banner: raiz.querySelector("[data-banner]"),
    bannerFase: raiz.querySelector("[data-banner-fase]"),
    bannerFaseTitulo: raiz.querySelector("[data-banner-fase-titulo]"),
    bannerFaseSub: raiz.querySelector("[data-banner-fase-sub]"),
    tooltipTile: raiz.querySelector("[data-tooltip-tile]"),
    ficha: raiz.querySelector("[data-ficha]"),
    selecao: raiz.querySelector("[data-selecao]"),
    bussolaRosa: raiz.querySelector("[data-bussola-rosa]"),
    bussolaN: raiz.querySelector("[data-bussola-n]"),
    bagHost: raiz.querySelector("[data-bag-host]"),
    fadeTela: fadeTelaEl,
    btnCapturar: raiz.querySelector('[data-acao="capturar"]'),
    btnFalar: raiz.querySelector('[data-acao="falar"]'),
    btnMochila: raiz.querySelector('[data-acao="mochila"]'),
    btnCancelarMov: raiz.querySelector('[data-acao="cancelar-mov"]'),
    btnSeparar: raiz.querySelector('[data-acao="separar"]'),
    btnTrocarLider: raiz.querySelector('[data-acao="trocar-lider"]'),
    btnEsperar: raiz.querySelector('[data-acao="esperar"]'),
    btnFimFase: raiz.querySelector('[data-acao="fim-fase"]'),
    btnSalvar: raiz.querySelector('[data-acao="salvar"]'),
    btnCarregar: raiz.querySelector('[data-acao="carregar"]'),
    btnPresente: raiz.querySelector('[data-acao="presente"]'),
    btnReiniciar: raiz.querySelector('[data-acao="reiniciar"]'),
    scrubberBloco: raiz.querySelector("[data-scrubber-bloco]"),
    scrubber: raiz.querySelector("[data-scrubber]"),
    preenchimento: raiz.querySelector("[data-preenchimento]"),
    marcas: raiz.querySelector("[data-marcas]"),
    indice: raiz.querySelector("[data-indice]"),
  };

  let timelineVisivel = false;
  let menuAberto = false;

  function fecharMenu() {
    if (!menuAberto) return;
    menuAberto = false;
    el.menuModal.hidden = true;
    el.menuModal.classList.remove("esta-visivel");
    el.btnMenu.setAttribute("aria-expanded", "false");
    raiz.classList.remove("esta-menu-aberto");
  }

  function abrirMenu() {
    if (menuAberto) return;
    menuAberto = true;
    el.menuModal.hidden = false;
    el.btnMenu.setAttribute("aria-expanded", "true");
    raiz.classList.add("esta-menu-aberto");
    requestAnimationFrame(() => el.menuModal.classList.add("esta-visivel"));
  }

  function alternarMenu() {
    if (menuAberto) fecharMenu();
    else abrirMenu();
  }

  const bag = criarBagHud(el.bagHost, {
    aoUsar: (indice) => callbacks.aoUsarItemBag?.(indice),
    aoEquipar: (indice) => callbacks.aoEquiparItemBag?.(indice),
    aoFechar: () => callbacks.aoFecharBag?.(),
  });

  const acoesMapa = criarAcoesPosMovimento(el.arena, {
    aoEsperar: () => callbacks.aoEsperar?.(),
    aoCancelar: () => callbacks.aoCancelarMovimento?.(),
  });

  el.btnCapturar.addEventListener("click", () => callbacks.aoCapturar?.());
  el.btnFalar.addEventListener("click", () => callbacks.aoFalar?.());
  el.btnMochila.addEventListener("click", () => callbacks.aoMochila?.());
  el.btnCancelarMov.addEventListener("click", () =>
    callbacks.aoCancelarMovimento?.(),
  );
  el.btnSeparar.addEventListener("click", () => callbacks.aoSeparar?.());
  el.btnTrocarLider.addEventListener("click", () =>
    callbacks.aoTrocarLider?.(),
  );
  el.btnEsperar.addEventListener("click", () => callbacks.aoEsperar?.());
  el.btnFimFase.addEventListener("click", () => callbacks.aoFimFase?.());
  el.btnSalvar.addEventListener("click", () => {
    fecharMenu();
    callbacks.aoSalvar?.();
  });
  el.btnCarregar.addEventListener("click", () => {
    fecharMenu();
    callbacks.aoCarregar?.();
  });
  el.btnPresente.addEventListener("click", () => {
    callbacks.aoPresente?.();
  });
  el.btnReiniciar.addEventListener("click", () => {
    fecharMenu();
    callbacks.aoReiniciar?.();
  });
  el.seletorEstagio.addEventListener("change", () => {
    const indice = Number(el.seletorEstagio.value);
    callbacks.aoEscolherEstagio?.(indice);
  });

  el.btnMute.addEventListener("click", () => {
    callbacks.aoAlternarMute?.();
  });
  el.btnEliminarInimigos.addEventListener("click", () => {
    callbacks.aoEliminarInimigos?.();
  });
  el.btnMenu.addEventListener("click", () => alternarMenu());
  el.menuModal.querySelectorAll("[data-menu-fechar]").forEach((no) => {
    no.addEventListener("click", () => fecharMenu());
  });
  window.addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape" || !menuAberto) return;
    ev.preventDefault();
    fecharMenu();
  });

  el.scrubber.addEventListener("input", () => {
    if (!timelineVisivel) return;
    const valor = Number(el.scrubber.value);
    callbacks.aoScrub?.(valor);
  });

  /**
   * Dados comuns de status (ficha flutuante / painel de seleção).
   * @param {object} unidade
   */
  function resumoUnidade(unidade) {
    const pct = Math.round((unidade.hp / unidade.hpMax) * 100);
    const nivel = unidade.nivel ?? 1;
    const xp = unidade.xp ?? 0;
    const xpAlvo = xpNecessarioParaSubir(nivel);
    const xpPct = Math.min(100, Math.round((xp / xpAlvo) * 100));
    const lado =
      unidade.equipe === "jogador"
        ? "Aliado"
        : unidade.equipe === "aliado"
          ? "Aliado (NPC)"
          : "Inimigo";
    const armaTxt = unidade.armaEquipada
      ? unidade.armaNome || "Arma"
      : unidade.equipe === "jogador"
        ? "Desarmado"
        : null;
    const tagCriatura = unidade.capturada ? " · Criatura" : "";
    const itens = Array.isArray(unidade.itens) ? unidade.itens : [];
    const nomesItens = itens.map((i) => i.nome || i.tipo).join(" · ");
    const img = unidade.retrato || unidade.sprite || "";
    return {
      pct,
      nivel,
      xp,
      xpAlvo,
      xpPct,
      lado,
      armaTxt,
      tagCriatura,
      itens,
      nomesItens,
      img,
    };
  }

  /** Ficha flutuante: hover / cutscene. */
  function atualizarFicha(unidade) {
    if (!unidade) {
      el.ficha.hidden = true;
      el.ficha.innerHTML = "";
      return;
    }
    el.ficha.hidden = false;
    const r = resumoUnidade(unidade);
    const blocoXp =
      unidade.equipe === "jogador"
        ? `<p class="bt-ficha-meta">Nv. ${r.nivel} · XP ${r.xp}/${r.xpAlvo}${r.armaTxt ? ` · ${r.armaTxt}` : ""}</p>
      <div class="bt-ficha-xp" aria-hidden="true"><span style="width:${r.xpPct}%"></span></div>`
        : `<p class="bt-ficha-meta">Nv. ${r.nivel}</p>`;
    el.ficha.innerHTML = `
      <p class="bt-ficha-nome">${unidade.nome}</p>
      <p class="bt-ficha-meta">${obterRotuloClasse(unidade)} · ${r.lado}${r.tagCriatura}</p>
      <p class="bt-ficha-meta">HP ${unidade.hp}/${unidade.hpMax} · MOV ${unidade.mov} · ATK ${unidade.atk} · DEF ${unidade.def}</p>
      <div class="bt-ficha-hp" aria-hidden="true"><span style="width:${r.pct}%"></span></div>
      ${blocoXp}
    `;
  }

  /** Painel AoE: unidade selecionada no rodapé. */
  function atualizarSelecao(unidade) {
    if (!el.selecao) return;
    if (!unidade) {
      el.selecao.hidden = true;
      el.selecao.innerHTML = "";
      return;
    }
    el.selecao.hidden = false;
    const r = resumoUnidade(unidade);
    const retrato = r.img
      ? `<img class="bt-selecao-retrato" src="${r.img}" alt="" width="64" height="64" loading="lazy" decoding="async" />`
      : `<div class="bt-selecao-retrato bt-selecao-retrato-vazio" aria-hidden="true"></div>`;
    const blocoItens =
      unidade.equipe === "jogador"
        ? `<p class="bt-selecao-meta">Itens ${r.itens.length}/${SLOTS_ITEM_MAX}${
            r.nomesItens ? ` · ${r.nomesItens}` : " · vazio"
          }</p>`
        : "";
    const blocoXp =
      unidade.equipe === "jogador"
        ? `<p class="bt-selecao-meta">Nv. ${r.nivel} · XP ${r.xp}/${r.xpAlvo}${r.armaTxt ? ` · ${r.armaTxt}` : ""}</p>
      <div class="bt-selecao-barra bt-selecao-xp" aria-hidden="true"><span style="width:${r.xpPct}%"></span></div>`
        : `<p class="bt-selecao-meta">Nv. ${r.nivel}</p>`;
    el.selecao.innerHTML = `
      ${retrato}
      <div class="bt-selecao-corpo">
        <p class="bt-selecao-nome">${unidade.nome}</p>
        <p class="bt-selecao-meta">${obterRotuloClasse(unidade)} · ${r.lado}${r.tagCriatura}</p>
        <p class="bt-selecao-meta">HP ${unidade.hp}/${unidade.hpMax} · MOV ${unidade.mov} · ATK ${unidade.atk} · DEF ${unidade.def}</p>
        <div class="bt-selecao-barra bt-selecao-hp" aria-hidden="true"><span style="width:${r.pct}%"></span></div>
        ${blocoXp}
        ${blocoItens}
      </div>
    `;
  }

  function atualizarTitulo(estagio) {
    if (!estagio) return;
    const titulo = raiz.querySelector("[data-titulo-fase]");
    if (titulo) {
      titulo.textContent = `Estágio ${estagio.indice} · ${estagio.nome}`;
    }
    if (el.seletorEstagio && String(el.seletorEstagio.value) !== String(estagio.indice)) {
      el.seletorEstagio.value = String(estagio.indice);
    }
  }

  /**
   * @param {string} nomeArea
   */
  function atualizarTituloExploracao(nomeArea) {
    const titulo = raiz.querySelector("[data-titulo-fase]");
    if (titulo) {
      titulo.textContent = `Exploração · ${nomeArea || "Área"}`;
    }
  }

  function definirSeletorEstagioHabilitado(ativo) {
    el.seletorEstagio.disabled = !ativo;
  }

  function atualizarFase(estado) {
    const nomeFase =
      estado.fase === "jogador"
        ? "Fase do jogador"
        : estado.fase === "aliado"
          ? "Fase aliada"
          : "Fase inimiga";
    el.fase.innerHTML = `Turno <strong>${estado.turno}</strong> · ${nomeFase}`;
  }

  function atualizarFaseExploracao() {
    el.fase.innerHTML = `Exploração · <strong>clique para andar / falar / investigar</strong>`;
  }

  /**
   * @param {number} zoom fator (1 = 100%)
   */
  function atualizarZoom(zoom) {
    const pct = Math.round((Number(zoom) || 1) * 100);
    el.zoom.innerHTML = `Zoom <strong>${pct}%</strong>`;
  }

  /** Último yaw aplicado na bússola (graus) — evita style thrash. */
  let bussolaYawDeg = NaN;

  /**
   * Gira a rosa dos ventos com o yaw da câmera (N = norte do mapa / −Z).
   * @param {number} [yawRad]
   */
  function atualizarBussola(yawRad) {
    if (!el.bussolaRosa) return;
    const deg = Number.isFinite(yawRad) ? (yawRad * 180) / Math.PI : 45;
    if (Number.isFinite(bussolaYawDeg) && Math.abs(deg - bussolaYawDeg) < 0.08) {
      return;
    }
    bussolaYawDeg = deg;
    el.bussolaRosa.style.transform = `rotate(${deg}deg)`;
    if (el.bussolaN) {
      el.bussolaN.style.transform = `translate(-50%, -10%) rotate(${-deg}deg)`;
    }
  }

  /**
   * @param {boolean} mudo
   */
  function atualizarMute(mudo) {
    const silenciado = Boolean(mudo);
    el.btnMute.classList.toggle("esta-mudo", silenciado);
    el.btnMute.setAttribute("aria-pressed", silenciado ? "true" : "false");
    el.btnMute.title = silenciado ? "Ativar som" : "Silenciar";
    el.btnMute.setAttribute(
      "aria-label",
      silenciado ? "Ativar som" : "Silenciar",
    );
    el.muteIcone.textContent = silenciado ? "🔇" : "🔊";
    const rotulo = el.btnMute.querySelector("[data-mute-rotulo]");
    if (rotulo) rotulo.textContent = silenciado ? "Som off" : "Som";
  }

  function atualizarBotoes({
    podeEsperar,
    podeSeparar = false,
    mostrarSeparar = false,
    podeTrocarLider = false,
    mostrarTrocarLider = false,
    podeCancelarMovimento = false,
    podeFimFase,
    noPresente,
    encerrada,
    podeCapturar = false,
    mostrarCapturar = false,
    textoCapturar = "Capturar",
    podeFalar = false,
    mostrarFalar = false,
    podeMochila = false,
    mostrarMochila = false,
    podeSalvar = true,
    podeCarregar = true,
    podeReiniciar = true,
    podeEliminarInimigos = false,
    unidadeIdAcoesMapa = null,
  }) {
    el.btnCapturar.hidden = !mostrarCapturar;
    el.btnCapturar.textContent = textoCapturar;
    el.btnCapturar.disabled = !podeCapturar || encerrada;
    el.btnFalar.hidden = !mostrarFalar;
    el.btnFalar.disabled = !podeFalar || encerrada;
    el.btnMochila.hidden = !mostrarMochila;
    el.btnMochila.disabled = !podeMochila || encerrada;
    el.btnCancelarMov.hidden = !podeCancelarMovimento;
    el.btnCancelarMov.disabled = !podeCancelarMovimento || encerrada;
    el.btnSeparar.hidden = !mostrarSeparar;
    el.btnSeparar.disabled = !podeSeparar || encerrada;
    el.btnTrocarLider.hidden = !mostrarTrocarLider;
    el.btnTrocarLider.disabled = !podeTrocarLider || encerrada;
    el.btnEsperar.disabled = !podeEsperar || encerrada;
    el.btnFimFase.disabled = !podeFimFase || encerrada;
    el.btnSalvar.disabled = !podeSalvar;
    el.btnCarregar.disabled = !podeCarregar;
    el.btnReiniciar.disabled = !podeReiniciar;
    el.btnEliminarInimigos.disabled = !podeEliminarInimigos || encerrada;
    el.btnPresente.disabled = !timelineVisivel || noPresente;

    // Flutuantes só depois de um passo real (cancelável)
    const idMapa =
      !encerrada && podeCancelarMovimento ? unidadeIdAcoesMapa : null;
    acoesMapa.atualizar({
      unidadeId: idMapa,
      podeCancelar: Boolean(idMapa && podeCancelarMovimento),
      podeEsperar: Boolean(idMapa && podeEsperar),
    });
  }

  /**
   * Tempo após Legendary Time Clock.
   * Ao presente também aparece fora do presente (escape do rewind).
   * @param {boolean} visivel
   * @param {{ forcarPresente?: boolean }} [opcoes]
   */
  function atualizarTimelineVisivel(visivel, opcoes = {}) {
    timelineVisivel = Boolean(visivel);
    el.scrubberBloco.hidden = !timelineVisivel;
    const mostrarPresente = timelineVisivel || Boolean(opcoes.forcarPresente);
    el.btnPresente.hidden = !mostrarPresente;
    if (!timelineVisivel) {
      raiz.classList.remove("esta-rewind");
    }
  }

  function atualizarScrubber({ cursor, head, marcasFase }) {
    if (!timelineVisivel) return;
    el.scrubber.max = String(Math.max(1, head));
    el.scrubber.value = String(cursor);
    const pct = head <= 0 ? 0 : (cursor / head) * 100;
    el.preenchimento.style.width = `${pct}%`;
    el.indice.textContent = `${cursor} / ${head}`;

    el.marcas.innerHTML = "";
    for (const m of marcasFase) {
      const marca = document.createElement("span");
      marca.className = "bt-scrubber-marca";
      marca.style.left = `${(m / Math.max(1, head)) * 100}%`;
      el.marcas.appendChild(marca);
    }
  }

  /**
   * @param {object | null} unidade
   * @param {{ podeAgir?: boolean, timelineDesbloqueada?: boolean }} [ctx]
   */
  function abrirMochila(unidade, ctx) {
    bag.abrir(unidade, ctx);
  }

  function fecharMochila() {
    bag.fechar();
  }

  /**
   * @param {object | null} unidade
   * @param {{ podeAgir?: boolean, timelineDesbloqueada?: boolean }} [ctx]
   */
  function sincronizarMochila(unidade, ctx) {
    bag.sincronizar(unidade, ctx);
  }

  function mochilaAberta() {
    return bag.estaAberta();
  }

  function ocultarBannerFim() {
    el.banner.classList.remove("esta-visivel", "vitoria", "derrota");
    el.banner.textContent = "";
  }

  function atualizarBanner(estado, meta = {}) {
    // Durante transição de estágio / cutscene, vitória antiga não pode vazar
    if (meta.ocultar || meta.transicaoEstagio || !estado?.encerrada) {
      ocultarBannerFim();
      return;
    }
    el.banner.classList.add("esta-visivel");
    if (estado.vencedor === "jogador") {
      el.banner.classList.add("vitoria");
      el.banner.classList.remove("derrota");
      const temProximo =
        meta.estagioAtual != null &&
        meta.total != null &&
        meta.estagioAtual < meta.total;
      el.banner.textContent = temProximo
        ? `Estágio ${meta.estagioAtual} concluído`
        : "Vitória";
    } else {
      el.banner.classList.add("derrota");
      el.banner.classList.remove("vitoria");
      el.banner.textContent = "Derrota";
    }
  }

  function definirRewind(ativo) {
    if (!timelineVisivel) {
      raiz.classList.remove("esta-rewind");
      return;
    }
    raiz.classList.toggle("esta-rewind", ativo);
  }

  let timerBannerFase = 0;

  function ocultarBannerFase() {
    timerBannerFase += 1;
    el.bannerFase.classList.remove(
      "esta-visivel",
      "fase-jogador",
      "fase-aliado",
      "fase-inimigo",
    );
    el.bannerFase.setAttribute("aria-hidden", "true");
    if (el.bannerFaseTitulo) el.bannerFaseTitulo.textContent = "";
    if (el.bannerFaseSub) {
      el.bannerFaseSub.textContent = "";
      el.bannerFaseSub.hidden = true;
    }
  }

  /**
   * Detalhe do terreno / POI — fixo no topo centro da arena.
   * @param {null | { html: string, x?: number, y?: number }} info
   */
  function atualizarTooltipTile(info) {
    const tip = el.tooltipTile;
    if (!info?.html) {
      tip.hidden = true;
      tip.innerHTML = "";
      return;
    }
    tip.hidden = false;
    tip.innerHTML = info.html;
  }

  /**
   * Âncora a ficha de status acima da unidade (coords locais da arena).
   * @param {null | { x: number, y: number }} ponto
   */
  function posicionarFichaMundo(ponto) {
    if (!ponto || el.ficha.hidden) {
      el.ficha.style.visibility = ponto ? "visible" : "hidden";
      return;
    }
    el.ficha.style.visibility = "visible";
    const aw = el.arena.clientWidth;
    const ah = el.arena.clientHeight;
    const pad = 8;
    const tw = el.ficha.offsetWidth || 200;
    const th = el.ficha.offsetHeight || 88;
    let left = ponto.x - tw * 0.5;
    let top = ponto.y - th - 16;
    left = Math.max(pad, Math.min(aw - tw - pad, left));
    top = Math.max(pad, Math.min(ah - th - pad, top));
    el.ficha.style.left = `${left}px`;
    el.ficha.style.top = `${top}px`;
  }

  /**
   * Wipe estilo Fates cobrindo o mapa.
   * @param {string} texto  título, ou "Título · subtítulo"
   * @param {"jogador"|"aliado"|"inimigo"} fase
   * @param {number} [duracaoMs]
   * @param {{ subtitulo?: string }} [opcoes]
   */
  async function mostrarBannerFase(texto, fase, duracaoMs = 1520, opcoes = {}) {
    ocultarBannerFim();
    // Invalida espera anterior (hold 2× / troca de banner)
    const geracao = ++timerBannerFase;

    let titulo = String(texto || "");
    let sub = opcoes.subtitulo != null ? String(opcoes.subtitulo) : "";
    if (!sub && titulo.includes(" · ")) {
      const partes = titulo.split(" · ");
      titulo = partes[0].trim();
      sub = partes.slice(1).join(" · ").trim();
    }

    if (el.bannerFaseTitulo) el.bannerFaseTitulo.textContent = titulo;
    if (el.bannerFaseSub) {
      el.bannerFaseSub.textContent = sub;
      el.bannerFaseSub.hidden = !sub;
    }

    el.bannerFase.classList.remove(
      "fase-jogador",
      "fase-aliado",
      "fase-inimigo",
      "esta-visivel",
    );
    const classeFase =
      fase === "jogador"
        ? "fase-jogador"
        : fase === "aliado"
          ? "fase-aliado"
          : "fase-inimigo";
    // reflow para reiniciar keyframes
    void el.bannerFase.offsetWidth;
    el.bannerFase.classList.add("esta-visivel", classeFase);
    el.bannerFase.setAttribute("aria-hidden", "false");

    await aguardarMs(duracaoMs);
    if (geracao !== timerBannerFase) return false;
    ocultarBannerFase();
    return true;
  }

  let geracaoFadeTela = 0;

  /**
   * Fade de tela cheia (0 = transparente, 1 = preto).
   * @param {number} opacidadeAlvo
   * @param {number} [ms]
   */
  function fadeTela(opacidadeAlvo, ms = 800) {
    const token = ++geracaoFadeTela;
    const alvo = Math.min(1, Math.max(0, Number(opacidadeAlvo) || 0));
    const dur = Math.max(0, Number(ms) || 0);
    const no = el.fadeTela;

    if (dur <= 0) {
      no.style.transition = "none";
      no.style.opacity = String(alvo);
      no.classList.toggle("esta-opaco", alvo > 0.05);
      no.style.pointerEvents = alvo > 0.4 ? "auto" : "none";
      return Promise.resolve();
    }

    return new Promise((resolver) => {
      let feito = false;
      const concluir = () => {
        if (feito || token !== geracaoFadeTela) return;
        feito = true;
        no.removeEventListener("transitionend", aoFim);
        window.clearTimeout(fallback);
        no.classList.toggle("esta-opaco", alvo > 0.05);
        no.style.pointerEvents = alvo > 0.4 ? "auto" : "none";
        resolver();
      };
      const aoFim = (ev) => {
        if (ev.propertyName && ev.propertyName !== "opacity") return;
        concluir();
      };
      no.style.transition = `opacity ${dur}ms ease-in-out`;
      no.classList.add("esta-opaco");
      no.style.pointerEvents = "auto";
      // Reflow para garantir que a transição rode
      void no.offsetWidth;
      no.style.opacity = String(alvo);
      no.addEventListener("transitionend", aoFim);
      const fallback = window.setTimeout(concluir, dur + 80);
    });
  }

  return {
    el,
    bag,
    atualizarTitulo,
    atualizarTituloExploracao,
    atualizarFicha,
    atualizarSelecao,
    atualizarFase,
    atualizarFaseExploracao,
    atualizarZoom,
    atualizarBussola,
    atualizarMute,
    atualizarBotoes,
    rastrearAcoesMapa: (renderizador) => acoesMapa.rastrear(renderizador),
    atualizarTimelineVisivel,
    atualizarScrubber,
    atualizarBanner,
    ocultarBannerFim,
    definirRewind,
    definirSeletorEstagioHabilitado,
    mostrarBannerFase,
    ocultarBannerFase,
    atualizarTooltipTile,
    posicionarFichaMundo,
    fadeTela,
    abrirMenu,
    fecharMenu,
    abrirMochila,
    fecharMochila,
    sincronizarMochila,
    mochilaAberta,
  };
}
