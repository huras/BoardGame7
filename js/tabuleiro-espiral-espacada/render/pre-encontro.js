/**
 * Fase pré-encontro: carta já comprada; Encounter / Talk / Hunt / Capture / Take.
 */

/**
 * @param {ParentNode} raiz
 * @param {{
 *   cacavel?: boolean,
 *   capturavel?: boolean,
 *   conversavel?: boolean,
 *   objeto?: boolean,
 * }} [opcoes]
 * @returns {Promise<"encontro"|"conversa"|"caca"|"captura"|"pegar">}
 */
export function aguardarBotaoEncontro(raiz, opcoes = {}) {
  const objeto = Boolean(opcoes.objeto);
  const cacavel = !objeto && Boolean(opcoes.cacavel);
  const capturavel = !objeto && Boolean(opcoes.capturavel);
  const conversavel = !objeto && Boolean(opcoes.conversavel);

  return new Promise((resolve) => {
    const painel = document.createElement("div");
    painel.className = "pre-encontro";
    painel.setAttribute("role", "group");
    painel.setAttribute("aria-label", "Pré-encontro");

    /** @type {HTMLButtonElement[]} */
    const botoes = [];

    if (objeto) {
      const btnPegar = document.createElement("button");
      btnPegar.type = "button";
      btnPegar.className = "pre-encontro__botao pre-encontro__botao--pegar";
      btnPegar.textContent = "Take";
      btnPegar.setAttribute("aria-label", "Guardar objeto no inventário");
      btnPegar.addEventListener("click", () => concluir("pegar"));
      painel.appendChild(btnPegar);
      botoes.push(btnPegar);
    } else {
      const btnEncontro = document.createElement("button");
      btnEncontro.type = "button";
      btnEncontro.className = "pre-encontro__botao pre-encontro__botao--encontro";
      btnEncontro.textContent = "Encounter";
      btnEncontro.setAttribute("aria-label", "Iniciar encontro");
      btnEncontro.addEventListener("click", () => concluir("encontro"));
      painel.appendChild(btnEncontro);
      botoes.push(btnEncontro);

      if (conversavel) {
        const btnConversa = document.createElement("button");
        btnConversa.type = "button";
        btnConversa.className = "pre-encontro__botao pre-encontro__botao--conversa";
        btnConversa.textContent = "Talk";
        btnConversa.setAttribute("aria-label", "Conversar em vez de lutar");
        btnConversa.addEventListener("click", () => concluir("conversa"));
        painel.appendChild(btnConversa);
        botoes.push(btnConversa);
      }

      if (cacavel) {
        const btnCaca = document.createElement("button");
        btnCaca.type = "button";
        btnCaca.className = "pre-encontro__botao pre-encontro__botao--caca";
        btnCaca.textContent = "Hunt";
        btnCaca.setAttribute("aria-label", "Caçar (recompensa em dobro)");
        btnCaca.addEventListener("click", () => concluir("caca"));
        painel.appendChild(btnCaca);
        botoes.push(btnCaca);
      }

      if (capturavel) {
        const btnCaptura = document.createElement("button");
        btnCaptura.type = "button";
        btnCaptura.className = "pre-encontro__botao pre-encontro__botao--captura";
        btnCaptura.textContent = "Capture";
        btnCaptura.setAttribute("aria-label", "Capturar o animal");
        btnCaptura.addEventListener("click", () => concluir("captura"));
        painel.appendChild(btnCaptura);
        botoes.push(btnCaptura);
      }
    }

    const limpar = () => {
      document.removeEventListener("keydown", aoTecla);
      painel.remove();
    };

    /**
     * @param {"encontro"|"conversa"|"caca"|"captura"|"pegar"} escolha
     */
    const concluir = (escolha) => {
      limpar();
      resolve(escolha);
    };

    const aoTecla = (ev) => {
      if (objeto && (ev.key === "Enter" || ev.key === "t" || ev.key === "T")) {
        ev.preventDefault();
        concluir("pegar");
        return;
      }
      if (!objeto && (ev.key === "Enter" || ev.key === "e" || ev.key === "E")) {
        ev.preventDefault();
        concluir("encontro");
      } else if (conversavel && (ev.key === "t" || ev.key === "T")) {
        ev.preventDefault();
        concluir("conversa");
      } else if (cacavel && (ev.key === "h" || ev.key === "H")) {
        ev.preventDefault();
        concluir("caca");
      } else if (capturavel && (ev.key === "c" || ev.key === "C")) {
        ev.preventDefault();
        concluir("captura");
      }
    };

    document.addEventListener("keydown", aoTecla);
    raiz.appendChild(painel);
    botoes[0]?.focus();
  });
}
