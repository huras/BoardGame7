/**
 * Portais demo (caverna / vila) com mini-espiral ortogonal.
 * Grafo: portal ↔ entrada. Chanfro é só botão visual (não é casa do caminho).
 */

import { PARAMETROS as P } from "../dados/parametros.js";
import { cantosChanfro } from "./chanfro-geo.js";
import { anelUlam, posicaoUlam } from "./ulam.js";

/**
 * @param {number} n
 */
export function indicesPortais(n) {
  if (n < 12) return [];
  const a = Math.max(4, Math.floor(n / 3));
  const b = Math.min(n - 1, Math.floor((2 * n) / 3));
  if (a === b) return [{ indice: a, tipo: "caverna" }];
  return [
    { indice: a, tipo: "caverna" },
    { indice: b, tipo: "vila" },
  ];
}

/**
 * @param {object} portalCasa
 */
function dadosFachada(portalCasa) {
  const normal = portalCasa.normal;
  const px = portalCasa.mundo.x;
  const pz = portalCasa.mundo.z;
  const nx = normal.x || 0;
  const nz = normal.z || 0;
  const fachadaEmX = Math.abs(nx) >= Math.abs(nz);
  const sx = Math.sign(nx || 1);
  const sz = Math.sign(nz || 1);
  const arestaX = fachadaEmX ? px + sx * 0.5 : px;
  const arestaZ = fachadaEmX ? pz : pz + sz * 0.5;
  return { normal, px, pz, nx, nz, fachadaEmX, sx, sz, arestaX, arestaZ };
}

/**
 * Cunha no canto já livre entre ET e FTOB (espessura da peça).
 * @param {object} portalCasa
 * @param {string} tipo
 * @param {string} dungeonId
 * @param {number} id
 */
function criarCasaChanfro(portalCasa, tipo, dungeonId, id) {
  const { normal, arestaX, arestaZ } = dadosFachada(portalCasa);
  const rascunho = {
    normal: { ...normal },
    aresta: { x: arestaX, z: arestaZ },
    mundo: { x: arestaX, y: -0.25, z: arestaZ },
  };
  const { mundo } = cantosChanfro(rascunho);

  return {
    id,
    indice: id,
    indiceLocal: -1,
    plano: "chanfro",
    dungeonId,
    dungeonTipo: tipo,
    portal: null,
    chanfro: true,
    /** Não entra no grafo de movimento — só hover/clique para entrar. */
    botaoEntrada: true,
    x: mundo.x,
    y: mundo.y,
    z: mundo.z,
    u: -1,
    v: 0,
    anel: 0,
    normal: { ...normal },
    aresta: { x: arestaX, z: arestaZ },
    mundo: { ...mundo },
  };
}

/**
 * Mini-espiral ortogonal colada na fachada (1ª casa com topo em y=0).
 * @param {object} portalCasa
 * @param {string} tipo
 * @param {string} dungeonId
 * @param {number} idInicio
 * @param {number} quantidade
 */
function gerarCasasDungeon(portalCasa, tipo, dungeonId, idInicio, quantidade) {
  const gap = P.passoGrade;
  const { normal, fachadaEmX, arestaX, arestaZ, px, pz } =
    dadosFachada(portalCasa);

  /** @type {object[]} */
  const casas = [];
  for (let i = 0; i < quantidade; i += 1) {
    const { u, v } = posicaoUlam(i);
    const y = -0.5 - u * gap;
    const lateral = v * gap;

    let x;
    let z;
    /** @type {"yz"|"xy"} */
    let plano;
    if (fachadaEmX) {
      x = arestaX;
      z = pz + lateral;
      plano = "yz";
    } else {
      x = px + lateral;
      z = arestaZ;
      plano = "xy";
    }

    casas.push({
      id: idInicio + i,
      indice: idInicio + i,
      indiceLocal: i,
      plano,
      dungeonId,
      dungeonTipo: tipo,
      portal: null,
      x,
      y,
      z,
      u,
      v,
      anel: anelUlam(i),
      normal: { ...normal },
      mundo: { x, y, z },
    });
  }
  return casas;
}

/**
 * @param {object[]} casasPrincipais
 * @param {number[][]} vizinhos
 * @param {number} n
 */
export function anexarDungeons(casasPrincipais, vizinhos, n) {
  const specs = indicesPortais(n);
  /** @type {object[]} */
  const portais = [];
  /** @type {object[]} */
  const casasDungeon = [];
  let proximoId = n;

  for (const spec of specs) {
    const casa = casasPrincipais[spec.indice];
    if (!casa) continue;
    const dungeonId = `${spec.tipo}-${spec.indice}`;
    casa.portal = spec.tipo;
    casa.dungeonId = dungeonId;

    const chanfro = criarCasaChanfro(casa, spec.tipo, dungeonId, proximoId);
    proximoId += 1;

    const geradas = gerarCasasDungeon(
      casa,
      spec.tipo,
      dungeonId,
      proximoId,
      P.casasDungeon,
    );
    if (geradas.length === 0) continue;

    // Chanfro isolado no grafo (botão, não passo)
    while (vizinhos.length <= chanfro.id) vizinhos.push([]);

    for (let i = 0; i < geradas.length; i += 1) {
      const id = geradas[i].id;
      while (vizinhos.length <= id) vizinhos.push([]);
      if (i > 0) {
        vizinhos[id].push(geradas[i - 1].id);
        vizinhos[geradas[i - 1].id].push(id);
      }
    }

    const entrada = geradas[0].id;
    vizinhos[casa.id].push(entrada);
    vizinhos[entrada].push(casa.id);

    portais.push(
      Object.freeze({
        tipo: spec.tipo,
        indicePrincipal: spec.indice,
        idPortal: casa.id,
        idChanfro: chanfro.id,
        idEntrada: entrada,
        dungeonId,
        normal: Object.freeze({ ...casa.normal }),
      }),
    );

    casasDungeon.push(Object.freeze(chanfro), ...geradas);
    proximoId += geradas.length;
  }

  return {
    portais: Object.freeze(portais),
    casasDungeon: Object.freeze(casasDungeon.map((c) => Object.freeze(c))),
  };
}
