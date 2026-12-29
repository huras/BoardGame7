/**
 * Traje das demônias: gargantilha, top de couro com tiras cruzadas, braçadeiras, braceletes com
 * luvas sem dedos, biquíni com ligas, botas de cano alto e ombreiras.
 */
import * as THREE from "three";
import { SEIO_DEMONIA } from "./corpo-demonia.js";
import { criarSorteio } from "./geometria.js";
import { arestasDeBorda, criarPeca, criarSuperficieCorpo, dobrarBorda, misturarPesos, recortar, vestirPeca } from "./peca-vestida.js";
import { secaoDaPernaNua } from "./pernas-princesa.js";
import { gradeDaTanga, montarTanga } from "./tanga-continua.js";
import { conta, tuboCor } from "./traje-contas.js";
import { criarContexto, tubo } from "./traje-ossos.js";

const { lerp, smoothstep, clamp } = THREE.MathUtils;
const VOLTA = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cor = (hex) => new THREE.Color(hex);

const COR = {
  couro: cor(0x1c1a1e),
  couroClaro: cor(0x2e2a32),
  metal: cor(0x8a8690),
  metalEscuro: cor(0x3a3840),
  prata: cor(0xc8c8d4),
  armadura: cor(0x2a2830),
  armaduraClara: cor(0x4a4652),
  sola: cor(0x121014),
};

const TOPO_BOTA = 0.68;
const CHAO_PE = -0.088;
const ehBraco = (n) => /Arm|Hand/.test(n);

/* ---------- ferramentas ---------- */

/** Junta uma peça recortada do corpo a outra. */
function anexar(destino, origem, tom = COR.couro) {
  const inicio = destino.pontos.length;
  origem.pontos.forEach((p, i) => {
    const c = origem.cores[i];
    destino.vertice(p, origem.pesos[i], c.isColor ? c : tom.clone().multiplyScalar(c));
  });
  for (const i of origem.indices) destino.indices.push(inicio + i);
}

/** Casca recortada da pele, afastada dela. */
function casca(corpo, campo, folga, tom = COR.couro) {
  const { peca, origem } = recortar(corpo, campo);
  origem.forEach(({ p, n }, i) => {
    peca.pontos[i].copy(p).addScaledVector(n, typeof folga === "function" ? folga(p, i) : folga);
    peca.cores[i] = tom.clone();
  });
  return { peca, origem };
}

/** Dobra a borda de uma casca colorida para dentro. */
function dobrar(peca, origem, filtro) {
  const cores = peca.cores.slice();
  peca.cores.fill(1);
  dobrarBorda(peca, (v) => origem[v].p.clone(), filtro);
  cores.forEach((c, i) => (peca.cores[i] = c));
  for (let i = cores.length; i < peca.cores.length; i += 1) peca.cores[i] = COR.couro.clone().multiplyScalar(0.6);
}

/** Contorno de uma peça recortada, em laços ordenados. */
function lacosDeBorda(peca) {
  const proximo = new Map();
  for (const [a, b] of arestasDeBorda(peca)) proximo.set(a, b);
  const lacos = [];
  while (proximo.size) {
    const [inicio] = proximo.keys();
    const laco = [];
    let v = inicio;
    while (proximo.has(v)) {
      laco.push(v);
      const n = proximo.get(v);
      proximo.delete(v);
      v = n;
    }
    if (laco.length > 4) lacos.push(laco);
  }
  return lacos;
}

