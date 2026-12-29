/**
 * Area entities — card objects placed inside the explorable tile.
 */

import { hash2 } from "./ruido.js";
import { gerarPortalVila } from "./cabanas.js";

/** Proximity distance (cells) at which the interact prompt appears. */
export const DISTANCIA_INTERACAO = 1.8;

/**
 * @typedef {{
 *   id: string,
 *   cartaId: string,
 *   nome: string,
 *   arte: string | null,
 *   estrutura: string | null,
 *   cabanas: null,
 *   mapaInternoId: string | null,
 *   portal: { cx: number, cy: number, metadeX: number, metadeY: number } | null,
 *   persistente: boolean,
 *   raioInteracao: number,
 *   x: number,
 *   y: number,
 *   coletada: boolean,
 *   hostil: boolean,
 *   str: number | null,
 *   hp: number | null,
 *   hpMax: number | null,
 *   flashHit: number,
 *   img: HTMLImageElement | null,
 * }} EntidadeCarta
 */

/**
 * @param {Array<{cartaId: string, nome: string, arte?: string, cenaId?: string|null, hostil?: boolean, str?: number, hp?: number, hpMax?: number}>} cartas
 * @param {number}  colunas
 * @param {number}  linhas
 * @param {string}  idTile
 * @param {{ x: number, y: number, raio: number }} spawn
 * @returns {EntidadeCarta[]}
 */
export function gerarEntidades(cartas, colunas, linhas, idTile, spawn) {
  const semente = _sementeDeTile(idTile);
  const entidades = [];
  const bordaMin = 2.5;
  const bordaMax_x = colunas - bordaMin;
  const bordaMax_y = linhas - bordaMin;
  let idx = 0;

  for (const carta of cartas) {
    const estrutura = detectarEstrutura(carta);
    let x;
    let y;
    let achou = false;

    if (estrutura === "vila-tribal") {
      x = colunas / 2;
      y = linhas * 0.38;
      achou = true;
    } else {
      for (let t = 0; t < 40; t++) {
        const hx = hash2(idx * 17 + t, semente + 1, 7);
        const hy = hash2(idx * 17 + t, semente + 2, 13);
        x = bordaMin + hx * (bordaMax_x - bordaMin);
        y = bordaMin + hy * (bordaMax_y - bordaMin);
        const dx = x - spawn.x;
        const dy = y - spawn.y;
        if (dx * dx + dy * dy > spawn.raio * spawn.raio + 4) {
          achou = true;
          break;
        }
      }
    }

    if (!achou) {
      x = bordaMin + (bordaMax_x - bordaMin) / 2;
      y = bordaMin + (bordaMax_y - bordaMin) / 2;
    }

    const mapaInternoId = estrutura === "vila-tribal" ? detectarMapaInterno(carta) : null;
    const portal = mapaInternoId ? gerarPortalVila(x, y) : null;

    const hostil = Boolean(carta.hostil);
    const entidade = {
      id: `entidade-${idTile}-${carta.cartaId}-${idx}`,
      cartaId: carta.cartaId,
      nome: carta.nome || carta.cartaId,
      arte: carta.arte || null,
      estrutura,
      cabanas: null,
      mapaInternoId,
      portal,
      persistente: Boolean(estrutura) && !hostil,
      raioInteracao: estrutura ? 5.5 : DISTANCIA_INTERACAO,
      x,
      y,
      coletada: false,
      hostil,
      str: hostil && carta.str != null ? Number(carta.str) : null,
      hp: hostil && carta.hp != null ? Number(carta.hp) : null,
      hpMax:
        hostil && (carta.hpMax != null || carta.hp != null)
          ? Number(carta.hpMax ?? carta.hp)
          : null,
      flashHit: 0,
      img: null,
    };

    if (entidade.arte) {
      const img = new Image();
      img.src = entidade.arte;
      entidade.img = img;
    }

    entidades.push(entidade);
    idx++;
  }

  return entidades;
}

/**
 * @param {EntidadeCarta[]} entidades
 * @param {number} px
 * @param {number} py
 */
export function entidadeMaisProxima(entidades, px, py) {
  let menor = Infinity;
  let alvo = null;
  for (const e of entidades) {
    if (e.coletada) continue;
    const dx = e.x - px;
    const dy = e.y - py;
    const d = Math.sqrt(dx * dx + dy * dy);
    const raio = e.raioInteracao || DISTANCIA_INTERACAO;
    if (d < raio && d < menor) {
      menor = d;
      alvo = e;
    }
  }
  return alvo;
}

function detectarEstrutura(carta) {
  if (!carta) return null;
  if (carta.cenaId === "aldeia-bantu") return "vila-tribal";
  if (String(carta.cartaId || "").includes("village")) return "vila-tribal";
  return null;
}

function detectarMapaInterno(carta) {
  if (carta?.cenaId === "aldeia-bantu") return "aldeia-bantu";
  if (String(carta?.cartaId || "").includes("village")) return "aldeia-bantu";
  return null;
}

function _sementeDeTile(id) {
  const m = String(id).match(/L(\d+)-C(\d+)/);
  if (!m) return 0;
  return (parseInt(m[1], 10) * 10007 + parseInt(m[2], 10) * 1013) | 0;
}
