/**
 * Planta da Fuga para o Palácio (dados puros, sem Three.js).
 *
 * Eixos: +X leste, −Z norte; 1 unidade = 1 m. A rota corre para o norte, dos telhados da cidade
 * baixa até a antessala do trono, subindo de 8 m a 32 m. A rua fica em y = 0.
 *
 *   telhados → escadaria → andaimes → antessala
 *
 * Cada apoio é um retângulo com o topo onde se pisa. A ROTA lista a ordem e a mecânica de cada
 * passagem; os vãos pedem disparada com o pulo segurado (ver layout-fuga.test.mjs).
 */

import { vaoLongo } from "./alcance.js";

export const NORTE = Math.PI;
export const SUL = 0;
export const LESTE = Math.PI / 2;
export const OESTE = -Math.PI / 2;

/**
 * @typedef {{ id: string, secao: string, tipo: string, x: [number, number], z: [number, number],
 *   topo: number, base?: number, tom?: number }} Apoio
 *   tipo: casa, ponte, toldo, terraco, andaime, viga, laje, saliencia, piso
 *   base: altura de onde o volume sobe (padrão 0 para casas e terraços)
 */

/** @type {Apoio[]} */
export const APOIOS = [];
/** @type {{ de: string, para: string, mecanica: "andar" | "pulo" | "borda" | "escada" | "elevador" }[]} */
export const ROTA = [];

let cursor = 8;
let anterior = null;
let topoAnterior = 0;

/**
 * Acrescenta um apoio ao norte do anterior, separado por `vao`.
 * @param {string} id
 * @param {string} secao
 * @param {string} tipo
 * @param {{ x?: number, largura: number, comprimento: number, topo: number, vao?: number,
 *   salto?: boolean, mecanica?: string, base?: number, tom?: number }} o
 *   salto: o vão é o de um pulo longo a partir do apoio anterior
 */
function seguir(id, secao, tipo, { x = 0, largura, comprimento, topo, vao = 0, salto = false, mecanica, base, tom = 0 }) {
  if (salto) vao = vaoLongo(topo - topoAnterior);
  const z1 = cursor - vao;
  const z0 = z1 - comprimento;
  const apoio = { id, secao, tipo, x: [x - largura / 2, x + largura / 2], z: [z0, z1], topo, tom };
  if (base !== undefined) apoio.base = base;
  APOIOS.push(apoio);
  if (anterior) ROTA.push({ de: anterior, para: id, mecanica: mecanica ?? (vao > 0 ? "pulo" : "andar") });
  cursor = z0;
  anterior = id;
  topoAnterior = topo;
  return apoio;
}

const casa = (id, o) => seguir(id, "telhados", "casa", o);

/* ---------- telhados ---------- */
casa("t1", { largura: 9, comprimento: 12, topo: 8 });
casa("t2", { x: 1, largura: 8, comprimento: 9, topo: 8.4, salto: true, tom: 1 });
casa("t3", { x: 2.5, largura: 8, comprimento: 10, topo: 8.4, salto: true, tom: 2 });
seguir("p1", "telhados", "ponte", { x: 3, largura: 1.6, comprimento: 5, topo: 8.4 });
casa("t4", { x: 3, largura: 9, comprimento: 10, topo: 8.4, tom: 3 });
casa("t5", { x: 1.5, largura: 8, comprimento: 9, topo: 10.8, mecanica: "borda", tom: 1 });
casa("t6", { x: 0, largura: 8, comprimento: 8, topo: 10.2, salto: true, tom: 0 });
seguir("l1", "telhados", "toldo", { x: -1, largura: 4, comprimento: 4.5, topo: 9.8, salto: true });
casa("t7", { x: -2, largura: 9, comprimento: 10, topo: 10.4, salto: true, tom: 2 });
casa("t8", { x: -3, largura: 8, comprimento: 8, topo: 11.2, salto: true, tom: 3 });
seguir("p2", "telhados", "ponte", { x: -3, largura: 1.6, comprimento: 5, topo: 11.2 });
casa("t9", { x: -2, largura: 9, comprimento: 9, topo: 11.2, tom: 0 });
casa("t10", { x: -1, largura: 8, comprimento: 9, topo: 13.6, mecanica: "borda", tom: 2 });
casa("t11", { x: 0, largura: 9, comprimento: 10, topo: 13, salto: true, tom: 1 });

