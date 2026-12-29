import { RAIO_BASE_BABEL, ANGULO_PORTAO_BABEL, VOLTA, hash, distanciaAngular, guindastesDaBase } from "../geometria-babel.js";
import { localParaMundo } from "../guindastes.js";

/**
 * Cidade das olarias em volta da base da torre: um anel de olarias que
 * fazem tijolo de verdade (barreiro, moldagem, secagem, forno e pilha de
 * queimados) e mandam a produção em carroças de bois, por avenidas, até os
 * pátios de carga ao pé da torre, onde os guindastes da base içam os fardos.
 *
 * Referencial de cada olaria: origem no centro, no chão; x tangente (já
 * espelhado conforme a olaria), z radial para fora da torre. Tudo é
 * determinístico e o estado de quem se mexe sai de (semente, t).
 */

export const OLARIAS = 12;
export const RAIO_OLARIA = RAIO_BASE_BABEL + 105;
/** Faixa do anel ocupado pela cidade (a savana tira dali grama, pedras e bichos). */
export const ZONA_CIDADE = { raioMin: RAIO_BASE_BABEL + 2, raioMax: RAIO_OLARIA + 64 };
/** Olarias vizinhas do portão abrem um pouco para a trilha da caravana passar livre. */
const AFASTAMENTO_TRILHA = 0.035;
const FOLGA_TRILHA = 12;
const INICIO_TRILHA = RAIO_BASE_BABEL + 0.6;

export const FORNO = { raio: 5.2, altura: 8.6 };
export const GALPAO = { largura: 14, profundidade: 9, altura: 3.4 };
export const BARREIRO = { largura: 16, profundidade: 12 };
export const SECAGEM = { x0: -4, x1: 38, z0: -16, fileiras: 12, passoFileira: 4.4, porFileira: 62, periodo: 150 };
export const TIJOLO_SECAGEM = { comprimento: 0.42, altura: 0.13, largura: 0.21 };
export const HACK = { comprimento: 7, altura: 1.2, largura: 0.84 };
/** Vagas de fardo na doca de cada olaria e em cada pátio. */
export const VAGAS_DOCA = 10;
export const VAGAS_PATIO = 8;

/** Carroça: ciclo carregar → ida → descarregar → volta, com meia-volta nas pontas. */
export const CARROCA = {
  faixa: 1.6,
  velocidade: 1.25,
  carregar: 14,
  descarregar: 14,
  manobra: 4,
  cargas: 4,
  /** Distância do eixo da carroça até a parelha de bois e até o carroceiro, ao longo do rumo. */
  bois: 4.1,
  carroceiro: 5.3,
};
export const CARROCAS_POR_OLARIA = 2;
export const CARRINHO = { velocidade: 0.95, frente: 1.05 };
export const CARGA_CARRINHO = { NADA: 0, UMIDO: 1, SECO: 2, QUEIMADO: 3 };

/** Gente fixa de cada olaria (veja `trabalhadoresDaOlaria`) e de cada pátio. */
export const PESSOAS_POR_OLARIA = 17;
export const PESSOAS_POR_PATIO = 10;
export const PESSOAS_CIDADE_MAX = OLARIAS * PESSOAS_POR_OLARIA + guindastesDaBase().length * PESSOAS_POR_PATIO;

function saturar(x) {
  return Math.min(1, Math.max(0, x));
}

function suave(x) {
  const t = saturar(x);
  return t * t * (3 - 2 * t);
}

/** Distância lateral até a linha da trilha da caravana (a mesma curva de `caravana.js`). */
export function distanciaDaTrilha(x, z) {
  const dx = Math.sin(ANGULO_PORTAO_BABEL);
  const dz = Math.cos(ANGULO_PORTAO_BABEL);
  const ao = x * dx + z * dz;
  if (ao < INICIO_TRILHA - 20) return Infinity;
  const alinhamento = saturar((ao - INICIO_TRILHA) / 30);
  const curva = Math.sin(ao * 0.04) * 6 * alinhamento * alinhamento;
  return Math.abs(-x * dz + z * dx - curva);
}

