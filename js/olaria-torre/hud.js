import {
  ETAPAS,
  ROTULO_ESTOQUE,
  custoContratar,
  formatarNumero,
  formatarVazao,
  proximaMaquina,
  tijolosDoAndar,
  unidadesPorClique,
  vazaoEtapa,
} from "./economia.js";
import { gargalo } from "./estado.js";

/** Escreve só quando o valor muda, para não refazer layout a cada quadro. */
function escrever(el, texto) {
  if (el && el.textContent !== texto) el.textContent = texto;
}

function formatarDuracao(segundos) {
  const h = Math.floor(segundos / 3600);
  const m = Math.floor((segundos % 3600) / 60);
  if (h > 0) return `${h} h ${m} min`;
  return `${Math.max(1, m)} min`;
}

/**
 * HUD da olaria: barra de recursos, cartões das etapas, números flutuantes,
 * avisos e o modal de ganho offline.
 */
export class InterfaceOlaria {
  #raiz;
  #acoes;
  #cartoes = new Map();
  #selecionada = null;
  #el = {};

  constructor(raiz, acoes) {
    this.#raiz = raiz;
    this.#acoes = acoes;
    const q = (s) => raiz.querySelector(s);
    this.#el = {
      moedas: q("[data-hud-moedas]"),
      vazao: q("[data-hud-vazao]"),
      andar: q("[data-hud-andar]"),
      progresso: q("[data-hud-progresso]"),
      progressoRotulo: q("[data-hud-progresso-rotulo]"),
      progressoTexto: q("[data-hud-progresso-texto]"),
      etapas: q("[data-hud-etapas]"),
      flutuantes: q("[data-hud-flutuantes]"),
      toasts: q("[data-hud-toasts]"),
      modal: q("[data-hud-modal]"),
      modalTexto: q("[data-hud-modal-texto]"),
      modalFechar: q("[data-hud-modal-fechar]"),
      painel: q(".olaria__painel"),
      alternar: q("[data-painel-alternar]"),
      recomecar: q("[data-acao-recomecar]"),
    };
    this.#montarCartoes();
    this.#ligarEventos();
  }

  #montarCartoes() {
    const frag = document.createDocumentFragment();
    for (const etapa of ETAPAS) {
      const li = document.createElement("li");
      li.className = "olaria-etapa";
      li.dataset.etapa = etapa.id;
      li.innerHTML = `
        <header class="olaria-etapa__topo">
          <span class="olaria-etapa__nome"></span>
          <span class="olaria-etapa__selo">Gargalo</span>
        </header>
        <p class="olaria-etapa__maquina" data-c-maquina></p>
        <p class="olaria-etapa__info">
          <span data-c-vazao></span>
          <span data-c-estoque></span>
        </p>
        <div class="olaria-etapa__acoes">
          <button type="button" class="olaria__botao olaria__botao--principal" data-c-acao="produzir">
            <span data-c-verbo></span><small data-c-clique></small>
          </button>
          <button type="button" class="olaria__botao" data-c-acao="contratar">
            <span>Contratar</span><small data-c-custo-contratar></small>
          </button>
          <button type="button" class="olaria__botao" data-c-acao="melhorar">
            <span data-c-proxima></span><small data-c-custo-melhorar></small>
          </button>
        </div>`;
      li.querySelector(".olaria-etapa__nome").textContent = etapa.nome;
      li.querySelector("[data-c-verbo]").textContent = etapa.verbo;
      const q = (s) => li.querySelector(s);
      this.#cartoes.set(etapa.id, {
        li,
        maquina: q("[data-c-maquina]"),
        vazao: q("[data-c-vazao]"),
        estoque: q("[data-c-estoque]"),
        clique: q("[data-c-clique]"),
        produzir: q('[data-c-acao="produzir"]'),
        contratar: q('[data-c-acao="contratar"]'),
        custoContratar: q("[data-c-custo-contratar]"),
        melhorar: q('[data-c-acao="melhorar"]'),
        proxima: q("[data-c-proxima]"),
        custoMelhorar: q("[data-c-custo-melhorar]"),
      });
      frag.appendChild(li);
    }
    this.#el.etapas.appendChild(frag);
  }

  #ligarEventos() {
    this.#el.etapas.addEventListener("click", (ev) => {
      const li = ev.target.closest("[data-etapa]");
      if (!li) return;
      const id = li.dataset.etapa;
      this.selecionar(id, false);
      const botao = ev.target.closest("[data-c-acao]");
      if (!botao || botao.disabled) return;
      const acao = botao.dataset.cAcao;
      if (acao === "produzir") this.#acoes.aoProduzir?.(id, botao);
      else if (acao === "contratar") this.#acoes.aoContratar?.(id);
      else if (acao === "melhorar") this.#acoes.aoMelhorar?.(id);
    });
    this.#el.alternar?.addEventListener("click", () => {
      const recolhido = this.#el.painel.classList.toggle("is-recolhido");
      this.#el.alternar.setAttribute("aria-expanded", String(!recolhido));
    });
    this.#el.recomecar?.addEventListener("click", () => {
      if (window.confirm("Apagar todo o progresso e começar do barro?")) this.#acoes.aoRecomecar?.();
    });
  }

  selecionar(id, rolar = true) {
    if (this.#selecionada === id) return;
    this.#cartoes.get(this.#selecionada)?.li.classList.remove("is-selecionada");
    this.#selecionada = id;
    const c = this.#cartoes.get(id);
    if (!c) return;
    c.li.classList.add("is-selecionada");
    if (rolar) c.li.scrollIntoView({ block: "nearest", behavior: "smooth" });
    this.#acoes.aoSelecionar?.(id);
  }

  get selecionada() {
    return this.#selecionada;
  }

  atualizar(estado) {
    const g = gargalo(estado);
    escrever(this.#el.moedas, formatarNumero(estado.moedas));
    escrever(this.#el.vazao, formatarVazao(g.vazao));
    escrever(this.#el.andar, `Andar ${formatarNumero(estado.andar + 1)}`);
    const meta = tijolosDoAndar(estado.andar);
    const pct = Math.min(100, (estado.progressoAndar / meta) * 100);
    const largura = `${pct.toFixed(1)}%`;
    if (this.#el.progresso.style.width !== largura) this.#el.progresso.style.width = largura;
    this.#el.progressoRotulo?.setAttribute("aria-valuenow", String(Math.floor(pct)));
    escrever(
      this.#el.progressoTexto,
      `${formatarNumero(estado.progressoAndar)} / ${formatarNumero(meta)}`
    );

    for (const etapa of ETAPAS) {
      const c = this.#cartoes.get(etapa.id);
      const dados = estado.etapas[etapa.id];
      const maquina = etapa.maquinas[dados.maquina];
      const n = dados.funcionarios;
      escrever(c.maquina, `${maquina.nome} · ${formatarNumero(n)} ${n === 1 ? etapa.funcionario : etapa.funcionarios}`);
      escrever(c.vazao, formatarVazao(vazaoEtapa(etapa, dados)));
      const estoqueId = etapa.saida ?? etapa.entrada;
      const rotulo = etapa.saida ? "feito" : "na obra";
      escrever(c.estoque, `${formatarNumero(estado.estoques[estoqueId])} ${rotulo}`);
      c.estoque.title = ROTULO_ESTOQUE[estoqueId];
      escrever(c.clique, `+${unidadesPorClique(etapa, dados.maquina)}`);

      const temEntrada = !etapa.entrada || estado.estoques[etapa.entrada] >= 1;
      c.produzir.disabled = !temEntrada;

      const custoC = custoContratar(etapa, n);
      escrever(c.custoContratar, formatarNumero(custoC));
      c.contratar.disabled = estado.moedas < custoC;

      const proxima = proximaMaquina(etapa, dados.maquina);
      if (proxima) {
        escrever(c.proxima, proxima.nome);
        escrever(c.custoMelhorar, formatarNumero(proxima.custo));
        c.melhorar.disabled = estado.moedas < proxima.custo;
      } else {
        escrever(c.proxima, "Máquina máxima");
        escrever(c.custoMelhorar, "—");
        c.melhorar.disabled = true;
      }
      c.li.classList.toggle("is-gargalo", g.id === etapa.id && estado.andar + estado.progressoAndar > 0);
    }
  }

  mostrarFlutuante(texto, x, y) {
    const el = document.createElement("span");
    el.className = "olaria__flutuante";
    el.textContent = texto;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    this.#el.flutuantes.appendChild(el);
    el.addEventListener("animationend", () => el.remove(), { once: true });
  }

  avisar(texto) {
    const el = document.createElement("p");
    el.className = "olaria__toast";
    el.textContent = texto;
    this.#el.toasts.appendChild(el);
    el.addEventListener("animationend", () => el.remove(), { once: true });
  }

  mostrarAusencia(resumo) {
    const linhas = [
      `Sua olaria trabalhou por ${formatarDuracao(resumo.segundos)}.`,
      `${formatarNumero(resumo.assentados)} tijolos assentados`,
      `+${formatarNumero(resumo.moedas)} moedas`,
    ];
    if (resumo.andares > 0) {
      linhas.push(`${resumo.andares} andar${resumo.andares === 1 ? "" : "es"} novo${resumo.andares === 1 ? "" : "s"} na torre!`);
    }
    escrever(this.#el.modalTexto, linhas.join("\n"));
    this.#el.modal.hidden = false;
    return new Promise((resolver) => {
      this.#el.modalFechar.addEventListener(
        "click",
        () => {
          this.#el.modal.hidden = true;
          resolver();
        },
        { once: true }
      );
      this.#el.modalFechar.focus();
    });
  }
}