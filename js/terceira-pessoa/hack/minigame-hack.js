import { criarCircuito, passosSolucao, N, L, S, O } from "./circuito.js";

/**
 * Tela de invasão de painel: grade de peças giratórias (circuito.js) em SVG sobre o jogo.
 * Mouse: clique gira, botão direito gira ao contrário. Teclado/controle: setas, WASD, analógico
 * ou direcional movem o cursor, Espaço/Enter/A giram, Esc/B abortam.
 * Estilos em css/terceira-pessoa-hack.css.
 */

const SVG = "http://www.w3.org/2000/svg";
const CELULA = 100;
const MARGEM = 70;
const PONTAS = { [N]: [50, 0], [L]: [100, 50], [S]: [50, 100], [O]: [0, 50] };

/** Tempos da tela (s). */
const TEMPO = {
  abrir: 0.35,
  fecharSucesso: 1.1,
  fecharFalha: 1.4,
  repetirCursor: 0.3,
  cadenciaCursor: 0.11,
  alertaFinal: 5,
  /** Resolução automática: pausa mostrando a rota e intervalo entre giros. */
  mostrarRota: 0.45,
  passoSolucao: 0.15,
};

function no(tag, atributos = {}, pai = null) {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(atributos)) el.setAttribute(k, String(v));
  pai?.appendChild(el);
  return el;
}

function html(tag, classe, pai, texto = "") {
  const el = document.createElement(tag);
  el.className = classe;
  if (texto) el.textContent = texto;
  pai?.appendChild(el);
  return el;
}

/**
 * Sons sintetizados da invasão (sem arquivos).
 * @param {ReturnType<typeof import("../combate/audio/sintetizador.js").criarSintetizador> | null} sint
 */
function criarSonsHack(sint) {
  const tom = (p) => sint?.tom(p);
  return {
    abrir() {
      tom({ tipo: "sawtooth", de: 180, para: 1400, duracao: 0.22, volume: 0.12, filtro: { tipo: "lowpass", de: 900, para: 5000 } });
      tom({ tipo: "square", de: 1760, duracao: 0.05, volume: 0.07, atraso: 0.2 });
      tom({ tipo: "square", de: 2350, duracao: 0.05, volume: 0.07, atraso: 0.27 });
    },
    girar() {
      tom({ tipo: "square", de: 1300, para: 900, duracao: 0.04, volume: 0.06, filtro: { tipo: "bandpass", de: 1600, q: 3 } });
    },
    acender(quantas) {
      for (let k = 0; k < Math.min(quantas, 4); k += 1)
        tom({ tipo: "triangle", de: 880 * 1.19 ** k, duracao: 0.07, volume: 0.07, atraso: k * 0.035 });
    },
    firewall() {
      tom({ tipo: "sawtooth", de: 220, para: 90, duracao: 0.28, volume: 0.16, filtro: { tipo: "lowpass", de: 1200, para: 300 } });
      sint?.chiado({ duracao: 0.18, volume: 0.08, filtro: { tipo: "bandpass", de: 2400, para: 800, q: 2 } });
    },
    tique() {
      tom({ tipo: "square", de: 2600, duracao: 0.025, volume: 0.05 });
    },
    sucesso() {
      [523, 659, 784, 1046, 1318].forEach((f, k) => tom({ tipo: "triangle", de: f, duracao: 0.16, volume: 0.1, atraso: k * 0.06 }));
      tom({ tipo: "sine", de: 2093, duracao: 0.5, volume: 0.06, atraso: 0.3, ataque: 0.02 });
    },
    falha() {
      tom({ tipo: "sawtooth", de: 320, para: 60, duracao: 0.7, volume: 0.18, filtro: { tipo: "lowpass", de: 1800, para: 200 } });
      tom({ tipo: "square", de: 140, duracao: 0.12, volume: 0.12, atraso: 0.05 });
      tom({ tipo: "square", de: 140, duracao: 0.12, volume: 0.12, atraso: 0.25 });
    },
    cancelar() {
      tom({ tipo: "sine", de: 900, para: 300, duracao: 0.15, volume: 0.08 });
    },
  };
}

/**
 * @param {HTMLElement} pai
 * @param {{ sintetizador?: any }} [opcoes]
 */