/** Ponto local (já espelhado) da olaria para o mundo; devolve em `saida`. */
export function localParaMundoOlaria(o, x, z, saida) {
  saida.x = o.cx + x * o.c + z * o.s;
  saida.z = o.cz - x * o.s + z * o.c;
  return saida;
}

const pontoAux = { x: 0, z: 0 };

function longeDaTrilha(o, x, z, raio) {
  localParaMundoOlaria(o, x, z, pontoAux);
  return distanciaDaTrilha(pontoAux.x, pontoAux.z) > raio + FOLGA_TRILHA;
}

function anguloOlaria(j) {
  const ideal = ((j + 0.5) / OLARIAS) * VOLTA;
  const d = distanciaAngular(ideal, ANGULO_PORTAO_BABEL);
  if (d > Math.PI / OLARIAS + 0.01) return ideal;
  const lado = Math.sin(ideal - ANGULO_PORTAO_BABEL) > 0 ? 1 : -1;
  return ideal + lado * AFASTAMENTO_TRILHA;
}

/** Giro com sinal (-π a π) de `de` até `para`. */
function giroAte(de, para) {
  let d = (para - de) % VOLTA;
  if (d > Math.PI) d -= VOLTA;
  if (d < -Math.PI) d += VOLTA;
  return d;
}

/** O arco de `angulo` girando `giro` passa pelo portão? */
function cruzaPortao(angulo, giro) {
  const ate = giroAte(angulo, ANGULO_PORTAO_BABEL);
  return giro > 0 ? ate > 0 && ate < giro : ate < 0 && ate > giro;
}

/** Pátio de carga (índice na lista) mais perto do ângulo pedido sem a avenida cruzar a trilha. */
function patioMaisPerto(patios, angulo) {
  let melhor = 0;
  let melhorD = Infinity;
  patios.forEach((p, i) => {
    const giro = giroAte(angulo, p.angulo);
    const d = Math.abs(giro) + (cruzaPortao(angulo, giro) ? VOLTA : 0);
    if (d < melhorD) {
      melhorD = d;
      melhor = i;
    }
  });
  return melhor;
}

function polar(angulo, raio) {
  return { x: Math.sin(angulo) * raio, z: Math.cos(angulo) * raio };
}

/** Raio da avenida em anel que liga as olarias aos pátios. */
export const RAIO_AVENIDA = RAIO_BASE_BABEL + 28;
const PASSO_AVENIDA = 0.1;

/** Polilinha com comprimentos acumulados. */
function criarRota(pontos) {
  const acumulado = [0];
  for (let i = 1; i < pontos.length; i++) {
    acumulado.push(acumulado[i - 1] + Math.hypot(pontos[i].x - pontos[i - 1].x, pontos[i].z - pontos[i - 1].z));
  }
  return { pontos, acumulado, comprimento: acumulado[acumulado.length - 1] };
}

function rumoSegmento(rota, i) {
  const a = rota.pontos[i];
  const b = rota.pontos[i + 1];
  return Math.atan2(b.x - a.x, b.z - a.z);
}

function misturarAngulo(a, b, f) {
  let d = (b - a) % VOLTA;
  if (d > Math.PI) d -= VOLTA;
  if (d < -Math.PI) d += VOLTA;
  return a + d * f;
}

const SUAVIZAR_CURVA = 3;

/** Ponto a `d` metros do começo da rota, com o rumo suavizado nas quinas. */
function amostrarRota(rota, d, saida) {
  const { pontos, acumulado } = rota;
  const dd = Math.min(rota.comprimento, Math.max(0, d));
  let i = 0;
  while (i < pontos.length - 2 && acumulado[i + 1] < dd) i++;
  const comp = acumulado[i + 1] - acumulado[i];
  const f = comp > 0 ? (dd - acumulado[i]) / comp : 0;
  saida.x = pontos[i].x + (pontos[i + 1].x - pontos[i].x) * f;
  saida.z = pontos[i].z + (pontos[i + 1].z - pontos[i].z) * f;
  let rumo = rumoSegmento(rota, i);
  if (i < pontos.length - 2 && acumulado[i + 1] - dd < SUAVIZAR_CURVA) {
    const g = 1 - (acumulado[i + 1] - dd) / SUAVIZAR_CURVA;
    rumo = misturarAngulo(rumo, rumoSegmento(rota, i + 1), g * 0.5);
  } else if (i > 0 && dd - acumulado[i] < SUAVIZAR_CURVA) {
    const g = 1 - (dd - acumulado[i]) / SUAVIZAR_CURVA;
    rumo = misturarAngulo(rumo, rumoSegmento(rota, i - 1), g * 0.5);
  }
  saida.rumo = rumo;
  return saida;
}

