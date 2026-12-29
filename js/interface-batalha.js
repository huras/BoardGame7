import { formatarStatsCarta } from "./dados-cartas.js";
import { obterPersonagem } from "./personagens.js";
import { resolverBatalhaAutomatica } from "./batalha.js";
import { resultadoAbortado } from "./fluxo.js";

const ATRASO_AUTO_MS = 420;

/**
 * Interactive turn-based battle UI.
 * Supports player fights and auto-resolved NPC (enemy piece vs card) fights.
 */
export class InterfaceBatalha {
  #overlay;
  #nomeEl;
  #statsEl;
  #cartaEl;
  #arteEl;
  #arteFallbackEl;
  #hpJogadorEl;
  #hpCriaturaEl;
  #nomeAtacanteEl;
  #nomeDefensorEl;
  #logEl;
  #botaoAtacar;
  #botaoAuto;
  #botaoResultado;
  #rotuloEl;
  #resultadoEl;

  #hpCriatura = 0;
  #hpCriaturaMax = 0;
  #strCriatura = 0;
  #statusJogador = null;
  #oponente = null;
  #resolvendo = null;
  #aguardandoAcao = null;
  #rotuloVitoria = "Continue";
  #rotuloDerrota = "Continue";
  #mensagemDerrota = "";
  #modoNpc = false;
  #autoJogador = false;
  #timerAuto = 0;
  #mensagemInicio = "";
  #nomeAtacante = "You";
  #nomeDefensor = "";
  #logLinhas = [];
  #faseResultado = false;
  #payloadResultado = null;
  #vitoriaResultado = false;
  #mensagemResultado = "";

  constructor(overlayEl) {
    this.#overlay = overlayEl;
    this.#rotuloEl = overlayEl.querySelector("[data-batalha-rotulo]");
    this.#cartaEl = overlayEl.querySelector("[data-batalha-carta]");
    this.#arteEl = overlayEl.querySelector("[data-batalha-arte]");
    this.#arteFallbackEl = overlayEl.querySelector("[data-batalha-arte-fallback]");
    this.#nomeEl = overlayEl.querySelector("[data-batalha-nome]");
    this.#statsEl = overlayEl.querySelector("[data-batalha-stats]");
    this.#hpJogadorEl = overlayEl.querySelector("[data-batalha-hp-jogador]");
    this.#hpCriaturaEl = overlayEl.querySelector("[data-batalha-hp-criatura]");
    this.#nomeAtacanteEl = overlayEl.querySelector("[data-batalha-nome-atacante]");
    this.#nomeDefensorEl = overlayEl.querySelector("[data-batalha-nome-defensor]");
    this.#logEl = overlayEl.querySelector("[data-batalha-log]");
    this.#botaoAtacar = overlayEl.querySelector("[data-batalha-atacar]");
    this.#botaoAuto = overlayEl.querySelector("[data-batalha-auto]");
    this.#botaoResultado = overlayEl.querySelector("[data-batalha-resultado]");
    this.#resultadoEl = overlayEl.querySelector("[data-batalha-resultado-texto]");

    this.#botaoAtacar?.addEventListener("click", () => this.#aoAtacar());
    this.#botaoAuto?.addEventListener("click", () => this.#alternarAutoJogador());
    this.#botaoResultado?.addEventListener("click", () => this.#fecharComResultado());
  }

