/** Objetivo do mistério e inscrições curtas. */
export function criarHudPalacio(pai) {
  const caixa = document.createElement("div");
  caixa.className = "palacio-objetivo";
  caixa.setAttribute("role", "status");
  const passo = document.createElement("div");
  passo.className = "palacio-objetivo__passo";
  const texto = document.createElement("div");
  texto.className = "palacio-objetivo__texto";
  caixa.append(passo, texto);
  const aviso = document.createElement("div");
  aviso.className = "palacio-aviso";
  aviso.hidden = true;
  pai.append(caixa, aviso);
  let restante = 0;

  return {
    definir(indice, total, objetivo) {
      passo.textContent = indice < total ? `Palácio · ${indice + 1}/${total}` : "Tesouro revelado";
      texto.textContent = objetivo;
      caixa.classList.toggle("palacio-objetivo--livre", indice >= total);
    },
    avisar(mensagem, duracao = 3.4) {
      aviso.textContent = mensagem;
      aviso.hidden = false;
      restante = duracao;
    },
    atualizar(dt) {
      if (restante <= 0) return;
      restante -= dt;
      if (restante <= 0) aviso.hidden = true;
    },
    liberar() {
      caixa.remove();
      aviso.remove();
    },
  };
}