function criarPatios() {
  return guindastesDaBase().map((g, i) => {
    const raioPilhas = [159.2, 161.1];
    const vagas = [];
    for (const r of raioPilhas) {
      for (let k = 0; k < VAGAS_PATIO / raioPilhas.length; k++) {
        const u = (k - 1.5) * 2.0;
        vagas.push({ angulo: g.angulo + u / r, raio: r, giro: hash(i + 40, k + r) * 0.3 - 0.15 });
      }
    }
    const coleta = localParaMundo(g, g.lado * 1.9, -16, g.alcance + 1.1, { x: 0, y: 0, z: 0 });
    return { indice: i, guindaste: g, angulo: g.angulo, vagas, coleta, olarias: [], carrocas: [] };
  });
}

function criarOlaria(j, patios) {
  const angulo = anguloOlaria(j);
  const raio = RAIO_OLARIA;
  const m = j % 2 === 0 ? 1 : -1;
  const o = {
    indice: j,
    angulo,
    raio,
    espelho: m,
    c: Math.cos(angulo),
    s: Math.sin(angulo),
    cx: raio * Math.sin(angulo),
    cz: raio * Math.cos(angulo),
    semente: hash(j + 1200, 1),
  };
  const h = (k) => hash(j + 1200, k);
  const X = (x) => x * m;

  o.fornos = [-13, 13].map((x) => ({ x: X(x), z: -30, raio: FORNO.raio, altura: FORNO.altura }));
  o.galpao = { x: X(-24), z: 2, ...GALPAO };
  o.barreiro = { x: X(-24), z: 26, ...BARREIRO };
  o.montesBarro = [
    { x: X(-11), z: 22.5, raio: 2.2, altura: 1.6 },
    { x: X(-10.5), z: 29.5, raio: 1.8, altura: 1.3 },
  ];
  o.lenha = o.fornos.map((f) => ({ x: f.x + Math.sign(f.x) * 7.5, z: f.z - 2 }));
  o.secagem = {
    x0: Math.min(X(SECAGEM.x0), X(SECAGEM.x1)),
    x1: Math.max(X(SECAGEM.x0), X(SECAGEM.x1)),
    z0: SECAGEM.z0,
    z1: SECAGEM.z0 + (SECAGEM.fileiras - 1) * SECAGEM.passoFileira,
    fases: Array.from({ length: SECAGEM.fileiras }, (_, i) => hash(j + 1300, i)),
  };
  o.hacks = [{ x: X(43), z: 4 }].filter((p) => longeDaTrilha(o, p.x, p.z, HACK.comprimento));
  o.doca = { x: 0, z: -50 };
  o.vagasDoca = [];
  for (let k = 0; k < VAGAS_DOCA; k++) {
    o.vagasDoca.push({ x: -4 + (k % 5) * 2, z: -49.1 - Math.floor(k / 5) * 1.9, giro: (h(40 + k) - 0.5) * 0.25 });
  }

  o.casas = [];
  for (let k = 0; k < 4; k++) {
    const lx = X(-34 + k * 22.5 + (h(60 + k) - 0.5) * 4);
    const lz = 47 + (h(70 + k) - 0.5) * 2;
    const largura = 7 + h(80 + k) * 3;
    if (!longeDaTrilha(o, lx, lz, largura)) continue;
    localParaMundoOlaria(o, lx, lz, pontoAux);
    o.casas.push({
      indice: k,
      angulo: Math.atan2(pontoAux.x, pontoAux.z),
      raio: Math.hypot(pontoAux.x, pontoAux.z),
      largura,
      profundidade: 5.8 + h(90 + k) * 1.4,
      altura: 3.9 + h(100 + k) * 1.2,
      local: { x: lx, z: lz },
    });
  }

  o.moldadores = [-29.5, -26, -22.5, -19].map((x, k) => ({ x: X(x), z: 3.2, guinada: 0, semente: h(110 + k) }));
  o.forneiros = o.fornos.map((f, k) => ({ x: f.x, z: f.z - f.raio - 1.3, guinada: 0, semente: h(120 + k) }));
  o.pisadores = [0, 1, 2].map((k) => ({
    x: o.barreiro.x + (k - 1) * 4.6,
    z: o.barreiro.z + (k === 1 ? 2 : -1.5),
    raio: 1.6 + h(130 + k) * 1.2,
    velocidade: 0.45 + h(133 + k) * 0.2,
    fase: h(136 + k),
    semente: h(139 + k),
  }));
  o.enxada = { x: o.barreiro.x + X(BARREIRO.largura / 2 + 0.9), z: o.barreiro.z, guinada: m > 0 ? -Math.PI / 2 : Math.PI / 2, semente: h(142) };
  o.carregadorBarro = { a: { x: o.barreiro.x, z: o.barreiro.z - BARREIRO.profundidade / 2 - 1 }, b: { x: o.galpao.x, z: o.galpao.z + 4 }, semente: h(143) };
  o.carregadoresDoca = [-1, 1].map((lado, k) => ({
    a: { x: lado * 2.2, z: -48.2 },
    b: { x: lado * 1.2, z: -55.5 },
    semente: h(145 + k),
  }));

  const P = (x, z) => ({ x: X(x), z });
  const C = CARGA_CARRINHO;
  o.carrinhos = [
    {
      pontos: [P(-20, -4), P(2, 8), P(10, -40), P(3, -46.5), P(-6, -40), P(-20, -18)],
      pausas: [4, 4, 4, 4, 0, 0],
      cargas: [C.UMIDO, C.SECO, C.QUEIMADO, C.NADA, C.NADA, C.NADA],
      fase: h(150),
      semente: h(151),
    },
    {
      pontos: [P(-18, -3), P(8, 24), P(-10, -40), P(-3, -46.5), P(6, -40), P(-12, -14)],
      pausas: [4, 4, 4, 4, 0, 0],
      cargas: [C.UMIDO, C.SECO, C.QUEIMADO, C.NADA, C.NADA, C.NADA],
      fase: h(152),
      semente: h(153),
    },
  ].map((c) => {
    const rota = criarRota([...c.pontos, c.pontos[0]]);
    const tempo = rota.comprimento / CARRINHO.velocidade + c.pausas.reduce((a, b) => a + b, 0);
    return { ...c, rota, ciclo: tempo };
  });

  const patio = patios[patioMaisPerto(patios, angulo)];
  o.patio = patio.indice;
  const lado = giroAte(patio.angulo, angulo) >= 0 ? 1 : -1;
  const doca = localParaMundoOlaria(o, 0, -57, { x: 0, z: 0 });
  const raioDescarga = RAIO_BASE_BABEL + 20;
  const angDescarga = patio.angulo + (lado * 8) / raioDescarga;
  const descarga = polar(angDescarga, raioDescarga);
  const pontos = [doca];
  const giro = giroAte(angulo, angDescarga);
  const passos = Math.max(1, Math.ceil(Math.abs(giro) / PASSO_AVENIDA));
  for (let k = 0; k <= passos; k++) pontos.push(polar(angulo + (giro * k) / passos, RAIO_AVENIDA));
  pontos.push(descarga);
  o.rota = criarRota(pontos);
  o.descarga = descarga;
  o.carrocas = [];
  const ciclo = cicloCarroca(o.rota);
  for (let k = 0; k < CARROCAS_POR_OLARIA; k++) {
    const carroca = { olaria: o, indice: k, fase: (k / CARROCAS_POR_OLARIA + h(160) * 0.3) % 1, ciclo, semente: h(161 + k) };
    o.carrocas.push(carroca);
    patio.carrocas.push(carroca);
  }
  patio.olarias.push(o);
  return o;
}

