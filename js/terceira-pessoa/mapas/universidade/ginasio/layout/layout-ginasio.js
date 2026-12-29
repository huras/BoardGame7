import { medirEscada, subtrairFaixas } from "../../comum/kit/medidas.js";
import { rumoDe } from "../../comum/posicionamento.js";
import { CESTAS } from "./quadra.js";

/**
 * Planta do ginásio em coordenadas locais. A quadra corre ao longo de Z; as janelas altas ficam
 * a oeste (-X), o placar ao norte (-Z) e a arquibancada baixa a leste (+X).
 * Visual, colisão, minimapa e testes leem estes mesmos dados.
 */

export const SALAO = Object.freeze({ x: 20, z: 25, parede: 0.4, beiral: 13.6, cumeeira: 17.4, vaosZ: 8, vaosX: 5 });
export const PISO = Object.freeze({ x: 12, z: 18 });
export const GALERIA = 3.6;
export const PE_DIREITO_CORREDOR = 3.0;
export const ALTURA_GRADE = 1.1;

export const alturaTelhado = (x) => SALAO.cumeeira + (SALAO.beiral - SALAO.cumeeira) * (Math.abs(x) / SALAO.x);
export const VAO_Z = (SALAO.z * 2) / SALAO.vaosZ;
export const VAO_X = (SALAO.x * 2) / SALAO.vaosX;
/** Linhas da malha estrutural. */
export const EIXOS_Z = Array.from({ length: SALAO.vaosZ + 1 }, (_, i) => -SALAO.z + i * VAO_Z);
export const EIXOS_X = Array.from({ length: SALAO.vaosX + 1 }, (_, i) => -SALAO.x + i * VAO_X);
export const CENTROS_Z = EIXOS_Z.slice(1).map((z) => z - VAO_Z / 2);
export const CENTROS_X = EIXOS_X.slice(1).map((x) => x - VAO_X / 2);

/* ---------- referenciais ---------- */

/**
 * Referencial de um lado: `s` corre ao longo da borda do piso e `d` se afasta da quadra.
 * `giro` leva o +Z local do kit para a direção de `d` e o +X local para a de `s`.
 */
function lado(ox, oz, giro) {
  const c = Math.round(Math.cos(giro)), sn = Math.round(Math.sin(giro));
  const ponto = (s, d) => [ox + s * c + d * sn, oz - s * sn + d * c];
  const ret = (s0, s1, d0, d1) => {
    const a = ponto(s0, d0), b = ponto(s1, d1);
    return { x: [Math.min(a[0], b[0]), Math.max(a[0], b[0])], z: [Math.min(a[1], b[1]), Math.max(a[1], b[1])] };
  };
  return { origem: [ox, oz], giro, ponto, ret, eixoD: sn !== 0 ? "x" : "z", sinalD: sn !== 0 ? sn : c };
}
export const LADOS = {
  oeste: lado(-PISO.x, 0, -Math.PI / 2),
  leste: lado(PISO.x, 0, Math.PI / 2),
  norte: lado(0, -PISO.z, Math.PI),
  sul: lado(0, PISO.z, 0),
};

/* ---------- primitivas de circulação ---------- */

/** Lajes maciças de `base` até `y`. */
export const LAJES = [];
/** Rampas: a altura vai de h0 (menor coordenada do eixo) a h1 (maior). */
export const RAMPAS = [];
/** Caixas que bloqueiam a passagem. */
export const BARREIRAS = [];
/** Guarda-corpos: segmentos sobre o piso. */
export const GRADES = [];
export const ESCADAS = [];
export const BANCOS = [];

const laje = (r, y, extra = {}) => LAJES.push({ ...r, y, base: 0, ...extra }) && LAJES[LAJES.length - 1];
const barreira = (r, y0, y1, tipo = "solido") => BARREIRAS.push({ ...r, y0, y1, tipo });
const grade = (a, b, extra = {}) => GRADES.push({ a, b, altura: ALTURA_GRADE, ...extra });
const em3 = (L, s, y, d) => {
  const [x, z] = L.ponto(s, d);
  return [x, y, z];
};
function rampa(L, s0, s1, d0, d1, y0, y1, base = 0) {
  const [h0, h1] = L.sinalD > 0 ? [y0, y1] : [y1, y0];
  RAMPAS.push({ ...L.ret(s0, s1, d0, d1), eixo: L.eixoD, h0, h1, base });
}

