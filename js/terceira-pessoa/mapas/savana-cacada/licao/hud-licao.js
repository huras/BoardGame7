/** Letterbox, reinício, pulo da cena e dica da caçada. */
export function criarHudLicao(pai, { aoPular, aoReiniciar } = {}) {
  const raiz = document.createElement("div");
  raiz.className = "licao-hud";
  raiz.innerHTML = `
    <div class="licao-hud__barra licao-hud__barra--topo"></div>
    <div class="licao-hud__barra licao-hud__barra--base"></div>
    <div class="licao-hud__acoes">
      <button type="button" class="licao-hud__reiniciar">Restart scene</button>
      <button type="button" class="licao-hud__pular">Skip scene</button>
    </div>
    <div class="licao-hud__dica" hidden></div>`;
  pai.appendChild(raiz);
  const dica = raiz.querySelector(".licao-hud__dica");
  const acoes = raiz.querySelector(".licao-hud__acoes");
  const reiniciar = raiz.querySelector(".licao-hud__reiniciar");
  const pular = raiz.querySelector(".licao-hud__pular");
  reiniciar.addEventListener("click", (ev) => {
    ev.stopPropagation();
    aoReiniciar?.();
  });
  pular.addEventListener("click", (ev) => {
    ev.stopPropagation();
    aoPular?.();
  });
  let segura = 0;
  function tecla(ev) {
    if (ev.code !== "Escape" || pular.hidden) return;
    if (ev.type === "keydown") segura = performance.now();
    if (ev.type === "keyup" && segura && performance.now() - segura > 450) aoPular?.();
    if (ev.type === "keyup") segura = 0;
  }
  window.addEventListener("keydown", tecla);
  window.addEventListener("keyup", tecla);

  return {
    definirCena(ativa) {
      raiz.classList.toggle("licao-hud--cena", !!ativa);
      pai.classList.toggle("licao-cena-ativa", !!ativa);
      acoes.hidden = !ativa;
      reiniciar.hidden = !ativa;
      pular.hidden = !ativa;
    },
    definirDica(texto) {
      dica.hidden = !texto;
      dica.textContent = texto ?? "";
    },
    liberar() {
      window.removeEventListener("keydown", tecla);
      window.removeEventListener("keyup", tecla);
      pai.classList.remove("licao-cena-ativa");
      raiz.remove();
    },
  };
}