export function criarMinigameHack(pai, { sintetizador = null } = {}) {
  const sons = criarSonsHack(sintetizador);
  const raiz = html("div", "hack", pai);
  raiz.hidden = true;
  const janela = html("div", "hack__janela", raiz);
  const topo = html("header", "hack__topo", janela);
  const titulo = html("span", "hack__titulo", topo, "INVASÃO DE PAINEL");
  const nivelEl = html("span", "hack__nivel", topo);
  const tempoEl = html("span", "hack__tempo", topo);
  const botaoResolver = html("button", "hack__resolver", topo, "RESOLVER");
  botaoResolver.type = "button";
  botaoResolver.title = "Mostra a solução girando as peças do caminho";
  const barra = html("div", "hack__barra", janela);
  html("div", "hack__barra-resta", barra);
  const svg = no("svg", { class: "hack__grade" });
  janela.appendChild(svg);
  const rodape = html("footer", "hack__rodape", janela);
  const aviso = html("div", "hack__aviso", janela);

  /** @type {ReturnType<typeof criarCircuito> | null} */
  let circuito = null;
  let estado = "fechado";
  let resta = 0;
  let relogio = 0;
  let aoConcluir = null;
  let cursor = { i: 0, j: 0 };
  let segurando = { x: 0, y: 0, tempo: 0 };
  let ultimoTique = 0;
  let acesasAntes = 0;
  /** @type {{ i: number, j: number, sentido: 1 | -1 }[]} */
  let passos = [];
  /** Giro acumulado por peça (não volta de 270° para 0°, a animação sempre segue o sentido). */
  let voltas = [];
  let pecas = [];
  let saidasEl = [];
  let entradaEl = null;
  let cursorEl = null;

  function desenhar() {
    svg.replaceChildren();
    const { lado } = circuito;
    svg.setAttribute("viewBox", `${-MARGEM} -10 ${lado * CELULA + MARGEM * 2} ${lado * CELULA + 20}`);
    no("rect", { class: "hack__fundo", x: -6, y: -6, width: lado * CELULA + 12, height: lado * CELULA + 12, rx: 10 }, svg);

    const yEntrada = circuito.linhaEntrada * CELULA + 50;
    entradaEl = no("g", { class: "hack__terminal hack__terminal--entrada" }, svg);
    no("line", { class: "hack__cabo", x1: -MARGEM + 22, y1: yEntrada, x2: 0, y2: yEntrada }, entradaEl);
    no("circle", { class: "hack__terminal-no", cx: -MARGEM + 22, cy: yEntrada, r: 15 }, entradaEl);

    saidasEl = circuito.linhasSaida.map((j) => {
      const y = j * CELULA + 50;
      const x = lado * CELULA;
      const g = no("g", { class: "hack__terminal hack__terminal--saida" }, svg);
      no("line", { class: "hack__cabo", x1: x, y1: y, x2: x + MARGEM - 22, y2: y }, g);
      no("rect", { class: "hack__terminal-no", x: x + MARGEM - 37, y: y - 15, width: 30, height: 30, rx: 5 }, g);
      return g;
    });

    voltas = circuito.celulas.map((c) => c.giro);
    pecas = circuito.celulas.map((c, k) => {
      const i = k % lado;
      const j = Math.floor(k / lado);
      const g = no("g", { class: "hack__peca", transform: `translate(${i * CELULA} ${j * CELULA})` }, svg);
      if (c.fixa) g.classList.add("hack__peca--firewall");
      no("rect", { class: "hack__casa", x: 4, y: 4, width: CELULA - 8, height: CELULA - 8, rx: 8 }, g);
      const giro = no("g", { class: "hack__giro" }, g);
      for (const bit of [N, L, S, O]) {
        if (!(c.base & bit)) continue;
        const [x, y] = PONTAS[bit];
        no("line", { class: "hack__trilha", x1: 50, y1: 50, x2: x, y2: y }, giro);
        no("line", { class: "hack__sinal", x1: 50, y1: 50, x2: x, y2: y }, giro);
      }
      no("circle", { class: "hack__no", cx: 50, cy: 50, r: c.forma === "ponta" ? 15 : 10 }, giro);
      if (c.fixa) {
        no("rect", { class: "hack__cadeado", x: 37, y: 42, width: 26, height: 20, rx: 3 }, g);
        no("path", { class: "hack__cadeado-arco", d: "M42 42 v-6 a8 8 0 0 1 16 0 v6" }, g);
      }
      g.addEventListener("pointerdown", (ev) => {
        if (estado !== "jogando") return;
        ev.preventDefault();
        cursor = { i, j };
        girar(i, j, ev.button === 2 ? -1 : 1);
      });
      g.addEventListener("pointerenter", () => {
        if (estado === "jogando") cursor = { i, j };
      });
      return g;
    });
    cursorEl = no("rect", { class: "hack__cursor", x: 2, y: 2, width: CELULA - 4, height: CELULA - 4, rx: 10 }, svg);
    aplicarGiros();
    acenderCaminho(true);
    posicionarCursor();
  }

  function aplicarGiros() {
    pecas.forEach((g, k) => g.style.setProperty("--giro", String(voltas[k])));
  }

  function posicionarCursor() {
    cursorEl?.setAttribute("transform", `translate(${cursor.i * CELULA} ${cursor.j * CELULA})`);
  }

  function acenderCaminho(silencioso = false) {
    const acesas = circuito.energizadas();
    let total = 0;
    pecas.forEach((g, k) => {
      g.classList.toggle("hack__peca--acesa", acesas[k] === 1);
      total += acesas[k];
    });
    entradaEl.classList.add("hack__terminal--acesa");
    const saidas = circuito.saidasAcesas();
    saidasEl.forEach((g, k) => g.classList.toggle("hack__terminal--acesa", saidas[k]));
    if (!silencioso && total > acesasAntes) sons.acender(total - acesasAntes);
    acesasAntes = total;
  }

  function girar(i, j, sentido) {
    const resposta = circuito.girar(i, j, sentido);
    const k = j * circuito.lado + i;
    if (resposta.firewall) {
      resta = Math.max(0, resta - circuito.config.multa);
      sons.firewall();
      pecas[k].classList.remove("hack__peca--negada");
      void pecas[k].getBoundingClientRect();
      pecas[k].classList.add("hack__peca--negada");
      janela.classList.remove("hack__janela--tremer");
      void janela.offsetWidth;
      janela.classList.add("hack__janela--tremer");
      if (circuito.config.multa) mostrarAviso(`FIREWALL · −${circuito.config.multa}s`, "erro");
      return;
    }
    if (!resposta.girou) return;
    voltas[k] += sentido;
    pecas[k].style.setProperty("--giro", String(voltas[k]));
    sons.girar();
    acenderCaminho();
    if (circuito.resolvido) concluir(true);
  }

  /** Acende a rota da solução e passa a girar as peças sozinho (o relógio para). */
  function resolver() {
    if (estado !== "jogando") return;
    passos = passosSolucao(circuito);
    circuito.celulas.forEach((c, k) => pecas[k].classList.toggle("hack__peca--rota", c.caminho));
    estado = "resolvendo";
    raiz.dataset.estado = estado;
    relogio = TEMPO.passoSolucao - TEMPO.mostrarRota;
    mostrarAviso("CALCULANDO ROTA", "ok");
  }

  function avancarSolucao() {
    if (relogio < TEMPO.passoSolucao) return;
    relogio = 0;
    const passo = passos.shift();
    if (!passo) {
      if (circuito.resolvido) concluir(true);
      else {
        estado = "jogando";
        raiz.dataset.estado = estado;
      }
      return;
    }
    cursor = { i: passo.i, j: passo.j };
    posicionarCursor();
    girar(passo.i, passo.j, passo.sentido);
  }

  function mostrarAviso(texto, tipo) {
    aviso.textContent = texto;
    aviso.dataset.tipo = tipo;
    aviso.classList.remove("hack__aviso--visivel");
    void aviso.offsetWidth;
    aviso.classList.add("hack__aviso--visivel");
  }

  function concluir(sucesso, motivo = sucesso ? "sucesso" : "tempo") {
    estado = sucesso ? "sucesso" : "falha";
    raiz.dataset.estado = estado;
    relogio = 0;
    if (sucesso) {
      sons.sucesso();
      mostrarAviso("ACESSO LIBERADO", "ok");
    } else if (motivo === "cancelado") {
      sons.cancelar();
      fechar(false, motivo);
      return;
    } else {
      sons.falha();
      mostrarAviso("INVASÃO DETECTADA · PAINEL TRAVADO", "erro");
    }
    raiz.dataset.motivo = motivo;
  }

  function fechar(sucesso, motivo) {
    estado = "fechado";
    raiz.hidden = true;
    raiz.dataset.estado = estado;
    const cb = aoConcluir;
    aoConcluir = null;
    cb?.({ sucesso, motivo });
  }

  function moverCursor(dx, dy) {
    const { lado } = circuito;
    cursor = { i: Math.min(lado - 1, Math.max(0, cursor.i + dx)), j: Math.min(lado - 1, Math.max(0, cursor.j + dy)) };
    posicionarCursor();
  }

  /** Direção com repetição de tecla segurada (primeiro passo na hora, depois cadência). */
  function lerDirecao(entrada, dt) {
    const x = entrada.direcional.x || (Math.abs(entrada.mover.x) > 0.55 ? Math.sign(entrada.mover.x) : 0);
    const y = entrada.direcional.y || (Math.abs(entrada.mover.y) > 0.55 ? Math.sign(entrada.mover.y) : 0);
    if (x !== segurando.x || y !== segurando.y) {
      segurando = { x, y, tempo: 0 };
      if (x || y) moverCursor(x, -y);
      return;
    }
    if (!x && !y) return;
    segurando.tempo += dt;
    if (segurando.tempo >= TEMPO.repetirCursor) {
      segurando.tempo -= TEMPO.cadenciaCursor;
      moverCursor(x, -y);
    }
  }

  svg.addEventListener("contextmenu", (ev) => ev.preventDefault());
  botaoResolver.addEventListener("click", resolver);

  return {
    /**
     * @param {{ nivel: 1 | 2 | 3, rotulo?: string, dispositivo?: string,
     *   aoConcluir: (r: { sucesso: boolean, motivo: string }) => void }} p
     */
    abrir({ nivel, rotulo = "PAINEL DE ACESSO", dispositivo = "teclado", aoConcluir: cb }) {
      circuito = criarCircuito(nivel);
      aoConcluir = cb;
      resta = circuito.config.tempo;
      relogio = 0;
      ultimoTique = Math.ceil(resta);
      acesasAntes = 0;
      cursor = { i: 0, j: circuito.linhaEntrada };
      segurando = { x: 0, y: 0, tempo: 0 };
      titulo.textContent = rotulo.toUpperCase();
      nivelEl.textContent = `SEGURANÇA ${"▮".repeat(nivel)}${"▯".repeat(3 - nivel)}`;
      rodape.textContent =
        dispositivo === "controle"
          ? "Direcional move · A gira · B aborta · leve o sinal até cada saída"
          : "Clique gira (direito: ao contrário) · setas/WASD + Espaço · Esc aborta · leve o sinal até cada saída";
      raiz.dataset.nivel = String(nivel);
      raiz.dataset.estado = "abrindo";
      delete raiz.dataset.motivo;
      aviso.classList.remove("hack__aviso--visivel");
      raiz.hidden = false;
      desenhar();
      estado = "abrindo";
      sons.abrir();
    },

    /**
     * @param {number} dt
     * @param {import("../entrada-controle.js").EntradaQuadro} entrada
     */
    atualizar(dt, entrada) {
      if (estado === "fechado") return;
      relogio += dt;
      if (estado === "abrindo") {
        if (relogio >= TEMPO.abrir) {
          estado = "jogando";
          raiz.dataset.estado = estado;
        }
      } else if (estado === "jogando") {
        if (entrada.cancelar) {
          concluir(false, "cancelado");
          return;
        }
        lerDirecao(entrada, dt);
        if (entrada.confirmar) girar(cursor.i, cursor.j, 1);
        if (estado !== "jogando") return;
        resta = Math.max(0, resta - dt);
        const segundos = Math.ceil(resta);
        if (resta <= TEMPO.alertaFinal && segundos !== ultimoTique) sons.tique();
        ultimoTique = segundos;
        raiz.classList.toggle("hack--urgente", resta <= TEMPO.alertaFinal);
        if (resta <= 0) concluir(false, "tempo");
      } else if (estado === "resolvendo") {
        if (entrada.cancelar) {
          concluir(false, "cancelado");
          return;
        }
        avancarSolucao();
      } else if (relogio >= (estado === "sucesso" ? TEMPO.fecharSucesso : TEMPO.fecharFalha)) {
        fechar(estado === "sucesso", raiz.dataset.motivo ?? estado);
        return;
      }
      tempoEl.textContent = resta.toFixed(1).padStart(4, "0");
      barra.style.setProperty("--resta", String(resta / circuito.config.tempo));
    },

    /** Aborta sem sucesso (troca de personagem, morte...). */
    abortar() {
      if (estado !== "fechado") fechar(false, "cancelado");
    },
    get aberto() {
      return estado !== "fechado";
    },
    /** Fração do caminho da solução já energizada (a tela do painel no mundo acompanha). */
    get progresso() {
      if (!circuito || estado === "fechado") return 0;
      if (estado === "sucesso") return 1;
      const acesas = circuito.energizadas();
      let total = 0;
      let ligadas = 0;
      circuito.celulas.forEach((c, k) => {
        if (!c.caminho) return;
        total += 1;
        if (acesas[k] === 1) ligadas += 1;
      });
      return total ? ligadas / total : 0;
    },
    liberar() {
      raiz.remove();
    },
  };
}
