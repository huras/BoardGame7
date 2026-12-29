/** Teclas por dispositivo, na ordem em que aparecem nas dicas. */
const TECLAS = {
  teclado: { subir: "Espaço", descer: "C", turbo: "Shift", interagir: "E" },
  controle: { subir: "A", descer: "LB", turbo: "RB", interagir: "Y" },
};

/**
 * HUD da pilotagem: velocidade, altura sobre o chão, barra do turbo e dicas por estado, mais a
 * tela preta do embarque/desembarque. Só mexe no DOM quando o valor mostrado muda.
 * @param {HTMLElement | null} pai
 */
export function criarHudPilotagem(pai) {
  const escuro = document.createElement("div");
  escuro.className = "terceira-pessoa__pilotagem-escuro";

  const painel = document.createElement("div");
  painel.className = "terceira-pessoa__pilotagem";
  painel.hidden = true;
  painel.setAttribute("role", "status");

  const leitura = (rotulo, unidade) => {
    const bloco = document.createElement("div");
    bloco.className = "terceira-pessoa__pilotagem-leitura";
    const valor = document.createElement("strong");
    valor.className = "terceira-pessoa__pilotagem-valor";
    const legenda = document.createElement("span");
    legenda.className = "terceira-pessoa__pilotagem-legenda";
    legenda.textContent = `${rotulo} · ${unidade}`;
    bloco.append(valor, legenda);
    return { bloco, valor };
  };
  const velocidade = leitura("Velocidade", "km/h");
  const altura = leitura("Altura", "m");
  const turbo = document.createElement("div");
  turbo.className = "terceira-pessoa__pilotagem-turbo";
  const turboNivel = document.createElement("div");
  turboNivel.className = "terceira-pessoa__pilotagem-turbo-nivel";
  turbo.append(turboNivel);
  const dicas = document.createElement("div");
  dicas.className = "terceira-pessoa__pilotagem-dicas";
  painel.append(velocidade.bloco, altura.bloco, turbo, dicas);
  pai?.append(escuro, painel);

  const mostrado = { escuro: -1, velocidade: -1, altura: -1, turbo: -1, dicas: "", visivel: false };

  /** Dicas como pares [tecla, ação]. */
  function montarDicas(estado, podePousar, naVaga, dispositivo) {
    const t = TECLAS[dispositivo] ?? TECLAS.teclado;
    if (estado === "pousada") return [[t.subir, "Decolar"], [t.interagir, "Sair da nave"]];
    if (estado === "pousando") return [[null, naVaga ? "Pousando no deque…" : "Pousando…"], [t.subir, "Arremeter"]];
    if (estado === "voando") {
      return [
        [t.turbo, "Turbo"],
        [`${t.subir}/${t.descer}`, "Subir/Descer"],
        naVaga ? [t.interagir, "Pousar no deque"] : podePousar ? [t.interagir, "Pousar"] : [null, "Desça para pousar"],
      ];
    }
    return [];
  }

  function escreverDicas(pares) {
    dicas.replaceChildren(
      ...pares.map(([tecla, acao]) => {
        const item = document.createElement("span");
        item.className = "terceira-pessoa__pilotagem-dica";
        if (tecla) {
          const kbd = document.createElement("kbd");
          kbd.className = "terceira-pessoa__interacao-tecla";
          kbd.textContent = tecla;
          item.append(kbd);
        }
        item.append(acao);
        return item;
      }),
    );
  }

  return {
    /**
     * @param {{ estado: string, pilotavel: boolean, escuro: number, velocidade: number, altura: number, turbo: number,
     *   podePousar: boolean, naVaga?: boolean, dispositivo: "teclado" | "controle" }} q velocidade em m/s · altura em m · turbo 0..1
     *   naVaga: pousar vai para o deque (piloto automático)
     */
    atualizar(q) {
      const nivelEscuro = Math.round(q.escuro * 100) / 100;
      if (nivelEscuro !== mostrado.escuro) {
        mostrado.escuro = nivelEscuro;
        escuro.style.setProperty("--escuro", String(nivelEscuro));
        escuro.toggleAttribute("data-ativo", nivelEscuro > 0);
      }
      if (q.pilotavel !== mostrado.visivel) {
        mostrado.visivel = q.pilotavel;
        painel.hidden = !q.pilotavel;
      }
      if (!q.pilotavel) return;
      const kmh = Math.round(q.velocidade * 3.6);
      if (kmh !== mostrado.velocidade) {
        mostrado.velocidade = kmh;
        velocidade.valor.textContent = String(kmh);
      }
      const metros = Math.round(q.altura);
      if (metros !== mostrado.altura) {
        mostrado.altura = metros;
        altura.valor.textContent = String(metros);
      }
      const nivelTurbo = Math.round(q.turbo * 50) / 50;
      if (nivelTurbo !== mostrado.turbo) {
        mostrado.turbo = nivelTurbo;
        turbo.style.setProperty("--nivel", String(nivelTurbo));
        turbo.toggleAttribute("data-ativo", nivelTurbo > 0.05);
      }
      const pares = montarDicas(q.estado, q.podePousar, q.naVaga ?? false, q.dispositivo);
      const chave = pares.map((p) => p.join(":")).join("|");
      if (chave !== mostrado.dicas) {
        mostrado.dicas = chave;
        escreverDicas(pares);
      }
    },
    esconder() {
      this.atualizar({ estado: "aPe", pilotavel: false, escuro: 0, velocidade: 0, altura: 0, turbo: 0, podePousar: false, dispositivo: "teclado" });
    },
    liberar() {
      escuro.remove();
      painel.remove();
    },
  };
}
