import { ENCAIXES, ITENS } from "./itens.js";
import { TAMANHO_MOCHILA } from "./inventario.js";

/** Distância (px) que o ponteiro anda até o clique virar arrasto. */
const LIMIAR_ARRASTO = 6;

function criar(tag, classe, texto) {
  const el = document.createElement(tag);
  el.className = classe;
  if (texto != null) el.textContent = texto;
  return el;
}

/** Ícone do item: a imagem, quando houver, ou o emoji. */
function criarIcone(item) {
  const emoji = () => {
    const el = criar("span", "inventario__emoji", item.emoji);
    el.setAttribute("aria-hidden", "true");
    return el;
  };
  if (!item.imagem) return emoji();
  const img = criar("img", "inventario__imagem");
  img.alt = "";
  img.draggable = false;
  img.addEventListener("error", () => img.replaceWith(emoji()), { once: true });
  img.src = item.imagem;
  return img;
}

/**
 * Painel do inventário: encaixes de equipamento, mochila e detalhes do item escolhido.
 * Clique escolhe, clique duplo (ou Enter) equipa/desequipa, botão direito abre o menu e dá para
 * arrastar entre os encaixes e a mochila.
 * @param {HTMLElement | null} pai
 * @param {{ aoFechar: () => void }} opcoes
 */
