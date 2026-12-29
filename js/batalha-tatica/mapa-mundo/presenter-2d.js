import {
  ARESTAS_MAPA_MUNDO,
  NOS_MAPA_MUNDO,
  noEstaDesbloqueado,
  vizinhos,
} from "../dados/mapa-mundo.js";

/**
 * Presenter pergaminho 2D do mapa mundial.
 * @param {HTMLElement} raiz
 */
export function criarPresenterMapa2d(raiz) {
  const camada = document.createElement("div");
  camada.className = "bt-mapa-mundo bt-mapa-mundo-2d";
  camada.hidden = true;
  camada.setAttribute("aria-hidden", "true");
  camada.innerHTML = `
    <canvas class="bt-mapa-mundo-canvas" data-canvas></canvas>
    <div class="bt-mapa-mundo-ui">
      <p class="bt-mapa-mundo-titulo">Mapa mundial</p>
      <p class="bt-mapa-mundo-dica" data-dica>Escolha um destino · Enter confirma</p>
      <div class="bt-mapa-mundo-acoes">
        <button type="button" class="bt-botao" data-toggle-presenter title="Alternar 2D/3D">Ver em 3D</button>
        <button type="button" class="bt-botao primario" data-confirmar>Viajar</button>
      </div>
    </div>
  `;
  raiz.appendChild(camada);

  const canvas = /** @type {HTMLCanvasElement} */ (
    camada.querySelector("[data-canvas]")
  );
  const elDica = camada.querySelector("[data-dica]");
  const botaoConfirmar = camada.querySelector("[data-confirmar]");
  const botaoToggle = camada.querySelector("[data-toggle-presenter]");
  const ctx = canvas.getContext("2d");

  /** @type {import("../dados/mapa-mundo.js").NoMapaMundo | null} */
  let noAtual = null;
  /** @type {string | null} */
  let hoverId = null;
  /** @type {import("../exploracao/mundo.js").ProgressoMundo | null} */
  let progresso = null;
  /** @type {null | ((id: string) => void)} */
  let cbSelecionar = null;
  /** @type {null | ((id: string) => void)} */
  let cbConfirmar = null;
  /** @type {null | (() => void)} */
  let cbToggle = null;
  let visivel = false;
  let dpr = 1;

  function resize() {
    const rect = camada.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;
    desenhar();
  }

  /**
   * @param {number} col
   * @param {number} row
   */
  function gradeParaPx(col, row) {
    const padX = canvas.width * 0.08;
    const padY = canvas.height * 0.12;
    const u = (col + 0.5) / 3;
    const v = (row + 0.5) / 2;
    return {
      x: padX + u * (canvas.width - padX * 2),
      y: padY + v * (canvas.height - padY * 2),
    };
  }

  function desenharPergaminho() {
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#2a1c12");
    g.addColorStop(0.35, "#5a4028");
    g.addColorStop(0.7, "#3e2a18");
    g.addColorStop(1, "#1a120c");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Ruído barato
    ctx.globalAlpha = 0.08;
    for (let i = 0; i < 120; i++) {
      const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
      ctx.fillStyle = i % 2 ? "#c9a66b" : "#1a1008";
      ctx.fillRect(
        Math.abs(x) * w,
        Math.abs(y) * h,
        2 * dpr,
        2 * dpr,
      );
    }
    ctx.globalAlpha = 1;

    // Continente simplificado
    ctx.fillStyle = "rgba(90, 120, 70, 0.35)";
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.52, w * 0.38, h * 0.32, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(70, 100, 120, 0.25)";
    ctx.beginPath();
    ctx.ellipse(w * 0.72, h * 0.7, w * 0.18, h * 0.12, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  function desenhar() {
    if (!ctx || !visivel) return;
    desenharPergaminho();

    // Arestas
    ctx.lineWidth = 2 * dpr;
    ctx.strokeStyle = "rgba(240, 220, 180, 0.55)";
    for (const e of ARESTAS_MAPA_MUNDO) {
      const na = NOS_MAPA_MUNDO.find((n) => n.id === e.a);
      const nb = NOS_MAPA_MUNDO.find((n) => n.id === e.b);
      if (!na || !nb) continue;
      const a = gradeParaPx(na.pos.col, na.pos.row);
      const b = gradeParaPx(nb.pos.col, nb.pos.row);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    for (const no of NOS_MAPA_MUNDO) {
      const p = gradeParaPx(no.pos.col, no.pos.row);
      const livre = progresso ? noEstaDesbloqueado(progresso, no) : false;
      const atual = noAtual?.id === no.id;
      const hover = hoverId === no.id;
      const r = (atual ? 11 : hover ? 10 : 8) * dpr;

      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      if (no.tipo === "aldeia") {
        ctx.fillStyle = livre ? "#7ecf6a" : "#3a4a38";
      } else {
        ctx.fillStyle = livre ? "#d4b35a" : "#4a4030";
      }
      ctx.fill();
      ctx.strokeStyle = atual
        ? "#fff6d0"
        : livre
          ? "rgba(255,240,200,0.7)"
          : "rgba(0,0,0,0.35)";
      ctx.lineWidth = (atual ? 3 : 1.5) * dpr;
      ctx.stroke();

      ctx.fillStyle = livre ? "#f6ecd0" : "#8a8070";
      ctx.font = `${12 * dpr}px "Cinzel", serif`;
      ctx.textAlign = "center";
      ctx.fillText(no.rotulo, p.x, p.y + 22 * dpr);
    }
  }

  /**
   * @param {number} clientX
   * @param {number} clientY
   */
  function hitTest(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    let melhor = null;
    let melhorDist = Infinity;
    for (const no of NOS_MAPA_MUNDO) {
      const p = gradeParaPx(no.pos.col, no.pos.row);
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < 18 * dpr && d < melhorDist) {
        melhor = no;
        melhorDist = d;
      }
    }
    return melhor;
  }

  function aoPointer(ev) {
    if (!visivel) return;
    const no = hitTest(ev.clientX, ev.clientY);
    hoverId = no?.id || null;
    desenhar();
  }

  function aoClick(ev) {
    if (!visivel) return;
    const no = hitTest(ev.clientX, ev.clientY);
    if (!no) return;
    if (progresso && !noEstaDesbloqueado(progresso, no)) return;
    noAtual = no;
    cbSelecionar?.(no.id);
    if (elDica) elDica.textContent = `${no.rotulo} · Enter confirma`;
    desenhar();
  }

  function aoTecla(ev) {
    if (!visivel || !noAtual) return;
    if (ev.key === "Enter") {
      ev.preventDefault();
      cbConfirmar?.(noAtual.id);
      return;
    }
    if (ev.key === "ArrowRight" || ev.key === "ArrowLeft") {
      ev.preventDefault();
      const lista = vizinhos(noAtual.id).filter((id) => {
        const n = NOS_MAPA_MUNDO.find((x) => x.id === id);
        return n && (!progresso || noEstaDesbloqueado(progresso, n));
      });
      if (!lista.length) return;
      const idx = Math.max(0, lista.indexOf(noAtual.id));
      const next =
        ev.key === "ArrowRight"
          ? lista[(idx + 1) % lista.length]
          : lista[(idx - 1 + lista.length) % lista.length];
      // vizinhos doesn't include self — pick first or cycle through available
      const alvo = lista[0];
      const prefer =
        lista.find((id) => {
          const n = NOS_MAPA_MUNDO.find((x) => x.id === id);
          const cur = noAtual;
          if (!n || !cur) return false;
          return ev.key === "ArrowRight"
            ? n.pos.col >= cur.pos.col
            : n.pos.col <= cur.pos.col;
        }) || alvo;
      noAtual = NOS_MAPA_MUNDO.find((n) => n.id === prefer) || noAtual;
      cbSelecionar?.(noAtual.id);
      desenhar();
    }
  }

  botaoConfirmar?.addEventListener("click", () => {
    if (noAtual) cbConfirmar?.(noAtual.id);
  });
  botaoToggle?.addEventListener("click", () => cbToggle?.());
  canvas.addEventListener("pointermove", aoPointer);
  canvas.addEventListener("click", aoClick);

  return {
    id: "2d",
    montar() {
      camada.hidden = false;
      camada.setAttribute("aria-hidden", "false");
      camada.classList.add("esta-visivel");
      visivel = true;
      resize();
      window.addEventListener("resize", resize);
      window.addEventListener("keydown", aoTecla, true);
    },
    desmontar() {
      visivel = false;
      camada.classList.remove("esta-visivel");
      camada.hidden = true;
      camada.setAttribute("aria-hidden", "true");
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", aoTecla, true);
    },
    /**
     * @param {{
     *   noAtualId: string,
     *   progresso: import("../exploracao/mundo.js").ProgressoMundo,
     * }} estado
     */
    definirEstado(estado) {
      progresso = estado.progresso;
      noAtual =
        NOS_MAPA_MUNDO.find((n) => n.id === estado.noAtualId) ||
        NOS_MAPA_MUNDO[0];
      if (elDica && noAtual) {
        elDica.textContent = `${noAtual.rotulo} · Enter confirma`;
      }
      if (botaoToggle) botaoToggle.textContent = "Ver em 3D";
      desenhar();
    },
    aoSelecionarNo(cb) {
      cbSelecionar = cb;
    },
    aoConfirmar(cb) {
      cbConfirmar = cb;
    },
    aoAlternarPresenter(cb) {
      cbToggle = cb;
    },
    animarFocoNo() {
      desenhar();
      return Promise.resolve();
    },
    dispose() {
      this.desmontar();
      camada.remove();
    },
  };
}