/** Tira chata de couro deitada sobre a pele. */
function tira(peca, toques, largura, { folga = 0.003, espessura = 0.0022, fechada = false, tom = COR.couro } = {}) {
  const lista = toques.filter(Boolean);
  const n = lista.length;
  if (n < 2) return [];
  const pontos = lista.map((t) => t.ponto.clone().addScaledVector(t.normal, folga));
  const normais = lista.map((t) => t.normal.clone());
  for (let v = 0; v < 4; v += 1) {
    const antes = pontos.map((p) => p.clone());
    const antesN = normais.map((p) => p.clone());
    for (let i = 0; i < n; i += 1) {
      if (!fechada && (i === 0 || i === n - 1)) continue;
      const a = (i - 1 + n) % n;
      const b = (i + 1) % n;
      pontos[i].lerp(antes[a].clone().add(antes[b]).multiplyScalar(0.5), 0.5);
      normais[i].add(antesN[a]).add(antesN[b]).normalize();
      const t = lista[i];
      const falta = folga - pontos[i].clone().sub(t.ponto).dot(t.normal);
      if (falta > 0) pontos[i].addScaledVector(t.normal, falta);
    }
  }
  const escuro = tom.clone().multiplyScalar(0.7);
  const aneis = pontos.map((p, i) => {
    const a = pontos[fechada ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const b = pontos[fechada ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const tg = b.clone().sub(a).normalize();
    const nn = normais[i].clone().addScaledVector(tg, -normais[i].dot(tg)).normalize();
    const lado = new THREE.Vector3().crossVectors(tg, nn).normalize();
    const w = (typeof largura === "function" ? largura(i / (n - 1)) : largura) / 2;
    const pesos = lista[i].pesos;
    const q = (l, h, c) => peca.vertice(p.clone().addScaledVector(lado, l).addScaledVector(nn, h), pesos, c);
    return [q(-w, 0, escuro), q(-w, espessura, tom), q(w, espessura, tom), q(w, 0, escuro)];
  });
  for (let i = 1; i < n; i += 1) peca.ligar(aneis[i - 1], aneis[i]);
  if (fechada) peca.ligar(aneis[n - 1], aneis[0]);
  else {
    peca.tampar(aneis[0], false);
    peca.tampar(aneis[n - 1], true);
  }
  return pontos.map((p, i) => ({ p, normal: normais[i], pesos: lista[i].pesos }));
}

/** Toques na frente ou nas costas do tronco, passando por pontos (x, y). */
function noTronco(ctx, controles, sentido = 1, passos = 6) {
  const curva = new THREE.CatmullRomCurve3(controles.map(([x, y]) => V(x, y, 0)));
  return curva.getPoints(controles.length * passos).map((p) => ctx.noTronco(p.x, p.y, sentido)).filter(Boolean);
}

/** Toque visto de fora, em volta de um eixo vertical. */
function deFora(sup, centro, ang) {
  const d = V(Math.sin(ang), 0, Math.cos(ang));
  const t = sup.tocar(centro.clone().addScaledVector(d, 0.5), d.clone().negate());
  if (t && t.normal.dot(d) < 0) t.normal.negate();
  return t;
}

function volta(sup, centroEm, passos = 48, de = 0, ate = VOLTA, fechada = true) {
  const toques = [];
  const fim = fechada ? passos : passos + 1;
  for (let k = 0; k < fim; k += 1) {
    const ang = lerp(de, ate, k / passos);
    const t = deFora(sup, centroEm(ang), ang);
    if (t) toques.push(t);
  }
  return toques;
}

/** Estica uma tira sobre as curvas do corpo, sem deixá-la afundar. */
function esticar(toques, sentido = 1, vezes = 10) {
  const lista = toques.map((t) => ({ ...t, ponto: t.ponto.clone() }));
  for (let v = 0; v < vezes; v += 1) {
    for (let i = 1; i < lista.length - 1; i += 1) {
      const m = (lista[i - 1].ponto.z + lista[i + 1].ponto.z) / 2;
      lista[i].ponto.z = sentido > 0 ? Math.max(lista[i].ponto.z, m) : Math.min(lista[i].ponto.z, m);
    }
  }
  return lista;
}

/** Peça rígida orientada pela normal da pele. */
function orientar(geo, centro, normal, cima = V(0, 1, 0)) {
  const z = normal.clone().normalize();
  let x = new THREE.Vector3().crossVectors(cima, z);
  if (x.lengthSq() < 1e-6) x = V(1, 0, 0);
  x.normalize();
  const y = new THREE.Vector3().crossVectors(z, x);
  geo.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(centro));
  return geo;
}

function losango(largura, altura, fundo) {
  return new THREE.OctahedronGeometry(1, 0).scale(largura / 2, altura / 2, fundo / 2);
}

/** Fivela retangular. */
function fivela(peca, centro, normal, cima, largura, altura, pesos, tom = COR.metal) {
  const z = normal.clone().normalize();
  const x = new THREE.Vector3().crossVectors(cima, z).normalize();
  const y = new THREE.Vector3().crossVectors(z, x);
  const cantos = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => centro.clone().addScaledVector(x, (a * largura) / 2).addScaledVector(y, (b * altura) / 2));
  const pts = [];
  for (let i = 0; i < 4; i += 1) {
    const a = cantos[i];
    const b = cantos[(i + 1) % 4];
    for (let k = 0; k < 3; k += 1) pts.push(a.clone().lerp(b, k / 3));
  }
  const ini = peca.cores.length;
  tubo(peca, pts, 0.0016, pesos, { lados: 5, fechado: true });
  for (let i = ini; i < peca.cores.length; i += 1) peca.cores[i] = tom.clone();
}

/** Argola. */
function argola(peca, centro, normal, raio, pesos, tom = COR.metal) {
  peca.juntar(orientar(new THREE.TorusGeometry(raio, raio * 0.28, 6, 14), centro, normal), pesos, tom);
}

/** Runa brilhante desenhada sobre uma superfície. */
function runa(peca, centro, normal, tamanho, pesos, cima = V(0, 1, 0)) {
  const z = normal.clone().normalize();
  const x = new THREE.Vector3().crossVectors(cima, z).normalize();
  const y = new THREE.Vector3().crossVectors(z, x);
  const P = (a, b) => centro.clone().addScaledVector(x, a * tamanho).addScaledVector(y, b * tamanho);
  const tracos = [
    [[0, -1], [0, 1]],
    [[0, 0.6], [0.5, 0.2], [0.1, -0.1]],
    [[0, 0.1], [-0.5, 0.5]],
    [[-0.4, -0.7], [0, -0.4], [0.4, -0.7]],
  ];
  for (const t of tracos) tubo(peca, t.map(([a, b]) => P(a, b)), tamanho * 0.09, pesos, { lados: 4 });
}

/** Pingente em losango com uma gema no meio. */
function pingente(item, centro, normal, tamanho, pesos, { gema = true, tom = COR.metalEscuro } = {}) {
  item.metal.juntar(orientar(losango(tamanho, tamanho * 1.7, tamanho * 0.35), centro, normal), pesos, tom);
  if (gema) {
    const c = centro.clone().addScaledVector(normal, tamanho * 0.12);
    item.runa.juntar(orientar(losango(tamanho * 0.5, tamanho * 0.95, tamanho * 0.25), c, normal), pesos);
  } else {
    const c = centro.clone().addScaledVector(normal, tamanho * 0.12);
    item.metal.juntar(orientar(losango(tamanho * 0.45, tamanho * 0.9, tamanho * 0.25), c, normal), pesos, COR.metalEscuro);
  }
}

/**
 * Seção de um membro em volta do eixo de uma articulação.
 * Devolve `ponto(d, ang, folga)`: a pele a `d` metros ao longo do membro, no ângulo `ang`.
 */
