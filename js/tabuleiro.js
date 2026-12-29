import { CAPACIDADE_TILE } from "./dados-cartas.js";
import { montarEspacosDoCenario } from "./dados-espacos.js";
import { obterIdsAlcancaveis } from "./caminho.js";
import { lerCoordenadas } from "./peca-jogador.js";

export class Tabuleiro {
  #grade;
  #hud;
  #cenario;
  #espacos = new Map();
  #selecionado = null;
  #aoSelecionar;
  #aoMoverPedido;
  #obterPosicaoPeca;
  #obterMovimentoRestante;
  #obterTilesBloqueados;
  #alcancaveis = new Set();
  #visaoInimiga = new Set();
  #visaoAlerta = new Set();
  #obterCartasNoEspaco;
  #obterEspacoLivre;
  #obterChancesDrop;
  #aoEncerrarTurno;
  #aoAcampar;
  #hoverId = null;

  constructor({
    grade,
    hud,
    cenario,
    aoSelecionar,
    aoMoverPedido,
    obterPosicaoPeca,
    obterCartasNoEspaco,
    obterEspacoLivre,
    obterChancesDrop,
    obterMovimentoRestante,
    obterTilesBloqueados,
    aoEncerrarTurno,
    aoAcampar,
  }) {
    this.#grade = grade;
    this.#hud = hud;
    this.#cenario = cenario;
    this.#aoSelecionar = aoSelecionar;
    this.#aoMoverPedido = aoMoverPedido;
    this.#obterPosicaoPeca = obterPosicaoPeca;
    this.#obterCartasNoEspaco = obterCartasNoEspaco;
    this.#obterEspacoLivre = obterEspacoLivre;
    this.#obterChancesDrop = obterChancesDrop;
    this.#obterMovimentoRestante = obterMovimentoRestante;
    this.#obterTilesBloqueados = obterTilesBloqueados;
    this.#aoEncerrarTurno = aoEncerrarTurno;
    this.#aoAcampar = aoAcampar;
  }

  montar() {
    this.#ligarEventos();
    this.#reconstruirGrade();
  }

  /** Swap scenario art/size and rebuild the grid (keeps the same handlers). */
  remountar(cenario) {
    this.#cenario = cenario;
    this.#selecionado = null;
    this.#alcancaveis.clear();
    this.#reconstruirGrade();
  }

