/**
 * Espiral espaçada (centro → 1D, 2B, 3E, 4C…) + anexos de dungeon no grafo.
 */

import { PARAMETROS as P } from "../dados/parametros.js";
import { savannahDaCasa } from "../dados/combate.js";
import { TIPOS_TILE } from "../dados/tipos-tile.js";
import { anelUlam, posicaoUlam } from "./ulam.js";
import { anexarDungeons } from "./dungeons.js";

/**
 * @param {number} quantidade
 */
export function limitarQuantidade(quantidade) {
  const n = Number.isFinite(quantidade) ? Math.round(quantidade) : P.casasInicial;
  return Math.min(P.casasMaximo, Math.max(P.casasMinimo, n));
}

/**
 * Normal da fachada: do centro para fora no eixo dominante da casa.
 * @param {number} x
 * @param {number} z
 * @returns {{ x: number, y: number, z: number }}
 */
export function normalParaFora(x, z) {
  if (Math.abs(x) >= Math.abs(z)) {
    return { x: Math.sign(x) || 1, y: 0, z: 0 };
  }
  return { x: 0, y: 0, z: Math.sign(z) || 1 };
}

/**
 * @param {number} quantidade
 */
export function construirMapa(quantidade) {
  const n = limitarQuantidade(quantidade);
  const gap = P.passoGrade;
  /** @type {object[]} */
  const casas = [];
  let raioUlam = 0;

  for (let i = 0; i < n; i += 1) {
    const { u, v } = posicaoUlam(i);
    const anel = anelUlam(i);
    raioUlam = Math.max(raioUlam, anel);
    const x = u * gap;
    const z = v * gap;
    const savannah = savannahDaCasa(i);
    casas.push({
      id: i,
      indice: i,
      plano: "xz",
      dungeonId: null,
      portal: null,
      bioma: savannah != null ? "savannah" : null,
      tipo: savannah != null ? TIPOS_TILE.planicie.id : null,
      savannahIndice: savannah,
      x,
      y: 0,
      z,
      u,
      v,
      anel,
      normal: normalParaFora(x, z),
      mundo: { x, y: 0, z },
    });
  }

  /** @type {number[][]} */
  const vizinhos = casas.map((_, i) => {
    /** @type {number[]} */
    const lista = [];
    if (i > 0) lista.push(i - 1);
    if (i < n - 1) lista.push(i + 1);
    return lista;
  });

  const { portais, casasDungeon } = anexarDungeons(casas, vizinhos, n);

  const todas = Object.freeze([...casas, ...casasDungeon].map((c) => Object.freeze(c)));
  const vizinhosFinais = Object.freeze(vizinhos.map((lista) => Object.freeze(lista)));

  // Extensão horizontal cobre spiral + profundidade vertical para enquadramento
  const extensaoXZ = raioUlam * gap * 2 + 1;
  let minY = 0;
  for (const c of casasDungeon) minY = Math.min(minY, c.mundo.y);
  const extensaoY = Math.max(1, Math.ceil(-minY) + 1);

  return Object.freeze({
    quantidadePrincipal: n,
    quantidade: todas.length,
    casas: todas,
    vizinhos: vizinhosFinais,
    portais: Object.freeze(portais),
    extensao: Math.max(extensaoXZ, extensaoY + 2),
    extensaoXZ,
    raioUlam,
    idInicial: 0,
    idPonta: n - 1,
  });
}

/**
 * @param {*} mapa
 * @param {number} id
 */
export function posicaoMundoDaCasa(mapa, id) {
  return mapa.casas[id].mundo;
}

/**
 * Caminha ±1 no caminho do mesmo plano (espiral principal ou dungeon).
 * @param {*} mapa
 * @param {number} id
 * @param {number} delta
 */
export function vizinhaNoCaminhoLocal(mapa, id, delta) {
  const casa = mapa.casas[id];
  if (!casa) return id;
  const viz = mapa.vizinhos[id] ?? [];
  if (delta === 0) return id;

  // Preferir vizinho com indice próximo no mesmo plano/dungeon
  let melhor = id;
  let melhorScore = Infinity;
  for (const v of viz) {
    const outra = mapa.casas[v];
    if (!outra) continue;
    if (casa.plano === "xz" && outra.plano === "xz") {
      const d = outra.indice - casa.indice;
      if (Math.sign(d) === Math.sign(delta) && Math.abs(d) < melhorScore) {
        melhor = v;
        melhorScore = Math.abs(d);
      }
    } else if (
      casa.dungeonId &&
      outra.dungeonId === casa.dungeonId &&
      casa.plano === outra.plano
    ) {
      const d = (outra.indiceLocal ?? 0) - (casa.indiceLocal ?? 0);
      if (Math.sign(d) === Math.sign(delta) && Math.abs(d) < melhorScore) {
        melhor = v;
        melhorScore = Math.abs(d);
      }
    }
  }
  return melhor;
}