function membro(ctx, base, nome, filtro) {
  const { corpo } = ctx;
  const m = corpo.paraModelo(base.articulacoes[nome]);
  const inv = m.clone().invert();
  const amostras = [];
  corpo.pontos.forEach((p, i) => {
    const w = corpo.pesos[i];
    if (corpo.pesoDe(w, filtro) < 0.5) return;
    const l = p.clone().applyMatrix4(inv);
    amostras.push({ d: -l.y, x: l.x, z: l.z, i });
  });
  const cache = new Map();
  const secao = (d) => {
    const chave = Math.round(d * 500);
    if (cache.has(chave)) return cache.get(chave);
    const perto = amostras.filter((a) => Math.abs(a.d - d) < 0.008);
    const lista = perto.length > 8 ? perto : [...amostras].sort((a, b) => Math.abs(a.d - d) - Math.abs(b.d - d)).slice(0, 24);
    const xs = lista.map((a) => a.x);
    const zs = lista.map((a) => a.z);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const s = { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, rx: (x1 - x0) / 2, rz: (z1 - z0) / 2, lista };
    cache.set(chave, s);
    return s;
  };
  const ponto = (d, ang, folga = 0) => {
    const s = secao(d);
    const dx = Math.sin(ang);
    const dz = Math.cos(ang);
    const local = V(s.cx + dx * (s.rx + folga), -d, s.cz + dz * (s.rz + folga));
    const normal = V(dx / s.rx, 0, dz / s.rz).normalize().transformDirection(m);
    let melhor = s.lista[0];
    let dist = Infinity;
    for (const a of s.lista) {
      const q = (a.x - local.x) ** 2 + (a.z - local.z) ** 2;
      if (q < dist) {
        dist = q;
        melhor = a;
      }
    }
    return { p: local.applyMatrix4(m), normal, pesos: corpo.pesos[melhor.i] };
  };
  return { m, inv, ponto, secao };
}

/** Casca tubular em volta de um membro. */
function cascaDoMembro(peca, mb, d0, d1, folga, { linhas = 10, lados = 24, tom = COR.couro, borda = null } = {}) {
  const aneis = [];
  for (let j = 0; j <= linhas; j += 1) {
    const t = j / linhas;
    const anel = [];
    for (let k = 0; k < lados; k += 1) {
      const ang = (k / lados) * VOLTA;
      const ini = borda ? d0 + borda(ang) : d0;
      const d = lerp(ini, d1, t);
      const f = typeof folga === "function" ? folga(t, ang) : folga;
      const c = mb.ponto(d, ang, f);
      anel.push(peca.vertice(c.p, c.pesos, typeof tom === "function" ? tom(t, ang) : tom));
    }
    if (j) peca.ligar(aneis[j - 1], anel);
    aneis.push(anel);
  }
  /* Espessura nas duas pontas. */
  for (const [j, t] of [[0, 0], [linhas, 1]]) {
    const dentro = aneis[j].map((_, k) => {
      const ang = (k / lados) * VOLTA;
      const ini = borda ? d0 + borda(ang) : d0;
      const c = mb.ponto(lerp(ini, d1, t), ang, 0.001);
      return peca.vertice(c.p, c.pesos, COR.couro.clone().multiplyScalar(0.6));
    });
    if (j === 0) peca.ligar(dentro, aneis[j]);
    else peca.ligar(aneis[j], dentro);
  }
  return aneis;
}

/* ---------- gargantilha ---------- */

function gargantilha(ctx, item, estilo) {
  const centro = (y) => () => V(0, y, -0.012);
  const sup = ctx.pescoco;
  /* Faixa larga em volta do pescoço. */
  const y0 = 1.388;
  const y1 = 1.408;
  const lados = 40;
  const linhas = 4;
  let anterior = null;
  for (let j = 0; j <= linhas; j += 1) {
    const y = lerp(y0, y1, j / linhas);
    const anel = [];
    for (let k = 0; k < lados; k += 1) {
      const ang = (k / lados) * VOLTA;
      const t = deFora(sup, V(0, y, -0.012), ang);
      const d = V(Math.sin(ang), 0, Math.cos(ang));
      const p = t ? t.ponto.clone().addScaledVector(d, 0.003) : V(0, y, -0.012).addScaledVector(d, 0.035);
      const pesos = t ? t.pesos : ctx.corpo.porNome([["Neck", 1]]);
      anel.push(item.couro.vertice(p, pesos, j === 0 || j === linhas ? COR.couroClaro : COR.couro));
    }
    if (anterior) item.couro.ligar(anterior, anel);
    anterior = anel;
  }
  for (const y of [y0, y1]) {
    const toques = volta(sup, centro(y), 40);
    const ini = item.metal.cores.length;
    tubo(item.metal, toques.map((t) => t.ponto.clone().addScaledVector(t.normal, 0.0035)), 0.0014, (i) => toques[i].pesos, { lados: 5, fechado: true });
    for (let i = ini; i < item.metal.cores.length; i += 1) item.metal.cores[i] = COR.metalEscuro.clone();
  }
  const frente = deFora(sup, V(0, (y0 + y1) / 2, -0.012), 0);
  if (frente) {
    const c = frente.ponto.clone().add(V(0, 0, 0.005));
    argola(item.metal, c, V(0, 0, 1), 0.005, frente.pesos, estilo.prata ? COR.prata : COR.metal);
  }
  /* Cordão que desce até o pingente. */
  const yP = 1.335;
  const peito = ctx.noTronco(0, yP, 1);
  if (!peito) return;
  const zP = peito.ponto.z + 0.008;
  const pesos = ctx.corpo.porNome([["Spine2", 1]]);
  for (const s of [1, -1]) {
    const toques = [];
    for (let k = 0; k <= 16; k += 1) {
      const t = k / 16;
      const ang = s * lerp(1.3, 0.05, t);
      const y = lerp(1.382, yP + 0.016, t ** 1.2);
      const toque = deFora(ctx.tronco, V(0, y, -0.012), ang);
      if (toque) toques.push(toque);
    }
    if (toques.length > 2) tuboCor(item.couro, toques.map((t) => t.ponto.clone().addScaledVector(t.normal, 0.003)), 0.0018, (i) => toques[i].pesos, COR.couro, 5);
  }
  const normal = V(0, 0.35, 1).normalize();
  pingente(item, V(0, yP, zP), normal, 0.018, pesos, estilo.prata ? { gema: false, tom: COR.prata } : { gema: true, tom: COR.metalEscuro });
}