/* ---------- escadaria ---------- */
seguir("e0", "escadaria", "terraco", { largura: 12, comprimento: 6, topo: 13, salto: true });

/** Lances de escada: sobem de `y0` em z1 para `y1` em z0. */
export const ESCADAS = [];
function lance(id, { x = 0, largura, comprimento, y0, y1 }) {
  const z1 = cursor;
  const z0 = z1 - comprimento;
  ESCADAS.push({ id, secao: "escadaria", x: [x - largura / 2, x + largura / 2], z: [z0, z1], y0, y1 });
  ROTA.push({ de: anterior, para: id, mecanica: "escada" });
  cursor = z0;
  anterior = id;
  topoAnterior = y1;
}
lance("esc1", { largura: 8, comprimento: 8, y0: 13, y1: 16.5 });
seguir("e1", "escadaria", "terraco", { largura: 10, comprimento: 4, topo: 16.5, mecanica: "escada" });
lance("esc2", { largura: 8, comprimento: 8, y0: 16.5, y1: 20 });
seguir("e2", "escadaria", "terraco", { largura: 12, comprimento: 6, topo: 20, mecanica: "escada" });

/* ---------- andaimes ---------- */
const andaime = (id, o) => seguir(id, "andaimes", "andaime", o);
andaime("a1", { x: 1, largura: 4, comprimento: 6, topo: 20.4, salto: true });
seguir("v1", "andaimes", "viga", { x: 1, largura: 1.2, comprimento: 5, topo: 20.4 });
andaime("a2", { x: 1, largura: 4, comprimento: 5, topo: 20.4 });

/** Plataformas móveis e que desabam. */
export const PLATAFORMAS = [];
function desaba(id, { x = 0, largura, comprimento, topo }) {
  const z1 = cursor - vaoLongo(topo - topoAnterior);
  const z0 = z1 - comprimento;
  PLATAFORMAS.push({ id, secao: "andaimes", tipo: "desaba", x, z: (z0 + z1) / 2, topo, medidas: [largura, 0.3, comprimento] });
  ROTA.push({ de: anterior, para: id, mecanica: "pulo" });
  cursor = z0;
  anterior = id;
  topoAnterior = topo;
}
desaba("d1", { x: 1.5, largura: 3.4, comprimento: 4, topo: 20.8 });
desaba("d2", { x: 2, largura: 3.4, comprimento: 4, topo: 21.2 });
andaime("a3", { x: 2, largura: 4.4, comprimento: 6, topo: 21.6, salto: true });

{
  const z1 = cursor - 0.3;
  const comprimento = 3.4;
  const z = z1 - comprimento / 2;
  PLATAFORMAS.push({
    id: "guincho",
    secao: "andaimes",
    tipo: "elevador",
    de: [2, 21.6, z],
    ate: [2, 26, z],
    periodo: 9,
    pausa: 2,
    medidas: [3.4, 0.35, comprimento],
  });
  ROTA.push({ de: anterior, para: "guincho", mecanica: "elevador" });
  cursor = z1 - comprimento;
  anterior = "guincho";
  topoAnterior = 26;
}
andaime("a4", { x: 2, largura: 4.4, comprimento: 6, topo: 26, vao: 0.3, mecanica: "elevador" });
andaime("a5", { x: 1, largura: 4, comprimento: 5, topo: 26.8, salto: true });
seguir("v2", "andaimes", "viga", { x: 0.5, largura: 1.2, comprimento: 5, topo: 26.8 });
seguir("s1", "andaimes", "saliencia", { x: 0, largura: 4, comprimento: 6, topo: 26.8 });
desaba("d3", { x: -0.5, largura: 3.4, comprimento: 4, topo: 27.4 });
seguir("s2", "andaimes", "saliencia", { x: -0.5, largura: 4, comprimento: 6, topo: 28, salto: true });
seguir("s3", "andaimes", "saliencia", { x: 0, largura: 4, comprimento: 6, topo: 30.4, mecanica: "borda" });
seguir("s4", "andaimes", "saliencia", { x: 0.5, largura: 4, comprimento: 5, topo: 31.2, salto: true });
seguir("s5", "andaimes", "saliencia", { x: 0, largura: 6, comprimento: 6, topo: 32, salto: true });