/** Lance que sobe no sentido +d, de d0 a d0+avanco. */
function lance(id, L, s0, s1, d0, y0, desnivel, avanco, extra = {}) {
  const m = medirEscada(desnivel, avanco, extra.espelho);
  const e = { id, lado: L, s: [s0, s1], d: d0, y: y0, largura: s1 - s0, ...m, pe: em3(L, (s0 + s1) / 2, y0, d0), topo: em3(L, (s0 + s1) / 2, y0 + desnivel, d0 + avanco), ...extra };
  ESCADAS.push(e);
  rampa(L, s0, s1, d0 - m.piso / 2, d0 + avanco - m.piso / 2, y0, y0 + desnivel, extra.base ?? 0);
  laje(L.ret(s0, s1, d0 + avanco - m.piso / 2, d0 + avanco), y0 + desnivel, { oculta: true, base: extra.base ?? 0 });
  return e;
}

/* ---------- corredores sob as arquibancadas ---------- */

const LARG_CORREDOR = 2.6;
/** Corredores térreos que atravessam sob as arquibancadas até a fachada. */
export const CORREDORES = [
  { id: "oeste-norte", nome: "Entrada oeste norte", lado: "oeste", s: -10.5 },
  { id: "oeste-sul", nome: "Entrada oeste sul", lado: "oeste", s: 10.5 },
  { id: "norte", nome: "Entrada norte", lado: "norte", s: 8 },
  { id: "sul", nome: "Entrada sul", lado: "sul", s: 8 },
].map((c) => {
  const L = LADOS[c.lado];
  const fundo = L.eixoD === "x" ? SALAO.x - PISO.x : SALAO.z - PISO.z;
  const faixa = [c.s - LARG_CORREDOR / 2, c.s + LARG_CORREDOR / 2];
  return { ...c, faixa, fundo, ...L.ret(faixa[0], faixa[1], 0, fundo) };
});

/** Laje de arquibancada que respeita os corredores por baixo. */
function lajeSob(idLado, s0, s1, d0, d1, y, extra) {
  const L = LADOS[idLado];
  const cortes = CORREDORES.filter((c) => c.lado === idLado).map((c) => c.faixa);
  for (const [a, b] of subtrairFaixas([s0, s1], cortes)) laje(L.ret(a, b, d0, d1), y, extra);
  for (const [a, b] of cortes) {
    const p = Math.max(a, s0), q = Math.min(b, s1);
    if (q - p > 1e-6) laje(L.ret(p, q, d0, d1), y, { ...extra, base: PE_DIREITO_CORREDOR });
  }
}

/* ---------- arquibancadas ---------- */

const LARG_CORREDOR_ARQ = 1.4;
const MODULO_BANCO = 1.5;

function arquibancada({ id, nome, lado: idLado, s, y, passarela, fileiras, piso, espelho, fundo, corredores, acessos = [] }) {
  const L = LADOS[idLado];
  const d0 = passarela;
  const dFim = d0 + (fileiras - 1) * piso;
  const topo = y + fileiras * espelho;
  const faixas = corredores.map((c) => [c - LARG_CORREDOR_ARQ / 2, c + LARG_CORREDOR_ARQ / 2]);
  const setores = subtrairFaixas(s, faixas);
  const arq = { id, nome, lado: idLado, ref: L, s, y, d0, dFim, topo, fileiras, piso, espelho, fundo, corredores: faixas, setores, ...L.ret(s[0], s[1], 0, fundo) };

  lajeSob(idLado, s[0], s[1], 0, d0, y, { area: id });
  for (const [a, b] of setores) {
    lajeSob(idLado, a, b, dFim, fundo, topo, { area: id });
    for (let i = 0; i < fileiras; i += 1) {
      const yi = y + (i + 1) * espelho;
      const di = d0 + i * piso;
      /* Bancos em módulos iguais, centrados no setor; o último nível é a passarela de trás. */
      if (i === fileiras - 1) break;
      lajeSob(idLado, a, b, di, di + piso, yi, { area: id, degrau: true });
      const n = Math.floor((b - a - 0.3) / MODULO_BANCO);
      if (n < 1) continue;
      const ini = (a + b) / 2 - (n * MODULO_BANCO) / 2;
      const db = di + piso - 0.24;
      for (let k = 0; k < n; k += 1) BANCOS.push({ arq: id, posicao: em3(L, ini + (k + 0.5) * MODULO_BANCO, yi, db), giro: L.giro, comprimento: MODULO_BANCO });
      barreira(L.ret(ini, ini + n * MODULO_BANCO, db - 0.18, db + 0.18), yi, yi + 0.45, "movel");
    }
  }
  /* Corredores em degraus: dois por fileira. */
  const m = { desnivel: fileiras * espelho, avanco: fileiras * piso, espelho: espelho / 2 };
  for (const [a, b] of faixas) {
    const med = medirEscada(m.desnivel, m.avanco, m.espelho);
    const fimRampa = d0 + m.avanco - med.piso / 2;
    ESCADAS.push({ id: `${id}:corredor${a}`, lado: L, s: [a, b], d: d0, y, largura: b - a, ...med, pe: em3(L, (a + b) / 2, y, d0), topo: em3(L, (a + b) / 2, topo, d0 + m.avanco), corredor: true, base: 0 });
    rampa(L, a, b, d0 - med.piso / 2, fimRampa, y, topo);
    lajeSob(idLado, a, b, fimRampa, fundo, topo, { area: id });
  }
  /* Guarda-corpo frontal, recuado 10 cm da borda. */
  const sobra = L.eixoD === "z" ? 0.1 : 0;
  for (const [a, b] of subtrairFaixas([s[0] - sobra, s[1] + sobra], acessos)) grade(em3(L, a, y, 0.1), em3(L, b, y, 0.1));
  return arq;
}