/* ---------- top ---------- */

function frenteDoSeio(ctx, lado) {
  let melhor = null;
  for (const p of ctx.corpo.pontos) {
    if (p.x * lado < 0.02 || Math.abs(p.y - SEIO_DEMONIA.y) > 0.08 || p.z < 0.08) continue;
    if (!melhor || p.z > melhor.z) melhor = p;
  }
  return melhor.clone();
}

function top(ctx, item, estilo) {
  const { corpo } = ctx;
  const f = frenteDoSeio(ctx, 1);
  const cx = Math.abs(f.x);
  const cy = f.y;
  const peito = corpo.porNome([["Spine2", 1]]);
  const baseY = cy - 0.068;
  const apiceX = cx + 0.012;
  const apiceY = cy + 0.055;

  /* Bojos recortados da pele, cobrindo a frente e o lado de cada seio. */
  const campoBojo = (p, w) => {
    if (corpo.pesoDe(w, ehBraco) > 0.3 || p.y < 1.08 || p.y > 1.32 || p.z < -0.01) return -1;
    const ax = Math.abs(p.x);
    /* Borda de cima: sobe do meio do peito até a alça e desce para o lado. */
    const cima = ax < apiceX
      ? lerp(cy - 0.012, apiceY, clamp((ax - 0.004) / (apiceX - 0.004), 0, 1) ** 0.85)
      : lerp(apiceY, cy - 0.01, clamp((ax - apiceX) / 0.06, 0, 1));
    const baixo = baseY + 0.02 * smoothstep(Math.abs(ax - cx), 0.01, 0.065);
    return Math.min(cima - p.y, p.y - baixo, p.z - 0.02, ax - 0.004);
  };
  const { peca, origem } = casca(corpo, campoBojo, 0.0045);
  peca.pesos.forEach((w, i) => (peca.pesos[i] = misturarPesos(w, peito, 0.4)));
  for (const laco of lacosDeBorda(peca)) {
    const pts = laco.map((i) => peca.pontos[i].clone());
    const ini = item.couro.cores.length;
    tubo(item.couro, pts, 0.0022, (k) => peca.pesos[laco[k]], { lados: 5, fechado: true });
    for (let i = ini; i < item.couro.cores.length; i += 1) item.couro.cores[i] = COR.couroClaro.clone();
  }
  dobrar(peca, origem);
  anexar(item.couro, peca);

  /* Faixa das costas. */
  const faixaY = baseY + 0.022;
  const costas = volta(ctx.tronco, (ang) => V(0, faixaY + 0.012 * Math.max(0, -Math.cos(ang)), 0), 56, 1.05, VOLTA - 1.05, false);
  tira(item.couro, costas, 0.026, { folga: 0.0025 });
  const fecho = ctx.noTronco(0, faixaY + 0.012, -1);
  if (fecho) fivela(item.metal, fecho.ponto.clone().add(V(0, 0, -0.006)), V(0, 0, -1), V(0, 1, 0), 0.016, 0.022, fecho.pesos);

  for (const s of [1, -1]) {
    /* Alça que sobe do bojo, passa pelo ombro e desce até a faixa das costas. */
    const xOmbro = 0.075;
    const frente = esticar(noTronco(ctx, [[s * apiceX, apiceY - 0.006], [s * lerp(apiceX, xOmbro, 0.5), 1.3], [s * xOmbro, 1.355]], 1, 8));
    const tras = esticar(noTronco(ctx, [[s * xOmbro, 1.355], [s * 0.07, 1.28], [s * 0.065, faixaY + 0.02]], -1, 8), -1);
    if (frente.length > 2 && tras.length > 2) {
      const a = frente[frente.length - 1];
      const b = tras[0];
      const topoOmbro = alturaDoOmbro(corpo, s * xOmbro);
      const meio = [];
      for (let k = 1; k < 8; k += 1) {
        const t = k / 8;
        const p = a.ponto.clone().lerp(b.ponto, t);
        p.y = lerp(p.y, topoOmbro, Math.sin(t * Math.PI));
        const n = V(0, Math.sin(t * Math.PI), Math.cos(t * Math.PI)).normalize();
        meio.push({ ponto: p, normal: n, pesos: misturarPesos(a.pesos, b.pesos, t) });
      }
      tira(item.couro, [...frente, ...meio, ...tras], 0.011, { folga: 0.003 });
    }
    /* Argola no alto do bojo. */
    const ap = ctx.noTronco(s * apiceX, apiceY - 0.004, 1);
    if (ap) argola(item.metal, ap.ponto.clone().addScaledVector(ap.normal, 0.007), ap.normal, 0.005, peito);

    /* Tira cruzada sob o busto, que volta até a faixa das costas. */
    const cruzada = esticar(noTronco(ctx, [[s * (cx + 0.03), baseY + 0.012], [s * 0.05, baseY - 0.012], [s * 0.01, baseY - 0.028]], 1, 6));
    tira(item.couro, cruzada, 0.009, { folga: 0.003 });
    const volta2 = [];
    for (let k = 0; k <= 24; k += 1) {
      const t = k / 24;
      const ang = s * lerp(0.12, 1.9, t);
      const y = lerp(baseY - 0.028, faixaY, t ** 1.6) - 0.012 * Math.sin(t * Math.PI);
      const toque = deFora(ctx.tronco, V(0, y, 0), ang);
      if (toque) volta2.push(toque);
    }
    tira(item.couro, volta2, 0.009, { folga: 0.003 });

    if (estilo.runas) {
      const r = ctx.noTronco(s * (cx + 0.012), cy - 0.012, 1);
      if (r) runa(item.runa, r.ponto.clone().addScaledVector(r.normal, 0.0065), r.normal.clone().lerp(V(0, 0, 1), 0.4).normalize(), 0.012, peito);
    }
  }

  /* Ligação central e pingente do top. */
  const meio = ctx.noTronco(0, cy - 0.03, 1);
  const baixo = ctx.noTronco(0, baseY - 0.028, 1);
  if (meio && baixo) {
    const c0 = meio.ponto.clone().add(V(0, 0, 0.006));
    const c1 = baixo.ponto.clone().add(V(0, 0, 0.006));
    const pts = new THREE.CatmullRomCurve3([c0, c0.clone().lerp(c1, 0.5).add(V(0, 0, 0.004)), c1]).getPoints(8);
    tuboCor(item.couro, pts, 0.004, peito, COR.couro, 6);
    argola(item.metal, c0, V(0, 0, 1), 0.007, peito);
    argola(item.metal, c1, V(0, 0, 1), 0.006, peito);
    const pend = ctx.noTronco(0, baseY - 0.052, 1);
    if (pend) {
      const c = V(0, baseY - 0.052, Math.max(pend.ponto.z + 0.007, c1.z - 0.004));
      pingente(item, c, V(0, 0, 1), 0.016, pend.pesos, estilo.prata ? { gema: false, tom: COR.prata } : { gema: true });
    }
  }
}