function cicloCarroca(rota) {
  const viagem = rota.comprimento / CARROCA.velocidade;
  return CARROCA.carregar + viagem + CARROCA.descarregar + viagem;
}

let cache = null;

/** Olarias e pátios de carga (memorizados). */
export function layoutCidade() {
  if (cache) return cache;
  const patios = criarPatios();
  const olarias = Array.from({ length: OLARIAS }, (_, j) => criarOlaria(j, patios));
  cache = { olarias, patios };
  return cache;
}

export const FASE_CARROCA = { CARREGAR: 0, IDA: 1, DESCARREGAR: 2, VOLTA: 3 };

const amostra = { x: 0, z: 0, rumo: 0 };

/** Meia-volta em torno de `centro`, de uma faixa para a outra, começando no rumo `rumo`. */
function manobrar(centro, rumo, f, saida) {
  const phi = Math.PI * suave(f);
  const fx = Math.sin(rumo);
  const fz = Math.cos(rumo);
  const nx = Math.cos(rumo);
  const nz = -Math.sin(rumo);
  saida.x = centro.x + CARROCA.faixa * (nx * Math.cos(phi) + fx * Math.sin(phi));
  saida.z = centro.z + CARROCA.faixa * (nz * Math.cos(phi) + fz * Math.sin(phi));
  saida.guinada = rumo - phi;
}

