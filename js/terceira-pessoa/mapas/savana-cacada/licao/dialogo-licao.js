const LETRAS_POR_SEGUNDO = 48;
const CARENCIA = 0.2;

/** Zera o comando do corpo enquanto a caixa cinematográfica está aberta. */
export function neutralizarEntradaLicao(e) {
  e.mover.x = 0;
  e.mover.y = 0;
  e.olhar.x = 0;
  e.olhar.y = 0;
  e.zoom = 0;
  e.pular = false;
  e.pularSegurando = false;
  e.dash = false;
  e.correr = false;
  e.agachar = false;
  e.mirar = false;
  e.atirar = false;
  e.detonar = false;
  e.interagir = false;
  e.confirmar = false;
  e.cancelar = false;
}

/** Caixa de diálogo da lição, com nome, papel e texto em máquina de escrever. */
export function criarDialogoLicao(pai) {
  const raiz = document.createElement("div");
  raiz.className = "licao-dialogo";
  raiz.hidden = true;
  raiz.innerHTML = `
    <div class="licao-dialogo__caixa" role="dialog" aria-label="Hunt lesson">
      <div class="licao-dialogo__nome"><span class="licao-dialogo__quem"></span> <span class="licao-dialogo__papel"></span></div>
      <p class="licao-dialogo__texto" aria-live="polite"></p>
      <div class="licao-dialogo__dica">Enter / Space continue · Esc skip scene</div>
    </div>`;
  pai.appendChild(raiz);
  const quem = raiz.querySelector(".licao-dialogo__quem");
  const papel = raiz.querySelector(".licao-dialogo__papel");
  const texto = raiz.querySelector(".licao-dialogo__texto");

  let fala = null;
  let letras = 0;
  let carencia = 0;
  let aoTerminar = null;

  const completa = () => fala && letras >= fala.texto.length;

  function fechar() {
    fala = null;
    aoTerminar = null;
    raiz.hidden = true;
  }

  function avancar() {
    if (!fala) return;
    if (!completa()) {
      letras = fala.texto.length;
      texto.textContent = fala.texto;
      return;
    }
    const fim = aoTerminar;
    fechar();
    fim?.();
  }

  raiz.addEventListener("click", () => avancar());

  return {
    get aberto() {
      return !!fala;
    },
    get fala() {
      return fala;
    },
    abrir(proxima, terminar) {
      fala = proxima;
      aoTerminar = terminar;
      letras = 0;
      carencia = CARENCIA;
      quem.textContent = proxima.quem;
      papel.textContent = proxima.papel ?? "";
      texto.textContent = "";
      raiz.hidden = false;
    },
    fechar,
    capturar(dt, e) {
      if (!fala) return false;
      carencia -= dt;
      if (!completa()) {
        letras = Math.min(fala.texto.length, letras + dt * LETRAS_POR_SEGUNDO);
        texto.textContent = fala.texto.slice(0, Math.floor(letras));
      }
      if (carencia <= 0 && (e.confirmar || e.interagir)) avancar();
      return true;
    },
    liberar() {
      fechar();
      raiz.remove();
    },
  };
}
