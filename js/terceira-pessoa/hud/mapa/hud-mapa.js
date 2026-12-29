import { criarDesenhoMapa } from "./desenho-mapa.js";
import { reguaDeEscala } from "./vista-mapa.js";

const LIMIAR_ARRASTO = 5;
const DICAS = {
  teclado: [["Arrastar", "mover"], ["Roda", "zoom"], ["Clique", "marcar"], ["C", "centralizar"], ["Espaço", "ver tudo"], ["M", "fechar"]],
  controle: [["L", "mover"], ["LT / RT", "zoom"], ["A", "marcar"], ["Y", "centralizar"], ["X", "ver tudo"], ["B", "fechar"]],
};

const limitar = (v, a, b) => Math.min(b, Math.max(a, v));

function criar(tag, classe, texto) {
  const el = document.createElement(tag);
  el.className = classe;
  if (texto != null) el.textContent = texto;
  return el;
}

function botao(rotulo, titulo, acao) {
  const b = criar("button", "mapa__botao", rotulo);
  b.type = "button";
  b.title = titulo;
  b.setAttribute("aria-label", titulo);
  b.addEventListener("click", () => acao());
  // O mouse não deixa foco no botão: o teclado continua com o mapa.
  b.addEventListener("mousedown", (ev) => ev.preventDefault());
  // Com foco pelo Tab, Espaço e Enter apertam o botão em vez de virar atalho.
  b.addEventListener("keydown", (ev) => {
    if (ev.code === "Space" || ev.code === "Enter" || ev.code === "NumpadEnter") ev.stopPropagation();
  });
  return b;
}

/**
 * Tela do mapa por cima do jogo: cabeçalho, área do mapa com arrasto e zoom, legenda e régua.
 * @param {HTMLElement | null} pai
 * @param {{ vista: ReturnType<typeof import("./vista-mapa.js").criarVistaMapa>, aoFechar: () => void,
 *   aoCentrar: () => void, aoMarcar: (px: number, py: number) => void, aoLimpar: () => void }} opcoes
 */