  #ligarEventos() {
    this.#grade.addEventListener("click", this.#aoCliqueGrade);
    this.#grade.addEventListener("keydown", this.#aoTecladoGrade);
    this.#grade.addEventListener("pointerover", this.#aoPointerOver);
    this.#grade.addEventListener("pointerout", this.#aoPointerOut);
    this.#hud.botaoMover?.addEventListener("click", this.#aoCliqueMover);
    this.#hud.botaoFimTurno?.addEventListener("click", () => {
      this.#aoEncerrarTurno?.();
    });
    this.#hud.botaoAcampar?.addEventListener("click", () => {
      this.#aoAcampar?.();
    });
  }

  #reconstruirGrade() {
    const colunas = this.#cenario.colunas;
    const linhas = this.#cenario.linhas;

    this.#grade.style.setProperty("--grade-colunas", String(colunas));
    this.#grade.style.setProperty("--grade-linhas", String(linhas));
    this.#grade.setAttribute("aria-rowcount", String(linhas));
    this.#grade.setAttribute("aria-colcount", String(colunas));

    const fragmento = document.createDocumentFragment();
    const lista = montarEspacosDoCenario(this.#cenario);
    this.#espacos.clear();
    this.#visaoInimiga.clear();
    this.#visaoAlerta.clear();
    this.#alcancaveis.clear();

    lista.forEach((espaco) => {
      const botao = this.#criarBotao(espaco);
      this.#espacos.set(espaco.id, { dados: espaco, el: botao });
      fragmento.appendChild(botao);
    });

    this.#grade.replaceChildren(fragmento);
  }

  /**
   * Paints Manhattan vision radii for enemies.
   * @param {Array<{ posicaoId: string, visao?: number, alerta?: boolean }>} inimigos
   */
  atualizarRadiosVisao(inimigos = []) {
    this.#visaoInimiga.forEach((id) => {
      this.#espacos
        .get(id)
        ?.el?.classList.remove("esta-visao-inimigo", "esta-visao-alerta");
    });
    this.#visaoInimiga.clear();
    this.#visaoAlerta.clear();

    const cobertura = new Map();

    for (const inimigo of inimigos) {
      if (!inimigo?.posicaoId) continue;
      const origem = lerCoordenadas(inimigo.posicaoId);
      if (!origem) continue;

      const alcance = Math.max(0, Number(inimigo.visao) || 0);
      const alerta = Boolean(inimigo.alerta);

      for (let dl = -alcance; dl <= alcance; dl += 1) {
        for (let dc = -alcance; dc <= alcance; dc += 1) {
          if (Math.abs(dl) + Math.abs(dc) > alcance) continue;
          const id = `L${origem.linha + dl}-C${origem.coluna + dc}`;
          if (!this.#espacos.has(id)) continue;
          const atual = cobertura.get(id) || { alerta: false };
          if (alerta) atual.alerta = true;
          cobertura.set(id, atual);
        }
      }
    }

    cobertura.forEach((estado, id) => {
      const el = this.#espacos.get(id)?.el;
      if (!el) return;
      el.classList.add("esta-visao-inimigo");
      this.#visaoInimiga.add(id);
      if (estado.alerta) {
        el.classList.add("esta-visao-alerta");
        this.#visaoAlerta.add(id);
      }
    });
  }

  #podeEntrarJogador = (id) => {
    if (!this.existeEspaco(id)) return false;
    const bloqueados = this.#obterTilesBloqueados?.() || new Set();
    const posicao = this.#obterPosicaoPeca?.();
    if (id === posicao) return true;
    return !bloqueados.has(id);
  };

  obterIdsEspacos() {
    return [...this.#espacos.entries()]
      .filter(([, entrada]) => entrada.dados?.ativo !== false)
      .map(([id]) => id);
  }

  marcarCartasNosEspacos(idsComCarta) {
    const comCarta = new Set(idsComCarta);
    this.#espacos.forEach(({ el }, id) => {
      const tem = comCarta.has(id);
      el.classList.toggle("tem-carta", tem);
      if (!tem) {
        el.querySelector(".espaco__cartas")?.remove();
        return;
      }
      this.#desenharCartasNoEspaco(el, this.#obterCartasNoEspaco?.(id) || []);
    });
  }

  /** Reconcilia as miniaturas da casa, uma por carta, reaproveitando nós iguais. */
  #desenharCartasNoEspaco(el, cartas) {
    let pilha = el.querySelector(".espaco__cartas");
    if (!pilha) {
      pilha = document.createElement("span");
      pilha.className = "espaco__cartas";
      pilha.setAttribute("aria-hidden", "true");
      el.appendChild(pilha);
    }

    pilha.dataset.total = String(cartas.length);

    const existentes = [...pilha.querySelectorAll(".espaco__carta")];
    for (let i = cartas.length; i < existentes.length; i += 1) {
      existentes[i].remove();
    }

    cartas.forEach((carta, indice) => {
      this.#desenharCartaNoEspaco(pilha, carta, indice);
    });
  }

  /** Miniatura da carta com arte dentro do tile (reaproveita o nó se for a mesma carta). */
  #desenharCartaNoEspaco(pilha, carta, indice) {
    const chave = String(carta?.id || carta?.cartaId || "");
    let marcador = pilha.querySelectorAll(".espaco__carta")[indice] || null;
    if (marcador && marcador.dataset.chave === chave) return;

    if (!marcador) {
      marcador = document.createElement("span");
      marcador.className = "espaco__carta";

      const arte = document.createElement("img");
      arte.className = "espaco__carta-img";
      arte.alt = "";
      arte.decoding = "async";
      arte.draggable = false;
      arte.hidden = true;

      const sigla = document.createElement("span");
      sigla.className = "espaco__carta-sigla";

      marcador.append(arte, sigla);
      pilha.appendChild(marcador);
    }

    marcador.dataset.chave = chave;
    marcador.dataset.cor = carta?.cor || "vermelho";
    marcador.dataset.indice = String(indice);

    const nome = String(carta?.nome || "");
    const sigla = marcador.querySelector(".espaco__carta-sigla");
    if (sigla) sigla.textContent = nome.slice(0, 2).toUpperCase();

    const img = marcador.querySelector(".espaco__carta-img");
    if (!img) return;

    const arte = carta?.arte || "";
    img.onload = () => {
      img.hidden = false;
    };
    img.onerror = () => {
      img.hidden = true;
      img.removeAttribute("src");
    };

    if (!arte) {
      img.hidden = true;
      img.removeAttribute("src");
      return;
    }

    img.hidden = true;
    img.src = arte;
    if (img.complete && img.naturalWidth > 0) img.hidden = false;
  }

  limparCartaDoEspaco(idEspaco) {
    const entrada = this.#espacos.get(idEspaco);
    if (!entrada) return;
    const restantes = this.#obterCartasNoEspaco?.(idEspaco) || [];
    if (restantes.length) {
      this.#desenharCartasNoEspaco(entrada.el, restantes);
      return;
    }
    entrada.el.classList.remove("tem-carta");
    entrada.el.querySelector(".espaco__cartas")?.remove();
  }

  obterCelula(id) {
    return this.#espacos.get(id)?.el || null;
  }

  existeEspaco(id) {
    const dados = this.#espacos.get(id)?.dados;
    return Boolean(dados) && dados.ativo !== false;
  }

  obterDados(id) {
    return this.#espacos.get(id)?.dados || null;
  }

  estaAlcancavel(id) {
    return this.#alcancaveis.has(id);
  }

  selecionar(id) {
    if (!id || !this.existeEspaco(id)) return;

    if (this.#selecionado) {
      const anterior = this.#espacos.get(this.#selecionado);
      anterior?.el.classList.remove("esta-selecionado");
      anterior?.el.setAttribute("aria-pressed", "false");
    }

    const atual = this.#espacos.get(id);
    atual.el.classList.add("esta-selecionado");
    atual.el.setAttribute("aria-pressed", "true");
    this.#selecionado = id;
    this.#atualizarHud(atual.dados);
    this.#aoSelecionar?.(atual.dados);
  }

  atualizarAlcancaveis(posicaoPecaId) {
    this.#alcancaveis.forEach((id) => {
      this.#espacos.get(id)?.el.classList.remove("esta-alcancavel");
    });
    this.#alcancaveis.clear();

    const restante = this.#obterMovimentoRestante?.() ?? 0;
    if (restante > 0 && posicaoPecaId) {
      const ids = obterIdsAlcancaveis(
        posicaoPecaId,
        restante,
        this.#podeEntrarJogador
      );
      ids.forEach((id) => {
        this.#espacos.get(id)?.el.classList.add("esta-alcancavel");
        this.#alcancaveis.add(id);
      });
    }

    if (this.#selecionado) {
      const dados = this.obterDados(this.#selecionado);
      if (dados) this.#atualizarHud(dados);
    } else {
      this.#atualizarBotoesAcao(null);
    }
  }

  atualizarPainelTurno({
    numero,
    dia,
    ano,
    periodo,
    movimentoTotal,
    movimentoRestante,
    fase,
    inimigosAtivos = false,
  }) {
    const diaAtual = dia ?? ano ?? numero;
    if (this.#hud.turnoNumero) {
      this.#hud.turnoNumero.textContent = String(diaAtual);
    }
    if (this.#hud.dadoValor) {
      this.#hud.dadoValor.textContent = String(movimentoTotal);
      this.#hud.dadoValor.classList.remove("esta-rolando");
      void this.#hud.dadoValor.offsetWidth;
      this.#hud.dadoValor.classList.add("esta-rolando");
    }
    if (this.#hud.movimentoRestante) {
      this.#hud.movimentoRestante.textContent = String(movimentoRestante);
    }
    if (this.#hud.faseTurno) {
      const rotuloPeriodo = periodo || fase || "Day";
      this.#hud.faseTurno.textContent = inimigosAtivos
        ? `${rotuloPeriodo} · enemies`
        : rotuloPeriodo;
    }
    if (this.#hud.botaoFimTurno) {
      const bloqueado =
        inimigosAtivos || fase === "Night" || fase === "Enemies";
      this.#hud.botaoFimTurno.hidden = bloqueado;
      this.#hud.botaoFimTurno.disabled = bloqueado;
    }
    if (this.#hud.botaoAcampar) {
      const bloqueado =
        inimigosAtivos || fase === "Night" || fase === "Enemies";
      this.#hud.botaoAcampar.hidden = bloqueado;
      this.#hud.botaoAcampar.disabled = bloqueado;
    }
  }

  #criarBotao(espaco) {
    const botao = document.createElement("button");
    botao.type = "button";
    const ativo = espaco.ativo !== false;
    botao.className = ativo ? "espaco" : "espaco espaco--vazio";
    botao.id = espaco.id;
    botao.dataset.terreno = espaco.terreno;
    botao.dataset.id = espaco.id;
    botao.setAttribute("role", "gridcell");
    botao.setAttribute("aria-rowindex", String(espaco.linha + 1));
    botao.setAttribute("aria-colindex", String(espaco.coluna + 1));
    botao.setAttribute("aria-pressed", "false");

    if (!ativo) {
      botao.disabled = true;
      botao.tabIndex = -1;
      botao.setAttribute("aria-hidden", "true");
      botao.setAttribute("aria-label", "Abismo");
      return botao;
    }

    const rotuloBase = `${espaco.rotulo}, ${espaco.nome}, ${espaco.terreno}`;
    botao.dataset.rotuloBase = rotuloBase;
    botao.setAttribute("aria-label", rotuloBase);

    const rotulo = document.createElement("span");
    rotulo.className = "espaco__rotulo";
    rotulo.textContent = espaco.rotulo;
    rotulo.setAttribute("aria-hidden", "true");
    botao.appendChild(rotulo);

    return botao;
  }

  #aoPointerOver = (evento) => {
    const alvo = evento.target.closest(".espaco");
    if (!alvo) return;
    const id = alvo.dataset.id;
    if (!id || id === this.#hoverId) return;
    this.#hoverId = id;
    const dados = this.#espacos.get(id)?.dados;
    if (dados) this.#atualizarHud(dados);
  };

  #aoPointerOut = (evento) => {
    const de = evento.target.closest(".espaco");
    if (!de) return;
    const para = evento.relatedTarget?.closest?.(".espaco");
    if (para && para === de) return;
    if (para?.dataset?.id) return;
    this.#hoverId = null;
    if (this.#selecionado) {
      const dados = this.#espacos.get(this.#selecionado)?.dados;
      if (dados) this.#atualizarHud(dados);
    }
  };

  #aoCliqueGrade = (evento) => {
    const alvo = evento.target.closest(".espaco");
    if (!alvo || alvo.classList.contains("espaco--vazio")) return;
    evento.stopPropagation();

    const id = alvo.dataset.id;
    if (!this.existeEspaco(id)) return;
    const posicaoPeca = this.#obterPosicaoPeca?.();

    if (posicaoPeca && id !== posicaoPeca && this.#alcancaveis.has(id)) {
      this.selecionar(id);
      this.#aoMoverPedido?.(id);
      return;
    }

    this.selecionar(id);
  };

  #aoCliqueMover = () => {
    if (!this.#selecionado) return;
    if (!this.#alcancaveis.has(this.#selecionado)) return;
    this.#aoMoverPedido?.(this.#selecionado);
  };

  #aoTecladoGrade = (evento) => {
    const atual = evento.target.closest(".espaco");
    if (!atual) return;

    const dados = this.#espacos.get(atual.dataset.id)?.dados;
    if (!dados) return;

    let destino = null;

    switch (evento.key) {
      case "ArrowRight":
        destino = this.#vizinho(dados.linha, dados.coluna + 1);
        break;
      case "ArrowLeft":
        destino = this.#vizinho(dados.linha, dados.coluna - 1);
        break;
      case "ArrowDown":
        destino = this.#vizinho(dados.linha + 1, dados.coluna);
        break;
      case "ArrowUp":
        destino = this.#vizinho(dados.linha - 1, dados.coluna);
        break;
      case "Enter":
      case " ":
        evento.preventDefault();
        if (this.#alcancaveis.has(dados.id)) {
          this.#aoMoverPedido?.(dados.id);
        } else {
          this.selecionar(dados.id);
        }
        return;
      default:
        return;
    }

    if (destino) {
      evento.preventDefault();
      destino.el.focus();
    }
  };

  #vizinho(linha, coluna) {
    const id = `L${linha}-C${coluna}`;
    if (!this.existeEspaco(id)) return null;
    return this.#espacos.get(id) || null;
  }

  #atualizarHud(espaco) {
    const posicaoPeca = this.#obterPosicaoPeca?.();
    const ePosicaoAtual = posicaoPeca === espaco.id;
    const restante = this.#obterMovimentoRestante?.() ?? 0;
    const podeMover = this.#alcancaveis.has(espaco.id);

    this.#hud.rotulo.textContent = ePosicaoAtual ? "Your position" : espaco.terreno;
    this.#hud.titulo.textContent = `${espaco.rotulo} · ${espaco.nome}`;
    this.#hud.descricao.textContent = ePosicaoAtual
      ? restante > 0
        ? `Tap a highlighted tile to spend movement (${restante} left).`
        : "No movement left. End year to let night fall."
      : espaco.descricao;
    this.#hud.meta.hidden = false;

    const chips = [
      this.#criarChip(`Move cost ${espaco.movimento}`),
      this.#criarChip(espaco.cobertura),
    ];
    if (ePosicaoAtual) {
      chips.push(this.#criarChip("You are here"));
    }
    if (podeMover) {
      chips.push(this.#criarChip("In range"));
    }
    const cartasNoEspaco = this.#obterCartasNoEspaco?.(espaco.id) || [];
    const espacoLivre = this.#obterEspacoLivre?.(espaco.id) ?? CAPACIDADE_TILE;
    if (cartasNoEspaco.length) {
      const usado = CAPACIDADE_TILE - espacoLivre;
      const rotulo = cartasNoEspaco.length === 1 ? "card" : "cards";
      chips.push(
        this.#criarChip(
          `${cartasNoEspaco.length} ${rotulo} · ${usado}/${CAPACIDADE_TILE} space`
        )
      );
    }
    if (espacoLivre > 0) {
      const chances = this.#obterChancesDrop?.(espaco.id) || [];
      for (const entrada of chances) {
        if (!entrada?.texto) continue;
        chips.push(this.#criarChip(entrada.texto));
      }
    }
    this.#hud.meta.replaceChildren(...chips);
    this.#atualizarBotoesAcao(espaco.id);
  }

  #atualizarBotoesAcao(idSelecionado) {
    const podeMover = Boolean(idSelecionado) && this.#alcancaveis.has(idSelecionado);
    if (this.#hud.botaoMover) {
      this.#hud.botaoMover.hidden = !podeMover;
      this.#hud.botaoMover.disabled = !podeMover;
    }
  }

  #criarChip(texto) {
    const chip = document.createElement("span");
    chip.className = "chip";
    chip.textContent = texto;
    return chip;
  }
}