/** Altura do alto do ombro num x. */
function alturaDoOmbro(corpo, x) {
  let y = 1.35;
  corpo.pontos.forEach((p, i) => {
    if (Math.abs(p.x - x) < 0.006 && p.y > 1.3 && p.y < 1.42 && corpo.pesoDe(corpo.pesos[i], ehBraco) < 0.5) y = Math.max(y, p.y);
  });
  return y;
}

/* ---------- braços ---------- */

function bracadeiras(ctx, item, base, estilo) {
  for (const l of ["Left", "Right"]) {
    const s = l === "Left" ? 1 : -1;
    const mb = membro(ctx, base, `${l}Arm`, (n) => n === `${l}Arm`);
    cascaDoMembro(item.couro, mb, 0.1, 0.118, 0.003, { linhas: 3, lados: 20 });
    const c = mb.ponto(0.109, s * 1.3, 0.006);
    item.metal.juntar(orientar(losango(0.022, 0.026, 0.007), c.p, c.normal), c.pesos, COR.metalEscuro);
    const c2 = c.p.clone().addScaledVector(c.normal, 0.003);
    if (estilo.runas) item.runa.juntar(orientar(losango(0.008, 0.011, 0.004), c2, c.normal), c.pesos);
    else item.metal.juntar(orientar(losango(0.008, 0.011, 0.004), c2, c.normal), c.pesos, COR.metal);
  }
}

function braceletes(ctx, item, base, estilo) {
  const { corpo } = ctx;
  for (const l of ["Left", "Right"]) {
    const s = l === "Left" ? 1 : -1;
    const mb = membro(ctx, base, `${l}ForeArm`, (n) => n === `${l}ForeArm`);
    const mao = new THREE.Vector3().setFromMatrixPosition(corpo.paraModelo(base.articulacoes[`${l}Hand`])).applyMatrix4(mb.inv);
    const fim = -mao.y + 0.004;
    /* Borda de cima alargada e pontuda do lado de fora. */
    const fora = s * Math.PI / 2;
    const ponta = (ang) => Math.max(0, Math.cos(ang - fora)) ** 3;
    cascaDoMembro(item.couro, mb, 0.035, fim, (t, ang) => 0.004 + 0.012 * (1 - smoothstep(t, 0, 0.35)) * (0.5 + ponta(ang)), {
      linhas: 16,
      lados: 24,
      borda: (ang) => -0.03 * ponta(ang),
      tom: (t) => (t < 0.08 || t > 0.92 ? COR.couroClaro : COR.couro),
    });
    /* Frisos de metal. */
    for (const d of [0.07, fim - 0.02]) {
      const pts = [];
      const pesos = [];
      for (let k = 0; k < 24; k += 1) {
        const c = mb.ponto(d, (k / 24) * VOLTA, 0.006);
        pts.push(c.p);
        pesos.push(c.pesos);
      }
      const ini = item.metal.cores.length;
      tubo(item.metal, pts, 0.0018, (i) => pesos[i], { lados: 5, fechado: true });
      for (let i = ini; i < item.metal.cores.length; i += 1) item.metal.cores[i] = COR.metalEscuro.clone();
    }
    const c = mb.ponto(0.12, fora * 0.8, 0.0055);
    const cima = V(0, 1, 0).transformDirection(mb.m);
    if (estilo.runas) runa(item.runa, c.p, c.normal, 0.016, c.pesos, cima);
    else item.metal.juntar(orientar(losango(0.018, 0.05, 0.006), c.p, c.normal, cima), c.pesos, COR.armaduraClara);

    /* Luva sem dedos. */
    const mMao = corpo.paraModelo(base.articulacoes[`${l}Hand`]);
    const invMao = mMao.clone().invert();
    const indicador = new THREE.Vector3().setFromMatrixPosition(corpo.paraModelo(base.articulacoes[`${l}HandIndex1`])).applyMatrix4(invMao);
    const limite = -indicador.y + 0.012;
    const luva = casca(corpo, (p, w) => {
      if (p.x * s <= 0) return -1;
      const peso = corpo.pesoDe(w, (n) => n.startsWith(`${l}Hand`) || n === `${l}ForeArm`);
      if (peso < 0.5) return -1;
      const d = -p.clone().applyMatrix4(invMao).y;
      const polegar = corpo.pesoDe(w, (n) => n.startsWith(`${l}HandThumb`));
      const dedos = corpo.pesoDe(w, (n) => /Hand(Index|Middle|Ring|Pinky)[23]/.test(n));
      return Math.min(d + 0.012, limite - d, (0.6 - polegar) * 0.02, (0.4 - dedos) * 0.02);
    }, 0.0022);
    anexar(item.couro, luva.peca);
  }
}

