/** Objetivo atual da fuga e avisos curtos. */
export function criarHudPrisao(pai) {
  const caixa = document.createElement("div");
  caixa.className = "prisao-objetivo";
  caixa.setAttribute("role", "status");
  const passo = document.createElement("div");
  passo.className = "prisao-objetivo__passo";
  const texto = document.createElement("div");
  texto.className = "prisao-objetivo__texto";
  caixa.append(passo, texto);
  const aviso = document.createElement("div");
  aviso.className = "prisao-aviso";
  aviso.hidden = true;
  pai.append(caixa, aviso);
  let restante = 0;

  return {
    definir(indice, total, objetivo, modo = "fuga") {
      if (modo === "assalto") passo.textContent = indice < total ? `Assalto · ${indice + 1}/${total}` : "Missão cumprida";
      else passo.textContent = indice < total ? `Fuga · ${indice + 1}/${total}` : "Liberdade";
      texto.textContent = objetivo;
      caixa.classList.toggle("prisao-objetivo--livre", indice >= total);
    },
    avisar(mensagem, duracao = 3) {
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
