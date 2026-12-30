/** Caixa de diálogo do planejamento do assalto. */
export function criarHudDialogoAssalto(pai, dialogo) {
  const raiz = document.createElement("div");
  raiz.className = "prisao-dialogo";
  raiz.hidden = true;
  raiz.innerHTML = `
    <div class="prisao-dialogo__caixa" role="dialog" aria-label="Planejamento do assalto">
      <div class="prisao-dialogo__nome"></div>
      <p class="prisao-dialogo__texto"></p>
      <div class="prisao-dialogo__escolhas"></div>
      <div class="prisao-dialogo__dica">Enter avança · 1 a 4 escolhe</div>
    </div>`;
  pai.appendChild(raiz);
  const nome = raiz.querySelector(".prisao-dialogo__nome");
  const texto = raiz.querySelector(".prisao-dialogo__texto");
  const escolhas = raiz.querySelector(".prisao-dialogo__escolhas");

  function pintar() {
    const fala = dialogo.fala;
    if (!fala) {
      raiz.hidden = true;
      return;
    }
    raiz.hidden = false;
    nome.textContent = fala.quem;
    texto.textContent = fala.texto;
    escolhas.replaceChildren();
    for (const [i, opcao] of (fala.escolhas ?? []).entries()) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "prisao-dialogo__escolha";
      b.textContent = `${i + 1}. ${opcao.rotulo}`;
      b.addEventListener("click", (ev) => {
        ev.stopPropagation();
        dialogo.escolher(opcao.id);
        pintar();
      });
      escolhas.appendChild(b);
    }
  }

  function tecla(ev) {
    if (raiz.hidden) return;
    if (ev.code === "Enter" || ev.code === "Space") {
      ev.preventDefault();
      dialogo.avancar();
      pintar();
    }
    const n = Number(ev.key);
    const fala = dialogo.fala;
    if (n >= 1 && n <= 4 && fala?.escolhas?.[n - 1]) {
      dialogo.escolher(fala.escolhas[n - 1].id);
      pintar();
    }
  }
  window.addEventListener("keydown", tecla);

  return {
    mostrar() {
      pintar();
    },
    get aberto() {
      return !raiz.hidden;
    },
    liberar() {
      window.removeEventListener("keydown", tecla);
      raiz.remove();
    },
  };
}

/** Roteiro do planejamento: todas as abordagens aparecem; a última escolha confirma a missão. */
export const FALAS_ASSALTO = [
  { quem: "Estrategista", texto: "Quatro celas, quatro aparelhos. A gente só tira uma hoje." },
  { quem: "Técnica", texto: "Cada bloco tem estudo em cima e manutenção embaixo. O ponto fraco fica na máquina, não no vidro." },
  { quem: "Infiltradora", texto: "Os corredores são longos. Escada sobe para o estudo e desce para a casa de força." },
  {
    quem: "Estrategista",
    texto: "Qual contenção a gente estuda primeiro?",
    escolhas: [
      { id: "fogo", rotulo: "Brasa: oxigênio e gás", peso: { fogo: 2 } },
      { id: "eletricidade", rotulo: "Fulmina: gaiola de Faraday", peso: { eletricidade: 2 } },
      { id: "forca", rotulo: "Rocha: escoras de 400 bar", peso: { forca: 2 } },
      { id: "teleporte", rotulo: "Fenda: campo supressor", peso: { teleporte: 2 } },
    ],
  },
  { quem: "Técnica", texto: "No estudo dá para ver o aparelho trabalhar. Na manutenção dá para desligar." },
  {
    quem: "Infiltradora",
    texto: "Se o alarme subir, qual rota ainda fecha?",
    escolhas: [
      { id: "fogo", rotulo: "Cortar o frio da cela de fogo", peso: { fogo: 1 } },
      { id: "eletricidade", rotulo: "Isolar o terra da Faraday", peso: { eletricidade: 1 } },
      { id: "forca", rotulo: "Aliviar a pressão das escoras", peso: { forca: 1 } },
      { id: "teleporte", rotulo: "Dessincronizar os emissores", peso: { teleporte: 1 } },
    ],
  },
  {
    quem: "Estrategista",
    texto: "Fecha o plano. Uma missão só.",
    escolhas: [
      { id: "fogo", rotulo: "Missão: extrair Brasa", confirma: "fogo" },
      { id: "eletricidade", rotulo: "Missão: extrair Fulmina", confirma: "eletricidade" },
      { id: "forca", rotulo: "Missão: extrair Rocha", confirma: "forca" },
      { id: "teleporte", rotulo: "Missão: extrair Fenda", confirma: "teleporte" },
    ],
  },
];

export function criarDialogoAssalto(maquina) {
  let indice = 0;
  return {
    get fala() {
      return FALAS_ASSALTO[indice] ?? null;
    },
    get acabou() {
      return indice >= FALAS_ASSALTO.length || maquina.missao != null;
    },
    avancar() {
      const fala = FALAS_ASSALTO[indice];
      if (!fala || fala.escolhas) return fala;
      indice += 1;
      return FALAS_ASSALTO[indice] ?? null;
    },
    escolher(id) {
      const fala = FALAS_ASSALTO[indice];
      const opcao = fala?.escolhas?.find((e) => e.id === id);
      if (!opcao) return null;
      if (opcao.peso) for (const [bloco, valor] of Object.entries(opcao.peso)) maquina.ponderar(bloco, valor);
      if (opcao.confirma) maquina.escolher(opcao.confirma);
      indice += 1;
      return FALAS_ASSALTO[indice] ?? null;
    },
  };
}
