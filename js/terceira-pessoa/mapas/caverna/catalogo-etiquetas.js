import { APOIOS, CASCATAS, GEISERES, PLATAFORMAS, SALAS, salaPorId } from "./layout-caverna.js";

/**
 * Peças que o depurador nomeia: apoios, plataformas móveis e perigos.
 * Sem Three.js, para o catálogo poder ser conferido no Node.
 *
 * @typedef {{
 *   id: string,
 *   sala: string,
 *   classe: "apoio" | "movel" | "geiser" | "lava" | "cascata",
 *   tipo: string,
 *   x: number,
 *   y: number,
 *   z: number,
 *   alcance: number,
 * }} PecaEtiqueta
 */

const ALCANCE = { apoio: 46, movel: 52, geiser: 56, lava: 90, cascata: 56 };

function centroApoio(a) {
  if (a.forma === "hex") return { x: a.x, z: a.z };
  return { x: (a.x[0] + a.x[1]) / 2, z: (a.z[0] + a.z[1]) / 2 };
}

function tipoApoio(a) {
  if (a.forma === "hex") return "coluna";
  if (a.forma === "metal") return "máquina";
  return "plataforma";
}

/** Ponto da cascata um pouco para dentro da parede, na metade da queda. */
function pontoCascata(c) {
  const sala = salaPorId(c.sala);
  const recuo = 0.85;
  let x = c.centro;
  let z = c.centro;
  if (c.parede === "n") z = sala.z[0] + recuo;
  else if (c.parede === "s") z = sala.z[1] - recuo;
  else if (c.parede === "o") x = sala.x[0] + recuo;
  else x = sala.x[1] - recuo;
  return { x, y: sala.lava + 2.4, z };
}

/** @returns {PecaEtiqueta[]} */
export function montarCatalogoEtiquetas() {
  /** @type {PecaEtiqueta[]} */
  const pecas = [];

  for (const a of APOIOS) {
    const c = centroApoio(a);
    pecas.push({
      id: a.id,
      sala: a.sala,
      classe: "apoio",
      tipo: tipoApoio(a),
      x: c.x,
      y: a.topo + 0.42,
      z: c.z,
      alcance: ALCANCE.apoio,
    });
  }

  for (const p of PLATAFORMAS) {
    const movel = p.tipo !== "desaba";
    pecas.push({
      id: p.id,
      sala: p.sala,
      classe: "movel",
      tipo: p.tipo,
      x: movel ? p.de[0] : p.x,
      y: (movel ? p.de[1] : p.topo) + 0.42,
      z: movel ? p.de[2] : p.z,
      alcance: ALCANCE.movel,
    });
  }

  for (const g of GEISERES) {
    const sala = salaPorId(g.sala);
    pecas.push({
      id: g.id,
      sala: g.sala,
      classe: "geiser",
      tipo: "gêiser",
      x: g.x,
      y: sala.lava + 0.55,
      z: g.z,
      alcance: ALCANCE.geiser,
    });
  }

  for (const sala of SALAS) {
    if (sala.lava === undefined) continue;
    pecas.push({
      id: `lava:${sala.id}`,
      sala: sala.id,
      classe: "lava",
      tipo: "lava",
      x: (sala.x[0] + sala.x[1]) / 2,
      y: sala.lava + 0.35,
      z: (sala.z[0] + sala.z[1]) / 2,
      alcance: ALCANCE.lava,
    });
  }

  for (const c of CASCATAS) {
    const p = pontoCascata(c);
    pecas.push({
      id: `cascata:${c.sala}:${c.parede}:${c.centro}`,
      sala: c.sala,
      classe: "cascata",
      tipo: "cascata",
      x: p.x,
      y: p.y,
      z: p.z,
      alcance: ALCANCE.cascata,
    });
  }

  return pecas;
}

/** Texto curto: o id vem primeiro, para a peça poder ser citada pelo nome. */
export function textoEtiqueta(peca, detalhe = "") {
  return detalhe ? `${peca.id} · ${peca.tipo} · ${detalhe}` : `${peca.id} · ${peca.tipo}`;
}
