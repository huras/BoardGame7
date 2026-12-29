const CHAVE_PREFS = "boardgame7-bgm";
const VOLUME_PADRAO = 0.42;
const PASSO_VOLUME = 0.1;

function carregarPrefs() {
  try {
    const bruto = localStorage.getItem(CHAVE_PREFS);
    if (!bruto) return null;
    return JSON.parse(bruto);
  } catch {
    return null;
  }
}

function salvarPrefs(estado) {
  try {
    localStorage.setItem(
      CHAVE_PREFS,
      JSON.stringify({
        volume: estado.volume,
        mudo: estado.mudo,
      })
    );
  } catch {
    // Ignore quota / private-mode failures.
  }
}

function normalizarFaixas(fonte) {
  if (Array.isArray(fonte)) {
    return fonte.filter((f) => typeof f === "string" && f.length > 0);
  }
  if (typeof fonte === "string" && fonte.length > 0) {
    return [fonte];
  }
  return [];
}

function chaveFaixas(faixas) {
  return faixas.join("|");
}

/**
 * Scenario BGM: single looping track, or A/B playlist that advances on end.
 */
export class MusicaFundo {
  #audio;
  #faixas = [];
  #indice = 0;
  #fonteAtual = null;
  #volume = VOLUME_PADRAO;
  #mudo = false;
  #desbloqueado = false;
  #pendente = null;
  #aoMudar = null;

  constructor({ volume = VOLUME_PADRAO, aoMudar } = {}) {
    const prefs = carregarPrefs();
    this.#volume = this.#limitar(
      prefs?.volume != null ? Number(prefs.volume) : volume
    );
    this.#mudo = Boolean(prefs?.mudo);
    this.#aoMudar = aoMudar;

    this.#audio = new Audio();
    this.#audio.preload = "auto";
    this.#audio.addEventListener("ended", () => this.#aoTerminarFaixa());
    this.#aplicarVolumeNoAudio();
  }

  get volume() {
    return this.#volume;
  }

  get mudo() {
    return this.#mudo;
  }

  get volumeEfetivo() {
    return this.#mudo ? 0 : this.#volume;
  }

  estado() {
    return {
      volume: this.#volume,
      mudo: this.#mudo,
      volumeEfetivo: this.volumeEfetivo,
      percentual: Math.round(this.#volume * 100),
    };
  }

  /**
   * Queues / switches track(s). Starts after the first user gesture if needed.
   * @param {string | string[] | null | undefined} fonte
   */
  tocar(fonte) {
    const faixas = normalizarFaixas(fonte);
    if (!faixas.length) {
      this.parar();
      return;
    }

    const chave = chaveFaixas(faixas);
    if (chave === this.#fonteAtual && !this.#audio.paused) {
      return;
    }

    const mesmaLista = chave === this.#fonteAtual;
    this.#fonteAtual = chave;
    this.#faixas = faixas;
    this.#pendente = chave;

    if (!mesmaLista) {
      this.#indice = 0;
      this.#carregarFaixaAtual();
    }

    if (this.#desbloqueado) {
      this.#tentarTocar();
    } else {
      this.#aguardarGesto();
    }
  }

  parar() {
    this.#pendente = null;
    this.#fonteAtual = null;
    this.#faixas = [];
    this.#indice = 0;
    this.#audio.pause();
    this.#audio.removeAttribute("src");
  }

  definirVolume(valor) {
    this.#volume = this.#limitar(valor);
    if (this.#volume > 0 && this.#mudo) {
      this.#mudo = false;
    }
    this.#aplicarVolumeNoAudio();
    this.#notificar();
  }

  aumentar(passo = PASSO_VOLUME) {
    this.definirVolume(this.#volume + passo);
  }

  reduzir(passo = PASSO_VOLUME) {
    this.definirVolume(this.#volume - passo);
  }

  definirMudo(mudo) {
    this.#mudo = Boolean(mudo);
    this.#aplicarVolumeNoAudio();
    this.#notificar();
  }

  alternarMudo() {
    this.definirMudo(!this.#mudo);
  }

  #carregarFaixaAtual() {
    const faixa = this.#faixas[this.#indice];
    if (!faixa) return;
    this.#audio.loop = this.#faixas.length === 1;
    this.#audio.src = faixa;
    this.#audio.load();
  }

  #aoTerminarFaixa() {
    if (this.#faixas.length <= 1) return;
    this.#indice = (this.#indice + 1) % this.#faixas.length;
    this.#carregarFaixaAtual();
    if (this.#desbloqueado) {
      this.#tentarTocar();
    }
  }

  #limitar(valor) {
    const n = Number(valor);
    if (!Number.isFinite(n)) return VOLUME_PADRAO;
    return Math.min(1, Math.max(0, Math.round(n * 100) / 100));
  }

  #aplicarVolumeNoAudio() {
    this.#audio.volume = this.volumeEfetivo;
    this.#audio.muted = this.#mudo;
  }

  #notificar() {
    const estado = this.estado();
    salvarPrefs(estado);
    this.#aoMudar?.(estado);
  }

  #aguardarGesto() {
    if (this.#desbloqueado) return;

    const liberar = () => {
      this.#desbloqueado = true;
      window.removeEventListener("pointerdown", liberar);
      window.removeEventListener("keydown", liberar);
      if (this.#pendente) {
        this.#tentarTocar();
      }
    };

    window.addEventListener("pointerdown", liberar, { once: true });
    window.addEventListener("keydown", liberar, { once: true });
  }

  async #tentarTocar() {
    if (!this.#fonteAtual) return;
    try {
      await this.#audio.play();
    } catch (erro) {
      this.#desbloqueado = false;
      this.#aguardarGesto();
      console.info("[bgm] Waiting for user gesture to start music.");
    }
  }
}