/* ---------- antessala ---------- */
export const ANTESSALA = Object.freeze({
  centro: [0, cursor - 16],
  raio: 16,
  piso: 32,
  altura: 11,
  /** Largura da entrada ao sul e das portas do trono ao norte. */
  entrada: 5,
  porta: 5.4,
});
{
  const [cx, cz] = ANTESSALA.centro;
  const r = ANTESSALA.raio;
  APOIOS.push({ id: "sala", secao: "antessala", tipo: "piso", x: [cx - r, cx + r], z: [cz - r, cz + r], topo: ANTESSALA.piso, tom: 0 });
  ROTA.push({ de: anterior, para: "sala", mecanica: "andar" });
}

const porId = new Map(APOIOS.map((a) => [a.id, a]));
export const apoioPorId = (id) => porId.get(id);

/** Retângulo e altura de qualquer elemento da rota (apoio, escada ou plataforma). */
export function formaDe(id) {
  const a = porId.get(id);
  if (a) return { x: a.x, z: a.z, topo: a.topo, topoNorte: a.topo, secao: a.secao };
  const e = ESCADAS.find((q) => q.id === id);
  if (e) return { x: e.x, z: e.z, topo: e.y0, topoNorte: e.y1, secao: e.secao };
  const p = PLATAFORMAS.find((q) => q.id === id);
  if (!p) throw new Error(`Elemento desconhecido: ${id}`);
  const [sx, , sz] = p.medidas;
  const [cx, cy, cz] = p.tipo === "desaba" ? [p.x, p.topo, p.z] : p.de;
  return {
    x: [cx - sx / 2, cx + sx / 2],
    z: [cz - sz / 2, cz + sz / 2],
    topo: cy,
    topoNorte: p.tipo === "desaba" ? cy : p.ate[1],
    secao: p.secao,
  };
}

const meio = (f) => (f[0] + f[1]) / 2;
export const centroDe = (id) => {
  const f = formaDe(id);
  return [meio(f.x), (f.topo + f.topoNorte) / 2, meio(f.z)];
};

/** Fachada do palácio que acompanha os andaimes pelo oeste. */
export const FACHADA = Object.freeze({
  x: -3,
  z: [ANTESSALA.centro[1] + ANTESSALA.raio, apoioPorId("e2").z[0]],
  topo: 38,
});

/** Seções em ordem, com a faixa em Z de cada uma. */
export const SECOES = [
  { id: "telhados", nome: "Telhados da cidade", x: [-14, 14], z: [apoioPorId("e0").z[1] + 1, 12], zona: "cidade" },
  { id: "escadaria", nome: "Escadaria em obras", x: [-14, 14], z: [apoioPorId("e2").z[0] - 0.9, apoioPorId("e0").z[1] + 1], zona: "obras" },
  { id: "andaimes", nome: "Andaimes do palácio", x: [-14, 14], z: [apoioPorId("s5").z[0], apoioPorId("e2").z[0] - 0.9], zona: "obras" },
  { id: "antessala", nome: "Antessala do trono", x: [-16, 16], z: [ANTESSALA.centro[1] - 16, apoioPorId("s5").z[0]], zona: "sala" },
];

export function secaoEm(x, z) {
  for (const s of SECOES) if (z >= s.z[0] && z <= s.z[1]) return s;
  return z > SECOES[0].z[1] ? SECOES[0] : SECOES[SECOES.length - 1];
}

export const PONTO_INICIAL = [0, 8, 5];
export const RUMO_INICIAL = NORTE;

/** Pontos de retorno, na ordem da rota. */
export const CHECKPOINTS = [
  { id: "inicio", apoio: "t1", posicao: PONTO_INICIAL },
  { id: "telhado-alto", apoio: "t5", posicao: centroDe("t5") },
  { id: "telhado-final", apoio: "t10", posicao: centroDe("t10") },
  { id: "escadaria", apoio: "e0", posicao: centroDe("e0") },
  { id: "andaimes", apoio: "e2", posicao: centroDe("e2") },
  { id: "guincho", apoio: "a3", posicao: centroDe("a3") },
  { id: "saliencias", apoio: "s1", posicao: centroDe("s1") },
  { id: "antessala", apoio: "s5", posicao: centroDe("s5") },
].map((c) => ({
  ...c,
  // Fora do centro exato da caixa: ali a cápsula às vezes afunda no colisor.
  posicao: c.id === "inicio" ? c.posicao : [c.posicao[0] + 0.2, c.posicao[1], c.posicao[2] + 0.3],
  rumo: NORTE,
}));

