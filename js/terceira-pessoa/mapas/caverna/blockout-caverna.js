import { colisaoCaixa } from "../fabrica/kit-modular.js";
import { APOIOS, ESCOTILHA, LIGACOES, SALAS, salaPorId } from "./layout-caverna.js";

/** Espessura das paredes, pisos e tetos de colisão (m), todos por fora do volume da sala. */
const ESPESSURA = 1;
/** Espessura do anteparo com a escotilha, centrado no plano da ligação. */
export const ESPESSURA_ANTEPARO = 0.5;
/** Quanto um apoio encostado na parede entra nela (o visual some dentro da rocha). */
export const ENTRAR_NA_PAREDE = 2.5;

/**
 * Tira o retângulo `furo` de cada retângulo da lista (u, v no plano da parede).
 * @param {{ u: [number, number], v: [number, number] }[]} lista
 * @param {{ u: [number, number], v: [number, number] }} furo
 */
function subtrair(lista, furo) {
  const saida = [];
  for (const r of lista) {
    const u0 = Math.max(r.u[0], furo.u[0]);
    const u1 = Math.min(r.u[1], furo.u[1]);
    const v0 = Math.max(r.v[0], furo.v[0]);
    const v1 = Math.min(r.v[1], furo.v[1]);
    if (u0 >= u1 || v0 >= v1) {
      saida.push(r);
      continue;
    }
    if (r.u[0] < u0) saida.push({ u: [r.u[0], u0], v: r.v });
    if (u1 < r.u[1]) saida.push({ u: [u1, r.u[1]], v: r.v });
    if (r.v[0] < v0) saida.push({ u: [u0, u1], v: [r.v[0], v0] });
    if (v1 < r.v[1]) saida.push({ u: [u0, u1], v: [v1, r.v[1]] });
  }
  return saida;
}

/**
 * Lados de uma sala: plano, faixa ao longo da parede (o e l cobrem os cantos) e para onde a parede
 * engrossa. u é Z nos lados o/l e X nos lados n/s; v é a altura.
 */
function lados(s) {
  const v = [s.piso - ESPESSURA, s.teto + ESPESSURA];
  return [
    { lado: "o", eixo: "x", plano: s.x[0], fora: -1, u: [s.z[0] - ESPESSURA, s.z[1] + ESPESSURA], v },
    { lado: "l", eixo: "x", plano: s.x[1], fora: 1, u: [s.z[0] - ESPESSURA, s.z[1] + ESPESSURA], v },
    { lado: "n", eixo: "z", plano: s.z[0], fora: -1, u: [s.x[0], s.x[1]], v },
    { lado: "s", eixo: "z", plano: s.z[1], fora: 1, u: [s.x[0], s.x[1]], v },
  ];
}

/** Caixa no espaço a partir de um retângulo (u, v) de parede com espessura do lado de fora. */
function caixaDaParede(l, r, espessura, centrado = false) {
  const cu = (r.u[0] + r.u[1]) / 2;
  const su = r.u[1] - r.u[0];
  const cv = (r.v[0] + r.v[1]) / 2;
  const sv = r.v[1] - r.v[0];
  const cw = centrado ? l.plano : l.plano + (l.fora * espessura) / 2;
  return l.eixo === "x"
    ? { centro: [cw, cv, cu], medidas: [espessura, sv, su] }
    : { centro: [cu, cv, cw], medidas: [su, sv, espessura] };
}

/**
 * Vértices de um prisma hexagonal (mesma ordem angular da CylinderGeometry de 6 lados girada em Y).
 * @returns {Float32Array} 12 pontos relativos ao centro da base
 */
export function verticesHex(raio, altura, giro = 0) {
  const pontos = new Float32Array(36);
  for (let k = 0; k < 6; k += 1) {
    const a = (k * Math.PI) / 3 + giro;
    const x = raio * Math.sin(a);
    const z = raio * Math.cos(a);
    pontos.set([x, 0, z, x, altura, z], k * 6);
  }
  return pontos;
}

/** Giro determinístico de cada coluna (variedade sem sorteio). */
export function giroHex(id) {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return ((h % 1000) / 1000) * (Math.PI / 3);
}

