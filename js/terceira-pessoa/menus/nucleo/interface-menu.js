import { textoAjuste } from "./itens-menu.js";

/**
 * Vista DOM do menu. Só desenha o estado e repassa o ponteiro.
 * @param {HTMLElement} raiz
 * @param {{ aoApontar: (i: number) => void, aoClicar: (i: number, passo?: number) => void }} eventos
 */
export function criarInterfaceMenu(raiz, { aoApontar, aoClicar }) {
  const titulo = raiz.querySelector("[data-menu-titulo]");
  const lista = raiz.querySelector("[data-menu-lista]");
  const destaque = raiz.querySelector("[data-menu-destaque]");
  let botoes = [];
  let telaAtual = null;
  let indiceAtual = 0;

  function montar(definicao) {
    lista.replaceChildren();
    titulo.hidden = !definicao.titulo;
    titulo.textContent = definicao.titulo ?? "";
    botoes = definicao.itens.map((item, i) => {
      const li = document.createElement("li");
      li.className = "menu-tp__linha";
      li.style.setProperty("--ordem", String(i));
      const b = document.createElement("button");
      b.type = "button";
      b.className = "menu-tp__item";
      b.setAttribute("role", "menuitem");
      b.dataset.item = item.id;
      const rotulo = document.createElement("span");
      rotulo.className = "menu-tp__rotulo";
      rotulo.textContent = item.rotulo;
      b.append(rotulo);
      if (item.ajuste) {
        const valor = document.createElement("span");
        valor.className = "menu-tp__valor";
        for (const [passo, seta] of [[-1, "‹"], [0, ""], [1, "›"]]) {
          const s = document.createElement("span");
          if (passo) {
            s.className = "menu-tp__seta";
            s.dataset.passo = String(passo);
            s.textContent = seta;
            s.setAttribute("aria-hidden", "true");
          } else {
            s.dataset.valor = "";
          }
          valor.append(s);
        }
        b.append(valor);
      }
      b.addEventListener("pointermove", (e) => {
        if (e.pointerType === "mouse" && (e.movementX || e.movementY)) aoApontar(i);
      });
      b.addEventListener("click", (e) => {
        const passo = Number(e.target.closest?.("[data-passo]")?.dataset.passo ?? 0);
        aoClicar(i, passo);
      });
      li.append(b);
      lista.append(li);
      return b;
    });
  }

  function posicionar() {
    const b = botoes[indiceAtual];
    if (!b) return;
    destaque.style.transform = `translateY(${b.parentElement.offsetTop}px)`;
    destaque.style.height = `${b.offsetHeight}px`;
  }

  const observador = new ResizeObserver(posicionar);
  observador.observe(lista);

  return {
    desenhar(estado, opcoes) {
      const trocou = estado.tela !== telaAtual;
      if (trocou) {
        telaAtual = estado.tela;
        raiz.dataset.tela = telaAtual;
        montar(estado.definicao);
      }
      indiceAtual = estado.indice;
      estado.definicao.itens.forEach((item, i) => {
        const b = botoes[i];
        const ativo = i === indiceAtual;
        b.classList.toggle("esta-ativo", ativo);
        b.tabIndex = ativo ? 0 : -1;
        if (item.ajuste) b.querySelector("[data-valor]").textContent = textoAjuste(item.ajuste, opcoes[item.ajuste.chave]);
      });
      if (trocou) {
        destaque.classList.add("sem-transicao");
        posicionar();
        void destaque.offsetHeight;
        destaque.classList.remove("sem-transicao");
      } else {
        posicionar();
      }
      raiz.classList.toggle("esta-oculto", estado.modo !== "ativo");
      raiz.inert = estado.modo !== "ativo";
      if (estado.modo === "ativo") botoes[indiceAtual]?.focus({ preventScroll: true });
    },
    liberar() {
      observador.disconnect();
      lista.replaceChildren();
    },
  };
}