/* ---------- biquíni ---------- */

const alturaQuadril = (ang) => {
  const s = Math.abs(Math.sin(ang));
  const meio = Math.cos(ang) >= 0 ? 0.885 : 0.905;
  return lerp(meio, 0.955, s ** 0.9);
};

function quadrilEm(ctx, x, sentido) {
  let y = alturaQuadril(sentido > 0 ? 0 : Math.PI);
  for (let i = 0; i < 4; i += 1) {
    const t = ctx.noTronco(Math.abs(x), y, sentido);
    if (!t) break;
    y = alturaQuadril(Math.atan2(t.ponto.x, t.ponto.z + 0.01));
  }
  return y;
}

function biquini(ctx, item, base) {
  const { corpo } = ctx;
  const grade = gradeDaTanga(corpo, {
    topoFrente: (x) => quadrilEm(ctx, x, 1) + 0.004,
    topoCostas: (x) => quadrilEm(ctx, x, -1) + 0.004,
    frente: 0.105, costas: 0.1, gancho: 0.024, folga: 0.004, linhas: 56,
  });
  const peca = criarPeca();
  montarTanga(peca, grade, 0.0025);
  anexar(item.couro, peca);

  /* Duas tiras em volta do quadril. */
  const eixo = -0.01;
  tira(item.couro, volta(ctx.tronco, (ang) => V(0, alturaQuadril(ang), eixo), 72), 0.014, { folga: 0.0045, fechada: true });
  for (const s of [1, -1]) {
    const toques = [];
    for (let k = 0; k <= 44; k += 1) {
      const t = k / 44;
      const ang = s * lerp(0.45, Math.PI - 0.4, t);
      const y = alturaQuadril(ang) + 0.04 * Math.sin(t * Math.PI) ** 0.8;
      const toque = deFora(ctx.tronco, V(0, y, eixo), ang);
      if (toque) toques.push(toque);
    }
    tira(item.couro, toques, 0.011, { folga: 0.004 });
    const t = deFora(ctx.tronco, V(0, alturaQuadril(1.0), eixo), s * 1.0);
    if (t) fivela(item.metal, t.ponto.clone().addScaledVector(t.normal, 0.008), t.normal, V(0, 1, 0), 0.016, 0.018, t.pesos);
  }

  /* Ligas na frente e atrás de cada coxa. */
  for (const l of ["Left", "Right"]) {
    const s = l === "Left" ? 1 : -1;
    const perna = corpo.porNome([[`${l}UpLeg`, 1]]);
    for (const sentido of [1, -1]) {
      const x0 = 0.085;
      const y0 = quadrilEm(ctx, x0, sentido) - 0.004;
      const toques = [];
      const passos = 24;
      for (let k = 0; k <= passos; k += 1) {
        const t = k / passos;
        const y = lerp(y0, TOPO_BOTA - 0.004, t);
        const sec = secaoDaPernaNua(clamp(y, 0.16, 0.86));
        const x = lerp(x0, sec.cx + 0.01, smoothstep(t, 0, 0.6));
        const toque = ctx.coxas.tocar(V(s * x, y, sentido), V(0, 0, -sentido));
        if (!toque) continue;
        toques.push({ ...toque, pesos: misturarPesos(toque.pesos, perna, smoothstep(t, 0.1, 0.5) * 0.7) });
      }
      const caminho = tira(item.couro, esticar(toques, sentido, 8), 0.011, { folga: 0.0045 });
      if (caminho.length < 10) continue;
      const meio = caminho[Math.floor(caminho.length * 0.35)];
      fivela(item.metal, meio.p.clone().addScaledVector(meio.normal, 0.003), meio.normal, V(0, 1, 0), 0.014, 0.012, meio.pesos);
      const fim = caminho[caminho.length - 1];
      item.metal.juntar(orientar(new THREE.BoxGeometry(0.014, 0.012, 0.004), fim.p.clone().addScaledVector(fim.normal, 0.004), fim.normal), fim.pesos, COR.metal);
    }
  }
}

/* ---------- botas ---------- */

