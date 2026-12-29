import {
  YAW_BATALHA,
  YAW_EXPLORACAO,
} from "../render/render-3d/camera-tatica.js";
import { saoHostis } from "../motor/equipes.js";

/** Camada de jogo acima dos modos táticos (MODO.*).
 * Câmera: perspectiva em ambas; blend 0 = FOV tático · 1 = FOV aventura.
 */
export const CAMADA = Object.freeze({
  BATALHA: "batalha",
  EXPLORACAO: "exploracao",
  MAPA_MUNDO: "mapaMundo",
});

export const YAW_POR_CAMADA = Object.freeze({
  [CAMADA.BATALHA]: YAW_BATALHA,
  [CAMADA.EXPLORACAO]: YAW_EXPLORACAO,
  [CAMADA.MAPA_MUNDO]: YAW_EXPLORACAO,
});

/** 0 = FOV batalha/eventos · 1 = FOV exploração (sempre perspectiva). */
export const BLEND_POR_CAMADA = Object.freeze({
  [CAMADA.BATALHA]: 0,
  [CAMADA.EXPLORACAO]: 1,
  [CAMADA.MAPA_MUNDO]: 1,
});

/**
 * Área segura para exploração livre.
 * @param {{
 *   camada: string,
 *   bloqueado?: boolean,
 *   dialogoAberto?: boolean,
 *   estado?: object | null,
 *   areaSegura?: boolean,
 *   exploracaoMissao?: boolean,
 * }} ctx
 */
export function podeExplorar(ctx) {
  if (ctx.camada !== CAMADA.EXPLORACAO) return false;
  if (ctx.bloqueado || ctx.dialogoAberto) return false;
  if (!ctx.areaSegura) return false;
  const estado = ctx.estado;
  if (!estado) return false;
  // Missão (espada / moita): aguardaRevelacao é esperado até o POI
  if (estado.aguardaRevelacao && !ctx.exploracaoMissao) return false;
  const lider = estado.unidades?.find((u) => u.id === "j1" && u.viva);
  if (!lider) return false;
  const temHostil = (estado.unidades || []).some(
    (u) => u.viva && !u.ocultaAteCena && !u.estrutura && saoHostis(lider, u),
  );
  return !temHostil;
}

/**
 * @param {string} camada
 */
export function yawDaCamada(camada) {
  return YAW_POR_CAMADA[camada] ?? YAW_BATALHA;
}

/**
 * @param {string} camada
 * @returns {number} 0 FOV tático · 1 FOV aventura
 */
export function blendDaCamada(camada) {
  return BLEND_POR_CAMADA[camada] ?? 0;
}
