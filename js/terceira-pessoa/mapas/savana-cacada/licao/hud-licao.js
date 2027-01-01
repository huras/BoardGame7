/** Letterbox, pulo da cena e dica da caçada. */
export function criarHudLicao(pai, { aoPular } = {}) {
  const raiz = document.createElement("div");
  raiz.className = "licao-hud";
  raiz.innerHTML = `
    <div class="licao-hud__barra licao-hud__barra--topo"></div>
    <div class="licao-hud__barra licao-hud__barra--base"></div>
    <button type="button" class="licao-hud__pular">Skip scene</button>
    <div class="licao-hud__dica" hidden></div>`;
  pai.appendChild(raiz);
  const dica = raiz.querySelector(".licao-hud__dica");
  const pular = raiz.querySelector(".licao-hud__pular");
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