const ACESSO_LESTE = [[-16.6, -15.0], [15.0, 16.6]];

export const ARQUIBANCADAS = [
  arquibancada({ id: "oeste", nome: "Arquibancada oeste", lado: "oeste", s: [-13.4, 13.4], y: GALERIA, passarela: 1.8, fileiras: 5, piso: 0.9, espelho: 0.42, fundo: 8, corredores: [-12.7, -6.4, 0, 6.4, 12.7] }),
  arquibancada({ id: "norte", nome: "Arquibancada norte", lado: "norte", s: [-PISO.x, PISO.x], y: GALERIA, passarela: 1.8, fileiras: 4, piso: 0.9, espelho: 0.42, fundo: 7, corredores: [-11.3, -4, 4, 11.3] }),
  arquibancada({ id: "sul", nome: "Arquibancada sul", lado: "sul", s: [-PISO.x, PISO.x], y: GALERIA, passarela: 1.8, fileiras: 4, piso: 0.9, espelho: 0.42, fundo: 7, corredores: [-11.3, -4, 4, 11.3] }),
  arquibancada({ id: "leste", nome: "Arquibancada leste", lado: "leste", s: [-PISO.z, PISO.z], y: 0.72, passarela: 1.6, fileiras: 6, piso: 0.9, espelho: 0.48, fundo: 8, corredores: [-17.3, -9, 0, 9, 17.3], acessos: ACESSO_LESTE }),
];

/* ---------- patamares dos cantos ---------- */

export const PATAMARES = [];
for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
  const r = { x: sx < 0 ? [-SALAO.x, -PISO.x] : [PISO.x, SALAO.x], z: sz < 0 ? [-SALAO.z, -PISO.z] : [PISO.z, SALAO.z] };
  PATAMARES.push({ id: `patamar-${sz < 0 ? "n" : "s"}${sx < 0 ? "o" : "l"}`, sx, sz, y: GALERIA, ...r });
  laje(r, GALERIA, { area: "patamar" });
}

/* Bordas laterais das fileiras voltadas para os patamares mais baixos. */
for (const arq of ARQUIBANCADAS) {
  if (arq.id === "leste") {
    /* Aqui o patamar do canto é que fica acima das fileiras. */
    for (const sz of [-1, 1]) grade([PISO.x, GALERIA, sz * (PISO.z + 0.1)], [PISO.x + arq.dFim + arq.piso * 0.6, GALERIA, sz * (PISO.z + 0.1)]);
    continue;
  }
  for (const s of arq.s) {
    const dentro = s - Math.sign(s) * 0.08;
    grade(em3(arq.ref, dentro, arq.y + arq.espelho, arq.d0), em3(arq.ref, dentro, arq.topo, arq.dFim));
    grade(em3(arq.ref, dentro, arq.topo, arq.dFim), em3(arq.ref, dentro, arq.topo, arq.fundo));
  }
}

/* ---------- escadas de acesso ---------- */

/* Leste: lances curtos sobre o piso. */
ACESSO_LESTE.forEach(([a, b], i) => {
  const L = LADOS.leste;
  lance(`leste-${i}`, L, a, b, -1.2, 0, 0.72, 1.2);
});

