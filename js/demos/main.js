import { categorias, demos } from "./catalogo.js";

const CHAVE_FILTRO = "boardgame7:demos:filtro";
const TODAS = "todas";

const campoBusca = document.querySelector("[data-demos-busca]");
const containerFiltros = document.querySelector("[data-demos-filtros]");
const containerSecoes = document.querySelector("[data-demos-secoes]");
const textoContagem = document.querySelector("[data-demos-contagem]");
const textoVazio = document.querySelector("[data-demos-vazio]");

const estado = carregarFiltro();

function carregarFiltro() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE_FILTRO) || "{}");
    const categoriaValida = categorias.some((c) => c.id === salvo.categoria);
    return {
      texto: typeof salvo.texto === "string" ? salvo.texto : "",
      categoria: categoriaValida ? salvo.categoria : TODAS,
    };
  } catch {
    return { texto: "", categoria: TODAS };
  }
}

function salvarFiltro() {
  try {
    localStorage.setItem(CHAVE_FILTRO, JSON.stringify(estado));
  } catch {
    /* localStorage indisponível */
  }
}

function normalizarTexto(valor) {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function filtrarDemos() {
  const termo = normalizarTexto(estado.texto);
  return demos.filter((demo) => {
    if (estado.categoria !== TODAS && demo.categoria !== estado.categoria) {
      return false;
    }
    if (!termo) return true;
    const alvo = normalizarTexto(
      [demo.titulo, demo.descricao, demo.arquivo, ...demo.tags].join(" "),
    );
    return alvo.includes(termo);
  });
}

function criarElemento(tag, classe, texto) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto != null) elemento.textContent = texto;
  return elemento;
}

// Resolvido pelo Vite para as capas entrarem também no build.
const CAPAS = import.meta.glob("../../assets/demos/*/*.webp", { eager: true, query: "?url", import: "default" });

/** Captura no topo do card. O título logo abaixo já nomeia o link. */
function criarCapa(demo, card) {
  const capa = criarElemento("div", "demos__capa");
  const imagem = criarElemento("img", "demos__capa-imagem");
  imagem.alt = "";
  imagem.width = 960;
  imagem.height = 540;
  imagem.loading = "lazy";
  imagem.decoding = "async";
  imagem.addEventListener("error", () => {
    capa.remove();
    card.classList.remove("demos__card--capa");
  });
  imagem.src = CAPAS[`../../${demo.capa}`] ?? `./${demo.capa}`;
  capa.append(imagem);
  return capa;
}

function criarCard(demo) {
  const card = criarElemento("a", "demos__card");
  card.href = `./${demo.arquivo}`;
  const corpo = criarElemento("div", "demos__card-corpo");
  corpo.append(
    criarElemento("h3", "demos__card-titulo", demo.titulo),
    criarElemento("p", "demos__card-descricao", demo.descricao),
  );
  const rodape = criarElemento("div", "demos__card-rodape");
  for (const tag of demo.tags) {
    rodape.append(criarElemento("span", "demos__tag", tag));
  }
  rodape.append(criarElemento("span", "demos__arquivo", demo.mapa || demo.menu ? `?${demo.arquivo.split("?")[1]}` : demo.arquivo));
  corpo.append(rodape);
  if (demo.capa) {
    card.classList.add("demos__card--capa");
    card.append(criarCapa(demo, card));
  }
  card.append(corpo);
  return card;
}

function criarSecao(categoria, lista) {
  const cabecalho = criarElemento("div", "demos__secao-cabecalho");
  cabecalho.append(
    criarElemento("h2", "demos__secao-titulo", categoria.titulo),
    criarElemento("p", "demos__secao-descricao", categoria.descricao),
  );

  const grade = criarElemento("div", lista.some((d) => d.capa) ? "demos__grade demos__grade--capas" : "demos__grade");
  grade.append(...lista.map(criarCard));

  if (!categoria.adulto) {
    const secao = criarElemento("section", "demos__secao");
    secao.append(cabecalho, grade);
    return secao;
  }

  const secao = criarElemento("details", "demos__secao demos__secao--adulto");
  secao.open = estado.categoria === categoria.id || estado.texto.trim() !== "";
  const resumo = document.createElement("summary");
  resumo.append(cabecalho);
  secao.append(resumo, grade);
  return secao;
}

function renderizarFiltros() {
  const opcoes = [{ id: TODAS, titulo: "Todas" }, ...categorias];
  containerFiltros.replaceChildren(
    ...opcoes.map((opcao) => {
      const botao = criarElemento("button", "demos__filtro", opcao.titulo);
      botao.type = "button";
      botao.setAttribute("aria-pressed", String(estado.categoria === opcao.id));
      botao.addEventListener("click", () => {
        estado.categoria = opcao.id;
        salvarFiltro();
        renderizarFiltros();
        renderizarCatalogo();
      });
      return botao;
    }),
  );
}

function renderizarCatalogo() {
  const filtradas = filtrarDemos();
  const porCategoria = new Map();
  for (const demo of filtradas) {
    if (!porCategoria.has(demo.categoria)) porCategoria.set(demo.categoria, []);
    porCategoria.get(demo.categoria).push(demo);
  }

  containerSecoes.replaceChildren(
    ...categorias
      .filter((categoria) => porCategoria.has(categoria.id))
      .map((categoria) => criarSecao(categoria, porCategoria.get(categoria.id))),
  );

  textoVazio.hidden = filtradas.length > 0;
  textoContagem.textContent =
    filtradas.length === demos.length
      ? `${demos.length} links`
      : `${filtradas.length} de ${demos.length} links`;
}

campoBusca.value = estado.texto;
campoBusca.addEventListener("input", () => {
  estado.texto = campoBusca.value;
  salvarFiltro();
  renderizarCatalogo();
});

renderizarFiltros();
renderizarCatalogo();
