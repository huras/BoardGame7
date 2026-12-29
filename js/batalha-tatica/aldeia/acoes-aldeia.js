import {
  TAREFAS_TRABALHO,
  atribuirTarefaTrabalhador,
} from "./trabalhadores.js";

/** Rendimento por trabalhador atribuído por dia. */
export const RENDIMENTO_DIA = Object.freeze({
  madeira: 48,
  comida: 2,
});

/** Duração real de um dia na aldeia (ms). */
export const DURACAO_DIA_MS = 24 * 60 * 1000;

/**
 * @param {import("./estado-aldeia.js").EstadoAldeia} estado
 * @param {string} trabalhadorId
 * @param {"ocioso" | "madeira" | "comida" | "party"} tarefa
 */
export function atribuirTrabalhoAldeia(estado, trabalhadorId, tarefa) {
  if (!estado) return { ok: false, mensagem: "Aldeia indisponível." };
  const r = atribuirTarefaTrabalhador(
    estado.trabalhadores,
    trabalhadorId,
    tarefa,
  );
  return r.ok
    ? { ok: true }
    : {
        ok: false,
        mensagem: r.mensagem || "Não foi possível atribuir a tarefa.",
      };
}

/**
 * Reinicia o relógio do dia atual.
 * @param {import("./estado-aldeia.js").EstadoAldeia} estado
 * @param {number} [agora]
 */
export function reiniciarRelogioDiaAldeia(estado, agora = Date.now()) {
  if (!estado) return;
  estado.diaIniciadoEm = agora;
}

/**
 * Ms restantes até o dia avançar sozinho.
 * @param {import("./estado-aldeia.js").EstadoAldeia | null | undefined} estado
 * @param {number} [agora]
 */
export function msRestantesDiaAldeia(estado, agora = Date.now()) {
  if (!estado) return DURACAO_DIA_MS;
  const inicio = Number(estado.diaIniciadoEm) || agora;
  const decorrido = Math.max(0, agora - inicio);
  return Math.max(0, DURACAO_DIA_MS - decorrido);
}

/**
 * Avança um dia de cidade e coleta recursos dos trabalhadores.
 * @param {import("./estado-aldeia.js").EstadoAldeia} estado
 * @param {number} [agora]
 */
export function avancarDiaAldeia(estado, agora = Date.now()) {
  if (!estado) {
    return { ok: false, mensagem: "Aldeia indisponível.", ganhos: null };
  }
  let madeira = 0;
  let comida = 0;
  for (const t of estado.trabalhadores || []) {
    if (t.tarefa === TAREFAS_TRABALHO.MADEIRA) madeira += RENDIMENTO_DIA.madeira;
    if (t.tarefa === TAREFAS_TRABALHO.COMIDA) comida += RENDIMENTO_DIA.comida;
  }
  estado.madeira += madeira;
  estado.comida += comida;
  estado.dia = Math.max(1, (estado.dia | 0) + 1);
  reiniciarRelogioDiaAldeia(estado, agora);
  return {
    ok: true,
    ganhos: { madeira, comida },
    dia: estado.dia,
  };
}

/**
 * Avança o dia automaticamente quando o timer esgota.
 * @param {import("./estado-aldeia.js").EstadoAldeia} estado
 * @param {number} [agora]
 */
export function atualizarDiaAldeia(estado, agora = Date.now()) {
  if (!estado) return { avancou: false, resultado: null };
  if (!Number.isFinite(estado.diaIniciadoEm) || estado.diaIniciadoEm <= 0) {
    reiniciarRelogioDiaAldeia(estado, agora);
    return { avancou: false, resultado: null };
  }
  if (msRestantesDiaAldeia(estado, agora) > 0) {
    return { avancou: false, resultado: null };
  }
  const resultado = avancarDiaAldeia(estado, agora);
  return { avancou: Boolean(resultado.ok), resultado };
}

/**
 * Contabiliza o pouso obrigatório na cidade após vencer um estágio.
 * @param {import("./estado-aldeia.js").EstadoAldeia} estado
 * @param {number} indiceEstagio
 */
export function registrarTurnoCidadeAposEstagio(estado, indiceEstagio) {
  if (!estado?.cidadeDesbloqueada) return;
  estado.turnosCidadeAposEstagio =
    (estado.turnosCidadeAposEstagio | 0) + 1;
  void indiceEstagio;
}
