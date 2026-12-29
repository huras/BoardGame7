/** Shared board piece (player or enemy). */
export class Peca {
  #obterCelula;
  #el;
  #posicaoId;
  #id;
  #tipo;
  #movendo = false;
  #timerMovimento = 0;
  #hp;
  #hpMax;
  #str;
  #visao;
  #grupo = false;
  #encounterPacifico = false;
  #estacionario = false;
  #membros = [];
  #triboId = null;
  #aoDerrotarJogador = null;

  constructor({
    id,
    tipo = "jogador",
    obterCelula,
    posicaoInicial,
    rotulo = "Piece",
    hp = null,
    str = null,
    visao = null,
    grupo = false,
    encounterPacifico = false,
    estacionario = false,
    membros = null,
    triboId = null,
    aoDerrotarJogador = null,
  }) {
    this.#id = id;
    this.#tipo = encounterPacifico ? "encontro" : tipo;
    this.#obterCelula = obterCelula;
    this.#posicaoId = posicaoInicial;
    this.rotulo = rotulo;
    this.#hpMax = hp;
    this.#hp = hp;
    this.#str = str;
    this.#visao = visao;
    this.#grupo = Boolean(grupo);
    this.#encounterPacifico = Boolean(encounterPacifico);
    this.#estacionario = Boolean(estacionario);
    this.#membros = membros ? [...membros] : [];
    this.#triboId = triboId;
    this.#aoDerrotarJogador = aoDerrotarJogador;
  }

  get id() {
    return this.#id;
  }

  get tipo() {
    return this.#tipo;
  }

  get posicaoId() {
    return this.#posicaoId;
  }

  get estaMovendo() {
    return this.#movendo;
  }

  get hp() {
    return this.#hp;
  }

  get hpMax() {
    return this.#hpMax;
  }

  get str() {
    return this.#str;
  }

  get visao() {
    return this.#visao;
  }

  get derrotado() {
    return this.#hp != null && this.#hp <= 0;
  }

  get grupo() {
    return this.#grupo;
  }

  get encounterPacifico() {
    return this.#encounterPacifico;
  }

  get estacionario() {
    return this.#estacionario;
  }

  get membros() {
    return this.#membros;
  }

  get aoDerrotarJogador() {
    return this.#aoDerrotarJogador;
  }

  get triboId() {
    return this.#triboId;
  }

  comoOponente() {
    return {
      id: this.#id,
      nome: this.rotulo,
      str: this.#str,
      hp: this.#hp,
      cor: "vermelho",
      grupo: this.#grupo,
      membros: this.#membros,
      triboId: this.#triboId,
    };
  }