/**
 * Oeste: núcleos de escada embutidos nas pontas da arquibancada. O lance sobe para fora até um
 * patamar junto à fachada, de onde uma passagem volta à galeria e segue para o canto.
 */
export const NUCLEOS = [];
for (const sz of [-1, 1]) {
  const L = LADOS.oeste;
  /* No referencial oeste, s = z. */
  const S = (a, b) => (sz > 0 ? [a, b] : [-b, -a]);
  const passagem = S(13.4, 15.6);
  const meio = S(15.6, 15.8);
  const voo = S(15.8, 17.8);
  const borda = S(17.8, 18.0);
  const dPe = 0.4, avanco = 5.4, dTopo = dPe + avanco;
  const e = lance(`oeste-${sz < 0 ? "norte" : "sul"}`, L, voo[0], voo[1], dPe, 0, GALERIA, avanco, { espelho: 0.18 });
  laje(L.ret(passagem[0], passagem[1], 0, dTopo), GALERIA, { area: "oeste" });
  laje(L.ret(...S(13.4, 18), dTopo, 8), GALERIA, { area: "oeste" });
  /* Muretas dos dois lados do lance, até a altura da galeria. */
  for (const f of [meio, borda]) laje(L.ret(f[0], f[1], 0, dTopo), GALERIA, { area: "oeste", mureta: true });
  const sm = (meio[0] + meio[1]) / 2, sb = (borda[0] + borda[1]) / 2;
  grade(em3(L, sz * 13.4, GALERIA, 0.1), em3(L, sm, GALERIA, 0.1));
  grade(em3(L, sm, GALERIA, 0.1), em3(L, sm, GALERIA, dTopo));
  grade(em3(L, sb, GALERIA, dTopo), em3(L, sb, GALERIA, 0.1));
  grade(em3(L, sb, GALERIA, 0.1), em3(L, sz * (PISO.z + 0.1), GALERIA, 0.1));
  NUCLEOS.push({ sz, escada: e, voo: L.ret(voo[0], voo[1], 0, dTopo) });
}

/* ---------- entradas ---------- */

const LARG_PORTA = 2.2, ALT_PORTA = 2.5;
/** `posicao` na face interna da fachada; `giro` com +Z para dentro. */
export const ENTRADAS = CORREDORES.map((c) => {
  const L = LADOS[c.lado];
  const [x, z] = L.ponto(c.s, c.fundo);
  const [fx, fz] = L.ponto(c.s, c.fundo + SALAO.parede);
  return { id: c.id, nome: c.nome, fachada: c.lado, interna: [x, 0, z], posicao: [fx, 0, fz], giro: L.giro + Math.PI, rumo: L.giro, largura: LARG_PORTA, altura: ALT_PORTA, nivel: "terreo" };
});
/* Entradas superiores nos patamares leste, pela fachada de cada cabeceira. */
for (const sz of [-1, 1]) {
  const x = 16;
  ENTRADAS.push({ id: sz < 0 ? "superior-norte" : "superior-sul", nome: sz < 0 ? "Acesso superior norte" : "Acesso superior sul", fachada: sz < 0 ? "norte" : "sul", interna: [x, GALERIA, sz * SALAO.z], posicao: [x, GALERIA, sz * (SALAO.z + SALAO.parede)], giro: sz < 0 ? 0 : Math.PI, rumo: sz < 0 ? Math.PI : 0, largura: LARG_PORTA, altura: ALT_PORTA, nivel: "superior" });
}

/* ---------- janelas ---------- */

/** Janelas por fachada; `c` é a coordenada ao longo da parede (z nas laterais, x nas cabeceiras). */
export const JANELAS = [];
for (const c of CENTROS_Z) {
  JANELAS.push({ fachada: "oeste", tipo: "alta", c: [c - 2.6, c + 2.6], y: [6.9, 12.7], colunas: 4, linhas: 4 });
  JANELAS.push({ fachada: "leste", tipo: "clerestorio", c: [c - 2.4, c + 2.4], y: [9.6, 12.4], colunas: 4, linhas: 2 });
}
for (const f of ["norte", "sul"]) {
  for (const c of CENTROS_X.slice(1, 4)) JANELAS.push({ fachada: f, tipo: "fita", c: [c - 3.3, c + 3.3], y: [7.0, 9.0], colunas: 6, linhas: 2 });
}
export const PLACAR = { posicao: [0, 11.6, -SALAO.z], largura: 5.2, altura: 2.6 };