/**
 * Estado da carroça no instante t: posição do eixo, guinada, distância
 * andada (rodas e passo dos bois), se está andando, quantas cargas leva e
 * a fase do ciclo.
 */
export function estadoCarroca(carroca, t, saida) {
  const { rota, descarga } = carroca.olaria;
  const ciclo = carroca.ciclo;
  const tt = t + carroca.fase * ciclo;
  const volta = Math.floor(tt / ciclo);
  const tc = tt - volta * ciclo;
  const viagem = rota.comprimento / CARROCA.velocidade;
  const manobra = Math.PI * CARROCA.faixa;
  const porCiclo = 2 * rota.comprimento + 2 * manobra;
  const inicioDoca = rota.pontos[0];
  let andado = 0;
  saida.movendo = 0;
  if (tc < CARROCA.carregar) {
    const rumoChegada = rumoSegmento(rota, 0) + Math.PI;
    const f = tc / CARROCA.manobra;
    manobrar(inicioDoca, rumoChegada, f, saida);
    andado = manobra * suave(f);
    saida.movendo = f < 1 ? 1 : 0;
    saida.fase = FASE_CARROCA.CARREGAR;
    saida.cargas = Math.min(CARROCA.cargas, Math.floor(saturar((tc - CARROCA.manobra) / (CARROCA.carregar - CARROCA.manobra - 1)) * CARROCA.cargas));
    saida.progresso = tc / CARROCA.carregar;
  } else if (tc < CARROCA.carregar + viagem) {
    const d = (tc - CARROCA.carregar) * CARROCA.velocidade;
    amostrarRota(rota, d, amostra);
    saida.x = amostra.x + Math.cos(amostra.rumo) * CARROCA.faixa;
    saida.z = amostra.z - Math.sin(amostra.rumo) * CARROCA.faixa;
    saida.guinada = amostra.rumo;
    andado = manobra + d;
    saida.movendo = 1;
    saida.fase = FASE_CARROCA.IDA;
    saida.cargas = CARROCA.cargas;
    saida.progresso = d / rota.comprimento;
  } else if (tc < CARROCA.carregar + viagem + CARROCA.descarregar) {
    const td = tc - CARROCA.carregar - viagem;
    const f = td / CARROCA.manobra;
    manobrar(descarga, rumoSegmento(rota, rota.pontos.length - 2), f, saida);
    andado = manobra + rota.comprimento + manobra * suave(f);
    saida.movendo = f < 1 ? 1 : 0;
    saida.fase = FASE_CARROCA.DESCARREGAR;
    saida.cargas = CARROCA.cargas - Math.min(CARROCA.cargas, Math.floor(saturar((td - CARROCA.manobra) / (CARROCA.descarregar - CARROCA.manobra - 1)) * CARROCA.cargas));
    saida.progresso = td / CARROCA.descarregar;
  } else {
    const d = (tc - CARROCA.carregar - viagem - CARROCA.descarregar) * CARROCA.velocidade;
    amostrarRota(rota, rota.comprimento - d, amostra);
    const rumo = amostra.rumo + Math.PI;
    saida.x = amostra.x + Math.cos(rumo) * CARROCA.faixa;
    saida.z = amostra.z - Math.sin(rumo) * CARROCA.faixa;
    saida.guinada = rumo;
    andado = 2 * manobra + rota.comprimento + d;
    saida.movendo = 1;
    saida.fase = FASE_CARROCA.VOLTA;
    saida.cargas = 0;
    saida.progresso = d / rota.comprimento;
  }
  saida.andado = volta * porCiclo + andado;
  saida.tempoNoCiclo = tc;
  return saida;
}

