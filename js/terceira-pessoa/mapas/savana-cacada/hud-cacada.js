/** Contador de zebras caçadas e dica dos controles. */
export function criarHudCacada(pai, { licao = false } = {}) {
  const caixa = document.createElement("div");
  caixa.className = "cacada-placar";
  caixa.setAttribute("role", "status");
  const titulo = document.createElement("div");
  titulo.className = "cacada-placar__titulo";
  titulo.textContent = licao ? "Lesson hunt" : "Zebras caçadas";
  const total = document.createElement("div");
  total.className = "cacada-placar__total";
  const dica = document.createElement("div");
  dica.className = "cacada-placar__dica";
  for (const [tecla, acao] of [["C", "agachar"], ["F", "arremessar"], ["R", "recomeçar"]]) {
    const item = document.createElement("span");
    const kbd = document.createElement("kbd");
    kbd.textContent = tecla;
    item.append(kbd, ` ${acao}`);
    dica.append(item);
  }
  caixa.append(titulo, total, dica);
  pai.append(caixa);
  let atual = -1;
  const definir = (n) => {
    if (n === atual) return;
    if (atual >= 0 && n > atual) total.animate?.([{ scale: 1.5 }, { scale: 1 }], { duration: 350, easing: "ease-out" });
    atual = n;
    total.textContent = n;
  };
  definir(0);
  return {
    definir,
    mostrar(visivel) {
      caixa.hidden = !visivel;
    },
    liberar: () => caixa.remove(),
  };
}
