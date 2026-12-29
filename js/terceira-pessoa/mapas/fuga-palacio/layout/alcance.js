import { criarMaquinaPulo } from "../../../pulo/maquina-pulo.js";
import { PULO_PRINCESA } from "../../../pulo/perfis-pulo.js";

/** Corrida e disparada da princesa no chão (m/s). */
export const CORRIDA = 3.36;
export const DISPARADA = 5.05;
/** Fração do alcance simulado que um vão pode usar. */
export const FOLGA = 0.88;
/** Altura das mãos acima dos pés ao agarrar uma borda e quanto os pés ficam abaixo dela. */
export const BORDA = Object.freeze({ maos: 1.87, folgaMaos: 0.28, pesAbaixo: 1.08 });
/** Quanto a cápsula e o coyote encurtam um vão na prática. */
export const SOBRA_BORDA = 0.5;

/**
 * Distância horizontal de um pulo até voltar à altura `dy`, com a máquina de pulo de verdade e a
 * aceleração no ar do controlador.
 * @param {number} dy
 * @param {{ disparada?: boolean, segurar?: number, perfil?: object }} [o]
 *   disparada: pulo saindo da disparada · segurar: por quantos segundos o botão fica apertado
 * @returns {number | null} null se `dy` passa do ápice
 */
export function alcanceSalto(dy, { disparada = true, segurar = Infinity, perfil = PULO_PRINCESA } = {}) {
  const maquina = criarMaquinaPulo(perfil);
  const dt = 1 / 240;
  const chao = disparada ? DISPARADA : CORRIDA;
  // Humana: no ar o teto é o mesmo do chão.
  const teto = chao;
  let y = 0;
  let vy = 0;
  let x = 0;
  let v = chao;
  let subiu = false;
  for (let t = 0, primeiro = true; t < 5; t += dt, primeiro = false) {
    const s = maquina.passo(dt, { apertou: primeiro, segurando: t < segurar }, vy);
    vy = s.noChao ? 0 : s.vy;
    if (!s.noChao) y += s.dy;
    maquina.contato(false);
    const taxa = teto > v ? perfil.ar.aceleracao : perfil.ar.arrasto;
    v += (teto - v) * (1 - Math.exp(-taxa * dt));
    x += v * dt;
    if (y > dy) subiu = true;
    if (vy < 0 && y <= dy) return subiu || dy <= 0 ? x : null;
  }
  return null;
}

/** Vão que pede disparada e pulo segurado. */
export function vaoLongo(dy) {
  return Math.floor(alcanceSalto(dy) * FOLGA * 10) / 10;
}