export function criarHudMapa(pai, { vista, aoFechar, aoCentrar, aoMarcar, aoLimpar }) {
  const raiz = criar("section", "mapa");
  raiz.hidden = true;
  raiz.setAttribute("role", "dialog");
  raiz.setAttribute("aria-modal", "true");
  raiz.setAttribute("aria-label", "Mapa");
  raiz.tabIndex = -1;

  const canvas = criar("canvas", "mapa__canvas");
  canvas.setAttribute("aria-hidden", "true");
  const desenho = criarDesenhoMapa(canvas, vista);

  const topo = criar("header", "mapa__topo");
  const titulos = criar("div", "mapa__titulos");
  const titulo = criar("h2", "mapa__titulo");
  const local = criar("p", "mapa__local");
  titulos.append(criar("span", "mapa__sobretitulo", "Mapa"), titulo, local);
  const fechar = botao("✕", "Fechar mapa (M ou Esc)", aoFechar);
  fechar.classList.add("mapa__fechar");
  topo.append(titulos, fechar);

  const lateral = criar("aside", "mapa__lateral");
  const progresso = criar("div", "mapa__progresso");
  const progressoTexto = criar("span", "mapa__progresso-texto");
  const barra = criar("div", "mapa__barra");
  const preenchido = criar("div", "mapa__barra-cheia");
  barra.append(preenchido);
  progresso.append(progressoTexto, barra);
  const legenda = criar("ul", "mapa__legenda");
  lateral.append(progresso, legenda);

  const ferramentas = criar("div", "mapa__ferramentas");
  ferramentas.append(
    botao("+", "Aproximar", () => vista.ampliar(1.4)),
    botao("−", "Afastar", () => vista.ampliar(1 / 1.4)),
    botao("◎", "Centralizar na personagem (C)", aoCentrar),
    botao("⤢", "Ver o mapa todo (Espaço)", () => vista.enquadrarTudo()),
  );
  const norte = criar("div", "mapa__norte", "N");
  norte.setAttribute("aria-hidden", "true");

  const rodape = criar("footer", "mapa__rodape");
  const regua = criar("div", "mapa__regua");
  const reguaBarra = criar("span", "mapa__regua-barra");
  const reguaTexto = criar("span", "mapa__regua-texto");
  regua.append(reguaBarra, reguaTexto);
  const dicas = criar("div", "mapa__dicas");
  const dica = criar("div", "mapa__alvo");
  dica.hidden = true;
  const centro = criar("div", "mapa__cursor");
  centro.hidden = true;
  rodape.append(regua, dicas);

  raiz.append(canvas, topo, lateral, norte, ferramentas, rodape, dica, centro);
  pai?.append(raiz);

  const tamanho = { l: 0, a: 0, dpr: 0 };
  /** A animação de entrada escala o canvas: a medida vem do painel. */
  function medir() {
    const { width, height } = raiz.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!width || !height || (width === tamanho.l && height === tamanho.a && dpr === tamanho.dpr)) return;
    Object.assign(tamanho, { l: width, a: height, dpr });
    vista.redimensionar(width, height);
    desenho.redimensionar(width, height, dpr);
  }
  const observador = new ResizeObserver(medir);
  observador.observe(raiz);

  /* Arrasto com um ponteiro e pinça com dois. */
  const ponteiros = new Map();
  let arrastando = false;
  let origem = null;
  let pinca = 0;
  const local2d = (ev) => {
    const r = raiz.getBoundingClientRect();
    return [ev.clientX - r.left, ev.clientY - r.top];
  };
  const distanciaPinca = () => {
    const [a, b] = ponteiros.values();
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  };
  let sobMouse = null;

  canvas.addEventListener("pointerdown", (ev) => {
    if (ev.button === 2) {
      aoLimpar();
      return;
    }
    if (ev.button !== 0) return;
    canvas.setPointerCapture(ev.pointerId);
    const pt = local2d(ev);
    ponteiros.set(ev.pointerId, pt);
    if (ponteiros.size === 1) {
      origem = pt;
      arrastando = false;
    } else {
      arrastando = true;
      pinca = distanciaPinca();
    }
  });
  canvas.addEventListener("pointermove", (ev) => {
    const pt = local2d(ev);
    sobMouse = pt;
    const antes = ponteiros.get(ev.pointerId);
    if (!antes) return;
    ponteiros.set(ev.pointerId, pt);
    if (ponteiros.size >= 2) {
      const d = distanciaPinca();
      const [a, b] = ponteiros.values();
      if (pinca > 0) vista.ampliar(d / pinca, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      pinca = d;
      return;
    }
    if (!arrastando && Math.hypot(pt[0] - origem[0], pt[1] - origem[1]) > LIMIAR_ARRASTO) {
      arrastando = true;
      canvas.classList.add("mapa__canvas--arrastando");
      vista.arrastar(pt[0] - origem[0], pt[1] - origem[1]);
    } else if (arrastando) vista.arrastar(pt[0] - antes[0], pt[1] - antes[1]);
  });
  const soltar = (ev) => {
    if (!ponteiros.delete(ev.pointerId)) return;
    if (!ponteiros.size) {
      canvas.classList.remove("mapa__canvas--arrastando");
      if (!arrastando && ev.type === "pointerup") aoMarcar(...origem);
    }
  };
  canvas.addEventListener("pointerup", soltar);
  canvas.addEventListener("pointercancel", soltar);
  canvas.addEventListener("pointerleave", () => (sobMouse = null));
  raiz.addEventListener("wheel", (ev) => {
    ev.preventDefault();
    const passos = limitar(ev.deltaY / (ev.deltaMode === 1 ? 3 : 100), -3, 3);
    vista.ampliar(1.2 ** -passos, ...local2d(ev));
  }, { passive: false });
  raiz.addEventListener("contextmenu", (ev) => ev.preventDefault());
  raiz.addEventListener("keydown", (ev) => {
    if (ev.key === "+" || ev.key === "=") vista.ampliar(1.25);
    else if (ev.key === "-") vista.ampliar(0.8);
  });

  const escrito = new Map();
  function escrever(chave, valor, aplicar) {
    if (escrito.get(chave) === valor) return;
    escrito.set(chave, valor);
    aplicar(valor);
  }

  function montarLegenda(estado) {
    const itens = [["jogadora", "Você"]];
    if (estado.planta.salas.length > 1) itens.push(["atual", "Área atual"], ["visitada", "Visitada"], ["revelada", "Não explorada"]);
    if (estado.planta.portas.length) itens.push(["porta", "Passagem"]);
    if (estado.marcos.some((m) => m.tipo === "estacao")) itens.push(["estacao", "Ponto de controle"]);
    if (estado.marcos.some((m) => m.tipo === "nave")) itens.push(["nave", "Nave"]);
    if (estado.temInimigas) itens.push(["inimiga", estado.planta.rotuloInimigas ?? "Inimigos"]);
    itens.push(["alfinete", "Ponto marcado"]);
    legenda.replaceChildren(...itens.map(([id, nome]) => {
      const li = criar("li", "mapa__item");
      const icone = criar("span", `mapa__icone mapa__icone--${id}`);
      icone.setAttribute("aria-hidden", "true");
      li.append(icone, nome);
      return li;
    }));
  }

  const mundo = { x: 0, z: 0 };
  /** Nome do que está sob o cursor. */
  function rotuloSob(estado, [px, py]) {
    const tela = { x: 0, y: 0 };
    for (const m of estado.marcos) {
      vista.paraTela(m.x, m.z, tela);
      if (Math.hypot(tela.x - px, tela.y - py) < 12) return m.tipo === "nave" ? "Nave" : m.ativo ? "Ponto de controle ativo" : "Ponto de controle";
    }
    vista.paraMundo(px, py, mundo);
    const id = estado.planta.salaEm(mundo.x, mundo.z);
    if (!id || estado.planta.salas.length === 1) return "";
    if (estado.exploracao.visitadas.has(id)) return estado.salaPorId.get(id)?.nome ?? "";
    return estado.exploracao.reveladas.has(id) ? "Área não explorada" : "";
  }

  let fechamento = 0;
  return {
    mostrar(estado) {
      clearTimeout(fechamento);
      titulo.textContent = estado.titulo;
      montarLegenda(estado);
      raiz.classList.remove("mapa--saindo");
      escrito.delete("alvo");
      raiz.hidden = false;
      raiz.focus({ preventScroll: true });
      desenho.invalidar();
    },
    esconder() {
      ponteiros.clear();
      canvas.classList.remove("mapa__canvas--arrastando");
      sobMouse = null;
      dica.hidden = true;
      if (raiz.contains(document.activeElement)) document.activeElement.blur();
      raiz.classList.add("mapa--saindo");
      fechamento = setTimeout(() => {
        raiz.hidden = true;
        raiz.classList.remove("mapa--saindo");
      }, 140);
    },
    /** Mede na hora, para enquadrar já no primeiro quadro. */
    medir,
    desenhar(estado, camada, captura, dispositivo) {
      const controle = dispositivo === "controle";
      escrever("dispositivo", dispositivo, () => {
        dicas.replaceChildren(...(DICAS[dispositivo] ?? DICAS.teclado).map(([tecla, acao]) => {
          const s = criar("span", "mapa__dica");
          s.append(criar("kbd", "mapa__tecla", tecla), acao);
          return s;
        }));
        centro.hidden = !controle;
      });
      const sala = estado.salaPorId.get(estado.salaAtual)?.nome ?? "";
      escrever("local", sala === estado.titulo ? "" : sala, (v) => (local.textContent = v));
      const total = estado.planta.salas.length;
      escrever("progresso", `${estado.exploracao.visitadas.size}/${total}`, (v) => {
        progresso.hidden = total <= 1;
        progressoTexto.textContent = `Áreas exploradas ${v}`;
        preenchido.style.width = `${(estado.exploracao.visitadas.size / total) * 100}%`;
      });
      const { metros, px } = reguaDeEscala(vista.atual.escala);
      escrever("regua", Math.round(px), (v) => (reguaBarra.style.width = `${v}px`));
      escrever("metros", metros, (v) => (reguaTexto.textContent = `${v} m`));

      const alvo = arrastando && ponteiros.size ? null : controle ? [vista.largura / 2, vista.altura / 2] : sobMouse;
      const nome = alvo ? rotuloSob(estado, alvo) : "";
      escrever("alvo", nome, (v) => {
        dica.hidden = !v;
        dica.textContent = v;
      });
      if (nome) {
        const x = Math.min(alvo[0] + 16, tamanho.l - dica.offsetWidth - 8);
        const y = Math.min(alvo[1] + 14, tamanho.a - dica.offsetHeight - 8);
        dica.style.transform = `translate(${x}px, ${y}px)`;
      }
      desenho.desenhar(estado, camada, captura);
    },
    liberar() {
      clearTimeout(fechamento);
      observador.disconnect();
      raiz.remove();
    },
  };
}
