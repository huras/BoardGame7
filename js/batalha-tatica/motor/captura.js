import { NIVEL_DESBLOQUEIO_CAPTURA, SLOTS_CRIATURA_BASE } from "../params.js";
import { limitar } from "../utilitarios.js";

/**
 * Só o protagonista (não capturado) com nível suficiente pode capturar.
 * @param {object} unidade
 */
export function podeUsarCaptura(unidade) {
  return Boolean(
    unidade &&
      unidade.viva &&
      unidade.equipe === "jogador" &&
      !unidade.capturada &&
      (unidade.nivel ?? 1) >= NIVEL_DESBLOQUEIO_CAPTURA,
  );
}

/**
 * @param {object} estado
 */
export function contarCriaturasAliadas(estado) {
  return (estado.unidades || []).filter(
    (u) => u.viva && u.equipe === "jogador" && u.capturada,
  ).length;
}

/**
 * Slots de criatura no Nv.3: 2.
 * @param {object} estado
 */
export function slotsCriaturaMax(estado) {
  const key = (estado.unidades || []).find((u) => u.id === "j1");
  if (!key || (key.nivel ?? 1) < NIVEL_DESBLOQUEIO_CAPTURA) return 0;
  return SLOTS_CRIATURA_BASE;
}

/**
 * @param {object} estado
 */
export function slotsCriaturaLivres(estado) {
  return Math.max(0, slotsCriaturaMax(estado) - contarCriaturasAliadas(estado));
}

/**
 * Chance sobe quanto menor o HP do alvo (15% cheio → ~90% quase morto).
 * @param {object} alvo
 * @param {object} [capturador]
 */
export function chanceCaptura(alvo, capturador) {
  if (!alvo?.hpMax) return 0;
  const pctVida = limitar(alvo.hp / alvo.hpMax, 0, 1);
  let chance = Math.round(15 + (1 - pctVida) * 75);
  if (capturador && (capturador.nivel ?? 1) > (alvo.nivel ?? 1)) {
    chance += 5;
  }
  return limitar(chance, 5, 95);
}

/**
 * @param {object} estado
 * @param {object} capturador
 */
export function podeTentarCapturaAgora(estado, capturador) {
  return (
    podeUsarCaptura(capturador) &&
    slotsCriaturaLivres(estado) > 0 &&
    !estado.encerrada
  );
}
