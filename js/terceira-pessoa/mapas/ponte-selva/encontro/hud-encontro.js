/** Barra de vida da Naya durante a luta e avisos curtos da travessia. */
export function criarHudEncontro(pai) {
  const vida = document.createElement("div");
  vida.className = "ponte-vida";
  vida.hidden = true;
  vida.innerHTML = `
    <div class="ponte-vida__nome">Naya</div>
    <div class="ponte-vida__barra"><div class="ponte-vida__rastro"></div><div class="ponte-vida__nivel"></div></div>`;
  const aviso = document.createElement("div");
  aviso.className = "ponte-aviso";
  aviso.hidden = true;
  aviso.setAttribute("role", "status");
  pai.append(vida, aviso);
  const barra = vida.querySelector(".ponte-vida__barra");
  let rastro = 1;
  let restante = 0;

  return {
    atualizar(dt, fracao) {
      const visivel = fracao !== null;
      if (visivel && vida.hidden) rastro = fracao;
      vida.hidden = !visivel;
      if (visivel) {
        rastro = rastro > fracao ? Math.max(fracao, rastro - dt * 0.4) : fracao;
        barra.style.setProperty("--nivel", fracao.toFixed(3));
        barra.style.setProperty("--rastro", rastro.toFixed(3));
      }
      if (restante > 0) {
        restante -= dt;
        if (restante <= 0) aviso.hidden = true;
      }
    },
    avisar(texto, duracao = 3) {
      aviso.textContent = texto;
      aviso.hidden = false;
      aviso.classList.remove("ponte-aviso--entra");
      void aviso.offsetWidth;
      aviso.classList.add("ponte-aviso--entra");
      restante = duracao;
    },
    limpar() {
      vida.hidden = aviso.hidden = true;
      restante = 0;
    },
    liberar() {
      vida.remove();
      aviso.remove();
    },
  };
}