/** Retângulo do apoio, com as faces encostadas na parede da sala empurradas para dentro dela. */
export function caixaDoApoio(a) {
  const s = salaPorId(a.sala);
  const x = [...a.x];
  const z = [...a.z];
  if (x[0] <= s.x[0]) x[0] -= ENTRAR_NA_PAREDE;
  if (x[1] >= s.x[1]) x[1] += ENTRAR_NA_PAREDE;
  if (z[0] <= s.z[0]) z[0] -= ENTRAR_NA_PAREDE;
  if (z[1] >= s.z[1]) z[1] += ENTRAR_NA_PAREDE;
  const base = a.espessura ? a.topo - a.espessura : s.piso;
  return { x, z, base, topo: a.topo };
}

/**
 * Colisão da caverna em caixas limpas (mais os prismas das colunas): pisos, tetos e paredes de cada
 * sala por fora do volume, com o vão de cada ligação descontado, anteparos com o vão da escotilha e
 * os apoios estáticos. O visual (rocha deslocada, tubos) é montado por fora e nunca invade isto.
 * @param {Array} col lista de caixas de colisão (ver kit-modular.js)
 * @returns {{
 *   pecas: { sala: string, tipo: "parede" | "piso" | "teto" | "anteparo", centro: number[], medidas: number[], ligacao?: string }[],
 *   convexos: { id: string, pontos: Float32Array, centro: [number, number, number] }[],
 *   salaEm: (x: number, z: number) => import("./layout-caverna.js").Sala | null,
 * }}
 */
export function montarBlockout(col) {
  const pecas = [];
  const convexos = [];
  const adicionar = (sala, tipo, caixa, ligacao) => {
    pecas.push({ sala, tipo, ...caixa, ...(ligacao ? { ligacao } : null) });
    colisaoCaixa(col, ...caixa.centro, ...caixa.medidas);
  };

  for (const s of SALAS) {
    // A galeria tem colisão própria (estrutura-galeria.js): aberta para o cânion, não é uma caixa.
    if (s.tipo === "galeria") continue;
    const cx = (s.x[0] + s.x[1]) / 2;
    const cz = (s.z[0] + s.z[1]) / 2;
    const sx = s.x[1] - s.x[0];
    const sz = s.z[1] - s.z[0];
    adicionar(s.id, "piso", { centro: [cx, s.piso - ESPESSURA / 2, cz], medidas: [sx, ESPESSURA, sz] });
    adicionar(s.id, "teto", { centro: [cx, s.teto + ESPESSURA / 2, cz], medidas: [sx, ESPESSURA, sz] });
    for (const l of lados(s)) {
      let partes = [{ u: l.u, v: l.v }];
      for (const lig of LIGACOES) {
        if ((lig.a !== s.id && lig.b !== s.id) || lig.eixo !== l.eixo || lig.plano !== l.plano) continue;
        partes = subtrair(partes, { u: lig.faixa, v: [lig.piso, lig.teto] });
      }
      for (const r of partes) adicionar(s.id, "parede", caixaDaParede(l, r, ESPESSURA));
    }
  }

  // Anteparo: fecha a faixa da ligação, menos o vão da escotilha.
  for (const lig of LIGACOES) {
    const meio = (lig.faixa[0] + lig.faixa[1]) / 2;
    const vao = { u: [meio - ESCOTILHA.largura / 2, meio + ESCOTILHA.largura / 2], v: [lig.piso, lig.piso + ESCOTILHA.altura] };
    const l = { eixo: lig.eixo, plano: lig.plano, fora: 1 };
    const tubo = salaPorId(lig.a).tipo === "tubo" ? lig.a : lig.b;
    for (const r of subtrair([{ u: lig.faixa, v: [lig.piso, lig.teto] }], vao)) {
      adicionar(tubo, "anteparo", caixaDaParede(l, r, ESPESSURA_ANTEPARO, true), lig.id);
    }
  }

  for (const a of APOIOS) {
    const s = salaPorId(a.sala);
    if (a.forma === "hex") {
      const altura = a.topo - s.piso;
      convexos.push({ id: a.id, pontos: verticesHex(a.raio, altura, giroHex(a.id)), centro: [a.x, s.piso, a.z] });
      continue;
    }
    const c = caixaDoApoio(a);
    colisaoCaixa(col, (c.x[0] + c.x[1]) / 2, (c.base + c.topo) / 2, (c.z[0] + c.z[1]) / 2, c.x[1] - c.x[0], c.topo - c.base, c.z[1] - c.z[0]);
  }

  return {
    pecas,
    convexos,
    salaEm(x, z) {
      for (const s of SALAS) if (x >= s.x[0] && x < s.x[1] && z >= s.z[0] && z < s.z[1]) return s;
      return null;
    },
  };
}
