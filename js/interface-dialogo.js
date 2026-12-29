import { obterPersonagem, ehPersonagemFeminina } from "./personagens.js";
import { resultadoAbortado } from "./fluxo.js";
import { registrarFalaLog } from "./log-dialogo.js";
import { obterAncoraBoca, pontoBocaNaTela } from "./dialogo/ancoras-boca.js";

/** Max portraits on stage — keeps VN readable on phones and wide casts. */
const MAX_PERSONAGENS_VISIVEIS = 4;

/** Deslocamento máximo do pan em torno do centro (0–1). */
const PARALLAX_ALCANCE = 0.14;
/** Suavização por frame (menor = movimento mais lento). */
const PARALLAX_SUAVIDADE = 0.07;

/**
 * Visual-novel dialogue overlay: portraits + name plate + advance.
 */
export class InterfaceDialogo {
  #overlay;
  #elencosEl;
  #cenarioImgEl;
  #cgEl;
  #cgImgEl;
  #cgVideoEl;
  #cgPlaceholderEl;
  #nomeEl;
  #textoEl;
  #botaoAvancar;
  #botaoPular;
  #botaoLog;
  #botaoOcultar;
  #botaoMostrar;
  #botaoMenu;
  #caixaEl;
  #controlesEl;
  #metaLocalEl;
  #metaDiaEl;
  #escolhasEl;
  #balaoSetaEl;
  #linhas = [];
  #indice = 0;
  #resolvendo = null;
  #retratoCache = new Map();
  /** @type {Map<string, string>} última pose frontal usada por personagem */
  #ultimaExpressaoPorPersonagem = new Map();
  /** @type {string | null} */
  #falanteBalaoId = null;
  /** @type {string | null} */
  #falanteBalaoPose = null;
  #reposicionarBalaoFrame = 0;
  #aoReposicionarBalao = () => this.#agendarReposicionarBalao();
  #aoTecladoGlobal = (evento) => this.#tratarTecladoDialogo(evento);
  #silhueta = false;
  /** @type {string[]} */
  #elencoVisivelAnterior = [];
  #aguardandoCliqueElenco = false;
  #caixaOculta = false;
  #parallaxCgAtivo = false;
  /** @type {HTMLImageElement | null} */
  #parallaxImgEl = null;
  #parallaxCentroY = 0.5;
  #parallaxAlvoX = 0.5;
  #parallaxAlvoY = 0.5;
  #parallaxAtualX = 0.5;
  #parallaxAtualY = 0.5;
  #parallaxFrame = 0;
  #aoPointerParallax = (evento) => this.#atualizarParallaxCg(evento);
  #aoVideoTerminou = () => this.#aoFimVideoCena();
  #geracaoVideo = 0;
  #modoPerguntasElenco = false;
  /** @type {Record<string, Array<{ id: string, pergunta: string, resposta: string }>>} */
  #perguntasElenco = {};
  /** @type {string | null} */
  #figuraFixa = null;
  /** @type {string | null} */
  #figuraHover = null;
  #camadaPopoutsEl = null;
  /** @type {(() => void) | null} */
  #reposicionarPopouts = null;
  /** @type {Set<string>} */
  #elencoPerguntasAtivo = new Set();
  #avancavelEm = 0;
  /** @type {((aberto: boolean) => void) | null} */
  #aoAbrirLog = null;
  /** @type {(() => void) | null} */
  #aoAbrirMenu = null;
  /** @type {((linha: object) => void) | null} */
  #aoMostrarLinha = null;
  /** @type {string | null} fundo do cenário passado em iniciar() */
  #fundoPadrao = null;

  constructor(overlayEl) {
    this.#overlay = overlayEl;
    this.#elencosEl = overlayEl.querySelector("[data-dialogo-elencos]");
    this.#cenarioImgEl = overlayEl.querySelector("[data-dialogo-cenario-img]");
    this.#cgEl = overlayEl.querySelector("[data-dialogo-cg]");
    this.#cgImgEl = overlayEl.querySelector("[data-dialogo-cg-img]");
    this.#cgVideoEl = overlayEl.querySelector("[data-dialogo-cg-video]");
    this.#cgPlaceholderEl = overlayEl.querySelector(
      "[data-dialogo-cg-placeholder]"
    );
    this.#nomeEl = overlayEl.querySelector("[data-dialogo-nome]");
    this.#textoEl = overlayEl.querySelector("[data-dialogo-texto]");
    this.#botaoAvancar = overlayEl.querySelector("[data-dialogo-avancar]");
    this.#botaoPular = overlayEl.querySelector("[data-dialogo-pular]");
    this.#botaoLog = overlayEl.querySelector("[data-dialogo-log]");
    this.#botaoOcultar = overlayEl.querySelector("[data-dialogo-ocultar]");
    this.#botaoMostrar = overlayEl.querySelector("[data-dialogo-mostrar]");
    this.#botaoMenu = overlayEl.querySelector("[data-dialogo-menu]");
    this.#caixaEl = overlayEl.querySelector("[data-dialogo-caixa]");
    this.#controlesEl = overlayEl.querySelector("[data-dialogo-controles]");
    this.#metaLocalEl = overlayEl.querySelector("[data-dialogo-local]");
    this.#metaDiaEl = overlayEl.querySelector("[data-dialogo-dia]");
    this.#escolhasEl = overlayEl.querySelector("[data-dialogo-escolhas]");
    this.#balaoSetaEl = overlayEl.querySelector("[data-dialogo-balao-seta]");