export function criarHudInventario(pai, { aoFechar }) {
  const painel = criar("section", "inventario");
  painel.hidden = true;
  painel.setAttribute("role", "dialog");
  painel.setAttribute("aria-label", "Inventário");

  const topo = criar("header", "inventario__topo");
  const fechar = criar("button", "inventario__fechar", "✕");
  fechar.type = "button";
  fechar.setAttribute("aria-label", "Fechar inventário");
  fechar.title = "Fechar (I ou Esc)";
  fechar.addEventListener("click", aoFechar);
  topo.append(criar("h2", "inventario__titulo", "Inventário"), fechar);

  /** @type {{ el: HTMLButtonElement, encaixe?: string, lugar?: number, id: string | null | undefined }[]} */
  const celulas = [];
  const porElemento = new Map();

  function criarCelula(dados) {
    const el = criar("button", "inventario__celula");
    el.type = "button";
    const celula = { el, id: undefined, ...dados };
    celulas.push(celula);
    porElemento.set(el, celula);
    return el;
  }

  const equipamento = criar("div", "inventario__equipamento");
  for (const [encaixe, { rotulo }] of Object.entries(ENCAIXES)) {
    const linha = criar("div", "inventario__encaixe");
    linha.append(criarCelula({ encaixe }), criar("span", "inventario__encaixe-rotulo", rotulo));
    equipamento.append(linha);
  }

  const grade = criar("div", "inventario__grade");
  grade.setAttribute("role", "group");
  grade.setAttribute("aria-label", "Mochila");
  for (let lugar = 0; lugar < TAMANHO_MOCHILA; lugar += 1) grade.append(criarCelula({ lugar }));

  const detalhes = criar("div", "inventario__detalhes");
  detalhes.setAttribute("aria-live", "polite");
  const dica = criar("p", "inventario__dica", "Clique duplo ou arraste para equipar e desequipar · botão direito para opções");

  const menu = criar("div", "inventario__menu");
  menu.hidden = true;
  menu.setAttribute("role", "menu");
  const opcaoMenu = criar("button", "inventario__menu-opcao");
  opcaoMenu.type = "button";
  opcaoMenu.setAttribute("role", "menuitem");
  menu.append(opcaoMenu);

  painel.append(
    topo,
    criar("h3", "inventario__secao", "Equipamento"),
    equipamento,
    criar("h3", "inventario__secao", "Mochila"),
    grade,
    detalhes,
    dica,
    menu,
  );
  pai?.append(painel);

  let inventario = null;
  /** Item escolhido (acompanha o item quando ele muda de lugar). */
  let escolhido = null;
  let arrasto = null;
  let ignorarClique = false;

  const celulaDe = (alvo) => porElemento.get(alvo?.closest?.(".inventario__celula")) ?? null;
  const celulaDoItem = (id) => celulas.find((c) => c.id === id) ?? null;

  function desenharCelula(celula) {
    const id = celula.encaixe ? inventario.equipados[celula.encaixe] : inventario.mochila[celula.lugar];
    celula.el.toggleAttribute("data-escolhido", !!id && id === escolhido);
    if (celula.id === id) return;
    celula.id = id;
    celula.el.replaceChildren();
    celula.el.toggleAttribute("data-ocupado", !!id);
    celula.el.tabIndex = id ? 0 : -1;
    if (id) {
      const item = ITENS[id];
      celula.el.append(criarIcone(item));
      celula.el.setAttribute("aria-label", celula.encaixe ? `${item.nome} (equipado)` : item.nome);
      celula.el.title = item.nome;
    } else if (celula.encaixe) {
      const { rotulo, emoji } = ENCAIXES[celula.encaixe];
      const vazio = criar("span", "inventario__emoji inventario__emoji--vazio", emoji);
      vazio.setAttribute("aria-hidden", "true");
      celula.el.append(vazio);
      celula.el.setAttribute("aria-label", `${rotulo}: vazio`);
      celula.el.title = rotulo;
    } else {
      celula.el.setAttribute("aria-label", "Espaço vazio");
      celula.el.removeAttribute("title");
    }
  }

  function desenharDetalhes() {
    detalhes.replaceChildren();
    const celula = escolhido ? celulaDoItem(escolhido) : null;
    if (!celula) {
      const texto = inventario.vazio ? "Este personagem não tem itens para equipar." : "Escolha um item para ver os detalhes.";
      detalhes.append(criar("p", "inventario__vazio", texto));
      return;
    }
    const item = ITENS[celula.id];
    const icone = criar("div", "inventario__detalhes-icone");
    icone.append(criarIcone(item));
    const textos = criar("div", "inventario__detalhes-textos");
    textos.append(
      criar("strong", "inventario__nome", item.nome),
      criar("span", "inventario__tipo", `${item.tipo} · ${ENCAIXES[item.encaixe].rotulo}`),
      criar("p", "inventario__descricao", item.descricao),
    );
    const acao = criar("button", "inventario__acao", celula.encaixe ? "Desequipar" : "Equipar");
    acao.type = "button";
    acao.addEventListener("click", () => {
      alternar(celula);
      detalhes.querySelector(".inventario__acao")?.focus({ preventScroll: true });
    });
    detalhes.append(icone, textos, acao);
  }

  function desenhar() {
    equipamento.toggleAttribute("data-muitos", inventario.encaixes.size > 3);
    for (const celula of celulas) {
      if (celula.encaixe) celula.el.parentElement.hidden = !inventario.encaixes.has(celula.encaixe);
      desenharCelula(celula);
    }
    dica.hidden = inventario.vazio;
    desenharDetalhes();
  }

  function escolher(id) {
    if (escolhido === id) return;
    escolhido = id;
    desenhar();
  }

  function alternar(celula) {
    if (!celula?.id) return;
    escolhido = celula.id;
    if (celula.encaixe) inventario.desequipar(celula.encaixe);
    else inventario.equipar(celula.lugar);
    fecharMenu();
    desenhar();
  }

  function fecharMenu() {
    menu.hidden = true;
  }

  function abrirMenu(celula, x, y) {
    escolher(celula.id);
    opcaoMenu.textContent = celula.encaixe ? "Desequipar" : "Equipar";
    opcaoMenu.onclick = () => alternar(celula);
    const caixa = painel.getBoundingClientRect();
    menu.hidden = false;
    const esquerda = Math.min(x - caixa.left, caixa.width - menu.offsetWidth - 8);
    const cima = Math.min(y - caixa.top + painel.scrollTop, painel.scrollTop + caixa.height - menu.offsetHeight - 8);
    menu.style.left = `${Math.max(8, esquerda)}px`;
    menu.style.top = `${Math.max(8, cima)}px`;
    opcaoMenu.focus({ preventScroll: true });
  }

  /* ---------- arrastar ---------- */

  function podeSoltar(origem, destino) {
    if (!destino || destino === origem) return false;
    if (destino.encaixe) return !origem.encaixe && ITENS[origem.id].encaixe === destino.encaixe;
    return true;
  }

  function soltarEm(origem, destino) {
    escolhido = origem.id;
    if (destino.encaixe) inventario.equipar(origem.lugar);
    else if (origem.encaixe) inventario.desequipar(origem.encaixe, destino.lugar);
    else inventario.mover(origem.lugar, destino.lugar);
    desenhar();
  }

  /** Soltar em qualquer ponto da mochila também guarda o item equipado. */
  function destinoEm(x, y) {
    const alvo = document.elementFromPoint(x, y);
    const celula = celulaDe(alvo);
    if (celula) return celula;
    if (arrasto.origem.encaixe && alvo?.closest?.(".inventario__grade")) {
      return celulas.find((c) => !c.encaixe && !c.id) ?? null;
    }
    return null;
  }

  function encerrarArrasto() {
    if (!arrasto) return;
    arrasto.fantasma?.remove();
    arrasto.origem.el.removeAttribute("data-arrastando");
    for (const c of celulas) {
      c.el.removeAttribute("data-alvo");
      c.el.removeAttribute("data-sobre");
    }
    arrasto = null;
  }

  painel.addEventListener("pointerdown", (ev) => {
    if (!menu.contains(ev.target)) fecharMenu();
    ignorarClique = false;
    const celula = celulaDe(ev.target);
    if (ev.button !== 0 || !celula?.id) return;
    arrasto = { origem: celula, x: ev.clientX, y: ev.clientY, ponteiro: ev.pointerId, fantasma: null, destino: null };
  });

  function aoMover(ev) {
    if (!arrasto || ev.pointerId !== arrasto.ponteiro) return;
    if (!arrasto.fantasma) {
      if (Math.hypot(ev.clientX - arrasto.x, ev.clientY - arrasto.y) < LIMIAR_ARRASTO) return;
      arrasto.fantasma = criar("div", "inventario__fantasma");
      arrasto.fantasma.append(criarIcone(ITENS[arrasto.origem.id]));
      pai?.append(arrasto.fantasma);
      arrasto.origem.el.setAttribute("data-arrastando", "");
      for (const c of celulas) if (c.encaixe && podeSoltar(arrasto.origem, c)) c.el.setAttribute("data-alvo", "");
    }
    arrasto.fantasma.style.transform = `translate(${ev.clientX}px, ${ev.clientY}px) translate(-50%, -50%)`;
    const destino = destinoEm(ev.clientX, ev.clientY);
    const valido = podeSoltar(arrasto.origem, destino) ? destino : null;
    if (valido !== arrasto.destino) {
      arrasto.destino?.el.removeAttribute("data-sobre");
      valido?.el.setAttribute("data-sobre", "");
      arrasto.destino = valido;
    }
  }

  function aoSoltar(ev) {
    if (!arrasto || ev.pointerId !== arrasto.ponteiro) return;
    if (ev.type === "pointerup") aoMover(ev);
    const { origem, destino, fantasma } = arrasto;
    encerrarArrasto();
    if (!fantasma) return;
    ignorarClique = true;
    setTimeout(() => (ignorarClique = false));
    if (destino && ev.type === "pointerup") soltarEm(origem, destino);
  }

  window.addEventListener("pointermove", aoMover);
  window.addEventListener("pointerup", aoSoltar);
  window.addEventListener("pointercancel", aoSoltar);

  /* ---------- cliques e teclado ---------- */

  painel.addEventListener("click", (ev) => {
    const celula = celulaDe(ev.target);
    if (!celula) return;
    if (ignorarClique) {
      ignorarClique = false;
      return;
    }
    escolher(celula.id);
  });
  painel.addEventListener("keydown", (ev) => {
    const celula = celulaDe(ev.target);
    if (!celula?.id || ev.key !== "Enter") return;
    ev.preventDefault();
    if (ev.repeat) return;
    const id = celula.id;
    alternar(celula);
    celulaDoItem(id)?.el.focus({ preventScroll: true });
  });
  painel.addEventListener("dblclick", (ev) => alternar(celulaDe(ev.target)));
  painel.addEventListener("contextmenu", (ev) => {
    ev.preventDefault();
    const celula = celulaDe(ev.target);
    if (celula?.id) abrirMenu(celula, ev.clientX, ev.clientY);
  });

  return {
    /** @param {ReturnType<typeof import("./inventario.js").criarInventario>} novo */
    mostrar(novo) {
      if (novo !== inventario) escolhido = null;
      inventario = novo;
      encerrarArrasto();
      fecharMenu();
      painel.hidden = false;
      desenhar();
    },
    esconder() {
      encerrarArrasto();
      fecharMenu();
      if (painel.contains(document.activeElement)) document.activeElement.blur();
      painel.hidden = true;
    },
    liberar() {
      encerrarArrasto();
      window.removeEventListener("pointermove", aoMover);
      window.removeEventListener("pointerup", aoSoltar);
      window.removeEventListener("pointercancel", aoSoltar);
      painel.remove();
    },
  };
}