const BOTA = [
  { z: -0.068, w: 0.001, h: 0.02 },
  { z: -0.065, w: 0.012, h: 0.04 },
  { z: -0.058, w: 0.023, h: 0.068 },
  { z: -0.046, w: 0.031, h: 0.085 },
  { z: -0.02, w: 0.034, h: 0.09 },
  { z: 0.01, w: 0.035, h: 0.085 },
  { z: 0.035, w: 0.037, h: 0.07 },
  { z: 0.055, w: 0.039, h: 0.06 },
  { z: 0.08, w: 0.041, h: 0.048 },
  { z: 0.105, w: 0.042, h: 0.04 },
  { z: 0.13, w: 0.038, h: 0.033 },
  { z: 0.148, w: 0.029, h: 0.027 },
  { z: 0.16, w: 0.018, h: 0.02 },
  { z: 0.168, w: 0.008, h: 0.015 },
  { z: 0.171, w: 0.001, h: 0.008 },
];

function secaoBota(z) {
  let i = BOTA.findIndex((s) => s.z > z);
  if (i <= 0) i = i === 0 ? 1 : BOTA.length - 1;
  const a = BOTA[i - 1];
  const b = BOTA[i];
  const t = clamp((z - a.z) / (b.z - a.z), 0, 1);
  return { w: lerp(a.w, b.w, t) * 1.06, h: lerp(a.h, b.h, t) };
}

function botas(ctx, item, base) {
  const { corpo } = ctx;
  const { peca, origem } = casca(corpo, (p, w) => {
    if (corpo.pesoDe(w, ehBraco) > 0) return -1;
    const dedos = corpo.pesoDe(w, (n) => n.endsWith("ToeBase"));
    /* O cano sobe um pouco na frente da coxa. */
    const topo = TOPO_BOTA + 0.015 * smoothstep(p.z, 0, 0.07);
    return Math.min(topo - p.y, p.y - 0.012, (0.9 - dedos) * 0.05);
  }, (p) => 0.0035 + 0.0015 * smoothstep(p.y, TOPO_BOTA - 0.03, TOPO_BOTA - 0.02));
  peca.pontos.forEach((p, i) => {
    if (p.y > TOPO_BOTA - 0.022) peca.cores[i] = COR.couroClaro.clone();
  });
  dobrar(peca, origem, (p) => p.y > 0.3);
  anexar(item.couro, peca);

  for (const lado of [1, -1]) {
    const l = lado > 0 ? "Left" : "Right";
    const m = corpo.paraModelo(base.articulacoes[`${l}Foot`]);
    const pesar = (z) => {
      const ponta = smoothstep(z, 0.07, 0.11);
      return corpo.porNome([[`${l}Foot`, 1 - ponta], [`${l}ToeBase`, ponta]]);
    };
    const ponto = (x, y, z) => V(x, CHAO_PE + y, z).applyMatrix4(m);
    const z0 = BOTA[0].z;
    const z1 = BOTA[BOTA.length - 1].z;
    const lados = 24;
    const tuboBota = (forma, tom) => {
      let anterior = null;
      const n = 56;
      for (let i = 0; i <= n; i += 1) {
        const t = i / n;
        const z = lerp(z0, z1, lerp(t, 0.5 - 0.5 * Math.cos(t * Math.PI), 0.6));
        const w = pesar(z);
        const anel = Array.from({ length: lados }, (_, k) => {
          const [x, y] = forma(z, (k / lados) * VOLTA);
          return item.couro.vertice(ponto(x, y, z), w, tom);
        });
        if (anterior) item.couro.ligar(anterior, anel);
        else item.couro.tampar(anel, true);
        anterior = anel;
      }
      item.couro.tampar(anterior, false);
    };
    const sola = (z) => lerp(0.022, 0.01, smoothstep(z, -0.005, 0.03));
    tuboBota((z, a) => {
      const { w } = secaoBota(z);
      /* A sola se fecha nas pontas para não formar uma quina. */
      const fecha = smoothstep(Math.min(z - z0, z1 - z), 0, 0.012);
      const h = sola(z) * lerp(0.2, 1, fecha);
      const c = Math.cos(a);
      const s = Math.sin(a);
      return [Math.sign(s) * Math.abs(s) ** 0.5 * (w + 0.003 * fecha), sola(z) / 2 + Math.sign(c) * Math.abs(c) ** 0.5 * (h / 2)];
    }, COR.sola);
    const cabedal = (z, a) => {
      const { w, h } = secaoBota(z);
      const b0 = sola(z) - 0.002;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const alto = Math.max(0.004, h - b0);
      /* Embaixo o couro desce reto até a sola, cobrindo a lateral do pé. */
      const abre = c > 0 ? 0.75 : 0.25;
      const y = c > 0 ? b0 + alto * 0.3 + alto * 0.7 * c ** 0.8 : b0 + alto * 0.3 * (1 + c);
      const fecha = smoothstep(Math.min(z - z0, z1 - z), 0, 0.01);
      return [Math.sign(s) * Math.abs(s) ** abre * w, lerp(b0 + alto * 0.3, y, lerp(0.15, 1, fecha))];
    };
    tuboBota(cabedal, COR.couro);

    /* Fivela no tornozelo. */
    const [bx, by] = cabedal(-0.005, lado * 1.35);
    const c = ponto(bx + lado * 0.0015, by, -0.005);
    fivela(item.metal, c, V(lado, 0.2, 0), V(0, 1, 0), 0.016, 0.014, pesar(-0.005));
  }
}

/* ---------- ombreiras ---------- */

