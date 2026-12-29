const LETRAS_POR_SEGUNDO = 55;
/** Tempo (s) em que a caixa ignora a entrada ao abrir. */
const CARENCIA = 0.25;

const DICAS = {
  teclado: "Enter/Espaço confirmar · W/S escolher · Esc sair",
  controle: "A confirmar · Direcional escolher · B sair",
};

/** Zera o que moveria o corpo ou dispararia enquanto a conversa está aberta. */
export function neutralizarEntrada(e) {
  e.mover.x = 0;
  e.mover.y = 0;
  e.olhar.x = 0;
  e.olhar.y = 0;
  e.zoom = 0;
  e.pular = false;
  e.pularSegurando = false;
  e.dash = false;
  e.correr = false;
  e.descer = false;
  e.agachar = false;
  e.mirar = false;
  e.atirar = false;
  e.arma = -1;
  e.trocarArma = 0;
  e.detonar = false;
  e.interagir = false;
  e.escanear = false;
  e.lanterna = false;
  e.cancelar = false;
  e.confirmar = false;
  e.alternarInventario = false;
  e.zerarPlacar = false;
  e.alternarEspectador = false;
}

/**
 * Caixa de diálogo da Naya. `abrir` mostra as falas e, no fim, as escolhas ou chama `aoTerminar`.
 * @param {HTMLElement} pai
 */
export function criarDialogoNaya(pai) {
  const raiz = document.createElement("div");
  raiz.className = "ponte-dialogo";
  raiz.hidden = true;
  raiz.innerHTML = `
    <div class="ponte-dialogo__caixa" role="dialog" aria-label="Naya">
      <div class="ponte-dialogo__nome">Naya <span>Guardiã da Ponte</span></div>
      <p class="ponte-dialogo__texto" aria-live="polite"></p>
      <ul class="ponte-dialogo__escolhas"></ul>
      <div class="ponte-dialogo__dica"></div>
    </div>`;
  pai.appendChild(raiz);
  const texto = raiz.querySelector(".ponte-dialogo__texto");
  const lista = raiz.querySelector(".ponte-dialogo__escolhas");
  const dica = raiz.querySelector(".ponte-dialogo__dica");

  let atual = null;
  let indice = 0;
  let letras = 0;
  let carencia = 0;
  let escolhendo = false;
  let selecao = 0;
  let eixoAntes = 0;
  let dispositivo = "teclado";
  let botoes = [];

  const fala = () => atual.falas[indice] ?? "";
  const completa = () => letras >= fala().length;

  function mostrarFala() {
    letras = 0;
    texto.textContent = "";
  }

  function marcar(i) {
    selecao = i;
    botoes.forEach((b, k) => b.classList.toggle("ponte-dialogo__escolha--ativa", k === i));
  }

  function andar(passo) {
    const n = botoes.length;
    for (let k = 1; k <= n; k += 1) {
      const i = (selecao + passo * k + n * 2) % n;
      if (!atual.escolhas[i].desativada) return marcar(i);
    }
  }

  function fechar() {
    atual = null;
    escolhendo = false;
    raiz.hidden = true;
    lista.replaceChildren();
    botoes = [];
  }

  function escolher(i) {
    const escolha = atual?.escolhas?.[i];
    if (!escolha || escolha.desativada) return;
    const { aoEscolher } = atual;
    fechar();
    aoEscolher?.(escolha.id);
  }

  function mostrarEscolhas() {
    escolhendo = true;
    botoes = atual.escolhas.map((esc, i) => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ponte-dialogo__escolha";
      b.dataset.escolha = esc.id;
      b.disabled = !!esc.desativada;
      if (esc.perigo) b.classList.add("ponte-dialogo__escolha--perigo");
      b.innerHTML = `<span class="ponte-dialogo__tecla">${i + 1}</span><span class="ponte-dialogo__titulo"></span><span class="ponte-dialogo__detalhe"></span>`;
      b.querySelector(".ponte-dialogo__titulo").textContent = esc.titulo;
      b.querySelector(".ponte-dialogo__detalhe").textContent = esc.detalhe ?? "";
      b.addEventListener("pointerenter", () => { if (!esc.desativada) marcar(i); });
      b.addEventListener("click", (ev) => {
        ev.stopPropagation();
        b.blur();
        escolher(i);
      });
      li.appendChild(b);
      lista.appendChild(li);
      return b;
    });
    marcar(Math.max(0, atual.escolhas.findIndex((esc) => !esc.desativada)));
  }

  function avancar() {
    if (!atual) return;
    if (!completa()) {
      letras = fala().length;
      texto.textContent = fala();
      if (indice === atual.falas.length - 1 && atual.escolhas) mostrarEscolhas();
      return;
    }
    if (escolhendo) return escolher(selecao);
    if (indice < atual.falas.length - 1) {
      indice += 1;
      mostrarFala();
      return;
    }
    const { aoTerminar } = atual;
    fechar();
    aoTerminar?.();
  }

  raiz.addEventListener("click", (ev) => {
    if (ev.target.closest?.("button")) return;
    if (!escolhendo || !completa()) avancar();
  });

  return {
    get aberto() {
      return !!atual;
    },
    /**
     * @param {{ falas: string[], escolhas?: { id: string, titulo: string, detalhe?: string, desativada?: boolean, perigo?: boolean }[], aoEscolher?: (id: string) => void, aoTerminar?: () => void }} opcoes
     */
    abrir(opcoes) {
      fechar();
      atual = opcoes;
      indice = 0;
      carencia = CARENCIA;
      eixoAntes = NaN;
      raiz.hidden = false;
      mostrarFala();
    },
    fechar,
    /** Lê a entrada do quadro. Devolve true enquanto a caixa estiver no comando. */
    capturar(dt, e) {
      if (!atual) return false;
      if (e.dispositivo && e.dispositivo !== dispositivo) dispositivo = e.dispositivo;
      dica.textContent = DICAS[dispositivo] ?? DICAS.teclado;
      carencia -= dt;
      if (!completa()) {
        letras = Math.min(fala().length, letras + dt * LETRAS_POR_SEGUNDO);
        texto.textContent = fala().slice(0, Math.floor(letras));
        if (completa() && indice === atual.falas.length - 1 && atual.escolhas) mostrarEscolhas();
      }
      const bruto = e.direcional?.y || e.mover.y;
      const eixo = Math.abs(bruto) > 0.5 ? Math.sign(bruto) : 0;
      /* Quem chega andando não muda a seleção com a tecla ainda apertada. */
      if (Number.isNaN(eixoAntes)) eixoAntes = eixo;
      const passo = eixo !== eixoAntes ? eixo : 0;
      eixoAntes = eixo;
      if (carencia <= 0) {
        if (escolhendo) {
          if (passo) andar(-passo);
          if (e.arma >= 0) escolher(e.arma);
          else if (e.cancelar) escolher(atual.escolhas.findIndex((esc) => esc.id === "sair"));
          else if (e.confirmar || e.interagir) avancar();
        } else if (e.cancelar && atual.escolhas) {
          escolher(atual.escolhas.findIndex((esc) => esc.id === "sair"));
        } else if (e.confirmar || e.interagir || e.cancelar) {
          avancar();
        }
      }
      neutralizarEntrada(e);
      return true;
    },
    liberar() {
      fechar();
      raiz.remove();
    },
  };
}