/* ---------- cobertura ---------- */

export const CLARABOIAS = CENTROS_Z.map((z) => ({ x: [-11.5, -8.5], z: [z - 2.1, z + 2.1] }));
export const LUMINARIAS = [];
for (const z of CENTROS_Z) for (const x of [-4, 4, 12]) LUMINARIAS.push([x, 11.4, z]);
for (const z of CENTROS_Z) LUMINARIAS.push([-15.5, 11.4, z]);

/** Direção para o sol no espaço do prédio: entra pelas janelas oeste. */
export const DIRECAO_SOL = (() => {
  const v = [-0.84, 0.47, 0.27];
  const l = Math.hypot(...v);
  return v.map((k) => k / l);
})();

/* ---------- proteções e mobiliário ---------- */

/** Acolchoados na parede atrás de cada cesta. */
export const PROTECOES = CESTAS.map((c) => {
  if (c.tipo === "teto") {
    const z = c.lado * PISO.z;
    return { cesta: c.id, x: [-3.6, 3.6], z: c.lado < 0 ? [z, z + 0.1] : [z - 0.1, z], y: [0.15, 2.35], giro: c.lado < 0 ? 0 : Math.PI, centro: [0, z] };
  }
  const z = c.aro[2];
  return { cesta: c.id, x: [-PISO.x, -PISO.x + 0.1], z: [z - 1.8, z + 1.8], y: [0.15, 2.35], giro: Math.PI / 2, centro: [-PISO.x, z] };
});

/** Mobiliário junto à lateral leste, fora da faixa de escape. `giro` aponta a frente para a quadra. */
const OESTE_RUMO = -Math.PI / 2;
export const MOVEIS = [
  { id: "mesa", tipo: "mesa", x: 10.6, z: 0, giro: OESTE_RUMO, largura: 3.6, fundo: 0.7, altura: 0.8 },
  { id: "banco-a", tipo: "banco", x: 11.2, z: -6.5, giro: OESTE_RUMO, largura: 6, fundo: 0.55, altura: 0.9 },
  { id: "banco-b", tipo: "banco", x: 11.2, z: 6.5, giro: OESTE_RUMO, largura: 6, fundo: 0.55, altura: 0.9 },
  { id: "carrinho", tipo: "carrinho", x: 11.2, z: 12.2, giro: OESTE_RUMO, largura: 1.3, fundo: 0.65, altura: 1.0 },
].map((m) => ({ ...m, area: { x: [m.x - m.fundo / 2, m.x + m.fundo / 2], z: [m.z - m.largura / 2, m.z + m.largura / 2] } }));
for (const m of MOVEIS) barreira(m.area, 0, m.altura, "movel");
/* Cadeiras atrás da mesa. */
barreira({ x: [11.2, 11.7], z: [-1.4, 1.4] }, 0, 0.9, "movel");

/* ---------- consultas ---------- */

const dentro = (r, x, z) => x >= r.x[0] && x <= r.x[1] && z >= r.z[0] && z <= r.z[1];
export const alturaRampa = (r, x, z) => {
  const f = r[r.eixo];
  const t = Math.min(1, Math.max(0, ((r.eixo === "x" ? x : z) - f[0]) / (f[1] - f[0])));
  return r.h0 + (r.h1 - r.h0) * t;
};

/** Alturas de piso disponíveis na coluna (x, z), da mais baixa à mais alta. */
export function pisosEm(x, z) {
  if (Math.abs(x) > SALAO.x || Math.abs(z) > SALAO.z) return [];
  const alturas = [];
  let chao = true;
  for (const l of LAJES) {
    if (!dentro(l, x, z)) continue;
    alturas.push(l.y);
    if (l.base < 1.8) chao = false;
  }
  for (const r of RAMPAS) {
    if (!dentro(r, x, z)) continue;
    alturas.push(alturaRampa(r, x, z));
    if (r.base < 1.8) chao = false;
  }
  if (chao) alturas.push(0);
  alturas.sort((a, b) => a - b);
  /* Descarta superfícies enterradas em outra laje. */
  return alturas.filter((y, i) => {
    if (i > 0 && y - alturas[i - 1] < 1e-6) return false;
    for (const l of LAJES) if (dentro(l, x, z) && l.y > y + 1e-6 && l.base < y + 1.8) return false;
    for (const r of RAMPAS) if (dentro(r, x, z) && r.base < y + 1.8 && alturaRampa(r, x, z) > y + 1e-6) return false;
    return true;
  });
}