function ombreiras(ctx, item, base) {
  for (const l of ["Left", "Right"]) {
    const s = l === "Left" ? 1 : -1;
    const m = ctx.corpo.paraModelo(base.articulacoes[`${l}Arm`]);
    const pesos = ctx.corpo.porNome([[`${l}Arm`, 0.7], [`${l}Shoulder`, 0.3]]);
    const camadas = [
      { y: 0.014, r: 0.07, h: 0.055, abre: 1.35 },
      { y: -0.012, r: 0.072, h: 0.044, abre: 1.25 },
      { y: -0.036, r: 0.068, h: 0.038, abre: 1.15 },
    ];
    camadas.forEach(({ y, r, h, abre }, n) => {
      const linhas = 8;
      const colunas = 20;
      let anterior = null;
      const borda = [];
      for (let j = 0; j <= linhas; j += 1) {
        const t = j / linhas;
        const phi = lerp(n === 0 ? 0.08 : 0.9, Math.PI / 2 + 0.25, t);
        const linha = [];
        for (let k = 0; k <= colunas; k += 1) {
          const a = lerp(-abre, abre, k / colunas) * 1.6;
          const rr = r * Math.sin(phi) * (1 + 0.08 * t);
          /* A ombreira cobre o lado de fora do ombro. */
          const local = V(s * (0.008 + Math.cos(a) * rr), y + Math.cos(phi) * h, Math.sin(a) * rr * 1.05);
          const p = local.applyMatrix4(m);
          if (j === linhas) borda.push(p.clone());
          linha.push(item.metal.vertice(p, pesos, j === linhas ? COR.armaduraClara : COR.armadura));
        }
        if (anterior) item.metal.ligar(anterior, linha, false);
        anterior = linha;
      }
      tuboCor(item.metal, borda, 0.0025, pesos, COR.metal, 5);
      for (const k of [3, 10, 17]) conta(item.metal, borda[k].clone().add(V(0, 0.006, 0)), 0.003, pesos, COR.metal);
    });
  }
}

/* ---------- montagem ---------- */

function desenharCouro() {
  const lado = 256;
  const canvas = document.createElement("canvas");
  canvas.width = lado;
  canvas.height = lado;
  const ctx = canvas.getContext("2d");
  const sorteio = criarSorteio(31);
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, lado, lado);
  for (let i = 0; i < 1800; i += 1) {
    const tom = Math.floor(90 + sorteio() * 80);
    ctx.fillStyle = `rgb(${tom},${tom},${tom})`;
    ctx.fillRect(sorteio() * lado, sorteio() * lado, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Coordenadas de textura projetadas pela posição, para o relevo do couro. */
function projetarUv(geo) {
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    uv[i * 2] = (pos.getX(i) + pos.getZ(i)) * 8;
    uv[i * 2 + 1] = pos.getY(i) * 8;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

/** Itens de cada estilo de traje. */
export const ITENS_DEMONIA = {
  runas: { gargantilha: "gargantilha-demonia", top: "top-demonia", bracadeiras: "bracadeiras-demonia", braceletes: "braceletes-demonia" },
  prata: { gargantilha: "gargantilha-prata", top: "top-demonia-prata", bracadeiras: "bracadeiras-prata", braceletes: "braceletes-prata" },
};

/**
 * Traje das demônias vestido no corpo liso.
 * @param {ReturnType<typeof import("./malha-manequim.js").criarManequimLowPoly>} base
 * @param {THREE.SkinnedMesh} malhaCorpo
 * @param {"runas" | "prata"} nomeEstilo
 * @returns {Record<string, THREE.SkinnedMesh[]>} malhas de cada item do inventário
 */
export function criarTrajeDemonia(base, malhaCorpo, nomeEstilo) {
  const ctx = criarContexto(base, malhaCorpo);
  const { corpo } = ctx;
  ctx.pescoco = criarSuperficieCorpo(corpo, (p, w) => p.y > 1.36 && corpo.pesoDe(w, ehBraco) === 0);
  ctx.coxas = criarSuperficieCorpo(corpo, (p, w) => p.y > 0.6 && p.y < 1.0 && corpo.pesoDe(w, ehBraco) === 0);
  const estilo = { runas: nomeEstilo === "runas", prata: nomeEstilo === "prata" };
  const ids = ITENS_DEMONIA[nomeEstilo];

  const relevo = desenharCouro();
  const couro = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.1, bumpMap: relevo, bumpScale: 0.6, side: THREE.DoubleSide });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.7, side: THREE.DoubleSide });
  const runaMat = new THREE.MeshStandardMaterial({ color: 0xff8a2a, emissive: 0xff5a10, emissiveIntensity: 2.2, roughness: 0.4, side: THREE.DoubleSide });
  base.disposaveis.push(relevo, couro, metal, runaMat);

  const montagens = [
    [ids.gargantilha, (item) => gargantilha(ctx, item, estilo)],
    [ids.top, (item) => top(ctx, item, estilo)],
    [ids.bracadeiras, (item) => bracadeiras(ctx, item, base, estilo)],
    [ids.braceletes, (item) => braceletes(ctx, item, base, estilo)],
    ["biquini-demonia", (item) => biquini(ctx, item, base)],
    ["botas-demonia", (item) => botas(ctx, item, base)],
  ];
  if (estilo.prata) montagens.push(["ombreiras-demonia", (item) => ombreiras(ctx, item, base)]);

  const malhas = {};
  for (const [id, montar] of montagens) {
    const item = { couro: criarPeca(), metal: criarPeca(), runa: criarPeca() };
    montar(item);
    const partes = [];
    if (item.couro.pontos.length) partes.push(vestirPeca(base, malhaCorpo, `${id}-couro`, projetarUv(item.couro.geometria()), couro));
    if (item.metal.pontos.length) partes.push(vestirPeca(base, malhaCorpo, `${id}-metal`, item.metal.geometria(), metal));
    if (item.runa.pontos.length) {
      const r = vestirPeca(base, malhaCorpo, `${id}-runas`, item.runa.geometria(), runaMat);
      r.userData.semSombra = true;
      partes.push(r);
    }
    malhas[id] = partes;
  }
  return malhas;
}
