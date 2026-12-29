/** Gestão de trabalho da party na aldeia. */

export const TAREFAS_TRABALHO = Object.freeze({
  OCIOSO: "ocioso",
  MADEIRA: "madeira",
  COMIDA: "comida",
  PARTY: "party",
});

/** Uma unidade por fazenda de nabos (2 fazendas na aldeia). */
export const LIMITE_COMIDA = 2;

/**
 * @typedef {{
 *   id: string,
 *   nome: string,
 *   tarefa: "ocioso" | "madeira" | "comida" | "party",
 *   sprite?: string | null,
 * }} TrabalhadorAldeia
 */

/**
 * Unidades gerenciáveis na aba Trabalho (party do herói).
 * @param {object[] | null | undefined} unidades
 */
export function filtrarUnidadesGerenciaveis(unidades) {
  return (unidades || []).filter(
    (u) =>
      u &&
      u.viva &&
      !u.estrutura &&
      (u.equipe === "jogador" || u.equipe === "aliado") &&
      !u.somenteObserva &&
      u.id !== "a-chefe",
  );
}

/**
 * @param {string | null | undefined} tarefa
 * @returns {"ocioso" | "madeira" | "comida" | "party"}
 */
export function normalizarTarefa(tarefa) {
  if (tarefa === TAREFAS_TRABALHO.MADEIRA) return TAREFAS_TRABALHO.MADEIRA;
  if (tarefa === TAREFAS_TRABALHO.COMIDA) return TAREFAS_TRABALHO.COMIDA;
  if (tarefa === TAREFAS_TRABALHO.PARTY) return TAREFAS_TRABALHO.PARTY;
  if (tarefa === TAREFAS_TRABALHO.OCIOSO) return TAREFAS_TRABALHO.OCIOSO;
  return TAREFAS_TRABALHO.PARTY;
}

/**
 * Brekka, Brika, criaturas capturadas e o herói começam na party.
 * @param {object} unidade
 */
export function tarefaPadraoDaUnidade(unidade) {
  void unidade;
  return TAREFAS_TRABALHO.PARTY;
}

/** @deprecated pool fixo removido — a lista vem da party. */
export function criarPoolTrabalhadoresInicial() {
  return [];
}

/**
 * @param {string} id
 * @deprecated retratos vêm da unidade
 */
export function spriteTrabalhador(id) {
  void id;
  return null;
}

/**
 * @param {string} tarefa
 */
export function rotuloTarefa(tarefa) {
  if (tarefa === TAREFAS_TRABALHO.MADEIRA) {
    return "Cortar madeira (galpão)";
  }
  if (tarefa === TAREFAS_TRABALHO.COMIDA) return "Cultivar nabos";
  if (tarefa === TAREFAS_TRABALHO.PARTY) return "Party do herói";
  return "Ocioso";
}

/**
 * Quantos estão na tarefa de comida/fazenda.
 * @param {TrabalhadorAldeia[] | null | undefined} lista
 * @param {string} [excetoId]
 */
export function contarComida(lista, excetoId = "") {
  return (lista || []).filter(
    (t) => t.tarefa === TAREFAS_TRABALHO.COMIDA && t.id !== excetoId,
  ).length;
}

/**
 * @param {TrabalhadorAldeia[] | null | undefined} lista
 */
export function contarOciosos(lista) {
  return (lista || []).filter((t) => t.tarefa === TAREFAS_TRABALHO.OCIOSO)
    .length;
}

/**
 * Quantos não estão coletando (ocioso ou na party).
 * @param {TrabalhadorAldeia[] | null | undefined} lista
 */
export function contarSemColeta(lista) {
  return (lista || []).filter(
    (t) =>
      t.tarefa !== TAREFAS_TRABALHO.MADEIRA &&
      t.tarefa !== TAREFAS_TRABALHO.COMIDA,
  ).length;
}

/**
 * @param {TrabalhadorAldeia[] | null | undefined} lista
 */
export function contarColetores(lista) {
  return (lista || []).filter(
    (t) =>
      t.tarefa === TAREFAS_TRABALHO.MADEIRA ||
      t.tarefa === TAREFAS_TRABALHO.COMIDA,
  ).length;
}

/**
 * Sincroniza a lista de trabalho com a party atual (nomes/sprites reais).
 * @param {import("./estado-aldeia.js").EstadoAldeia} estado
 * @param {object[]} party
 */
export function sincronizarTrabalhadoresComParty(estado, party) {
  if (!estado) return [];
  const gerenciaveis = filtrarUnidadesGerenciaveis(party);
  /** @type {Map<string, TrabalhadorAldeia>} */
  const anteriores = new Map(
    (estado.trabalhadores || [])
      .filter((t) => t?.id && !String(t.id).startsWith("trab-"))
      .map((t) => [t.id, t]),
  );

  estado.trabalhadores = gerenciaveis.map((u) => {
    const ant = anteriores.get(u.id);
    return {
      id: String(u.id),
      nome: String(u.nome || u.id),
      sprite: typeof u.sprite === "string" ? u.sprite : ant?.sprite || null,
      tarefa: ant
        ? normalizarTarefa(ant.tarefa)
        : tarefaPadraoDaUnidade(u),
    };
  });
  // Garante no máximo 2 nas fazendas (save antigo / overflow).
  let comidaOk = 0;
  for (const t of estado.trabalhadores) {
    if (t.tarefa !== TAREFAS_TRABALHO.COMIDA) continue;
    comidaOk += 1;
    if (comidaOk > LIMITE_COMIDA) t.tarefa = TAREFAS_TRABALHO.PARTY;
  }
  return estado.trabalhadores;
}

/**
 * @param {TrabalhadorAldeia[]} lista
 * @param {string} id
 * @param {"ocioso" | "madeira" | "comida" | "party"} tarefa
 * @returns {{ ok: boolean, mensagem?: string }}
 */
export function atribuirTarefaTrabalhador(lista, id, tarefa) {
  const t = (lista || []).find((w) => w.id === id);
  if (!t) return { ok: false, mensagem: "Trabalhador não encontrado." };
  if (
    tarefa !== TAREFAS_TRABALHO.OCIOSO &&
    tarefa !== TAREFAS_TRABALHO.MADEIRA &&
    tarefa !== TAREFAS_TRABALHO.COMIDA &&
    tarefa !== TAREFAS_TRABALHO.PARTY
  ) {
    return { ok: false, mensagem: "Tarefa inválida." };
  }
  const normalizada = normalizarTarefa(tarefa);
  if (
    normalizada === TAREFAS_TRABALHO.COMIDA &&
    t.tarefa !== TAREFAS_TRABALHO.COMIDA &&
    contarComida(lista, id) >= LIMITE_COMIDA
  ) {
    return {
      ok: false,
      mensagem: "As duas fazendas de nabos já têm gente.",
    };
  }
  t.tarefa = normalizada;
  return { ok: true };
}

/**
 * Ids atribuídos à party do herói (elegíveis a missão).
 * @param {TrabalhadorAldeia[] | null | undefined} lista
 */
export function idsNaPartyDoHeroi(lista) {
  return new Set(
    (lista || [])
      .filter((t) => t.tarefa === TAREFAS_TRABALHO.PARTY)
      .map((t) => t.id),
  );
}