  get estaAtiva() {
    return Boolean(this.#resolvendo);
  }

  serializar() {
    if (!this.#resolvendo) return null;
    return {
      tipo: "batalha",
      modoNpc: this.#modoNpc,
      autoJogador: this.#autoJogador,
      hpCriatura: this.#hpCriatura,
      hpCriaturaMax: this.#hpCriaturaMax,
      strCriatura: this.#strCriatura,
      oponente: this.#oponente,
      rotuloVitoria: this.#rotuloVitoria,
      rotuloDerrota: this.#rotuloDerrota,
      mensagemDerrota: this.#mensagemDerrota,
      mensagemInicio: this.#mensagemInicio,
      nomeAtacante: this.#nomeAtacante,
      nomeDefensor: this.#nomeDefensor,
      log: [...this.#logLinhas],
      faseResultado: this.#faseResultado,
      payloadResultado: this.#payloadResultado,
      vitoriaResultado: this.#vitoriaResultado,
      mensagemResultado: this.#mensagemResultado,
    };
  }

  abortar() {
    this.#pararTimerAuto();
    if (!this.#resolvendo) {
      this.#fecharOverlay();
      return;
    }
    this.#fecharForcado(resultadoAbortado());
  }

  pausar() {
    this.#pararTimerAuto();
  }

  retomar() {
    if (!this.#resolvendo || this.#faseResultado) return;
    if (this.#autoJogador && this.#statusJogador) {
      this.#agendarProximoAtaque();
    }
  }

  /**
   * Player (statusJogador) vs oponente. Player taps Attack each round.
   * @returns {Promise<{ vitoria: boolean, oponente: object, hpOponenteRestante: number, abortado?: boolean }>}
   */
  async iniciar({
    oponente,
    statusJogador,
    mensagemInicio,
    rotuloVitoria = "Continue",
    rotuloDerrota = "Continue",
    mensagemDerrota,
    estadoSalvo = null,
  }) {
    if (!oponente || oponente.str == null || oponente.hp == null) {
      return { vitoria: true, oponente, hpOponenteRestante: 0 };
    }

    if (this.#resolvendo) {
      this.#fecharForcado({
        vitoria: false,
        oponente: this.#oponente,
        hpOponenteRestante: this.#hpCriatura,
      });
    }

    this.#modoNpc = false;
    this.#oponente = oponente;
    this.#statusJogador = statusJogador;
    this.#hpCriaturaMax = estadoSalvo?.hpCriaturaMax ?? oponente.hp;
    this.#hpCriatura = estadoSalvo?.hpCriatura ?? oponente.hp;
    this.#strCriatura = oponente.str;
    this.#rotuloVitoria = rotuloVitoria;
    this.#rotuloDerrota = rotuloDerrota;
    this.#mensagemInicio = mensagemInicio || `${oponente.nome} engages you!`;
    this.#nomeAtacante = "You";
    this.#nomeDefensor = oponente.nome;
    this.#mensagemDerrota =
      mensagemDerrota || `Defeat. ${oponente.nome} overpowers you.`;

    this.#prepararPainel({
      cor: oponente.cor || "vermelho",
      nomeCarta: oponente.nome,
      stats: formatarStatsCarta(oponente),
      nomeAtacante: "You",
      nomeDefensor: oponente.nome,
      mensagem: this.#mensagemInicio,
      mostrarAtaque: !estadoSalvo?.faseResultado,
      arte: this.#resolverArteOponente(oponente),
      log: estadoSalvo?.log,
    });
    if (oponente.membros?.length && !estadoSalvo) {
      const nomes = oponente.membros.map((m) => m.nome).join(", ");
      this.#adicionarLog(`${oponente.membros.length} fighters: ${nomes}.`);
    }
    this.#atualizarBarrasJogador();
    if (estadoSalvo?.faseResultado) {
      this.#encerrar(
        estadoSalvo.vitoriaResultado,
        estadoSalvo.mensagemResultado,
        estadoSalvo.payloadResultado
      );
    } else if (estadoSalvo?.autoJogador) {
      this.#definirAutoJogador(true);
    }

