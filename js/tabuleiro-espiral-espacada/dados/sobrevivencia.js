/**
 * Comida, acampamento, fim de turno e skills de caça/captura.
 */

import { custoExpParaSubir } from "./combate.js";

/** Acampar: cada token de comida recupera 2 HP (meio token = 1 HP). */
export const HP_POR_COMIDA = 2;

/** Ícone de comida (contador do HUD e textos de carta). */
export const ICONE_COMIDA_URL = "assets/fire-emblem/cat-womans/savannah/food-icon.png";

/**
 * EXP de caça para subir de `nivelCaca` → próximo.
 * Metade da curva de nível de combate.
 * @param {number} nivelCaca
 */
export function custoExpCaca(nivelCaca) {
  return Math.max(1, Math.ceil(custoExpParaSubir(Math.max(1, nivelCaca)) / 2));
}

/**
 * EXP de captura: mesma curva do nível de combate.
 * @param {number} nivelCaptura
 */
export function custoExpCaptura(nivelCaptura) {
  return custoExpParaSubir(Math.max(1, nivelCaptura));
}

/**
 * @returns {1|2|3}
 */
export function rolar1d3() {
  return /** @type {1|2|3} */ (1 + Math.floor(Math.random() * 3));
}

/**
 * @param {number} faces
 */
export function rolarDado(faces) {
  const n = Math.max(1, Math.floor(faces));
  return 1 + Math.floor(Math.random() * n);
}

/**
 * Aplica o resultado do minigame de arremesso. Sempre gera EXP de caça;
 * acerto rende o dobro da comida da presa.
 * @param {{ cacaNivel: number, cacaExp: number, comida: number }} jogador
 * @param {{ comida?: number }} carta
 * @param {boolean} sucesso
 */
export function aplicarCaca(jogador, carta, sucesso) {
  const comidaGanha = sucesso ? (carta.comida ?? 0) * 2 : 0;

  const efeitos = {
    sucesso,
    comidaGanha,
    expCacaGanha: 1,
    subiuCaca: false,
    nivelCacaNovo: jogador.cacaNivel,
  };

  jogador.cacaExp = (jogador.cacaExp ?? 0) + 1;
  while (jogador.cacaExp >= custoExpCaca(jogador.cacaNivel)) {
    jogador.cacaExp -= custoExpCaca(jogador.cacaNivel);
    jogador.cacaNivel += 1;
    efeitos.subiuCaca = true;
    efeitos.nivelCacaNovo = jogador.cacaNivel;
  }

  if (sucesso && comidaGanha > 0) {
    jogador.comida = (jogador.comida ?? 0) + comidaGanha;
  }

  return Object.freeze(efeitos);
}

/**
 * Faces do dado de captura: STR × 3 (mín. 1).
 * @param {number} str
 */
export function facesDadoCaptura(str) {
  return Math.max(1, Math.round((str ?? 0) * 3));
}

/**
 * Captura: skill + 1d3 vs 1d(STR×3). Sempre gera EXP de captura.
 * @param {{ capturaNivel: number, capturaExp: number }} jogador
 * @param {{ str?: number, capturavel?: boolean }} carta
 */
export function resolverCaptura(jogador, carta) {
  const skill = Math.max(0, jogador.capturaNivel ?? 0);
  const facesAlvo = facesDadoCaptura(carta.str ?? 0);
  const dadoJog = rolar1d3();
  const dadoAlvo = rolarDado(facesAlvo);
  const totalJog = skill + dadoJog;
  const sucesso = totalJog > dadoAlvo;

  const efeitos = {
    sucesso,
    skill,
    dadoJog,
    dadoAlvo,
    facesAlvo,
    totalJog,
    expCapturaGanha: 1,
    subiuCaptura: false,
    nivelCapturaNovo: jogador.capturaNivel,
  };

  jogador.capturaExp = (jogador.capturaExp ?? 0) + 1;
  while (jogador.capturaExp >= custoExpCaptura(jogador.capturaNivel)) {
    jogador.capturaExp -= custoExpCaptura(jogador.capturaNivel);
    jogador.capturaNivel += 1;
    efeitos.subiuCaptura = true;
    efeitos.nivelCapturaNovo = jogador.capturaNivel;
  }

  return Object.freeze(efeitos);
}

/**
 * Prévia do acampamento: cura o máximo possível sem desperdiçar comida.
 * Tokens podem ser fracionados em meios (½ token = 1 HP).
 * @param {{ hp: number, hpMax: number, comida?: number }} jogador
 */
export function previaAcampar(jogador) {
  const falta = Math.max(0, jogador.hpMax - jogador.hp);
  const meiosDisponiveis = Math.floor(Math.max(0, jogador.comida ?? 0) * 2);
  const meiosPorHp = 2 / HP_POR_COMIDA;
  const cura = Math.min(falta, Math.floor(meiosDisponiveis / meiosPorHp));
  return Object.freeze({
    cura,
    comidaGasta: (cura * meiosPorHp) / 2,
    falta,
  });
}

/**
 * Acampa: converte comida em HP conforme a prévia.
 * @param {{ hp: number, hpMax: number, comida?: number }} jogador
 */
export function acampar(jogador) {
  const previa = previaAcampar(jogador);
  jogador.hp += previa.cura;
  jogador.comida = Math.max(0, (jogador.comida ?? 0) - previa.comidaGasta);
  return previa;
}

/**
 * Passa o turno (depois de acampar ou direto).
 * @param {{ turnos: number }} jogador
 */
export function passarTurno(jogador) {
  jogador.turnos = (jogador.turnos ?? 0) + 1;
  return jogador.turnos;
}

/**
 * Formata tokens de comida (suporta meios).
 * @param {number} n
 */
export function formatarComida(n) {
  const v = Math.round((n ?? 0) * 2) / 2;
  if (Number.isInteger(v)) return String(v);
  return v.toFixed(1).replace(/\.0$/, "");
}
