import { obterPersonagem } from "./personagens.js";
import { formatarStatsCarta, CORES_CARTA, rotuloTipoCarta } from "./dados-cartas.js";
import { formatarChancePct } from "./drops/motor-drops.js";

/** Abaixo disso a mudança de chance é irrelevante para o jogador. */
const LIMIAR_MUDANCA_PT = 1.5;

/**
 * Floating hover previews: warrior trios + board/playable cards.
 */
export class InterfaceHoverCartas {
  #host;
  #cartaGrupoEl = null;
  #cartaEspacoEl = null;
  #ancoraGrupo = null;
  #ancoraCarta = null;

  constructor(hostEl) {
    this.#host = hostEl;
  }

  /**
   * @param {{
   *   rotulo: string,
   *   str: number|null,
   *   hp: number|null,
   *   hpMax: number|null,
   *   triboId?: string|null,
   *   membros?: Array<{ id: string, nome: string }>,
   * }} grupo
   * @param {HTMLElement} ancoraEl
   */
  mostrarGrupo(grupo, ancoraEl) {
    if (!this.#host || !grupo || !ancoraEl) return;
    this.ocultarCarta();
    this.#garantirCartaGrupo();
    this.#ancoraGrupo = ancoraEl;
    this.#preencherGrupo(grupo);
    this.#exibir(this.#cartaGrupoEl, ancoraEl);
  }

  /**
   * @param {object} carta
   * @param {HTMLElement} ancoraEl
   * @param {{ raio: number, tilesAfetados: number, linhas: object[] } | null} [influencia]
   */
  mostrarCarta(carta, ancoraEl, influencia = null) {
    if (!this.#host || !carta || !ancoraEl) return;
    this.ocultarGrupo();
    this.#garantirCartaEspaco();
    this.#ancoraCarta = ancoraEl;
    this.#preencherCarta(carta);
    this.#preencherInfluencia(influencia);
    this.#exibir(this.#cartaEspacoEl, ancoraEl);
  }

  /** @deprecated use mostrarGrupo */
  mostrar(grupo, ancoraEl) {
    this.mostrarGrupo(grupo, ancoraEl);
  }

  ocultarGrupo() {
    this.#ancoraGrupo = null;
    this.#ocultarEl(this.#cartaGrupoEl);
  }

  ocultarCarta() {
    this.#ancoraCarta = null;
    this.#ocultarEl(this.#cartaEspacoEl);
  }

  ocultar() {
    this.ocultarGrupo();
    this.ocultarCarta();
  }

  #exibir(el, ancoraEl) {
    el.hidden = false;
    requestAnimationFrame(() => {
      this.#posicionar(el, ancoraEl);
      el.classList.add("esta-visivel");
    });
  }

  #ocultarEl(el) {
    if (!el) return;
    el.classList.remove("esta-visivel");
    el.hidden = true;
  }

  #garantirCartaGrupo() {
    if (this.#cartaGrupoEl) return;

    const carta = document.createElement("article");
    carta.className = "carta carta--hover carta--grupo-hover";
    carta.dataset.cor = "vermelho";
    carta.hidden = true;
    carta.setAttribute("aria-hidden", "true");
    carta.innerHTML = `
      <p class="carta__tipo" data-grupo-tipo>Warrior trio</p>
      <h3 class="carta__nome" data-grupo-nome></h3>
      <p class="carta__stats" data-grupo-stats></p>
      <ul class="carta__membros" data-grupo-membros></ul>
    `;
    this.#host.appendChild(carta);
    this.#cartaGrupoEl = carta;
  }

  #garantirCartaEspaco() {
    if (this.#cartaEspacoEl) return;

    const carta = document.createElement("article");
    carta.className = "carta carta--hover carta--espaco-hover";
    carta.hidden = true;
    carta.setAttribute("aria-hidden", "true");
    carta.innerHTML = `
      <div class="carta__arte-wrap">
        <img class="carta__arte-img" data-carta-arte alt="" decoding="async" draggable="false" hidden />
        <div class="carta__arte-fallback" data-carta-arte-fallback>No art</div>
      </div>
      <p class="carta__tipo" data-carta-tipo></p>
      <h3 class="carta__nome" data-carta-nome></h3>
      <p class="carta__descricao" data-carta-descricao></p>
      <p class="carta__stats" data-carta-stats></p>
      <div class="carta__aura" data-carta-aura hidden>
        <p class="carta__aura-titulo">
          <span>Altera os sorteios por perto</span>
          <span class="carta__aura-raio" data-carta-aura-raio></span>
        </p>
        <ul class="carta__aura-lista" data-carta-aura-lista></ul>
      </div>
    `;
    this.#host.appendChild(carta);
    this.#cartaEspacoEl = carta;
  }