    this.#botaoAvancar?.addEventListener("click", (evento) => {
      evento.stopPropagation();
      this.#avancar();
    });
    this.#botaoPular?.addEventListener("click", (evento) => {
      evento.stopPropagation();
      this.#pular();
    });
    this.#botaoLog?.addEventListener("click", (evento) => {
      evento.stopPropagation();
      this.#aoAbrirLog?.(true);
    });
    this.#botaoMenu?.addEventListener("click", (evento) => {
      evento.stopPropagation();
      this.#aoAbrirMenu?.();
    });
    this.#botaoOcultar?.addEventListener("click", (evento) => {
      evento.stopPropagation();
      this.#definirCaixaOculta(true);
    });
    this.#botaoMostrar?.addEventListener("click", (evento) => {
      evento.stopPropagation();
      this.#definirCaixaOculta(false);
    });
    this.#controlesEl?.addEventListener("click", (evento) => {
      evento.stopPropagation();
    });
    this.#escolhasEl?.addEventListener("click", (evento) => {
      evento.stopPropagation();
    });
    this.#caixaEl?.addEventListener("click", (evento) => {
      evento.stopPropagation();
    });
    this.#elencosEl?.addEventListener("click", (evento) => {
      this.#aoCliqueElenco(evento);
    });
    this.#elencosEl?.addEventListener("keydown", (evento) => {
      this.#aoTecladoElenco(evento);
    });
    this.#overlay.addEventListener("pointermove", this.#aoPointerParallax);
    this.#overlay.addEventListener("click", () => {
      if (this.#caixaOculta) {
        this.#definirCaixaOculta(false);
        return;
      }
      this.#garantirFocoOverlay();
      this.#avancar();
    });
    // Teclado no window: troca de cena/elenco pode tirar o foco do overlay
    window.addEventListener("keydown", this.#aoTecladoGlobal);
    window.addEventListener("resize", this.#aoReposicionarBalao);
    window.addEventListener("scroll", this.#aoReposicionarBalao, true);
  }

  #tratarTecladoDialogo(evento) {
    if (!this.#resolvendo || this.#overlay?.hidden) return;
    const alvo = /** @type {Element | null} */ (evento.target);
    if (
      alvo?.closest?.(
        "input, textarea, select, [contenteditable='true'], #log-dialogo, #saves, #menu-jogo"
      )
    ) {
      return;
    }
    if (evento.key === "v" || evento.key === "V") {
      evento.preventDefault();
      this.#definirCaixaOculta(!this.#caixaOculta);
      return;
    }
    if (this.#caixaOculta) return;
    if (this.#aguardandoCliqueElenco || this.#modoPerguntasElenco) return;
    if (this.#linhas[this.#indice]?.escolhas?.length) return;
    if (
      evento.key === "Enter" ||
      evento.key === " " ||
      evento.key === "ArrowRight"
    ) {
      evento.preventDefault();
      this.#avancar();
    }
  }

  #garantirFocoOverlay() {
    if (!this.#overlay || this.#overlay.hidden) return;
    if (this.#aguardandoCliqueElenco || this.#modoPerguntasElenco) return;
    if (this.#linhas[this.#indice]?.escolhas?.length) return;
    if (this.#caixaOculta) return;
    const ativo = document.activeElement;
    if (ativo && this.#overlay.contains(ativo) && ativo !== this.#overlay) {
      // Mantém foco em botões do próprio diálogo (Próximo, etc.)
      return;
    }
    if (ativo === this.#overlay) return;
    this.#overlay.focus({ preventScroll: true });
  }

  /** @param {(aberto: boolean) => void} callback */
  definirAoAbrirLog(callback) {
    this.#aoAbrirLog = callback;
  }

  /** @param {() => void} callback */
  definirAoAbrirMenu(callback) {
    this.#aoAbrirMenu = callback;
  }

  /** @param {{ local?: string, dia?: number, periodo?: string }} opcoes */
  definirContextoCena(opcoes = {}) {
    const local = String(opcoes.local || "").trim();
    const dia = Number(opcoes.dia);
    const periodo = String(opcoes.periodo || "").trim();

    if (this.#metaLocalEl) {
      this.#metaLocalEl.textContent = local || "—";
    }
    if (this.#metaDiaEl) {
      if (Number.isFinite(dia) && dia > 0) {
        const rotuloPeriodo = periodo || "Day";
        this.#metaDiaEl.textContent = `Dia ${dia} · ${rotuloPeriodo}`;
      } else {
        this.#metaDiaEl.textContent = periodo || "—";
      }
    }
  }

  /** @param {(linha: object) => void} callback */
  definirAoMostrarLinha(callback) {
    this.#aoMostrarLinha = callback;
  }

  get estaAtiva() {
    return Boolean(this.#resolvendo);
  }

  #definirCaixaOculta(ocultar) {
    this.#caixaOculta = Boolean(ocultar);
    this.#overlay?.classList.toggle("esta-caixa-oculta", this.#caixaOculta);
    if (this.#botaoMostrar) {
      this.#botaoMostrar.hidden = !this.#caixaOculta;
    }
    if (this.#botaoOcultar) {
      this.#botaoOcultar.hidden = this.#caixaOculta;
    }
    if (this.#caixaOculta) {
      this.#botaoMostrar?.focus();
    }
  }

  serializar() {
    if (!this.#resolvendo) return null;
    return {
      tipo: "dialogo",
      indice: this.#indice,
      silhueta: this.#silhueta,
      linhas: this.#linhas,
    };
  }

  abortar() {
    if (!this.#resolvendo) return;
    this.#encerrar({ abortado: true });
  }

  /**
   * @param {Array<{ personagemId?: string, texto: string, elenco?: string[] }>} linhas
   * @param {{ silhueta?: boolean, fundo?: string | null, indice?: number, local?: string, dia?: number, periodo?: string }} [opcoes]
   * @returns {Promise<{ abortado?: boolean } | void>}
   */
  async iniciar(linhas, opcoes = {}) {
    if (!linhas?.length) return;

    if (this.#resolvendo) {
      this.#encerrar({ abortado: true });
    }

    this.#linhas = linhas;
    const indice = Math.max(
      0,
      Math.min(linhas.length - 1, Number(opcoes.indice) || 0)
    );
    this.#indice = indice;
    this.#elencoVisivelAnterior = [];
    this.#ultimaExpressaoPorPersonagem.clear();
    this.#reconstruirCacheExpressoes(indice);
    this.#aguardandoCliqueElenco = false;
    this.#modoPerguntasElenco = false;
    this.#perguntasElenco = {};
    this.#figuraFixa = null;
    this.#figuraHover = null;
    this.#elencoPerguntasAtivo = new Set();
    this.#definirCaixaOculta(false);
    this.#silhueta = Boolean(opcoes.silhueta);
    this.#overlay.classList.toggle("dialogo--silhueta", this.#silhueta);
    this.definirContextoCena(opcoes);
    this.#fundoPadrao = opcoes.fundo || null;
    this.#aplicarFundo(this.#fundoPadrao);

    this.#overlay.hidden = false;
    this.#overlay.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
      this.#overlay.classList.add("esta-visivel");
    });

    this.#avancavelEm = performance.now() + 320;
    this.#mostrarLinha(this.#indice);
    requestAnimationFrame(() => this.#garantirFocoOverlay());

    return new Promise((resolver) => {
      this.#resolvendo = resolver;
    });
  }

  /** Full-bleed location art behind the cast (covers the board). */
  #aplicarFundo(fundo) {
    if (!this.#cenarioImgEl) return;
    if (fundo) {
      this.#cenarioImgEl.onload = () => {
        if (!this.#overlay?.classList.contains("esta-com-cg")) {
          this.#ligarParallaxFundo();
        }
      };
      this.#cenarioImgEl.src = fundo;
      this.#cenarioImgEl.hidden = false;
      if (this.#cenarioImgEl.complete && this.#cenarioImgEl.naturalWidth) {
        if (!this.#overlay?.classList.contains("esta-com-cg")) {
          this.#ligarParallaxFundo();
        }
      }
    } else {
      this.#cenarioImgEl.onload = null;
      this.#cenarioImgEl.removeAttribute("src");
      this.#cenarioImgEl.hidden = true;
      if (this.#parallaxImgEl === this.#cenarioImgEl) {
        this.#desligarParallaxFundo();
      }
    }
  }

  /**
   * CG full-bleed. Aceita path de imagem ou id de placeholder.
   * @param {string | null | undefined} imagemCena
   */
  #aplicarImagemCena(imagemCena) {
    if (!this.#cgEl) return;
    this.#pararVideoCena();
    const valor = String(imagemCena || "").trim();
    if (!valor) {
      this.#desligarParallaxFundo();
      this.#overlay?.classList.remove("esta-com-cg", "esta-com-video");
      this.#cgEl.hidden = true;
      this.#cgEl.setAttribute("aria-hidden", "true");
      this.#cgEl.removeAttribute("data-placeholder");
      if (this.#cgImgEl) {
        this.#cgImgEl.onerror = null;
        this.#cgImgEl.onload = null;
        this.#cgImgEl.removeAttribute("src");
        this.#cgImgEl.hidden = true;
        this.#cgImgEl.style.objectPosition = "";
      }
      if (this.#cgPlaceholderEl) {
        this.#cgPlaceholderEl.hidden = true;
        this.#cgPlaceholderEl.textContent = "";
      }
      return;
    }

    this.#overlay?.classList.add("esta-com-cg");
    this.#overlay?.classList.remove("esta-com-video");
    this.#cgEl.hidden = false;
    this.#cgEl.setAttribute("aria-hidden", "false");

    const ehPlaceholder =
      valor.startsWith("placeholder:") || valor.startsWith("placeholder-");
    if (ehPlaceholder) {
      this.#desligarParallaxFundo();
      const id = valor
        .replace(/^placeholder:/, "")
        .replace(/^placeholder-/, "");
      this.#cgEl.dataset.placeholder = id;
      if (this.#cgImgEl) {
        this.#cgImgEl.onerror = null;
        this.#cgImgEl.onload = null;
        this.#cgImgEl.removeAttribute("src");
        this.#cgImgEl.hidden = true;
        this.#cgImgEl.style.objectPosition = "";
      }
      if (this.#cgPlaceholderEl) {
        this.#cgPlaceholderEl.hidden = false;
        this.#cgPlaceholderEl.textContent = id;
      }
      return;
    }

    this.#cgEl.removeAttribute("data-placeholder");
    if (this.#cgPlaceholderEl) {
      this.#cgPlaceholderEl.hidden = true;
      this.#cgPlaceholderEl.textContent = "";
    }
    if (this.#cgImgEl) {
      this.#cgImgEl.hidden = false;
      this.#cgImgEl.style.objectPosition = "50% 50%";
      this.#cgImgEl.onerror = () => {
        this.#aplicarImagemCena("placeholder:cena");
      };
      this.#cgImgEl.onload = () => {
        this.#cgImgEl.hidden = false;
        if (this.#cgPlaceholderEl) this.#cgPlaceholderEl.hidden = true;
        this.#ligarParallaxFundo();
      };
      this.#cgImgEl.src = valor;
      if (this.#cgImgEl.complete && this.#cgImgEl.naturalWidth) {
        this.#ligarParallaxFundo();
      }
    }
  }

  /**
   * Vídeo full-bleed antes da CG estática / diálogo.
   * @param {string | null | undefined} videoCena
   */
  #aplicarVideoCena(videoCena) {
    if (!this.#cgEl || !this.#cgVideoEl) return;
    const valor = String(videoCena || "").trim();
    if (!valor) {
      this.#pararVideoCena();
      return;
    }

    this.#desligarParallaxFundo();
    this.#overlay?.classList.add("esta-com-cg", "esta-com-video");
    this.#cgEl.hidden = false;
    this.#cgEl.setAttribute("aria-hidden", "false");
    this.#cgEl.removeAttribute("data-placeholder");

    if (this.#cgPlaceholderEl) {
      this.#cgPlaceholderEl.hidden = true;
      this.#cgPlaceholderEl.textContent = "";
    }
    if (this.#cgImgEl) {
      this.#cgImgEl.onerror = null;
      this.#cgImgEl.onload = null;
      this.#cgImgEl.removeAttribute("src");
      this.#cgImgEl.hidden = true;
      this.#cgImgEl.style.objectPosition = "";
    }

    const geracao = ++this.#geracaoVideo;
    this.#cgVideoEl.hidden = false;
    this.#cgVideoEl.loop = true;
    this.#cgVideoEl.removeAttribute("controls");
    this.#cgVideoEl.removeEventListener("ended", this.#aoVideoTerminou);
    this.#cgVideoEl.src = valor;
    this.#cgVideoEl.currentTime = 0;
    const play = this.#cgVideoEl.play();
    if (play?.catch) {
      play.catch(() => {
        if (geracao !== this.#geracaoVideo) return;
        this.#cgVideoEl.muted = true;
        this.#cgVideoEl.play()?.catch?.(() => {});
      });
    }
  }

  #pararVideoCena() {
    this.#geracaoVideo += 1;
    this.#overlay?.classList.remove("esta-com-video");
    if (!this.#cgVideoEl) return;
    this.#cgVideoEl.removeEventListener("ended", this.#aoVideoTerminou);
    try {
      this.#cgVideoEl.pause();
    } catch {
      /* ignore */
    }
    this.#cgVideoEl.loop = false;
    this.#cgVideoEl.removeAttribute("src");
    this.#cgVideoEl.load?.();
    this.#cgVideoEl.hidden = true;
    this.#cgVideoEl.muted = false;
  }

  #aoFimVideoCena() {
    /* Vídeo em loop — avanço só pelo jogador. */
  }

  #obterAlvoParallax() {
    if (
      this.#cgImgEl &&
      !this.#cgImgEl.hidden &&
      this.#cgImgEl.getAttribute("src")
    ) {
      return { el: this.#cgImgEl, centroY: 0.5 };
    }
    if (
      this.#cenarioImgEl &&
      !this.#cenarioImgEl.hidden &&
      this.#cenarioImgEl.getAttribute("src") &&
      !this.#overlay?.classList.contains("esta-com-cg")
    ) {
      return { el: this.#cenarioImgEl, centroY: 0.42 };
    }
    return null;
  }

  #ligarParallaxFundo() {
    const alvo = this.#obterAlvoParallax();
    this.#parallaxCgAtivo = Boolean(alvo);
    if (!alvo) return;

    this.#parallaxImgEl = alvo.el;
    this.#parallaxCentroY = alvo.centroY;
    this.#parallaxAlvoX = 0.5;
    this.#parallaxAlvoY = alvo.centroY;
    this.#parallaxAtualX = 0.5;
    this.#parallaxAtualY = alvo.centroY;
    this.#aplicarPosicaoParallax();
    this.#agendarParallax();
  }

  #desligarParallaxFundo() {
    const imgAnterior = this.#parallaxImgEl;
    this.#parallaxCgAtivo = false;
    if (this.#parallaxFrame) {
      cancelAnimationFrame(this.#parallaxFrame);
      this.#parallaxFrame = 0;
    }
    if (imgAnterior) {
      imgAnterior.style.objectPosition = "";
    }
    this.#parallaxImgEl = null;

    const alvo = this.#obterAlvoParallax();
    if (alvo && alvo.el !== imgAnterior) {
      this.#ligarParallaxFundo();
    }
  }

  #agendarParallax() {
    if (this.#parallaxFrame || !this.#parallaxCgAtivo) return;
    this.#parallaxFrame = requestAnimationFrame(() => {
      this.#parallaxFrame = 0;
      this.#tickParallax();
    });
  }

  #tickParallax() {
    if (!this.#parallaxCgAtivo || !this.#parallaxImgEl || this.#parallaxImgEl.hidden) {
      return;
    }

    const dx = this.#parallaxAlvoX - this.#parallaxAtualX;
    const dy = this.#parallaxAlvoY - this.#parallaxAtualY;

    this.#parallaxAtualX += dx * PARALLAX_SUAVIDADE;
    this.#parallaxAtualY += dy * PARALLAX_SUAVIDADE;
    this.#aplicarPosicaoParallax();

    if (Math.hypot(dx, dy) > 0.0006) {
      this.#agendarParallax();
    }
  }

  #aplicarPosicaoParallax() {
    if (!this.#parallaxImgEl) return;
    this.#parallaxImgEl.style.objectPosition =
      `${this.#parallaxAtualX * 100}% ${this.#parallaxAtualY * 100}%`;
  }

  /** Pan da cena pelo cursor; object-fit:cover nunca revela o que está atrás. */
  #atualizarParallaxCg(evento) {
    if (!this.#parallaxCgAtivo || !this.#parallaxImgEl || this.#parallaxImgEl.hidden) {
      return;
    }
    if (!this.#overlay || this.#overlay.hidden) return;

    const rect = this.#overlay.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const nx = Math.max(0, Math.min(1, (evento.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (evento.clientY - rect.top) / rect.height));
    this.#parallaxAlvoX = 0.5 + (nx - 0.5) * PARALLAX_ALCANCE * 2;
    this.#parallaxAlvoY =
      this.#parallaxCentroY + (ny - 0.5) * PARALLAX_ALCANCE * 2;
    this.#agendarParallax();
  }

  #mostrarLinha(indice) {
    const linha = this.#linhas[indice];
    if (!linha) {
      this.#encerrar();
      return;
    }

    const falante = linha.personagemId
      ? obterPersonagem(linha.personagemId)
      : null;
    const idsElenco = linha.elenco?.length
      ? linha.elenco
      : falante
        ? [falante.id]
        : [];

    const idsVisiveis = this.#selecionarElencoVisivel(
      idsElenco,
      falante?.id || null
    );
    this.#elencoVisivelAnterior = idsVisiveis;

    const expressoes = { ...(linha.expressoes || {}) };
    if (linha.expressao && falante?.id) {
      expressoes[falante.id] = linha.expressao;
    }
    this.#atualizarCacheExpressoes(expressoes);

    this.#renderizarElenco(idsVisiveis, falante?.id || null, {
      sumindo: Boolean(linha.sumindo),
      costas: this.#idsDeCostas(linha, idsVisiveis),
      clicavel: Boolean(linha.aguardarCliqueElenco),
      expressoes,
    });
    this.#overlay?.classList.toggle(
      "esta-elenco-sobre-cg",
      idsVisiveis.length > 0
    );
    this.#aguardandoCliqueElenco = Boolean(linha.aguardarCliqueElenco);
    this.#elencosEl?.classList.toggle(
      "esta-aguardando-clique",
      this.#aguardandoCliqueElenco
    );
    if (this.#silhueta) {
      this.#nomeEl.textContent = "???";
      this.#nomeEl.hidden = !falante;
    } else if (!falante) {
      this.#nomeEl.hidden = false;
      this.#nomeEl.textContent = "Narrador";
    } else {
      this.#nomeEl.textContent = falante?.nomeCurto || falante?.nome || "…";
      this.#nomeEl.hidden = false;
    }
    this.#textoEl.textContent = linha.texto;
    this.#mostrarEscolhas(linha.escolhas);
    this.#registrarLinhaNoLog(linha, falante);
    if (linha.videoCena) {
      this.#aplicarVideoCena(linha.videoCena);
    } else {
      this.#aplicarImagemCena(linha.imagemCena || null);
      if (!linha.imagemCena) {
        this.#aplicarFundo(
          linha.fundo != null ? linha.fundo : this.#fundoPadrao
        );
      }
    }
    this.#aoMostrarLinha?.(linha);
    this.#atualizarBalaoFala(falante, linha);

    const temEscolha = Boolean(linha.escolhas?.length);
    const fim = indice >= this.#linhas.length - 1;
    if (this.#botaoAvancar) {
      this.#botaoAvancar.hidden = temEscolha || this.#aguardandoCliqueElenco;
      this.#botaoAvancar.textContent = fim ? "Continuar" : "Próximo";
    }
    if (this.#botaoPular) {
      this.#botaoPular.hidden = temEscolha || this.#aguardandoCliqueElenco || this.#modoPerguntasElenco;
    }
    if (this.#aguardandoCliqueElenco) {
      const primeira = this.#elencosEl?.querySelector("[data-personagem]");
      primeira?.focus();
    } else {
      this.#garantirFocoOverlay();
    }
  }

  /**
   * @param {ReturnType<typeof obterPersonagem> | null} falante
   * @param {object} linha
   */
  #atualizarBalaoFala(falante, linha) {
    const usarBalao = Boolean(falante?.id) && !this.#modoPerguntasElenco;
    this.#overlay?.classList.toggle("esta-balao-ativo", usarBalao);

    if (!usarBalao) {
      this.#falanteBalaoId = null;
      this.#falanteBalaoPose = null;
      if (this.#balaoSetaEl) this.#balaoSetaEl.hidden = true;
      this.#caixaEl?.style.removeProperty("--balao-seta-x");
      return;
    }

    const pose =
      linha.expressao ||
      linha.expressoes?.[falante.id] ||
      this.#ultimaExpressaoPorPersonagem.get(falante.id) ||
      "frontal";
    this.#falanteBalaoId = falante.id;
    this.#falanteBalaoPose = pose;

    if (this.#balaoSetaEl) this.#balaoSetaEl.hidden = false;
    requestAnimationFrame(() => this.#posicionarSetaBalao());

    const figura = this.#elencosEl?.querySelector(
      `.dialogo__figura.esta-falando[data-personagem="${falante.id}"]`
    );
    const img = figura?.querySelector("img.dialogo__retrato");
    if (img && !img.complete) {
      img.addEventListener(
        "load",
        () => {
          if (this.#falanteBalaoId === falante.id) this.#posicionarSetaBalao();
        },
        { once: true }
      );
    }
  }

  #agendarReposicionarBalao() {
    if (this.#reposicionarBalaoFrame) return;
    this.#reposicionarBalaoFrame = requestAnimationFrame(() => {
      this.#reposicionarBalaoFrame = 0;
      this.#posicionarSetaBalao();
    });
  }

  #posicionarSetaBalao() {
    if (!this.#caixaEl || !this.#falanteBalaoId || !this.#balaoSetaEl) return;
    if (!this.#overlay?.classList.contains("esta-balao-ativo")) return;

    const figura = this.#elencosEl?.querySelector(
      `.dialogo__figura.esta-falando[data-personagem="${this.#falanteBalaoId}"]`
    );
    const img =
      figura?.querySelector("img.dialogo__retrato") ||
      this.#elencosEl?.querySelector(
        `[data-personagem="${this.#falanteBalaoId}"] img.dialogo__retrato`
      );

    const caixaRet = this.#caixaEl.getBoundingClientRect();
    if (!img || caixaRet.width < 1) {
      this.#balaoSetaEl.hidden = true;
      return;
    }

    const ancora = obterAncoraBoca(
      this.#falanteBalaoId,
      this.#falanteBalaoPose || "frontal"
    );
    const boca = pontoBocaNaTela(img, ancora);
    if (!boca) {
      this.#balaoSetaEl.hidden = true;
      return;
    }

    // Ponta na boca; base encosta no topo da barra inferior
    const topoBarra = caixaRet.top;
    const altura = topoBarra - boca.y;
    if (altura < 8) {
      this.#balaoSetaEl.hidden = true;
      return;
    }

    const margemX = 16;
    const left = Math.min(
      Math.max(margemX, boca.x),
      window.innerWidth - margemX
    );

    this.#balaoSetaEl.hidden = false;
    this.#balaoSetaEl.style.left = `${Math.round(left)}px`;
    this.#balaoSetaEl.style.top = `${Math.round(boca.y)}px`;
    this.#balaoSetaEl.style.height = `${Math.round(altura + 1)}px`;
  }

  #ocultarBalao() {
    this.#falanteBalaoId = null;
    this.#falanteBalaoPose = null;
    this.#overlay?.classList.remove("esta-balao-ativo");
    if (this.#balaoSetaEl) {
      this.#balaoSetaEl.hidden = true;
      this.#balaoSetaEl.style.left = "";
      this.#balaoSetaEl.style.top = "";
      this.#balaoSetaEl.style.height = "";
    }
    if (this.#reposicionarBalaoFrame) {
      cancelAnimationFrame(this.#reposicionarBalaoFrame);
      this.#reposicionarBalaoFrame = 0;
    }
  }

  #registrarLinhaNoLog(linha, falante) {
    const texto = String(linha?.texto || "").trim();
    if (!texto) return;
    registrarFalaLog({
      nome: this.#silhueta
        ? "???"
        : falante?.nomeCurto || falante?.nome || "…",
      texto,
      silhueta: this.#silhueta && Boolean(falante),
      tipo: "fala",
    });
  }

  #mostrarEscolhas(escolhas) {
    if (!this.#escolhasEl) return;
    this.#escolhasEl.replaceChildren();
    if (!escolhas?.length) {
      this.#escolhasEl.hidden = true;
      this.#overlay?.classList.remove("esta-com-escolhas");
      return;
    }

    this.#escolhasEl.hidden = false;
    this.#overlay?.classList.add("esta-com-escolhas");
    for (const escolha of escolhas) {
      const botao = document.createElement("button");
      botao.type = "button";
      botao.className = "dialogo__escolha";
      if (escolha.jaFeita) {
        botao.classList.add("dialogo__escolha--feita");
        botao.setAttribute("aria-pressed", "true");
      }
      botao.dataset.escolhaId = escolha.id;

      const titulo = document.createElement("span");
      titulo.className = "dialogo__escolha-titulo";
      titulo.textContent = escolha.titulo || escolha.id;

      botao.appendChild(titulo);
      if (escolha.subtitulo) {
        const sub = document.createElement("span");
        sub.className = "dialogo__escolha-sub";
        sub.textContent = escolha.subtitulo;
        botao.appendChild(sub);
      }
      botao.addEventListener("click", (evento) => {
        evento.stopPropagation();
        registrarFalaLog({
          nome: "Você",
          texto: escolha.titulo || escolha.id,
          tipo: "escolha",
        });
        this.#encerrar({ escolhaId: escolha.id });
      });
      this.#escolhasEl.appendChild(botao);
    }
  }

  /**
   * Cap stage to MAX_PERSONAGENS_VISIVEIS while keeping the speaker and
   * preferring who was already visible (less portrait thrashing).
   * Final order follows the script cast order.
   * @param {string[]} idsElenco
   * @param {string | null} idAtivo
   * @returns {string[]}
   */
  #selecionarElencoVisivel(idsElenco, idAtivo) {
    const presentes = idsElenco.filter((id) => obterPersonagem(id));
    if (presentes.length <= MAX_PERSONAGENS_VISIVEIS) {
      return presentes;
    }

    const noElenco = new Set(presentes);
    /** @type {string[]} */
    const escolhidos = [];
    const jaEscolhido = new Set();

    const tentar = (id) => {
      if (!id || jaEscolhido.has(id) || !noElenco.has(id)) return;
      if (escolhidos.length >= MAX_PERSONAGENS_VISIVEIS) return;
      escolhidos.push(id);
      jaEscolhido.add(id);
    };

    tentar(idAtivo);

    for (const id of this.#elencoVisivelAnterior) {
      tentar(id);
    }

    for (const id of presentes) {
      tentar(id);
    }

    return presentes.filter((id) => jaEscolhido.has(id));
  }

  #idsDeCostas(linha, idsElenco) {
    if (linha?.costas === true) return new Set(idsElenco);
    if (Array.isArray(linha?.costas)) return new Set(linha.costas);
    return new Set();
  }

  #reconstruirCacheExpressoes(ateIndice) {
    for (let i = 0; i <= ateIndice; i++) {
      const linha = this.#linhas[i];
      if (!linha) continue;
      const expressoes = { ...(linha.expressoes || {}) };
      if (linha.expressao && linha.personagemId) {
        expressoes[linha.personagemId] = linha.expressao;
      }
      this.#atualizarCacheExpressoes(expressoes);
    }
  }

  #atualizarCacheExpressoes(expressoes) {
    for (const [id, expr] of Object.entries(expressoes || {})) {
      if (expr) this.#ultimaExpressaoPorPersonagem.set(id, expr);
    }
  }

  #renderizarElenco(
    idsElenco,
    idAtivo,
    {
      sumindo = false,
      costas = new Set(),
      clicavel = false,
      perguntavel = false,
      expressoes = {},
    } = {}
  ) {
    this.#elencosEl.replaceChildren();
    this.#camadaPopoutsEl = null;
    this.#elencosEl.style.setProperty(
      "--dialogo-elencos",
      String(Math.max(1, Math.min(MAX_PERSONAGENS_VISIVEIS, idsElenco.length)))
    );

    idsElenco.forEach((id, ordem) => {
      const personagem = obterPersonagem(id);
      if (!personagem) return;

      const figura = document.createElement("figure");
      figura.className = "dialogo__figura";
      figura.dataset.personagem = id;
      figura.dataset.ordem = String(ordem);
      const deCostas = costas.has(id);
      if (deCostas) figura.classList.add("esta-costas");
      if (clicavel) {
        figura.classList.add("esta-clicavel");
        figura.tabIndex = 0;
        figura.setAttribute("role", "button");
        figura.setAttribute(
          "aria-label",
          `Virar ${personagem.nomeCurto || personagem.nome}`
        );
      }
      if (perguntavel) {
        figura.classList.add("esta-perguntavel");
        figura.tabIndex = 0;
        figura.setAttribute("role", "group");
        figura.setAttribute(
          "aria-label",
          `Perguntar a ${personagem.nomeCurto || personagem.nome}`
        );
      }
      if (!clicavel && !perguntavel && id === idAtivo) {
        figura.classList.add("esta-falando");
      } else if (!clicavel && !perguntavel && idAtivo) {
        // Só escurece quando outra personagem fala — narrador não deixa o elenco transparente
        figura.classList.add("esta-espera");
      }
      if (sumindo && id === idAtivo) {
        figura.classList.add("esta-sumindo");
      }

      const img = this.#obterRetrato(personagem, {
        costas: deCostas,
        expressao: deCostas
          ? null
          : expressoes[id] ?? this.#ultimaExpressaoPorPersonagem.get(id) ?? null,
      });
      const retratoWrap = document.createElement("div");
      retratoWrap.className = "dialogo__retrato-wrap";
      retratoWrap.appendChild(img);
      if (ehPersonagemFeminina(id)) {
        figura.classList.add("esta-feminina");
      }
      figura.appendChild(retratoWrap);

      if (perguntavel) {
        const popout = this.#criarPopoutPerguntas(
          id,
          personagem,
          ordem,
          idsElenco.length
        );
        retratoWrap.appendChild(popout);
        figura.addEventListener("pointerenter", () => {
          if (!this.#modoPerguntasElenco) return;
          this.#figuraHover = id;
          this.#atualizarPopoutsVisiveis();
        });
        figura.addEventListener("pointerleave", (evento) => {
          if (!this.#modoPerguntasElenco) return;
          if (this.#figuraFixa === id) return;
          if (this.#eventoEntrouNoPopout(id, evento.relatedTarget)) return;
          if (figura.contains(evento.relatedTarget)) return;
          if (this.#figuraHover === id) {
            this.#figuraHover = null;
            this.#atualizarPopoutsVisiveis();
          }
        });
      }

      this.#elencosEl.appendChild(figura);
    });

    this.#atualizarPopoutsVisiveis();
  }

  #criarPopoutPerguntas(id, personagem, ordem, totalElenco) {
    const popout = document.createElement("div");
    const lado =
      ordem < (totalElenco - 1) / 2
        ? "dialogo__popout--direita"
        : ordem > (totalElenco - 1) / 2
          ? "dialogo__popout--esquerda"
          : "dialogo__popout--direita";
    popout.className = `dialogo__popout ${lado}`;
    popout.dataset.personagem = id;
    popout.hidden = true;

    const perguntas = this.#perguntasElenco[id] || [];
    const lista = document.createElement("div");
    lista.className = "dialogo__perguntas";
    for (const item of perguntas) {
      const botao = document.createElement("button");
      botao.type = "button";
      botao.className = "dialogo__pergunta";
      botao.dataset.personagem = id;
      botao.dataset.perguntaId = item.id;
      botao.textContent = item.pergunta;
      botao.addEventListener("click", (evento) => {
        evento.stopPropagation();
        this.#aoEscolherPergunta(id, item);
      });
      lista.appendChild(botao);
    }
    popout.appendChild(lista);

    const sair = document.createElement("button");
    sair.type = "button";
    sair.className = "dialogo__sair-elenco";
    sair.textContent = "Leave";
    sair.addEventListener("click", (evento) => {
      evento.stopPropagation();
      this.#aoSairPersonagem(id);
    });
    popout.appendChild(sair);

    popout.addEventListener("pointerenter", () => {
      if (!this.#modoPerguntasElenco) return;
      this.#figuraHover = id;
      this.#atualizarPopoutsVisiveis();
    });
    popout.addEventListener("pointerleave", (evento) => {
      if (!this.#modoPerguntasElenco) return;
      if (this.#figuraFixa === id) return;
      const figura = this.#elencosEl?.querySelector(`[data-personagem="${id}"]`);
      if (figura?.contains(evento.relatedTarget)) return;
      if (popout.contains(evento.relatedTarget)) return;
      if (this.#figuraHover === id) {
        this.#figuraHover = null;
        this.#atualizarPopoutsVisiveis();
      }
    });

    return popout;
  }

  #obterCamadaPopouts() {
    if (!this.#elencosEl) return null;
    if (!this.#camadaPopoutsEl?.isConnected) {
      this.#camadaPopoutsEl = document.createElement("div");
      this.#camadaPopoutsEl.className = "dialogo__popouts-camada";
      this.#elencosEl.appendChild(this.#camadaPopoutsEl);
    }
    return this.#camadaPopoutsEl;
  }

  #eventoEntrouNoPopout(id, alvo) {
    if (!alvo) return false;
    const popout = this.#camadaPopoutsEl?.querySelector(
      `.dialogo__popout[data-personagem="${id}"]`
    );
    return Boolean(popout?.contains(alvo));
  }

  #posicionarPopout(figura, popout) {
    const elencos = this.#elencosEl;
    const wrap = figura?.querySelector(".dialogo__retrato-wrap");
    if (!elencos || !wrap || !popout) return;

    const gap = 7;
    const elRect = elencos.getBoundingClientRect();
    const wrapRect = wrap.getBoundingClientRect();

    popout.style.top = `${wrapRect.top - elRect.top + wrapRect.height * 0.24}px`;

    if (popout.classList.contains("dialogo__popout--direita")) {
      popout.style.left = `${wrapRect.right - elRect.left + gap}px`;
      popout.style.right = "auto";
    } else {
      popout.style.left = "auto";
      popout.style.right = `${elRect.right - wrapRect.left + gap}px`;
    }
  }

  #ligarReposicionamentoPopouts() {
    if (this.#reposicionarPopouts) return;
    this.#reposicionarPopouts = () => {
      if (!this.#modoPerguntasElenco) return;
      this.#atualizarPopoutsVisiveis();
    };
    window.addEventListener("resize", this.#reposicionarPopouts);
  }

  #desligarReposicionamentoPopouts() {
    if (!this.#reposicionarPopouts) return;
    window.removeEventListener("resize", this.#reposicionarPopouts);
    this.#reposicionarPopouts = null;
  }

  #entrarModoPerguntas(linha) {
    this.#modoPerguntasElenco = true;
    this.#perguntasElenco = linha.perguntasElenco || {};
    this.#figuraFixa = null;
    this.#figuraHover = null;
    this.#elencoPerguntasAtivo = new Set();
    this.#aguardandoCliqueElenco = false;
    this.#elencosEl?.classList.remove("esta-aguardando-clique");
    this.#elencosEl?.classList.add("esta-modo-perguntas");
    this.#ocultarBalao();

    const idsVisiveis = this.#elencoVisivelAnterior.length
      ? this.#elencoVisivelAnterior
      : linha.elenco || [];

    this.#elencoPerguntasAtivo = new Set(idsVisiveis);
    this.#renderizarElenco(idsVisiveis, null, { perguntavel: true });
    this.#ligarReposicionamentoPopouts();
    this.#nomeEl.hidden = true;
    this.#textoEl.textContent = "Passe o mouse sobre elas para fazer uma pergunta.";
    if (this.#botaoAvancar) this.#botaoAvancar.hidden = true;
    if (this.#botaoPular) this.#botaoPular.hidden = true;
  }

  #atualizarPopoutsVisiveis() {
    if (!this.#elencosEl) return;
    const camada = this.#obterCamadaPopouts();
    /** @type {Array<{ figura: Element, popout: Element, travada: boolean }>} */
    const abertos = [];

    for (const figura of this.#elencosEl.querySelectorAll("[data-personagem]")) {
      const id = figura.dataset.personagem;
      if (figura.classList.contains("esta-saindo")) continue;
      const popout =
        camada?.querySelector(`.dialogo__popout[data-personagem="${id}"]`) ||
        figura.querySelector(".dialogo__popout");
      const ativo = id === this.#figuraFixa || id === this.#figuraHover;
      figura.classList.toggle("esta-popout-aberto", ativo);
      figura.classList.toggle("esta-travada", id === this.#figuraFixa);

      if (!popout) continue;

      if (ativo) {
        popout.hidden = false;
        abertos.push({
          figura,
          popout,
          travada: id === this.#figuraFixa,
        });
      } else {
        popout.hidden = true;
        figura.querySelector(".dialogo__retrato-wrap")?.appendChild(popout);
      }
    }

    abertos.sort((a, b) => Number(a.travada) - Number(b.travada));
    for (const { figura, popout } of abertos) {
      camada?.appendChild(popout);
      this.#posicionarPopout(figura, popout);
    }
  }

  #aoEscolherPergunta(id, pergunta) {
    const personagem = obterPersonagem(id);
    if (!personagem || !pergunta) return;
    this.#figuraFixa = id;
    this.#figuraHover = id;
    this.#nomeEl.textContent = personagem.nomeCurto || personagem.nome;
    this.#nomeEl.hidden = false;
    this.#textoEl.textContent = pergunta.resposta;
    for (const botao of this.#elencosEl?.querySelector(
      `[data-personagem="${id}"]`
    )?.querySelectorAll(".dialogo__pergunta") || []) {
      botao.classList.toggle(
        "esta-respondida",
        botao.dataset.perguntaId === pergunta.id
      );
      botao.disabled = botao.dataset.perguntaId === pergunta.id;
    }
    this.#atualizarPopoutsVisiveis();
  }

  #aoSairPersonagem(id) {
    if (!this.#modoPerguntasElenco || !this.#elencoPerguntasAtivo.has(id)) return;

    const figura = this.#elencosEl?.querySelector(`[data-personagem="${id}"]`);
    if (!figura || figura.classList.contains("esta-saindo")) return;

    const popout =
      this.#camadaPopoutsEl?.querySelector(
        `.dialogo__popout[data-personagem="${id}"]`
      ) || figura.querySelector(".dialogo__popout");
    popout?.remove();

    if (this.#figuraFixa === id) this.#figuraFixa = null;
    if (this.#figuraHover === id) this.#figuraHover = null;

    this.#nomeEl.hidden = true;
    this.#textoEl.textContent = "Passe o mouse sobre elas para fazer uma pergunta.";

    figura.classList.remove("esta-popout-aberto", "esta-travada", "esta-perguntavel");
    figura.classList.add("esta-saindo");
    figura.style.pointerEvents = "none";

    let concluido = false;
    const concluirSaida = () => {
      if (concluido) return;
      concluido = true;
      figura.remove();
      this.#elencoPerguntasAtivo.delete(id);
      if (this.#elencoPerguntasAtivo.size === 0) {
        this.#encerrar();
        return;
      }
      this.#atualizarPopoutsVisiveis();
    };

    figura.addEventListener("transitionend", (evento) => {
      if (evento.target !== figura || evento.propertyName !== "opacity") return;
      concluirSaida();
    });
    window.setTimeout(concluirSaida, 480);
  }

  #obterRetrato(personagem, opcoes = {}) {
    const costas = Boolean(opcoes.costas);
    const expressao = opcoes.expressao || null;
    const chave = costas
      ? `${personagem.id}:costas`
      : expressao
        ? `${personagem.id}:${expressao}`
        : personagem.id;
    let img = this.#retratoCache.get(chave);
    if (!img) {
      img = document.createElement("img");
      img.className = "dialogo__retrato";
      img.decoding = "async";
      img.draggable = false;
      this.#retratoCache.set(chave, img);
    }
    const src = (() => {
      if (costas) {
        return (
          personagem.retratoCostas ||
          personagem.poses?.["back-shot"] ||
          personagem.retrato
        );
      }
      if (expressao && personagem.poses?.[expressao]) {
        return personagem.poses[expressao];
      }
      return personagem.retrato;
    })();
    img.src = src;
    img.alt = personagem.nome;
    img.classList.toggle("dialogo__retrato--costas", costas);
    img.classList.toggle(
      "dialogo__retrato--chroma-branco",
      Boolean(personagem.chromaBranco)
    );
    return img;
  }

  #aoCliqueElenco(evento) {
    if (this.#modoPerguntasElenco) {
      if (evento.target.closest(".dialogo__popout")) return;
      const figura = evento.target.closest("[data-personagem]");
      if (figura) {
        evento.stopPropagation();
        const id = figura.dataset.personagem;
        this.#figuraFixa = this.#figuraFixa === id ? null : id;
        this.#figuraHover = id;
        this.#atualizarPopoutsVisiveis();
      }
      return;
    }
    if (!this.#aguardandoCliqueElenco) return;
    const figura = evento.target.closest("[data-personagem]");
    if (!figura) return;
    evento.stopPropagation();
    this.#encerrar({ escolhaId: figura.dataset.personagem });
  }

  #aoTecladoElenco(evento) {
    if (!this.#aguardandoCliqueElenco) return;
    if (evento.key !== "Enter" && evento.key !== " ") return;
    const figura = evento.target.closest("[data-personagem]");
    if (!figura) return;
    evento.preventDefault();
    evento.stopPropagation();
    this.#encerrar({ escolhaId: figura.dataset.personagem });
  }

  #avancar() {
    if (!this.#resolvendo) return;
    if (this.#caixaOculta) {
      this.#definirCaixaOculta(false);
      return;
    }
    if (performance.now() < this.#avancavelEm) return;
    if (this.#aguardandoCliqueElenco || this.#modoPerguntasElenco) return;
    if (this.#linhas[this.#indice]?.escolhas?.length) return;
    const linhaAtual = this.#linhas[this.#indice];
    if (linhaAtual?.videoCena) this.#pararVideoCena();
    if (linhaAtual?.modoPerguntasElenco) {
      this.#entrarModoPerguntas(linhaAtual);
      return;
    }
    const proximo = this.#indice + 1;
    if (proximo >= this.#linhas.length) {
      this.#encerrar();
      return;
    }
    this.#indice = proximo;
    this.#avancavelEm = performance.now() + 280;
    this.#mostrarLinha(proximo);
    // Após rebuild do elenco/CG, reancora o foco para Space continuar funcionando
    requestAnimationFrame(() => this.#garantirFocoOverlay());
  }

  #pular() {
    if (!this.#resolvendo) return;
    if (this.#aguardandoCliqueElenco || this.#modoPerguntasElenco) return;
    if (this.#linhas[this.#indice]?.escolhas?.length) return;
    if (this.#linhas[this.#indice]?.videoCena) this.#pararVideoCena();
    const proximaEscolha = this.#linhas.findIndex(
      (linha, i) => i > this.#indice && linha.escolhas?.length
    );
    if (proximaEscolha >= 0) {
      this.#indice = proximaEscolha;
      this.#mostrarLinha(proximaEscolha);
      return;
    }
    this.#encerrar();
  }

  #encerrar(resultado) {
    if (this.#overlay.contains(document.activeElement)) {
      document.activeElement.blur();
    }
    this.#ocultarBalao();
    this.#overlay.classList.remove(
      "esta-visivel",
      "dialogo--silhueta",
      "esta-com-cg",
      "esta-elenco-sobre-cg",
      "esta-com-video",
      "esta-caixa-oculta",
      "esta-com-escolhas",
      "esta-balao-ativo"
    );
    this.#caixaOculta = false;
    if (this.#botaoMostrar) this.#botaoMostrar.hidden = true;
    if (this.#botaoOcultar) this.#botaoOcultar.hidden = false;
    this.#overlay.setAttribute("aria-hidden", "true");
    this.#overlay.hidden = true;
    this.#linhas = [];
    this.#indice = 0;
    this.#elencoVisivelAnterior = [];
    this.#ultimaExpressaoPorPersonagem.clear();
    this.#silhueta = false;
    this.#aguardandoCliqueElenco = false;
    this.#modoPerguntasElenco = false;
    this.#perguntasElenco = {};
    this.#figuraFixa = null;
    this.#figuraHover = null;
    this.#elencoPerguntasAtivo = new Set();
    this.#camadaPopoutsEl = null;
    this.#desligarReposicionamentoPopouts();
    this.#elencosEl?.classList.remove("esta-aguardando-clique", "esta-modo-perguntas");
    this.#aplicarFundo(null);
    this.#aplicarImagemCena(null);
    if (this.#escolhasEl) {
      this.#escolhasEl.replaceChildren();
      this.#escolhasEl.hidden = true;
    }
    if (this.#botaoAvancar) this.#botaoAvancar.hidden = false;
    if (this.#botaoPular) this.#botaoPular.hidden = false;
    if (this.#resolvendo) {
      const resolver = this.#resolvendo;
      this.#resolvendo = null;
      if (resultado?.abortado) {
        resolver(resultadoAbortado());
        return;
      }
      resolver(
        resultado?.escolhaId ? { escolhaId: resultado.escolhaId } : undefined
      );
    }
  }
}
