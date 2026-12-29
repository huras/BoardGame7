const SETAS = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

/**
 * Teclado no canvas. Só emite intenções; quem decide o que fazer é o chamador.
 * Enter/Espaço ativam a peça focada; Esc limpa a seleção.
 * Com `ignorarSetas`, as setas não navegam casas (ex.: pan pela câmera).
 */
export function ativarTeclado(
  canvas,
  { aoMover, aoAtivar, aoLimpar, aoFocar, ignorarSetas = false },
) {
  canvas.addEventListener("focus", () => {
    // Foco por teclado (Tab) inicia na primeira casa; foco por clique não mostra anel
    if (canvas.matches(":focus-visible")) aoFocar();
  });

  canvas.addEventListener("keydown", (evento) => {
    const direcao = SETAS[evento.key];
    if (direcao) {
      if (ignorarSetas) return;
      evento.preventDefault();
      aoMover(direcao[0], direcao[1]);
      return;
    }
    if (evento.key === "Enter" || evento.key === " ") {
      evento.preventDefault();
      aoAtivar();
      return;
    }
    if (evento.key === "Escape") aoLimpar();
  });

  canvas.addEventListener("blur", () => aoFocar(false));
}