    return this.#aguardarResolucao();
  }

  /**
   * Auto battle: board enemy piece vs animal card.
   * @returns {Promise<{
   *   vitoriaAtacante: boolean,
   *   hpAtacanteRestante: number,
   *   hpDefensorRestante: number,
   *   oponente: object,
   * }>}
   */
  async iniciarEntreNpcs({
    atacante,
    oponente,
    mensagemInicio,
    rotuloVitoria = "Continue",
    rotuloDerrota = "Continue",
    estadoSalvo = null,
  }) {
    if (!oponente || oponente.str == null || oponente.hp == null) {
      return {
        vitoriaAtacante: true,
        hpAtacanteRestante: atacante.hp,
        hpDefensorRestante: 0,
        oponente,
      };
    }

    if (this.#resolvendo) {
      this.#fecharForcado({
        vitoriaAtacante: false,
        hpAtacanteRestante: atacante.hp,
        hpDefensorRestante: oponente.hp,
        oponente,
      });
    }

    this.#modoNpc = true;
    this.#autoJogador = false;
    this.#oponente = oponente;
    this.#statusJogador = null;
    this.#rotuloVitoria = rotuloVitoria;
    this.#rotuloDerrota = rotuloDerrota;
    this.#mensagemInicio =
      mensagemInicio || `${atacante.nome} faces a wild ${oponente.nome}!`;
    this.#nomeAtacante = atacante.nome;
    this.#nomeDefensor = oponente.nome;

    this.#prepararPainel({
      cor: oponente.cor || "amarelo",
      nomeCarta: oponente.nome,
      stats: formatarStatsCarta(oponente),
      nomeAtacante: atacante.nome,
      nomeDefensor: oponente.nome,
      mensagem: this.#mensagemInicio,
      mostrarAtaque: false,
      arte: this.#resolverArteOponente(oponente),
      log: estadoSalvo?.log,
    });

    this.#hpJogadorEl.textContent = `${atacante.hp}/${atacante.hpMax ?? atacante.hp}`;
    this.#hpCriaturaEl.textContent = `${oponente.hp}/${oponente.hp}`;

    const promise = this.#aguardarResolucao();

    if (estadoSalvo?.faseResultado) {
      this.#encerrar(
        estadoSalvo.vitoriaResultado,
        estadoSalvo.mensagemResultado,
        estadoSalvo.payloadResultado
      );
      return promise;
    }

    this.#timerAuto = window.setTimeout(() => {
      this.#timerAuto = 0;
      this.#executarAutoNpc({ atacante, oponente });
    }, 350);

    return promise;
  }

  #executarAutoNpc({ atacante, oponente }) {
    const resultado = resolverBatalhaAutomatica({
      nomeAtacante: atacante.nome,
      strAtacante: atacante.str,
      hpAtacante: atacante.hp,
      nomeDefensor: oponente.nome,
      strDefensor: oponente.str,
      hpDefensor: oponente.hp,
    });

    this.#logEl.replaceChildren();
    resultado.log.forEach((linha) => this.#adicionarLog(linha));

    this.#hpJogadorEl.textContent = `${resultado.hpAtacanteFinal}/${atacante.hpMax ?? atacante.hp}`;
    this.#hpCriaturaEl.textContent = `${resultado.hpDefensorFinal}/${oponente.hp}`;

    const vitoria = resultado.vitoriaAtacante;
    const mensagem = vitoria
      ? `${atacante.nome} defeats the ${oponente.nome}.`
      : `The ${oponente.nome} drives ${atacante.nome} back.`;

    this.#encerrar(vitoria, mensagem, {
      vitoriaAtacante: vitoria,
      hpAtacanteRestante: resultado.hpAtacanteFinal,
      hpDefensorRestante: resultado.hpDefensorFinal,
      oponente,
    });
  }

  #prepararPainel({
    cor,
    nomeCarta,
    stats,
    nomeAtacante,
    nomeDefensor,
    mensagem,
    mostrarAtaque,
    arte = null,
    log = null,
  }) {
    this.#pararTimerAuto();
    this.#autoJogador = false;
    this.#cartaEl.dataset.cor = cor;
    this.#nomeEl.textContent = nomeCarta;
    this.#statsEl.textContent = stats;
    this.#aplicarArte(arte, nomeCarta);
    if (this.#nomeAtacanteEl) this.#nomeAtacanteEl.textContent = nomeAtacante;
    if (this.#nomeDefensorEl) this.#nomeDefensorEl.textContent = nomeDefensor;
    this.#rotuloEl.textContent = "Battle";
    this.#resultadoEl.hidden = true;
    this.#resultadoEl.textContent = "";
    this.#botaoResultado.hidden = true;
    this.#botaoAtacar.hidden = !mostrarAtaque;
    this.#botaoAtacar.disabled = !mostrarAtaque;
    if (this.#botaoAuto) {
      this.#botaoAuto.hidden = !mostrarAtaque;
      this.#botaoAuto.disabled = !mostrarAtaque;
      this.#botaoAuto.classList.remove("esta-ativo");
      this.#botaoAuto.textContent = "Auto";
      this.#botaoAuto.setAttribute("aria-pressed", "false");
    }
    this.#logEl.replaceChildren();
    this.#logLinhas = [];
    if (log?.length) {
      for (const linha of log) this.#adicionarLog(linha);
    } else {
      this.#adicionarLog(mensagem);
    }

    this.#faseResultado = false;
    this.#payloadResultado = null;

    this.#overlay.hidden = false;
    this.#overlay.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
      this.#overlay.classList.add("esta-visivel");
    });

    if (mostrarAtaque) {
      this.#botaoAtacar.focus();
    }
  }

  #resolverArteOponente(oponente) {
    if (!oponente) return "";
    if (oponente.arte) return oponente.arte;
    if (oponente.retrato) return oponente.retrato;
    for (const membro of oponente.membros || []) {
      const personagem = obterPersonagem(membro.id) || membro;
      if (personagem?.retrato) return personagem.retrato;
    }
    if (oponente.personagemId) {
      return obterPersonagem(oponente.personagemId)?.retrato || "";
    }
    return "";
  }

  #aplicarArte(fonte, nome) {
    if (!this.#arteEl) return;
    const src = String(fonte || "").trim();
    this.#arteEl.onload = null;
    this.#arteEl.onerror = null;
    if (!src) {
      this.#arteEl.removeAttribute("src");
      this.#arteEl.hidden = true;
      this.#arteEl.alt = "";
      if (this.#arteFallbackEl) this.#arteFallbackEl.hidden = false;
      return;
    }
    this.#arteEl.alt = nome || "";
    this.#arteEl.hidden = true;
    if (this.#arteFallbackEl) this.#arteFallbackEl.hidden = false;
    this.#arteEl.onload = () => {
      this.#arteEl.hidden = false;
      if (this.#arteFallbackEl) this.#arteFallbackEl.hidden = true;
    };
    this.#arteEl.onerror = () => {
      this.#arteEl.hidden = true;
      if (this.#arteFallbackEl) this.#arteFallbackEl.hidden = false;
    };
    this.#arteEl.src = src;
  }

  #aguardarResolucao() {
    return new Promise((resolver) => {
      this.#resolvendo = resolver;
    });
  }

  #alternarAutoJogador() {
    if (!this.#statusJogador || this.#modoNpc || this.#faseResultado) return;
    this.#definirAutoJogador(!this.#autoJogador);
  }

  #definirAutoJogador(ativo) {
    this.#autoJogador = Boolean(ativo);
    if (this.#botaoAuto) {
      this.#botaoAuto.classList.toggle("esta-ativo", this.#autoJogador);
      this.#botaoAuto.textContent = this.#autoJogador ? "Stop" : "Auto";
      this.#botaoAuto.setAttribute(
        "aria-pressed",
        this.#autoJogador ? "true" : "false"
      );
    }
    if (this.#autoJogador) {
      this.#adicionarLog("Auto battle on.");
      this.#agendarProximoAtaque();
    } else {
      this.#pararTimerAuto();
      this.#adicionarLog("Auto battle off.");
    }
  }

  #agendarProximoAtaque() {
    this.#pararTimerAuto();
    if (!this.#autoJogador || this.#faseResultado || !this.#statusJogador) return;
    this.#timerAuto = window.setTimeout(() => {
      this.#timerAuto = 0;
      if (!this.#autoJogador || this.#faseResultado) return;
      this.#aoAtacar();
      if (this.#autoJogador && !this.#faseResultado) {
        this.#agendarProximoAtaque();
      }
    }, ATRASO_AUTO_MS);
  }

  #pararTimerAuto() {
    if (this.#timerAuto) {
      window.clearTimeout(this.#timerAuto);
      this.#timerAuto = 0;
    }
  }

  #aoAtacar() {
    if (!this.#statusJogador || this.#botaoAtacar.disabled || this.#modoNpc) {
      return;
    }
    if (this.#faseResultado) return;

    const nome = this.#oponente.nome;
    const dano = this.#statusJogador.str;
    this.#hpCriatura = Math.max(0, this.#hpCriatura - dano);
    this.#adicionarLog(
      `You strike for ${dano}. ${nome} HP ${this.#hpCriatura}/${this.#hpCriaturaMax}.`
    );
    this.#atualizarBarrasJogador();

    if (this.#hpCriatura <= 0) {
      this.#encerrar(true, `Victory! You defeated ${nome}.`, {
        vitoria: true,
        oponente: this.#oponente,
        hpOponenteRestante: 0,
      });
      return;
    }

    const contra = this.#strCriatura;
    this.#statusJogador.receberDano(contra);
    this.#adicionarLog(
      `${nome} hits for ${contra}. Your HP ${this.#statusJogador.hp}/${this.#statusJogador.hpMax}.`
    );
    this.#atualizarBarrasJogador();

    if (this.#statusJogador.derrotado) {
      this.#encerrar(false, this.#mensagemDerrota, {
        vitoria: false,
        oponente: this.#oponente,
        hpOponenteRestante: this.#hpCriatura,
      });
    }
  }

  #encerrar(vitoria, mensagem, payload) {
    this.#pararTimerAuto();
    this.#autoJogador = false;
    if (this.#botaoAuto) {
      this.#botaoAuto.hidden = true;
      this.#botaoAuto.disabled = true;
      this.#botaoAuto.classList.remove("esta-ativo");
      this.#botaoAuto.textContent = "Auto";
      this.#botaoAuto.setAttribute("aria-pressed", "false");
    }
    this.#faseResultado = true;
    this.#vitoriaResultado = vitoria;
    this.#mensagemResultado = mensagem;
    this.#payloadResultado = payload;
    this.#botaoAtacar.disabled = true;
    this.#botaoAtacar.hidden = true;
    this.#resultadoEl.hidden = false;
    this.#resultadoEl.textContent = mensagem;
    this.#resultadoEl.dataset.resultado = vitoria ? "vitoria" : "derrota";
    this.#botaoResultado.hidden = false;
    this.#botaoResultado.textContent = vitoria
      ? this.#rotuloVitoria
      : this.#rotuloDerrota;
    this.#botaoResultado.focus();
    this.#aguardandoAcao = payload;
  }

  #fecharComResultado() {
    if (!this.#aguardandoAcao || !this.#resolvendo) return;
    const resultado = this.#aguardandoAcao;
    this.#aguardandoAcao = null;
    this.#fecharOverlay();
    const resolver = this.#resolvendo;
    this.#resolvendo = null;
    resolver(resultado);
  }

  #fecharForcado(resultado) {
    this.#fecharOverlay();
    if (this.#resolvendo) {
      const resolver = this.#resolvendo;
      this.#resolvendo = null;
      resolver(resultado);
    }
  }

  #fecharOverlay() {
    this.#pararTimerAuto();
    this.#autoJogador = false;
    this.#faseResultado = false;
    this.#payloadResultado = null;
    this.#aguardandoAcao = null;
    this.#overlay.classList.remove("esta-visivel");
    this.#overlay.setAttribute("aria-hidden", "true");
    this.#overlay.hidden = true;
  }

  #atualizarBarrasJogador() {
    if (this.#hpJogadorEl && this.#statusJogador) {
      this.#hpJogadorEl.textContent = `${this.#statusJogador.hp}/${this.#statusJogador.hpMax}`;
    }
    if (this.#hpCriaturaEl) {
      this.#hpCriaturaEl.textContent = `${this.#hpCriatura}/${this.#hpCriaturaMax}`;
    }
  }

  #adicionarLog(texto) {
    this.#logLinhas.push(texto);
    const linha = document.createElement("p");
    linha.className = "batalha__log-linha";
    linha.textContent = texto;
    this.#logEl.appendChild(linha);
    this.#logEl.scrollTop = this.#logEl.scrollHeight;
  }
}