  #preencherGrupo(grupo) {
    const tipoEl = this.#cartaGrupoEl.querySelector("[data-grupo-tipo]");
    const nomeEl = this.#cartaGrupoEl.querySelector("[data-grupo-nome]");
    const statsEl = this.#cartaGrupoEl.querySelector("[data-grupo-stats]");
    const membrosEl = this.#cartaGrupoEl.querySelector("[data-grupo-membros]");

    if (tipoEl) tipoEl.textContent = "Warrior trio";
    if (nomeEl) nomeEl.textContent = grupo.rotulo || "Enemy group";
    if (statsEl) {
      const partes = [];
      if (grupo.str != null) partes.push(`STR ${grupo.str}`);
      if (grupo.hp != null) {
        const max = grupo.hpMax ?? grupo.hp;
        partes.push(`HP ${grupo.hp}/${max}`);
      }
      statsEl.textContent = partes.join(" · ");
      statsEl.hidden = partes.length === 0;
    }

    membrosEl.replaceChildren();
    for (const membro of grupo.membros || []) {
      const personagem = obterPersonagem(membro.id) || membro;
      const item = document.createElement("li");
      item.className = "carta__membro";

      const img = document.createElement("img");
      img.className = "carta__membro-retrato";
      img.src = personagem.retrato || "";
      img.alt = "";
      img.decoding = "async";
      img.draggable = false;
      if (!personagem.retrato) {
        img.hidden = true;
      } else {
        img.addEventListener(
          "load",
          () => {
            if (this.#ancoraGrupo && this.#cartaGrupoEl && !this.#cartaGrupoEl.hidden) {
              this.#posicionar(this.#cartaGrupoEl, this.#ancoraGrupo);
            }
          },
          { once: true }
        );
      }

      const nome = document.createElement("span");
      nome.className = "carta__membro-nome";
      nome.textContent = personagem.nomeCurto || personagem.nome || membro.nome;

      item.append(img, nome);
      membrosEl.appendChild(item);
    }
  }

  #preencherCarta(carta) {
    const cor = CORES_CARTA[carta.cor]?.nome || carta.corNome || "Card";
    this.#cartaEspacoEl.dataset.cor = carta.cor || "vermelho";

    const tipoEl = this.#cartaEspacoEl.querySelector("[data-carta-tipo]");
    const nomeEl = this.#cartaEspacoEl.querySelector("[data-carta-nome]");
    const descEl = this.#cartaEspacoEl.querySelector("[data-carta-descricao]");
    const statsEl = this.#cartaEspacoEl.querySelector("[data-carta-stats]");
    const img = this.#cartaEspacoEl.querySelector("[data-carta-arte]");
    const fallback = this.#cartaEspacoEl.querySelector("[data-carta-arte-fallback]");

    if (tipoEl) tipoEl.textContent = rotuloTipoCarta(carta);
    if (nomeEl) nomeEl.textContent = carta.nome || "Card";
    if (descEl) {
      descEl.textContent = carta.descricao || "";
      descEl.hidden = !carta.descricao;
    }
    if (statsEl) {
      const stats = formatarStatsCarta(carta);
      statsEl.textContent = stats;
      statsEl.hidden = !stats;
    }

    const fontes = [];
    if (carta.personagemId) {
      const p = obterPersonagem(carta.personagemId);
      if (p?.retrato) fontes.push(p.retrato);
    }
    if (carta.arte && !fontes.includes(carta.arte)) fontes.push(carta.arte);

    if (!img || !fallback) return;

    const mostrarArte = () => {
      img.hidden = false;
      fallback.hidden = true;
    };
    const mostrarFallback = () => {
      img.hidden = true;
      fallback.hidden = false;
      fallback.textContent = carta.nome || "No art";
    };

    img.onload = mostrarArte;
    img.onerror = () => {
      const proxima = fontes.shift();
      if (proxima) {
        img.src = proxima;
        return;
      }
      mostrarFallback();
    };

    const primeira = fontes.shift();
    if (!primeira) {
      mostrarFallback();
      return;
    }

    fallback.hidden = true;
    img.hidden = true;
    img.src = primeira;
    if (img.complete && img.naturalWidth > 0) {
      mostrarArte();
    }
  }

  /** Lista o que a carta faz com as chances de sorteio dos tiles vizinhos. */
  #preencherInfluencia(influencia) {
    const bloco = this.#cartaEspacoEl?.querySelector("[data-carta-aura]");
    const lista = this.#cartaEspacoEl?.querySelector("[data-carta-aura-lista]");
    const raioEl = this.#cartaEspacoEl?.querySelector("[data-carta-aura-raio]");
    if (!bloco || !lista) return;

    if (!influencia?.linhas?.length) {
      bloco.hidden = true;
      lista.replaceChildren();
      return;
    }

    bloco.hidden = false;
    if (raioEl) {
      raioEl.textContent = `${influencia.tilesAfetados} tiles · raio ${influencia.raio}`;
    }

    const itens = influencia.linhas.map((linha) => {
      const deltaPt = (linha.chanceDepois - linha.chanceAntes) * 100;
      const efeito = linha.bloqueado
        ? "bloqueio"
        : Math.abs(deltaPt) < LIMIAR_MUDANCA_PT
          ? "igual"
          : deltaPt > 0
            ? "sobe"
            : "desce";

      const item = document.createElement("li");
      item.className = "carta__aura-item";
      item.dataset.efeito = efeito;

      const nome = document.createElement("span");
      nome.className = "carta__aura-nome";
      nome.textContent = linha.rotulo || linha.cartaId;

      const marca = document.createElement("span");
      marca.className = "carta__aura-marca";
      if (linha.bloqueado) {
        marca.textContent = "bloqueia";
      } else if (linha.fator > 1) {
        marca.textContent = `peso ×${linha.fator}`;
      } else {
        marca.hidden = true;
      }

      const barra = document.createElement("span");
      barra.className = "carta__aura-barra";
      const preenchimento = document.createElement("span");
      preenchimento.className = "carta__aura-barra-fill";
      preenchimento.style.width = `${Math.min(100, linha.chanceDepois * 100)}%`;
      const marcaAntes = document.createElement("span");
      marcaAntes.className = "carta__aura-barra-antes";
      marcaAntes.style.left = `${Math.min(100, linha.chanceAntes * 100)}%`;
      barra.append(preenchimento, marcaAntes);

      const valores = document.createElement("span");
      valores.className = "carta__aura-valores";
      const faixa = `${formatarChancePct(linha.chanceAntes)} → ${formatarChancePct(linha.chanceDepois)}`;
      const resumo = linha.bloqueado
        ? "nunca sai aqui"
        : efeito === "igual"
          ? "quase igual"
          : `${deltaPt > 0 ? "+" : "−"}${Math.abs(deltaPt).toFixed(1)} pts`;
      valores.textContent = `${faixa} · ${resumo}`;

      item.append(nome, marca, barra, valores);
      return item;
    });

    lista.replaceChildren(...itens);
  }

  #posicionar(carta, ancoraEl) {
    const rect = ancoraEl.getBoundingClientRect();
    const margem = 10;
    const largura = carta.offsetWidth || 280;
    const altura = carta.offsetHeight || 360;

    let left = rect.right + margem;
    let top = rect.top + rect.height / 2 - altura / 2;

    if (left + largura > window.innerWidth - margem) {
      left = rect.left - largura - margem;
    }
    if (left < margem) {
      left = Math.max(
        margem,
        Math.min(rect.left, window.innerWidth - largura - margem)
      );
      top = rect.bottom + margem;
    }
    if (top < margem) top = margem;
    if (top + altura > window.innerHeight - margem) {
      top = Math.max(margem, window.innerHeight - altura - margem);
    }

    carta.style.left = `${Math.round(left)}px`;
    carta.style.top = `${Math.round(top)}px`;
  }
}

/** @deprecated use InterfaceHoverCartas */
export { InterfaceHoverCartas as InterfaceCartaGrupo };
