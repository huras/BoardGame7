/** Histórico de falas da sessão — no estilo VN, amarrado ao jogo/save. */

const MAX_ENTRADAS = 400;
const CHAVE_SESSAO = "boardgame7-log-dialogo";

/** @type {Array<{ nome: string, texto: string, silhueta?: boolean, tipo?: string }>} */
let entradas = [];

function persistirSessao() {
  try {
    sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify(entradas));
  } catch {
    /* quota / private mode */
  }
}

function carregarSessao() {
  try {
    const bruto = sessionStorage.getItem(CHAVE_SESSAO);
    if (!bruto) return;
    const lista = JSON.parse(bruto);
    if (!Array.isArray(lista)) return;
    entradas = lista
      .filter((e) => e && typeof e.texto === "string" && e.texto.trim())
      .map((e) => ({
        nome: String(e.nome || "…"),
        texto: String(e.texto),
        silhueta: Boolean(e.silhueta),
        tipo: e.tipo === "escolha" ? "escolha" : "fala",
      }))
      .slice(-MAX_ENTRADAS);
  } catch {
    entradas = [];
  }
}

carregarSessao();

/**
 * @param {{ nome?: string, texto: string, silhueta?: boolean, tipo?: "fala" | "escolha" }} entrada
 */
export function registrarFalaLog(entrada) {
  const texto = String(entrada?.texto || "").trim();
  if (!texto) return;
  const item = {
    nome: String(entrada.nome || "…"),
    texto,
    silhueta: Boolean(entrada.silhueta),
    tipo: entrada.tipo === "escolha" ? "escolha" : "fala",
  };
  const ultima = entradas[entradas.length - 1];
  if (
    ultima &&
    ultima.texto === item.texto &&
    ultima.nome === item.nome &&
    ultima.tipo === item.tipo
  ) {
    return;
  }
  entradas.push(item);
  if (entradas.length > MAX_ENTRADAS) {
    entradas = entradas.slice(-MAX_ENTRADAS);
  }
  persistirSessao();
}

export function listarLogDialogo() {
  return entradas.map((e) => ({ ...e }));
}

export function limparLogDialogo() {
  entradas = [];
  persistirSessao();
}

export function serializarLogDialogo() {
  return entradas.map((e) => ({ ...e }));
}

export function restaurarLogDialogo(lista) {
  if (!Array.isArray(lista)) {
    limparLogDialogo();
    return;
  }
  entradas = lista
    .filter((e) => e && typeof e.texto === "string" && String(e.texto).trim())
    .map((e) => ({
      nome: String(e.nome || "…"),
      texto: String(e.texto),
      silhueta: Boolean(e.silhueta),
      tipo: e.tipo === "escolha" ? "escolha" : "fala",
    }))
    .slice(-MAX_ENTRADAS);
  persistirSessao();
}