/** Fardos que a carroça deixou no pátio e que o guindaste ainda não levou (0 a 2). */
export function sobraNoPatio(carroca, t) {
  const viagem = carroca.olaria.rota.comprimento / CARROCA.velocidade;
  const fimDescarga = CARROCA.carregar + viagem + CARROCA.descarregar;
  const tt = t + carroca.fase * carroca.ciclo;
  const tc = tt - Math.floor(tt / carroca.ciclo) * carroca.ciclo;
  const desde = tc - fimDescarga;
  if (desde < -CARROCA.descarregar * 0.5) return 0;
  if (desde < 0) return 1;
  if (desde < 25) return 2;
  if (desde < 50) return 1;
  return 0;
}

/** Fardos na doca da olaria agora: os carrinhos repõem, as carroças levam. */
const estadoDoca = {};

export function fardosNaDoca(o, t) {
  let n = 7;
  for (const c of o.carrocas) {
    estadoCarroca(c, t, estadoDoca);
    if (estadoDoca.fase === FASE_CARROCA.CARREGAR) n -= estadoDoca.cargas / 2;
  }
  for (const c of o.carrinhos) {
    const tc = ((t / c.ciclo + c.fase) % 1) * c.ciclo;
    if (tc < c.ciclo * 0.6) n += 1;
  }
  return Math.max(2, Math.min(VAGAS_DOCA, Math.round(n)));
}

/** Fardos no chão do pátio agora: base mais o que as carroças deixaram. */
export function fardosNoPatio(patio, t) {
  let n = 2;
  for (const c of patio.carrocas) n += sobraNoPatio(c, t);
  return Math.min(VAGAS_PATIO, n);
}

/**
 * Estado do carrinho de mão: posição de quem empura (mundo), guinada,
 * distância andada, se anda e o que leva (`CARGA_CARRINHO`).
 */
export function estadoCarrinho(o, carrinho, t, saida) {
  const { rota, pausas, cargas, ciclo } = carrinho;
  let tc = ((t / ciclo + carrinho.fase) % 1) * ciclo;
  const volta = Math.floor(t / ciclo + carrinho.fase);
  let andado = 0;
  const n = pausas.length;
  saida.movendo = 0;
  for (let i = 0; i < n; i++) {
    if (tc < pausas[i]) {
      amostrarRota(rota, rota.acumulado[i] + 0.01, amostra);
      saida.carga = tc < pausas[i] / 2 ? cargas[(i + n - 1) % n] : cargas[i];
      andado = rota.acumulado[i];
      break;
    }
    tc -= pausas[i];
    const comp = rota.acumulado[i + 1] - rota.acumulado[i];
    const tv = comp / CARRINHO.velocidade;
    if (tc < tv || i === n - 1) {
      const d = rota.acumulado[i] + Math.min(comp, tc * CARRINHO.velocidade);
      amostrarRota(rota, d, amostra);
      saida.carga = cargas[i];
      saida.movendo = 1;
      andado = d;
      break;
    }
    tc -= tv;
  }
  localParaMundoOlaria(o, amostra.x, amostra.z, saida);
  saida.guinada = o.angulo + amostra.rumo;
  saida.andado = volta * rota.comprimento + andado;
  return saida;
}

/** Onde a câmera deve olhar para achar gente de cada parte da cidade. */
export function dicaOlaria(indice = 0) {
  const o = layoutCidade().olarias[indice];
  return { angulo: o.angulo, raio: o.raio };
}

export function dicaPatio(indice = 0) {
  const p = layoutCidade().patios[indice];
  return p ? { angulo: p.angulo, raio: RAIO_BASE_BABEL + 15 } : null;
}
