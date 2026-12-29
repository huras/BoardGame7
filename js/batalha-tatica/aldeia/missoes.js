/**
 * Catálogo de missões da aldeia (fora da campanha linear de estágios).
 */

export const MAX_UNIDADES_MISSAO_PADRAO = 6;

/**
 * @typedef {{
 *   id: string,
 *   nome: string,
 *   descricao: string,
 *   maxUnidades: number,
 *   somenteParty: boolean,
 *   recompensa: { madeira?: number, comida?: number },
 * }} MissaoAldeia
 */

/** @type {Record<string, MissaoAldeia>} */
export const MISSOES_ALDEIA = {
  "missao-slimes": {
    id: "missao-slimes",
    nome: "Caçada aos Slimes",
    descricao:
      "Uma toca próxima da aldeia está cheia de slimes. Leve até 6 do grupo e limpe o ninho.",
    maxUnidades: MAX_UNIDADES_MISSAO_PADRAO,
    somenteParty: true,
    recompensa: { madeira: 4, comida: 6 },
  },
};

/**
 * @param {string} id
 * @returns {MissaoAldeia | null}
 */
export function obterMissaoAldeia(id) {
  return MISSOES_ALDEIA[id] || null;
}

/**
 * @returns {MissaoAldeia[]}
 */
export function listarMissoesAldeia() {
  return Object.values(MISSOES_ALDEIA);
}

/**
 * Party elegível a missão: viva, jogador, e (se houver gestão) na "Party do herói".
 * @param {object[]} unidades
 * @param {import("./estado-aldeia.js").EstadoAldeia | null} [estadoAldeia]
 */
export function filtrarPartyParaMissao(unidades, estadoAldeia = null) {
  const base = (unidades || []).filter(
    (u) =>
      u &&
      u.viva &&
      !u.estrutura &&
      u.equipe === "jogador" &&
      !u.somenteObserva &&
      !u.naoMove &&
      u.id !== "a-chefe",
  );
  const gestao = estadoAldeia?.trabalhadores;
  if (!Array.isArray(gestao) || !gestao.length) return base;
  const naParty = new Set(
    gestao
      .filter((t) => t.tarefa === "party")
      .map((t) => t.id),
  );
  // Se ninguém foi marcado ainda, não trava a missão.
  if (!naParty.size) return base;
  return base.filter((u) => naParty.has(u.id));
}

/**
 * @param {MissaoAldeia} missao
 * @param {object[]} selecionadas
 */
export function validarSelecaoMissao(missao, selecionadas) {
  const lista = selecionadas || [];
  const max = missao?.maxUnidades ?? MAX_UNIDADES_MISSAO_PADRAO;
  if (!lista.length) {
    return { ok: false, mensagem: "Escolha ao menos uma unidade." };
  }
  if (lista.length > max) {
    return {
      ok: false,
      mensagem: `No máximo ${max} unidades nesta missão.`,
    };
  }
  if (lista.some((u) => u.equipe !== "jogador")) {
    return { ok: false, mensagem: "Só a party pode ir em missão." };
  }
  return { ok: true };
}

/**
 * Aplica recompensa da missão no estoque da aldeia.
 * @param {import("./estado-aldeia.js").EstadoAldeia} estado
 * @param {MissaoAldeia} missao
 */
export function aplicarRecompensaMissao(estado, missao) {
  if (!estado || !missao?.recompensa) return;
  estado.madeira += Math.max(0, missao.recompensa.madeira | 0);
  estado.comida += Math.max(0, missao.recompensa.comida | 0);
  if (!estado.missoesConcluidas.includes(missao.id)) {
    estado.missoesConcluidas.push(missao.id);
  }
}
