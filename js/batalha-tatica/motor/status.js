import { CLASSES } from "../dados/unidades.js";
import { TIPOS_EVENTO } from "../historico/tipos-evento.js";
import { bonusDefGrupo } from "./grupos.js";

export const TURNOS_VENENO = 2;
export const DANO_VENENO = 1;
export const TURNOS_ACIDO = 2;
export const PENALIDADE_DEF_ACIDO = 2;

/**
 * @param {object} unidade
 * @param {object} [estado] — se passado, soma bônus de grupo no tile
 */
export function defEfetiva(unidade, estado = null) {
  const base = unidade?.def ?? 0;
  const acido = unidade?.status?.acido;
  let valor = base;
  if (acido?.turnos > 0) {
    valor = Math.max(0, base - (acido.penalidade ?? PENALIDADE_DEF_ACIDO));
  }
  if (estado) {
    valor += bonusDefGrupo(estado, unidade);
  }
  return valor;
}

/**
 * @param {object} unidade
 * @returns {string | null}
 */
export function statusAoHitDaUnidade(unidade) {
  if (unidade?.statusAoHit) return unidade.statusAoHit;
  return CLASSES[unidade?.classe]?.statusAoHit || null;
}

/**
 * @param {object} alvo
 * @param {"veneno"|"acido"} tipo
 * @returns {object}
 */
export function eventoAplicarStatus(alvo, tipo) {
  if (tipo === "veneno") {
    return {
      tipo: TIPOS_EVENTO.STATUS_APLICADO,
      unidadeId: alvo.id,
      status: "veneno",
      turnos: TURNOS_VENENO,
      danoPorTurno: DANO_VENENO,
    };
  }
  if (tipo === "acido") {
    return {
      tipo: TIPOS_EVENTO.STATUS_APLICADO,
      unidadeId: alvo.id,
      status: "acido",
      turnos: TURNOS_ACIDO,
      penalidade: PENALIDADE_DEF_ACIDO,
    };
  }
  return null;
}

/**
 * Ticks de status no início da fase da equipe (veneno causa dano; durações caem).
 * @param {object} estado
 * @param {"jogador"|"aliado"|"inimigo"} fase
 * @returns {object[]}
 */
export function eventosTickStatusNaFase(estado, fase) {
  const eventos = [];
  for (const u of estado.unidades || []) {
    if (!u.viva || u.equipe !== fase) continue;
    const st = u.status || {};

    if (st.veneno?.turnos > 0) {
      const hpAntes = u.hp;
      const dano = st.veneno.danoPorTurno ?? DANO_VENENO;
      const hpDepois = Math.max(0, hpAntes - dano);
      eventos.push({
        tipo: TIPOS_EVENTO.STATUS_TICK,
        unidadeId: u.id,
        status: "veneno",
        dano,
        hpAntes,
        hpDepois,
        turnosAntes: st.veneno.turnos,
        turnosDepois: st.veneno.turnos - 1,
      });
      if (hpDepois <= 0) {
        eventos.push({
          tipo: TIPOS_EVENTO.UNIDADE_DERROTADA,
          unidadeId: u.id,
          motivo: "veneno",
          classe: u.classe || null,
        });
      }
    }

    if (st.acido?.turnos > 0) {
      eventos.push({
        tipo: TIPOS_EVENTO.STATUS_TICK,
        unidadeId: u.id,
        status: "acido",
        turnosAntes: st.acido.turnos,
        turnosDepois: st.acido.turnos - 1,
        penalidade: st.acido.penalidade ?? PENALIDADE_DEF_ACIDO,
      });
    }
  }
  return eventos;
}

/**
 * @param {object} unidade
 * @returns {string}
 */
export function textoStatusUnidade(unidade) {
  if (!unidade?.status) return "";
  const partes = [];
  if (unidade.status.veneno?.turnos > 0) {
    partes.push(`Veneno (${unidade.status.veneno.turnos})`);
  }
  if (unidade.status.acido?.turnos > 0) {
    partes.push(`Ácido (${unidade.status.acido.turnos})`);
  }
  return partes.join(" · ");
}