  aplicarDanoBatalha(hpRestante) {
    if (this.#hp == null) return;
    this.#hp = Math.max(0, hpRestante);
  }

  definirAlerta(ativo) {
    this.#el?.classList.toggle("esta-alerta", Boolean(ativo));
  }

  /** Rebind cell lookup after a board remount (same piece, new grid). */
  reatarObterCelula(obterCelula) {
    this.#obterCelula = obterCelula;
  }

  /** Instant relocate without hop animation (scenario transitions). */
  teleportarPara(idEspaco) {
    if (!idEspaco || !this.#el) return false;
    const destino = this.#obterCelula(idEspaco);
    if (!destino) return false;
    const origem = this.#obterCelula(this.#posicaoId);
    this.#atualizarOcupacao(origem, false);
    destino.appendChild(this.#el);
    this.#posicaoId = idEspaco;
    this.#atualizarOcupacao(destino, true);
    return true;
  }

  /** Detach from the grid without destroying the piece (board remount). */
  desanexar() {
    const celula = this.#obterCelula?.(this.#posicaoId);
    this.#atualizarOcupacao(celula, false);
    this.#el?.remove();
    this.definirAlerta(false);
  }

  removerDoTabuleiro() {
    const celula = this.#obterCelula(this.#posicaoId);
    this.#atualizarOcupacao(celula, false);
    this.#el?.remove();
    this.#hp = 0;
    this.definirAlerta(false);
  }

  montar() {
    const marcador = document.createElement("div");
    marcador.className = `peca peca--${this.#tipo}`;
    if (this.#grupo) {
      marcador.classList.add("peca--grupo");
    }
    if (this.#encounterPacifico) {
      marcador.classList.add("peca--encontro-pacifico");
    }
    if (this.#triboId) {
      marcador.classList.add(`peca--tribo-${this.#triboId}`);
      marcador.dataset.tribo = this.#triboId;
    }
    marcador.id = this.#id;
    marcador.dataset.pecaId = this.#id;
    marcador.dataset.tipo = this.#tipo;
    marcador.setAttribute("aria-hidden", "true");

    const quantidade = this.#grupo
      ? Math.max(2, this.#membros.length || 3)
      : 1;
    for (let i = 0; i < quantidade; i += 1) {
      const corpo = document.createElement("span");
      corpo.className = "peca__corpo";
      const triboMembro = this.#membros[i]?.triboId || this.#triboId;
      if (triboMembro) {
        corpo.classList.add(`peca__corpo--${triboMembro}`);
      }
      marcador.appendChild(corpo);
    }

    this.#el = marcador;
    this.#colocarEm(this.#posicaoId);
  }

  async moverPara(idEspaco) {
    if (!idEspaco || idEspaco === this.#posicaoId || this.#movendo) {
      return false;
    }

    const destino = this.#obterCelula(idEspaco);
    if (!destino) return false;

    this.#movendo = true;
    this.#el.classList.add("esta-movendo");

    const origem = this.#obterCelula(this.#posicaoId);
    this.#atualizarOcupacao(origem, false);

    destino.appendChild(this.#el);
    this.#posicaoId = idEspaco;
    this.#atualizarOcupacao(destino, true);

    await this.#aguardarAnimacao();

    this.#el?.classList.remove("esta-movendo");
    this.#movendo = false;
    return true;
  }

  interromperMovimento() {
    if (this.#timerMovimento) {
      window.clearTimeout(this.#timerMovimento);
      this.#timerMovimento = 0;
    }
    this.#el?.classList.remove("esta-movendo");
    this.#movendo = false;
  }

  destacar(ativo) {
    this.#el.classList.toggle("esta-selecionada", Boolean(ativo));
  }

  #colocarEm(idEspaco) {
    const celula = this.#obterCelula(idEspaco);
    if (!celula) {
      throw new Error(`Tile not found: ${idEspaco}`);
    }
    celula.appendChild(this.#el);
    this.#atualizarOcupacao(celula, true);
  }

  #atualizarOcupacao(celula, ocupada) {
    if (!celula) return;
    const classe =
      this.#tipo === "inimigo" ? "esta-ocupado-inimigo" : "esta-ocupado";
    celula.classList.toggle(classe, ocupada);

    const base = celula.dataset.rotuloBase;
    if (!base) return;

    if (ocupada) {
      const quem =
        this.#tipo === "inimigo" ? "enemy piece here" : "your piece is here";
      celula.setAttribute("aria-label", `${base}, ${quem}`);
    } else if (
      !celula.classList.contains("esta-ocupado") &&
      !celula.classList.contains("esta-ocupado-inimigo")
    ) {
      celula.setAttribute("aria-label", base);
    }
  }

  #aguardarAnimacao() {
    const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduzir) return Promise.resolve();
    return new Promise((resolver) => {
      this.#timerMovimento = window.setTimeout(() => {
        this.#timerMovimento = 0;
        resolver();
      }, 360);
    });
  }
}

export function saoAdjacentes(idA, idB) {
  const a = lerCoordenadas(idA);
  const b = lerCoordenadas(idB);
  if (!a || !b) return false;
  return Math.abs(a.linha - b.linha) + Math.abs(a.coluna - b.coluna) === 1;
}

export function obterIdsAdjacentes(idEspaco, existeId) {
  const atual = lerCoordenadas(idEspaco);
  if (!atual) return [];

  return [
    [atual.linha - 1, atual.coluna],
    [atual.linha + 1, atual.coluna],
    [atual.linha, atual.coluna - 1],
    [atual.linha, atual.coluna + 1],
  ]
    .map(([linha, coluna]) => `L${linha}-C${coluna}`)
    .filter((id) => existeId(id));
}

export function lerCoordenadas(idEspaco) {
  const match = /^L(\d+)-C(\d+)$/.exec(idEspaco);
  if (!match) return null;
  return { linha: Number(match[1]), coluna: Number(match[2]) };
}

export function distanciaManhattan(idA, idB) {
  const a = lerCoordenadas(idA);
  const b = lerCoordenadas(idB);
  if (!a || !b) return Infinity;
  return Math.abs(a.linha - b.linha) + Math.abs(a.coluna - b.coluna);
}

/** @deprecated use Peca */
export class PecaJogador extends Peca {
  constructor(opcoes) {
    super({
      id: "peca-jogador",
      tipo: "jogador",
      rotulo: "You",
      ...opcoes,
    });
  }
}
