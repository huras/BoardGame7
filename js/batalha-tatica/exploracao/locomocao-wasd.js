import { VELOCIDADE_WASD_EXPLORACAO } from "../params.js";
import { atualizarFacingUnidade } from "../render/facing-unidade.js";
import { pontoAndavelNoMapa } from "./caminho-livre.js";
import {
  aplicarPosContinua,
  empurrarRastro,
  garantirRastroParty,
  partyEmFila,
  posContinuaUnidade,
  sincronizarFilaNoRastro,
} from "./fila-party.js";

/**
 * Cancela animação de clique-pra-andar em andamento (se houver).
 * @param {object} estado
 */
export function cancelarAndarExploracao(estado) {
  if (estado) estado.cancelarAndarExploracao = true;
}

/**
 * Limpa flag de cancelamento ao iniciar novo caminho por clique.
 * @param {object} estado
 */
export function limparCancelarAndarExploracao(estado) {
  if (estado) estado.cancelarAndarExploracao = false;
}

/**
 * @param {object} estado
 */
export function andarExploracaoFoiCancelado(estado) {
  return Boolean(estado?.cancelarAndarExploracao);
}

/**
 * @param {object} estado
 */
function liderLocal(estado) {
  return (
    (estado?.unidades || []).find((u) => u.id === "j1" && u.viva) ||
    (estado?.unidades || []).find(
      (u) => u.viva && u.equipe === "jogador" && !u.estrutura,
    ) ||
    null
  );
}

/**
 * Passo de locomoção WASD relativo ao yaw da câmera.
 * @param {{
 *   estado: object,
 *   frente: number,
 *   lado: number,
 *   yaw: number,
 *   dtMs: number,
 *   estadoAldeia?: object | null,
 *   definirVisual?: (id: string, x: number, y: number) => void,
 * }} args
 * @returns {boolean} true se o herói se moveu
 */
export function tickLocomocaoWasd({
  estado,
  frente,
  lado,
  yaw,
  dtMs,
  estadoAldeia = null,
  definirVisual,
}) {
  if (!estado?.mapa) return false;
  if (!frente && !lado) return false;

  const lider = liderLocal(estado);
  if (!lider?.viva) return false;

  cancelarAndarExploracao(estado);

  const dt = Math.max(0, dtMs) / 1000;
  const vel = VELOCIDADE_WASD_EXPLORACAO * dt;
  const len = Math.hypot(frente, lado) || 1;
  const f = frente / len;
  const l = lado / len;

  // Mesma base de panRelativoCamera: frente da câmera no chão.
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);
  const dx = (fx * f + rx * l) * vel;
  const dy = (fz * f + rz * l) * vel;

  const pos = posContinuaUnidade(lider);
  let nx = pos.x + dx;
  let ny = pos.y + dy;

  if (!pontoAndavelNoMapa(estado.mapa, nx, ny)) {
    const sx = pos.x + dx;
    const sy = pos.y + dy;
    if (pontoAndavelNoMapa(estado.mapa, sx, pos.y)) {
      nx = sx;
      ny = pos.y;
    } else if (pontoAndavelNoMapa(estado.mapa, pos.x, sy)) {
      nx = pos.x;
      ny = sy;
    } else {
      return false;
    }
  }

  const mdx = nx - pos.x;
  const mdy = ny - pos.y;
  if (Math.hypot(mdx, mdy) < 1e-6) return false;

  atualizarFacingUnidade(lider, mdx, mdy);
  aplicarPosContinua(lider, nx, ny);
  definirVisual?.(lider.id, nx, ny);

  const party = partyEmFila(estado, lider, estadoAldeia);
  const rastro = garantirRastroParty(estado, lider, party);
  empurrarRastro(rastro, nx, ny, 0.04);
  sincronizarFilaNoRastro(party, rastro, definirVisual);
  return true;
}
