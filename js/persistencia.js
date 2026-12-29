import { ID_SAGA_PADRAO, obterSaga } from "./sagas/index.js";

const CHAVE_SAVES = "boardgame7-saves";
export const VERSAO_SAVE = 3;

export function resolverSagaIdSave(valor) {
  const id = typeof valor === "string" ? valor : "";
  return obterSaga(id || ID_SAGA_PADRAO).id;
}

/** Saves de uma saga que saiu do jogo não podem ser carregados como se fossem da saga padrão. */
function sagaDoSaveExiste(save) {
  const id = save.sagaId || save.snapshot?.sagaId;
  return Boolean(id) && obterSaga(id).id === id;
}

function indiceVazio() {
  return { versao: VERSAO_SAVE, saves: [] };
}

function lerIndice() {
  try {
    const bruto = localStorage.getItem(CHAVE_SAVES);
    if (!bruto) return indiceVazio();
    const dados = JSON.parse(bruto);
    if (!dados || !Array.isArray(dados.saves)) return indiceVazio();
    return {
      versao: Number(dados.versao) || VERSAO_SAVE,
      saves: dados.saves.filter(
        (save) => save && typeof save.id === "string" && sagaDoSaveExiste(save)
      ),
    };
  } catch {
    return indiceVazio();
  }
}

function escreverIndice(indice) {
  try {
    localStorage.setItem(CHAVE_SAVES, JSON.stringify(indice));
  } catch (erro) {
    if (erro?.name === "QuotaExceededError") {
      throw new Error("Sem espaço para salvar. Apague um save antigo.");
    }
    throw new Error("Não deu para gravar o save neste navegador.");
  }
}

function criarIdSave() {
  return `save-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function nomeLimpo(nome) {
  return String(nome || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

export function listarSaves() {
  return lerIndice()
    .saves.slice()
    .sort((a, b) => (b.atualizadoEm || 0) - (a.atualizadoEm || 0));
}

export function obterSave(id) {
  if (!id) return null;
  return lerIndice().saves.find((save) => save.id === id) || null;
}

export function encontrarSavePorNome(nome) {
  const alvo = nomeLimpo(nome).toLowerCase();
  if (!alvo) return null;
  return (
    lerIndice().saves.find((save) => save.nome?.toLowerCase() === alvo) || null
  );
}

export function gravarSave({ id = null, nome, snapshot, resumo = "" } = {}) {
  const titulo = nomeLimpo(nome);
  if (!titulo) {
    throw new Error("Dê um nome ao save.");
  }
  if (!snapshot || typeof snapshot !== "object") {
    throw new Error("Nada para salvar.");
  }

  const indice = lerIndice();
  const agora = Date.now();
  const alvoNome = titulo.toLowerCase();
  let existente = id
    ? indice.saves.find((save) => save.id === id)
    : indice.saves.find((save) => save.nome?.toLowerCase() === alvoNome);

  const sagaId = resolverSagaIdSave(snapshot.sagaId);

  if (existente) {
    existente.nome = titulo;
    existente.resumo = resumo || existente.resumo || "";
    existente.sagaId = sagaId;
    existente.snapshot = snapshot;
    existente.atualizadoEm = agora;
    escreverIndice(indice);
    return existente;
  }

  const novo = {
    id: criarIdSave(),
    nome: titulo,
    resumo: resumo || "",
    sagaId,
    snapshot,
    criadoEm: agora,
    atualizadoEm: agora,
  };
  indice.saves.push(novo);
  escreverIndice(indice);
  return novo;
}

export function apagarSave(id) {
  if (!id) return false;
  const indice = lerIndice();
  const antes = indice.saves.length;
  indice.saves = indice.saves.filter((save) => save.id !== id);
  if (indice.saves.length === antes) return false;
  escreverIndice(indice);
  return true;
}

export function formatarDataSave(timestamp) {
  if (!timestamp) return "";
  try {
    return new Date(timestamp).toLocaleString(undefined, {
      dateStyle: "short",
      timeStyle: "short",
    });
  } catch {
    return "";
  }
}

export function sugerirNomeSave({ dia, periodo, cenarioNome, sagaNome } = {}) {
  const diaTxt = dia ? `Dia ${dia}` : "Dia 1";
  const periodoTxt = periodo || "Dia";
  const lugar = [sagaNome, cenarioNome].filter(Boolean).join(" · ");
  if (lugar) return `${lugar} · ${diaTxt} · ${periodoTxt}`;
  return `${diaTxt} · ${periodoTxt}`;
}