/** Onde a fuga termina: diante das portas do trono. */
export const CHEGADA = Object.freeze({
  posicao: [0, ANTESSALA.piso, ANTESSALA.centro[1] - ANTESSALA.raio + 3],
  raio: 3.2,
});

/**
 * Pontos da rota em ordem: para cada passagem, a decolagem na borda norte de `de` e o pouso na
 * borda sul de `para`.
 */
export const TRILHA = (() => {
  const pontos = [{ id: "inicio", tipo: "andar", posicao: PONTO_INICIAL, secao: "telhados" }];
  for (const passo of ROTA) {
    const a = formaDe(passo.de);
    const b = formaDe(passo.para);
    const x0 = Math.max(a.x[0], b.x[0]);
    const x1 = Math.min(a.x[1], b.x[1]);
    const x = (x0 + x1) / 2;
    if (passo.mecanica === "andar" || passo.mecanica === "escada") {
      pontos.push({ id: passo.para, tipo: passo.mecanica, posicao: [x, b.topo, b.z[1]], secao: b.secao });
      continue;
    }
    pontos.push({ id: `${passo.de}>${passo.para}:decolagem`, tipo: "decolagem", mecanica: passo.mecanica, posicao: [x, a.topoNorte, a.z[0] + 0.3], secao: a.secao });
    pontos.push({ id: `${passo.de}>${passo.para}:pouso`, tipo: "pouso", mecanica: passo.mecanica, posicao: [x, b.topo, b.z[1] - 0.5], secao: b.secao });
    if (passo.mecanica === "elevador" && b.topoNorte !== b.topo) {
      pontos.push({ id: `${passo.para}:topo`, tipo: "elevador", posicao: [x, b.topoNorte, meio(b.z)], secao: b.secao });
    }
  }
  pontos.push({ id: "chegada", tipo: "chegada", posicao: CHEGADA.posicao, secao: "antessala" });
  return pontos;
})();

const BORDAS = ROTA.filter((p) => p.mecanica === "borda").map((p) => {
  const f = formaDe(p.para);
  // As saliências saem da própria fachada.
  return { ...f, x0: f.secao === "andaimes" ? FACHADA.x : f.x[0] };
});

/**
 * Só as bordas previstas na rota podem ser agarradas; nos outros vãos o pulo precisa pousar em pé.
 * @param {{ x: number, y: number, z: number }} labio
 */
export function permiteBorda(labio) {
  return BORDAS.some((f) => Math.abs(labio.y - f.topo) < 0.2 && Math.abs(labio.z - f.z[1]) < 0.3 && labio.x >= f.x0 - 0.1 && labio.x <= f.x[1] + 0.1);
}

/** Âncoras para a futura perseguição dos guardas. */
export const PERSEGUICAO = Object.freeze({
  surgimentos: [
    { id: "g-inicio", posicao: [-2.5, 8, 7], rumo: NORTE, secao: "telhados" },
    { id: "g-inicio-2", posicao: [2.5, 8, 7], rumo: NORTE, secao: "telhados" },
    { id: "g-t7", posicao: centroDe("t7"), rumo: NORTE, secao: "telhados" },
    { id: "g-e0", posicao: [4, 13, centroDe("e0")[2]], rumo: NORTE, secao: "escadaria" },
    { id: "g-e2", posicao: [4, 20, centroDe("e2")[2]], rumo: NORTE, secao: "escadaria" },
  ],
  interceptacoes: [
    { id: "i-t4", posicao: centroDe("t4"), rumo: SUL, secao: "telhados" },
    { id: "i-t9", posicao: centroDe("t9"), rumo: SUL, secao: "telhados" },
    { id: "i-e1", posicao: centroDe("e1"), rumo: SUL, secao: "escadaria" },
    { id: "i-a4", posicao: centroDe("a4"), rumo: SUL, secao: "andaimes" },
    { id: "i-s5", posicao: centroDe("s5"), rumo: SUL, secao: "andaimes" },
  ],
});