export function superficieEm(p) {
  if (Math.abs(p.x) > SALAO.x || Math.abs(p.z) > SALAO.z) return null;
  return p.y < 0.08 && Math.abs(p.x) < PISO.x && Math.abs(p.z) < PISO.z ? "madeira" : "concreto";
}

/* ---------- áreas e rotas ---------- */

const [A_OESTE, A_NORTE, A_SUL, A_LESTE] = ARQUIBANCADAS;
export const AREAS = [
  { id: "quadra", nome: "Quadra", x: [-PISO.x, PISO.x], z: [-PISO.z, PISO.z] },
  { id: "oeste", nome: A_OESTE.nome, x: [-SALAO.x, -PISO.x], z: [-PISO.z, PISO.z] },
  { id: "leste", nome: A_LESTE.nome, x: [PISO.x, SALAO.x], z: [-PISO.z, PISO.z] },
  { id: "norte", nome: A_NORTE.nome, x: [-SALAO.x, SALAO.x], z: [-SALAO.z, -PISO.z] },
  { id: "sul", nome: A_SUL.nome, x: [-SALAO.x, SALAO.x], z: [PISO.z, SALAO.z] },
];
export const areaEm = (x, z) => AREAS.find((a) => dentro(a, x, z)) ?? null;

/** Pontos de interesse: um em cada área caminhável. */
export const PONTOS = {
  quadra: { posicao: [0, 0, 0], rumo: Math.PI },
  ...Object.fromEntries(ARQUIBANCADAS.flatMap((a) => [
    [`${a.id}-frente`, { posicao: em3(a.ref, a.s[0] + 3, a.y, a.d0 / 2), rumo: a.ref.giro + Math.PI }],
    [`${a.id}-fundo`, { posicao: em3(a.ref, 2, a.topo, (a.dFim + a.fundo) / 2 + 0.3), rumo: a.ref.giro + Math.PI }],
  ])),
  ...Object.fromEntries(PATAMARES.map((p) => [p.id, { posicao: [p.sx * 16, GALERIA, p.sz * 21.5], rumo: rumoDe(-p.sx, -p.sz) }])),
  ...Object.fromEntries(CORREDORES.map((c) => [`corredor-${c.id}`, { posicao: em3(LADOS[c.lado], c.s, 0, c.fundo - 1.5), rumo: LADOS[c.lado].giro }])),
};

/** Começo na arquibancada leste, olhando o salão como na referência. */
export const PONTO_INICIAL = (() => {
  const [x, , z] = em3(A_LESTE.ref, -9, 0, 4.3);
  return [x, pisosEm(x, z).at(-1), z];
})();
export const RUMO_INICIAL = rumoDe(-0.66, -0.75);

/** Percurso completo: quadra, escada oeste, galerias e descida pela arquibancada leste. */
export const ROTA = (() => {
  const O = LADOS.oeste, N = LADOS.norte, E = LADOS.leste;
  const frenteO = 0.9, fundoO = A_OESTE.fundo - 0.8, fundoN = A_NORTE.fundo - 0.7, fundoE = A_LESTE.fundo - 0.7;
  return [
    [0, 0, 0],
    [-9, 0, -16.8],
    em3(O, -16.8, 0, 0),
    em3(O, -16.8, GALERIA, 6.9),
    em3(O, -14.5, GALERIA, 6.9),
    em3(O, -14.5, GALERIA, frenteO),
    em3(O, -6.4, GALERIA, frenteO),
    em3(O, -6.4, A_OESTE.topo, fundoO),
    em3(O, -12.7, A_OESTE.topo, fundoO),
    em3(O, -12.7, GALERIA, frenteO),
    em3(O, -14.5, GALERIA, frenteO),
    em3(O, -14.5, GALERIA, 6.9),
    [-18.9, GALERIA, -18.9],
    [-6, GALERIA, -18.9],
    em3(N, 4, GALERIA, 0.9),
    em3(N, 4, A_NORTE.topo, fundoN),
    em3(N, -11.3, A_NORTE.topo, fundoN),
    em3(N, -11.3, GALERIA, 0.9),
    [19.4, GALERIA, -18.9],
    em3(E, 17.3, GALERIA, fundoE),
    em3(E, 9, GALERIA, fundoE),
    em3(E, 9, A_LESTE.y, 0.8),
    em3(E, 15.8, A_LESTE.y, 0.8),
    em3(E, 15.8, 0, -2.2),
    [0, 0, -10],
  ];
})();
