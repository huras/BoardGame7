/**
 * Armadura da princesa lilás: tiara, gola alta com peitilho, top branco com frisos dourados,
 * braçadeiras, braceletes com luvas sem dedos, calcinha de armadura com placas no quadril e
 * botas de cano alto com joelheiras.
 */
import * as THREE from "three";
import { pontoNoPenteado } from "./acessorios-cabeca.js";
import { SEIO_PRINCESA_LILAS } from "./corpo-princesa-lilas.js";
import { criarPeca, criarSuperficieCorpo, misturarPesos, recortar, vestirPeca } from "./peca-vestida.js";
import { gradeDaTanga, montarTanga } from "./tanga-continua.js";
import { criarContexto, tubo } from "./traje-ossos.js";

const { lerp, smoothstep, clamp } = THREE.MathUtils;
const VOLTA = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ehBraco = (n) => /Arm|Hand/.test(n);
const CHAO_PE = -0.088;
const TOPO_BOTA = 0.625;
const JOELHO = 0.48;

/* ---------- ferramentas ---------- */

/** Interpola uma tabela [[x, y], ...] em linha reta. */
export function tabela(pontos) {
  return (x) => {
    if (x <= pontos[0][0]) return pontos[0][1];
    for (let i = 1; i < pontos.length; i += 1) {
      const [x1, y1] = pontos[i];
      if (x > x1) continue;
      const [x0, y0] = pontos[i - 1];
      return lerp(y0, y1, (x - x0) / (x1 - x0));
    }
    return pontos[pontos.length - 1][1];
  };
}

/** Monta uma grade de pontos { p, normal, pesos }. */
export function amostrar(colunas, linhas, ponto, fechada = false) {
  const grade = [];
  const nc = fechada ? colunas : colunas + 1;
  for (let j = 0; j <= linhas; j += 1) {
    const linha = [];
    for (let i = 0; i < nc; i += 1) linha.push(ponto(i / colunas, j / linhas));
    grade.push(linha);
  }
  return grade;
}

/** Placa com espessura a partir de uma grade. */
export function placa(peca, grade, { espessura = 0.003, fechada = false, tom = 1 } = {}) {
  const linhas = grade.length - 1;
  const nc = grade[0].length;
  const frente = grade.map((l, j) => l.map((c, i) => peca.vertice(c.p, c.pesos, typeof tom === "function" ? tom(i / nc, j / linhas) : tom)));
  const a = grade[0][0].p;
  const b = grade[0][1].p;
  const c = grade[1][0].p;
  const n = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a));
  const virar = n.dot(grade[0][0].normal) < 0;
  for (let j = 0; j < linhas; j += 1) {
    const fim = fechada ? nc : nc - 1;
    for (let i = 0; i < fim; i += 1) {
      const k = (i + 1) % nc;
      const p0 = frente[j][i], p1 = frente[j][k], p2 = frente[j + 1][i], p3 = frente[j + 1][k];
      if (virar) {
        peca.tri(p0, p2, p1);
        peca.tri(p1, p2, p3);
      } else {
        peca.tri(p0, p1, p2);
        peca.tri(p1, p3, p2);
      }
    }
  }
  const aba = (contorno, laco) => {
    const fora = contorno.map(([j, i]) => {
      const q = grade[j][i];
      return peca.vertice(q.p, q.pesos, 0.85);
    });
    const dentro = contorno.map(([j, i]) => {
      const q = grade[j][i];
      return peca.vertice(q.p.clone().addScaledVector(q.normal, -espessura), q.pesos, 0.7);
    });
    peca.ligar(fora, dentro, laco);
  };
  if (fechada) {
    aba(grade[0].map((_, i) => [0, i]), true);
    aba(grade[linhas].map((_, i) => [linhas, i]), true);
  } else {
    aba(contornoDe(grade).map(({ j, i }) => [j, i]), true);
  }
  return grade;
}

export function contornoDe(grade) {
  const linhas = grade.length - 1;
  const colunas = grade[0].length - 1;
  const lista = [];
  for (let i = 0; i < colunas; i += 1) lista.push({ j: 0, i });
  for (let j = 0; j < linhas; j += 1) lista.push({ j, i: colunas });
  for (let i = colunas; i > 0; i -= 1) lista.push({ j: linhas, i });
  for (let j = linhas; j > 0; j -= 1) lista.push({ j, i: 0 });
  return lista;
}

/** Friso dourado ao longo de uma lista de pontos { p, normal, pesos }. */
export function friso(peca, pontos, raio = 0.0022, { fechado = false, afastar = 0.0006 } = {}) {
  const lista = pontos.filter((c, i) => i === 0 || c.p.distanceToSquared(pontos[i - 1].p) > 1e-8);
  if (lista.length < 2) return;
  tubo(peca, lista.map((c) => c.p.clone().addScaledVector(c.normal, afastar)), raio, (i) => lista[i].pesos, {
    lados: 6, fechado, achatar: 0.7, cima: (i) => lista[i].normal,
  });
}

export function contornar(peca, grade, raio = 0.0022) {
  friso(peca, contornoDe(grade).map(({ j, i }) => grade[j][i]), raio, { fechado: true });
}

/** Caminho por uma lista de pontos de controle em coordenadas de uma superfície. */
export function trilha(controles, ponto, passos = 8) {
  const lista = [];
  for (let k = 0; k < controles.length - 1; k += 1) {
    const [a0, b0] = controles[k];
    const [a1, b1] = controles[k + 1];
    for (let s = k ? 1 : 0; s <= passos; s += 1) lista.push(ponto(lerp(a0, a1, s / passos), lerp(b0, b1, s / passos)));
  }
  return lista;
}

/** Losango facetado assentado numa superfície. */
export function losango(peca, c, largura, altura, fundo, cima = V(0, 1, 0), tom = 1) {
  const z = c.normal.clone().normalize();
  let x = new THREE.Vector3().crossVectors(cima, z);
  if (x.lengthSq() < 1e-6) x = V(1, 0, 0);
  x.normalize();
  const y = new THREE.Vector3().crossVectors(z, x);
  const geo = new THREE.OctahedronGeometry(1, 0).scale(largura / 2, altura / 2, fundo / 2);
  geo.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(c.p.clone().addScaledVector(z, fundo * 0.2)));
  peca.juntar(geo, c.pesos, tom);
}

/** Losango curvo, deitado sobre uma superfície paramétrica. */
function losangoCurvo(peca, sup, a, b, ma, mb, folga) {
  const grade = amostrar(12, 12, (u, v) => {
    const dv = (v * 2 - 1) * mb;
    const meia = ma * Math.max(0.04, 1 - Math.abs(v * 2 - 1));
    const du = (u * 2 - 1) * meia;
    const relevo = 0.0015 * (1 - Math.abs(u * 2 - 1)) * (1 - Math.abs(v * 2 - 1));
    return sup(a + du, b + dv, folga + relevo);
  });
  placa(peca, grade, { espessura: 0.003 });
  return grade;
}

/** Superfície em volta de um eixo vertical, medida por raios e guardada numa tabela. */
function superficieCilindrica(sup, eixo, y0, y1, { ny = 60, na = 48, raio = 0.4 } = {}) {
  const R = [];
  const W = [];
  for (let j = 0; j <= ny; j += 1) {
    const y = lerp(y0, y1, j / ny);
    const c = eixo(y);
    const lr = [];
    const lw = [];
    for (let i = 0; i < na; i += 1) {
      const a = (i / na) * VOLTA;
      const d = V(Math.sin(a), 0, Math.cos(a));
      const t = sup.tocar(c.clone().addScaledVector(d, raio), d.clone().negate());
      lr.push(t ? t.ponto.distanceTo(c) : NaN);
      lw.push(t ? t.pesos : null);
    }
    for (let i = 0; i < na; i += 1) {
      if (!Number.isNaN(lr[i])) continue;
      for (let k = 1; k < na; k += 1) {
        const q = (i + k) % na;
        const r = (i - k + na) % na;
        const m = !Number.isNaN(lr[q]) ? q : !Number.isNaN(lr[r]) ? r : -1;
        if (m < 0) continue;
        lr[i] = lr[m];
        lw[i] = lw[m];
        break;
      }
    }
    R.push(lr);
    W.push(lw);
  }
  for (let j = 0; j <= ny; j += 1) {
    if (W[j][0]) continue;
    const v = R.findIndex((_, k) => W[k][0]);
    R[j] = [...R[v]];
    W[j] = [...W[v]];
  }
  const base = R.map((l) => [...l]);
  for (let v = 0; v < 3; v += 1) {
    for (let j = 0; j <= ny; j += 1) {
      for (let i = 0; i < na; i += 1) {
        const m = (R[Math.max(0, j - 1)][i] + R[Math.min(ny, j + 1)][i] + R[j][(i + 1) % na] + R[j][(i - 1 + na) % na]) / 4;
        R[j][i] = Math.max(base[j][i], lerp(R[j][i], m, 0.5));
      }
    }
  }
  const ler = (y, a) => {
    const fy = clamp((y - y0) / (y1 - y0), 0, 1) * ny;
    const j0 = Math.min(ny - 1, Math.floor(fy));
    const ty = fy - j0;
    const fa = ((((a / VOLTA) % 1) + 1) % 1) * na;
    const i0 = Math.floor(fa) % na;
    const i1 = (i0 + 1) % na;
    const ta = fa - Math.floor(fa);
    const r = lerp(lerp(R[j0][i0], R[j0][i1], ta), lerp(R[j0 + 1][i0], R[j0 + 1][i1], ta), ty);
    return { r, pesos: W[ty < 0.5 ? j0 : j0 + 1][ta < 0.5 ? i0 : i1] };
  };
  const pos = (a, y, f) => {
    const { r } = ler(y, a);
    return eixo(y).add(V(Math.sin(a) * (r + f), 0, Math.cos(a) * (r + f)));
  };
  return (a, y, f = 0) => {
    const p = pos(a, y, f);
    const du = pos(a + 0.06, y, f).sub(pos(a - 0.06, y, f));
    const dv = pos(a, Math.min(y1, y + 0.008), f).sub(pos(a, Math.max(y0, y - 0.008), f));
    const normal = new THREE.Vector3().crossVectors(du, dv).normalize();
    const fora = V(Math.sin(a), 0, Math.cos(a));
    if (normal.dot(fora) < 0) normal.negate();
    normal.lerp(fora, 0.3).normalize();
    return { p, normal, pesos: ler(y, a).pesos };
  };
}

/** Superfície vista de frente ou de trás, guardada numa tabela. */
export function superficiePlana(ctx, x0, x1, y0, y1, sentido = 1, { nx = 40, ny = 40, alisar = 4 } = {}) {
  const Z = [];
  const W = [];
  for (let j = 0; j <= ny; j += 1) {
    const lz = [];
    const lw = [];
    for (let i = 0; i <= nx; i += 1) {
      const t = ctx.noTronco(lerp(x0, x1, i / nx), lerp(y0, y1, j / ny), sentido);
      lz.push(t ? t.ponto.z : NaN);
      lw.push(t ? t.pesos : null);
    }
    Z.push(lz);
    W.push(lw);
  }
  /* Preenche os vazios com o vizinho mais próximo. */
  for (let v = 0; v < nx + ny; v += 1) {
    let falta = false;
    for (let j = 0; j <= ny; j += 1) {
      for (let i = 0; i <= nx; i += 1) {
        if (W[j][i]) continue;
        const viz = [[j, i - 1], [j, i + 1], [j - 1, i], [j + 1, i]].find(([a, b]) => W[a]?.[b]);
        if (!viz) {
          falta = true;
          continue;
        }
        Z[j][i] = Z[viz[0]][viz[1]];
        W[j][i] = W[viz[0]][viz[1]];
      }
    }
    if (!falta) break;
  }
  const base = Z.map((l) => [...l]);
  for (let v = 0; v < alisar; v += 1) {
    for (let j = 1; j < ny; j += 1) {
      for (let i = 1; i < nx; i += 1) {
        const m = (Z[j - 1][i] + Z[j + 1][i] + Z[j][i - 1] + Z[j][i + 1]) / 4;
        const z = lerp(Z[j][i], m, 0.5);
        Z[j][i] = sentido > 0 ? Math.max(base[j][i], z) : Math.min(base[j][i], z);
      }
    }
  }
  const ler = (x, y) => {
    const fx = clamp((x - x0) / (x1 - x0), 0, 1) * nx;
    const fy = clamp((y - y0) / (y1 - y0), 0, 1) * ny;
    const i = Math.min(nx - 1, Math.floor(fx));
    const j = Math.min(ny - 1, Math.floor(fy));
    const tx = fx - i;
    const ty = fy - j;
    const z = lerp(lerp(Z[j][i], Z[j][i + 1], tx), lerp(Z[j + 1][i], Z[j + 1][i + 1], tx), ty);
    return { z, pesos: W[ty < 0.5 ? j : j + 1][tx < 0.5 ? i : i + 1] };
  };
  return (x, y, f = 0) => {
    const { z, pesos } = ler(x, y);
    const e = 0.006;
    const dzx = (ler(x + e, y).z - ler(x - e, y).z) / (2 * e);
    const dzy = (ler(x, y + e).z - ler(x, y - e).z) / (2 * e);
    const normal = V(-dzx * sentido, -dzy * sentido, sentido).normalize();
    return { p: V(x, y, z).addScaledVector(normal, f), normal, pesos };
  };
}

/** Superfície em volta de um centro, medida por raios em qualquer direção. */
export function superficieEsferica(corpo, centro, alcance = 0.16) {
  const P = corpo.pontos;
  const tris = [];
  for (let i = 0; i < corpo.indices.length; i += 3) {
    const a = corpo.indices[i];
    if (P[a].distanceToSquared(centro) > alcance * alcance) continue;
    if (corpo.pesoDe(corpo.pesos[a], ehBraco) > 0.3) continue;
    tris.push(i);
  }
  const raio = new THREE.Ray();
  const toque = new THREE.Vector3();
  const medir = (d) => {
    raio.set(centro, d);
    let melhor = alcance;
    let pesos = null;
    for (const i of tris) {
      const a = corpo.indices[i];
      if (!raio.intersectTriangle(P[a], P[corpo.indices[i + 1]], P[corpo.indices[i + 2]], false, toque)) continue;
      const r = toque.distanceTo(centro);
      if (r < melhor) {
        melhor = r;
        pesos = corpo.pesos[a];
      }
    }
    return { r: melhor, pesos };
  };
  return medir;
}

/** Seção de um membro em volta do eixo de uma articulação. */
export function membro(ctx, base, nome) {
  const { corpo } = ctx;
  const m = corpo.paraModelo(base.articulacoes[nome]);
  const inv = m.clone().invert();
  const amostras = [];
  corpo.pontos.forEach((p, i) => {
    if (corpo.pesoDe(corpo.pesos[i], (n) => n === nome) < 0.5) return;
    const l = p.clone().applyMatrix4(inv);
    amostras.push({ d: -l.y, x: l.x, z: l.z, i });
  });
  const secoes = [];
  for (let k = 0; k <= 60; k += 1) {
    const d = lerp(-0.02, 0.24, k / 60);
    let lista = amostras.filter((a) => Math.abs(a.d - d) < 0.01);
    if (lista.length < 8) lista = [...amostras].sort((a, b) => Math.abs(a.d - d) - Math.abs(b.d - d)).slice(0, 24);
    const xs = lista.map((a) => a.x);
    const zs = lista.map((a) => a.z);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    secoes.push({ cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, rx: (x1 - x0) / 2, rz: (z1 - z0) / 2, lista });
  }
  for (let v = 0; v < 4; v += 1) {
    for (let k = 1; k < 60; k += 1) {
      for (const q of ["cx", "cz", "rx", "rz"]) secoes[k][q] = lerp(secoes[k][q], (secoes[k - 1][q] + secoes[k + 1][q]) / 2, 0.5);
    }
  }
  const ponto = (ang, d, f = 0) => {
    const fk = clamp((d + 0.02) / 0.26, 0, 1) * 60;
    const k = Math.min(59, Math.floor(fk));
    const t = fk - k;
    const s = (q) => lerp(secoes[k][q], secoes[k + 1][q], t);
    const dx = Math.sin(ang);
    const dz = Math.cos(ang);
    const local = V(s("cx") + dx * (s("rx") + f), -d, s("cz") + dz * (s("rz") + f));
    const normal = V(dx / s("rx"), 0, dz / s("rz")).normalize().transformDirection(m);
    let melhor = null;
    let dist = Infinity;
    for (const a of secoes[k].lista) {
      const q = (a.x - local.x) ** 2 + (a.z - local.z) ** 2;
      if (q < dist) {
        dist = q;
        melhor = a;
      }
    }
    return { p: local.applyMatrix4(m), normal, pesos: corpo.pesos[melhor.i] };
  };
  return { m, inv, ponto };
}

/** Faixa fechada em volta de uma superfície paramétrica. */
export function faixa(peca, sup, de, ate, folga, { linhas = 4, lados = 32, espessura = 0.003, tom = 1 } = {}) {
  const val = (f, a) => (typeof f === "function" ? f(a) : f);
  const grade = amostrar(lados, linhas, (u, v) => {
    const a = u * VOLTA;
    const f = typeof folga === "function" ? folga(v, a) : folga;
    return sup(a, lerp(val(de, a), val(ate, a), v), f);
  }, true);
  return placa(peca, grade, { fechada: true, espessura, tom });
}

/* ---------- tiara ---------- */

function tiara(ctx, item) {
  const pesos = ctx.corpo.porNome([["Head", 1]]);
  const centro = V(0, 1.522, -0.026);
  const volume = 1.06;
  const sup = (a, b, f = 0) => {
    /* `a` vai de uma têmpora à outra; `b` sobe pela cabeça. */
    const inc = 0.62 - b;
    const d = V(Math.sin(a), Math.cos(a) * Math.cos(inc), Math.cos(a) * Math.sin(inc));
    const p = pontoNoPenteado(d, 0.016 + f, volume);
    return { p, normal: p.clone().sub(centro).normalize(), pesos };
  };
  const meia = (a) => lerp(0.075, 0.05, Math.abs(a) / 1.6);
  const grade = amostrar(48, 3, (u, v) => {
    const a = lerp(-1.6, 1.6, u);
    return sup(a, (v * 2 - 1) * meia(a));
  });
  placa(item.lilas, grade, { espessura: 0.006 });
  friso(item.ouro, grade[0], 0.0018);
  friso(item.ouro, grade[3], 0.0018);

  /* Crista central em losango, com um V dourado embaixo. */
  const crista = amostrar(8, 10, (u, v) => {
    const b = lerp(-0.13, 0.2, v);
    const larg = 0.16 * Math.max(0.05, v < 0.4 ? v / 0.4 : (1 - v) / 0.6);
    const du = u * 2 - 1;
    return sup(du * larg, b, 0.004 + 0.004 * (1 - Math.abs(du)));
  });
  placa(item.lilas, crista, { espessura: 0.006 });
  contornar(item.ouro, crista, 0.0018);
  losango(item.ouro, sup(0, 0.02, 0.009), 0.008, 0.014, 0.004);
  friso(item.ouro, trilha([[-0.32, -0.07], [0, -0.2], [0.32, -0.07]], (a, b) => sup(a, b, 0.001), 8), 0.0022);

  /* Asas laterais acima das orelhas. */
  for (const s of [1, -1]) {
    const asa = amostrar(8, 8, (u, v) => {
      const a = s * lerp(0.95, 1.45, v);
      const larg = lerp(0.06, 0.26, Math.sin(v * Math.PI * 0.75)) * (1 - smoothstep(v, 0.85, 1) * 0.6);
      const b = lerp(-larg * 0.35, larg, u);
      return sup(a, b, 0.012 + 0.006 * v);
    });
    placa(item.lilas, asa, { espessura: 0.005 });
    contornar(item.ouro, asa, 0.0018);
  }
}

/* ---------- gola e peitilho ---------- */

function gola(ctx, item) {
  const { corpo } = ctx;
  const pescoco = criarSuperficieCorpo(corpo, (p, w) => p.y > 1.35 && corpo.pesoDe(w, ehBraco) === 0);
  const sup = superficieCilindrica(pescoco, (y) => V(0, y, -0.012), 1.372, 1.43, { ny: 16, na: 40, raio: 0.15 });
  const pesoGola = (y) => corpo.porNome([["Neck", 0.75], ["Spine2", 0.25 * (1 - smoothstep(y, 1.37, 1.4))]]);
  const g = (a, y, f) => ({ ...sup(a, y, f), pesos: pesoGola(y) });
  const topo = (a) => 1.428 - 0.028 * (1 - smoothstep(Math.abs(Math.sin(a / 2)), 0, 0.22));
  const base = (a) => 1.372 - 0.006 * Math.max(0, Math.cos(a));
  const grade = faixa(item.lilas, g, base, topo, (v) => 0.005 + 0.006 * v, { linhas: 6, lados: 48, espessura: 0.004 });
  friso(item.ouro, grade[6], 0.0022, { fechado: true });
  friso(item.ouro, grade[0], 0.002, { fechado: true });
  losango(item.ouro, g(0, 1.384, 0.008), 0.012, 0.016, 0.005);

  /* Peitilho sobre o alto do peito. */
  const frente = superficiePlana(ctx, -0.13, 0.13, 1.26, 1.38, 1, { nx: 52, ny: 30, alisar: 8 });
  const peito = corpo.porNome([["Spine2", 1]]);
  const f = (x, y, d) => {
    const c = frente(x, y, d);
    return { ...c, pesos: misturarPesos(c.pesos, peito, 0.6) };
  };
  const baixo = tabela([[0, 1.292], [0.035, 1.31], [0.075, 1.298], [0.108, 1.282]]);
  const cima = tabela([[0, 1.372], [0.03, 1.372], [0.06, 1.358], [0.1, 1.346], [0.108, 1.342]]);
  const peitilho = amostrar(48, 10, (u, v) => {
    const x = lerp(-0.108, 0.108, u);
    const ax = Math.abs(x);
    const y = lerp(baixo(ax), cima(ax), v);
    return f(x, y, 0.006 + 0.002 * Math.sin(v * Math.PI));
  });
  placa(item.lilas, peitilho, { espessura: 0.005 });
  contornar(item.ouro, peitilho, 0.0024);
  /* Desenho dourado no meio do peitilho. */
  const losangoMeio = losangoCurvo(item.lilas, f, 0, 1.33, 0.022, 0.03, 0.011);
  contornar(item.ouro, losangoMeio, 0.0018);
  for (const s of [1, -1]) {
    friso(item.ouro, trilha([[s * 0.02, 1.318], [s * 0.05, 1.322], [s * 0.098, 1.298]], (x, y) => f(x, y, 0.009), 8), 0.0016);
  }

  /* Alças por cima dos ombros até as costas. */
  const costas = superficiePlana(ctx, -0.13, 0.13, 1.14, 1.38, -1, { nx: 40, ny: 40, alisar: 6 });
  for (const s of [1, -1]) {
    const x0 = s * 0.085;
    let alto = 1.35;
    corpo.pontos.forEach((p, i) => {
      if (Math.abs(p.x - x0) < 0.006 && p.y > 1.3 && p.y < 1.42 && corpo.pesoDe(corpo.pesos[i], ehBraco) < 0.5) alto = Math.max(alto, p.y);
    });
    const a = f(x0, cima(0.085) - 0.004, 0.004);
    const b = costas(x0, 1.33, 0.005);
    const caminho = [];
    for (let k = 0; k <= 10; k += 1) {
      const t = k / 10;
      const p = a.p.clone().lerp(b.p, t);
      p.y = lerp(p.y, alto + 0.006, Math.sin(t * Math.PI));
      caminho.push({ p, normal: V(0, Math.sin(t * Math.PI), Math.cos(t * Math.PI)).normalize(), pesos: misturarPesos(a.pesos, b.pesos, t) });
    }
    for (let k = 1; k <= 12; k += 1) {
      const t = k / 12;
      caminho.push(costas(s * lerp(0.085, 0.06, t), lerp(1.33, 1.17, t), 0.005));
    }
    const alca = caminho.map((c) => [-1, 0, 1].map((l) => ({ ...c, p: c.p.clone().add(V(l * 0.012, 0, 0)) })));
    placa(item.lilas, alca, { espessura: 0.004 });
    friso(item.ouro, alca.map((l) => l[0]), 0.0016);
    friso(item.ouro, alca.map((l) => l[2]), 0.0016);
  }
}

/* ---------- top ---------- */

function top(ctx, item) {
  const { corpo } = ctx;
  const peito = corpo.porNome([["Spine2", 1]]);
  let apice = null;
  for (const p of corpo.pontos) {
    if (p.x < 0.02 || Math.abs(p.y - SEIO_PRINCESA_LILAS.y) > 0.08 || p.z < 0.08) continue;
    if (!apice || p.z > apice.z) apice = p;
  }
  const cx = apice.x;
  const cy = apice.y;
  const frente = superficiePlana(ctx, -0.135, 0.135, 1.08, 1.3, 1, { nx: 64, ny: 52, alisar: 3 });
  const f = (x, y, d) => {
    const c = frente(x, y, d);
    return { ...c, pesos: misturarPesos(c.pesos, peito, 0.7) };
  };
  const baseY = cy - 0.066;

  /* Faixa dourada sob o busto, dando a volta nas costas. */
  const tronco = superficieCilindrica(ctx.tronco, (y) => V(0, y, 0), 1.09, 1.22, { ny: 26, na: 72 });
  const faixaY = (a) => baseY - 0.004 + 0.016 * Math.max(0, -Math.cos(a)) + 0.012 * Math.abs(Math.sin(a));
  const volta = faixa(item.ouro, tronco, (a) => faixaY(a) + 0.012, (a) => faixaY(a) - 0.008, 0.004, { linhas: 3, lados: 72, espessura: 0.004 });
  friso(item.ouro, volta[3], 0.0018, { fechado: true });

  for (const s of [1, -1]) {
    /* Bojo branco que envolve cada seio. */
    const centro = V(s * (cx - 0.008), cy - 0.004, 0.065);
    const medir = superficieEsferica(corpo, centro, 0.14);
    const direcao = (az, el) => V(s * Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const colunas = 28;
    const linhas = 22;
    const amostras = [];
    for (let j = 0; j <= linhas; j += 1) {
      const vv = (j / linhas) * 2 - 1;
      const larg = Math.max(0.04, Math.sqrt(1 - vv * vv));
      const linha = [];
      for (let i = 0; i <= colunas; i += 1) {
        const uu = ((i / colunas) * 2 - 1) * larg;
        const az = 0.45 + uu * (uu > 0 ? 1.6 : 1.05);
        const el = -0.15 + vv * (vv > 0 ? 0.7 : 1.05);
        const d = direcao(az, el);
        const m = medir(d);
        linha.push({ d, r: m.pesos ? m.r : 0.07, pesos: m.pesos ?? peito, borda: Math.min(1, Math.hypot(uu, vv)) });
      }
      amostras.push(linha);
    }
    const base0 = amostras.map((l) => l.map((c) => c.r));
    for (let k = 0; k < 4; k += 1) {
      for (let j = 1; j < linhas; j += 1) {
        for (let i = 1; i < colunas; i += 1) {
          const m = (amostras[j - 1][i].r + amostras[j + 1][i].r + amostras[j][i - 1].r + amostras[j][i + 1].r) / 4;
          amostras[j][i].r = Math.max(base0[j][i], lerp(amostras[j][i].r, m, 0.5));
        }
      }
    }
    const bojo = amostras.map((l) => l.map((c) => {
      const p = centro.clone().addScaledVector(c.d, c.r + 0.004 + 0.005 * (1 - c.borda ** 2));
      if (p.x * s < 0.004) p.x = s * 0.004;
      return { p, normal: c.d.clone(), pesos: misturarPesos(c.pesos, peito, 0.7) };
    }));
    placa(item.branco, bojo, { espessura: 0.005 });
    contornar(item.ouro, bojo, 0.0026);
    /* Costura fina no meio do bojo. */
    friso(item.branco, bojo.slice(2, -2).map((l) => l[colunas / 2 + 1]), 0.0007, { afastar: 0.0002 });
    /* Aro dourado sob o bojo. */
    const aro = amostrar(20, 4, (u, v) => {
      const a = s * lerp(0.05, 1.35, u);
      const y = faixaY(a);
      const alto = y + 0.012 + 0.012 * Math.sin(u * Math.PI);
      return tronco(a, lerp(alto, y - 0.01, v), 0.0065);
    });
    placa(item.ouro, aro, { espessura: 0.004 });
  }

  /* Placa dourada central, descendo em ponta. */
  const central = amostrar(12, 14, (u, v) => {
    const y = lerp(cy - 0.004, baseY - 0.032, v);
    const larg = tabela([[0, 0.005], [0.3, 0.014], [0.68, 0.036], [1, 0.002]])(v);
    const du = u * 2 - 1;
    return f(du * larg, y, 0.009 + 0.003 * (1 - Math.abs(du)));
  });
  placa(item.ouro, central, { espessura: 0.006, tom: (u) => lerp(0.85, 1.05, 1 - Math.abs(u * 2 - 1)) });
  losango(item.ouro, f(0, cy - 0.002, 0.014), 0.02, 0.03, 0.008);
}

/* ---------- braços ---------- */

function bracadeiras(ctx, item, base) {
  for (const l of ["Left", "Right"]) {
    const mb = membro(ctx, base, `${l}Arm`);
    const d0 = 0.085;
    faixa(item.ouro, mb.ponto, d0, d0 + 0.01, 0.005, { linhas: 2, lados: 28, espessura: 0.005 });
    faixa(item.branco, mb.ponto, d0 + 0.01, d0 + 0.038, 0.0035, { linhas: 3, lados: 28 });
    faixa(item.ouro, mb.ponto, d0 + 0.038, d0 + 0.048, 0.005, { linhas: 2, lados: 28, espessura: 0.005 });
    faixa(item.lilas, mb.ponto, d0 + 0.048, d0 + 0.068, 0.0035, { linhas: 3, lados: 28 });
  }
}

function braceletes(ctx, item, base) {
  const { corpo } = ctx;
  for (const l of ["Left", "Right"]) {
    const s = l === "Left" ? 1 : -1;
    const mb = membro(ctx, base, `${l}ForeArm`);
    const mao = new THREE.Vector3().setFromMatrixPosition(corpo.paraModelo(base.articulacoes[`${l}Hand`])).applyMatrix4(mb.inv);
    const fim = -mao.y + 0.004;
    const fora = s * Math.PI / 2;
    const rel = (a) => Math.atan2(Math.sin(a - fora), Math.cos(a - fora));
    const ponta = (a) => Math.max(0, 1 - Math.abs(rel(a)) / 1.6);
    const topo = (a) => 0.05 - 0.05 * ponta(a);
    const folga = (v, a) => 0.004 + 0.01 * (1 - smoothstep(v, 0, 0.4)) * (0.4 + ponta(a));
    const guarda = faixa(item.lilas, mb.ponto, topo, fim, folga, { linhas: 18, lados: 32, espessura: 0.004 });
    friso(item.ouro, guarda[0], 0.0022, { fechado: true });

    /* Placa sobreposta perto do cotovelo. */
    const sobre = amostrar(24, 6, (u, v) => {
      const r = lerp(-1.7, 1.7, u);
      const a = fora + r;
      const d0 = topo(a) + 0.012;
      const d1 = 0.075 + 0.035 * ponta(a);
      const d = lerp(d0, Math.max(d0 + 0.01, d1), v);
      const t = (d - topo(a)) / (fim - topo(a));
      return mb.ponto(a, d, folga(t, a) + 0.003);
    });
    placa(item.lilas, sobre, { espessura: 0.003, tom: 1.08 });
    contornar(item.ouro, sobre, 0.0018);

    /* Frisos em V no antebraço e anel no pulso. */
    for (const d of [0.13]) {
      const pts = [];
      for (let k = 0; k < 32; k += 1) {
        const a = (k / 32) * VOLTA;
        pts.push(mb.ponto(a, d + 0.018 * ponta(a), 0.0055));
      }
      friso(item.ouro, pts, 0.0016, { fechado: true });
    }
    faixa(item.ouro, mb.ponto, fim - 0.018, fim - 0.01, 0.006, { linhas: 1, lados: 28, espessura: 0.003 });

    /* Luva sem dedos. */
    const mMao = corpo.paraModelo(base.articulacoes[`${l}Hand`]);
    const invMao = mMao.clone().invert();
    const indicador = new THREE.Vector3().setFromMatrixPosition(corpo.paraModelo(base.articulacoes[`${l}HandIndex1`])).applyMatrix4(invMao);
    const limite = -indicador.y + 0.006;
    const { peca, origem } = recortar(corpo, (p, w) => {
      if (p.x * s <= 0) return -1;
      const peso = corpo.pesoDe(w, (n) => n.startsWith(`${l}Hand`) || n === `${l}ForeArm`);
      if (peso < 0.5) return -1;
      const d = -p.clone().applyMatrix4(invMao).y;
      const polegar = corpo.pesoDe(w, (n) => n.startsWith(`${l}HandThumb`));
      const dedos = corpo.pesoDe(w, (n) => /Hand(Index|Middle|Ring|Pinky)[23]/.test(n));
      return Math.min(d + 0.012, limite - d, (0.6 - polegar) * 0.02, (0.4 - dedos) * 0.02);
    });
    const inicio = item.lilas.pontos.length;
    origem.forEach(({ p, n }, i) => item.lilas.vertice(p.clone().addScaledVector(n, 0.0022), peca.pesos[i], 0.95));
    for (const i of peca.indices) item.lilas.indices.push(inicio + i);
  }
}

/* ---------- quadril ---------- */

const alturaQuadril = (a) => {
  const s = Math.abs(Math.sin(a));
  const meio = Math.cos(a) >= 0 ? 0.905 : 0.925;
  return lerp(meio, 0.965, s ** 0.8);
};

function calcinha(ctx, item) {
  const { corpo } = ctx;
  const eixo = -0.02;
  const quadril = superficieCilindrica(ctx.tronco, (y) => V(0, y, eixo), 0.8, 1.0, { ny: 40, na: 72 });
  const quadrilPeso = corpo.porNome([["Hips", 1]]);
  const q = (a, y, f) => {
    const c = quadril(a, y, f);
    return { ...c, pesos: misturarPesos(c.pesos, quadrilPeso, 0.35) };
  };
  const topoEm = (x, sentido) => {
    let y = alturaQuadril(sentido > 0 ? 0 : Math.PI);
    for (let i = 0; i < 4; i += 1) {
      const t = ctx.noTronco(Math.abs(x), y, sentido);
      if (!t) break;
      y = alturaQuadril(Math.atan2(t.ponto.x, t.ponto.z - eixo));
    }
    return y - 0.01;
  };
  const grade = gradeDaTanga(corpo, {
    topoFrente: (x) => topoEm(x, 1),
    topoCostas: (x) => topoEm(x, -1),
    frente: 0.13, costas: 0.135, gancho: 0.03, folga: 0.004, linhas: 64, colunas: 24, curvaFrente: 1.15, curvaCostas: 0.75,
  });
  montarTanga(item.branco, grade, 0.0025);

  /* Viés lilás nas bordas das pernas. */
  const nc = grade[0].length - 1;
  const naLinha = (linha, i) => {
    const k = Math.min(nc - 1, Math.floor(i));
    const t = i - k;
    const a = linha[k];
    const b = linha[k + 1];
    return { p: a.p.clone().lerp(b.p, t), normal: a.normal.clone().lerp(b.normal, t).normalize(), pesos: t < 0.5 ? a.pesos : b.pesos };
  };
  for (const lado of [0, 1]) {
    const vies = [];
    for (let j = 1; j < grade.length - 1; j += 1) {
      const linha = grade[j];
      const meia = linha[0].p.distanceTo(linha[nc / 2].p);
      const cols = clamp((0.016 / Math.max(0.01, meia)) * (nc / 2), 1.5, 5);
      const pts = [];
      for (let k = 0; k <= 3; k += 1) {
        const i = (cols * k) / 3;
        const c = naLinha(linha, lado ? nc - i : i);
        c.p.addScaledVector(c.normal, 0.0022);
        pts.push(c);
      }
      vies.push(pts);
    }
    placa(item.lilas, vies, { espessura: 0.002 });
  }

  /* Cós branco em volta do quadril. */
  const cos = faixa(item.branco, q, (a) => alturaQuadril(a) + 0.012, (a) => alturaQuadril(a) - 0.03, 0.007, { linhas: 4, lados: 72, espessura: 0.006 });
  friso(item.ouro, cos[0], 0.0024, { fechado: true });
  for (const a of [0, Math.PI]) losango(item.ouro, q(a, alturaQuadril(a) + 0.004, 0.01), 0.026, 0.036, 0.01);

  /* V dourado na frente. */
  const frente = superficiePlana(ctx, -0.13, 0.13, 0.8, 0.96, 1, { nx: 40, ny: 32 });
  const vf = (x, y) => {
    const c = frente(x, y, 0.0085);
    return { ...c, pesos: misturarPesos(c.pesos, quadrilPeso, 0.3) };
  };
  friso(item.ouro, trilha([[-0.085, 0.895], [0, 0.835], [0.085, 0.895]], vf, 12), 0.0022);

  /* Placas lilás nos lados do quadril, com uma aba dourada. */
  for (const s of [1, -1]) {
    const l = s > 0 ? "Left" : "Right";
    const coxa = corpo.porNome([[`${l}UpLeg`, 0.45], ["Hips", 0.55]]);
    const lado = (a, y, f) => ({ ...quadril(s * a, y, f), pesos: coxa });
    const aba = amostrar(16, 8, (u, v) => {
      const a = lerp(1.0, 2.05, u);
      const y0 = alturaQuadril(a) - 0.015;
      const y1 = y0 - lerp(0.07, 0.1, smoothstep(u, 0, 0.4)) + 0.02 * smoothstep(u, 0.7, 1);
      return lado(a, lerp(y0, y1, v), 0.006 + 0.01 * v);
    });
    placa(item.lilas, aba, { espessura: 0.004 });
    contornar(item.ouro, aba, 0.0018);
    const ouro = amostrar(8, 4, (u, v) => {
      const a = lerp(1.35, 1.85, u);
      const y0 = alturaQuadril(a) - 0.028;
      return lado(a, y0 - v * 0.03, 0.011 + 0.003 * v);
    });
    placa(item.ouro, ouro, { espessura: 0.004 });
  }
}

/* ---------- botas ---------- */

const PE = [
  { z: -0.068, w: 0.001, h: 0.03 },
  { z: -0.065, w: 0.012, h: 0.05 },
  { z: -0.058, w: 0.023, h: 0.072 },
  { z: -0.046, w: 0.031, h: 0.088 },
  { z: -0.02, w: 0.034, h: 0.092 },
  { z: 0.01, w: 0.035, h: 0.086 },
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

function secaoPe(z) {
  let i = PE.findIndex((s) => s.z > z);
  if (i <= 0) i = i === 0 ? 1 : PE.length - 1;
  const a = PE[i - 1];
  const b = PE[i];
  const t = clamp((z - a.z) / (b.z - a.z), 0, 1);
  return { w: lerp(a.w, b.w, t) * 1.08, h: lerp(a.h, b.h, t) };
}

/** Eixo de cada perna medido na própria malha. */
function eixoDaPerna(corpo, s) {
  const tabelaEixo = [];
  for (let y = 0.06; y <= 0.7; y += 0.02) {
    const pts = corpo.pontos.filter((p, i) => p.x * s > 0 && Math.abs(p.y - y) < 0.02 && corpo.pesoDe(corpo.pesos[i], ehBraco) === 0);
    if (pts.length < 6) continue;
    const xs = pts.map((p) => p.x);
    const zs = pts.map((p) => p.z);
    tabelaEixo.push({ y, x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 });
  }
  for (let v = 0; v < 6; v += 1) {
    for (let i = 1; i < tabelaEixo.length - 1; i += 1) {
      for (const k of ["x", "z"]) tabelaEixo[i][k] = lerp(tabelaEixo[i][k], (tabelaEixo[i - 1][k] + tabelaEixo[i + 1][k]) / 2, 0.5);
    }
  }
  const fx = tabela(tabelaEixo.map((e) => [e.y, e.x]));
  const fz = tabela(tabelaEixo.map((e) => [e.y, e.z]));
  return (y) => V(fx(y), y, fz(y));
}

function botas(ctx, item, base) {
  const { corpo } = ctx;
  for (const l of ["Left", "Right"]) {
    const s = l === "Left" ? 1 : -1;
    const sup = criarSuperficieCorpo(corpo, (p, w) => p.x * s > 0 && p.y < 0.75 && corpo.pesoDe(w, ehBraco) === 0);
    const perna = superficieCilindrica(sup, eixoDaPerna(corpo, s), 0.07, 0.68, { ny: 90, na: 40, raio: 0.3 });
    /* Ângulo espelhado: positivo para fora da perna. */
    const P = (a, y, f) => perna(s * a, y, f);
    const F = 0.0045;
    const dobra = (a) => Math.abs(Math.cos(a));
    const topo = (a) => TOPO_BOTA + 0.025 * (1 - dobra(a)) - 0.01 * dobra(a);

    const cano = faixa(item.branco, P, topo, 0.07, (v) => F + 0.003 * (1 - smoothstep(v, 0, 0.08)), { linhas: 56, lados: 40, espessura: 0.005 });
    friso(item.ouro, cano[0], 0.003, { fechado: true });
    for (const a of [0, Math.PI]) losango(item.ouro, P(a, topo(a) - 0.004, F + 0.006), 0.022, 0.034, 0.008);

    /* Faixa lilás em volta do joelho. */
    const joelhoCima = (a) => JOELHO + 0.07 + 0.03 * (1 - dobra(a));
    const joelhoBaixo = (a) => JOELHO - 0.03 + 0.02 * (1 - dobra(a));
    const joelheira = faixa(item.lilas, P, joelhoCima, joelhoBaixo, F + 0.003, { linhas: 8, lados: 40 });
    friso(item.ouro, joelheira[0], 0.0022, { fechado: true });
    friso(item.ouro, joelheira[8], 0.0028, { fechado: true });

    /* Losango da frente do joelho. */
    losangoCurvo(item.ouro, P, 0, JOELHO - 0.005, 0.95, 0.1, F + 0.007);
    losangoCurvo(item.lilas, P, 0, JOELHO, 0.7, 0.08, F + 0.012);
    /* Losango dourado atrás do joelho. */
    losangoCurvo(item.ouro, P, Math.PI, JOELHO - 0.05, 0.55, 0.045, F + 0.008);
    /* Frisos laterais do joelho. */
    for (const lado of [1, -1]) {
      friso(item.ouro, trilha([[lado * 0.5, JOELHO + 0.05], [lado * 1.5, JOELHO + 0.02], [lado * 2.4, JOELHO - 0.02]], (a, y) => P(a, y, F + 0.008), 8), 0.0022);
    }

    /* Listras lilás na canela. */
    for (const lado of [1, -1]) {
      const listra = amostrar(4, 20, (u, v) => {
        const y = lerp(0.4, 0.17, v);
        const meia = lerp(0.02, 0.2, smoothstep(v, 0, 0.25));
        const a = lado * (1.15 + (u * 2 - 1) * meia);
        return P(a, y, F + 0.002);
      });
      placa(item.lilas, listra, { espessura: 0.002 });
    }

    /* Tornozeleira dourada em V invertido. */
    const torn = (a) => 0.15 + 0.035 * dobra(a);
    faixa(item.ouro, P, (a) => torn(a) + 0.018, (a) => torn(a) - 0.012, (v) => F + 0.008 + 0.003 * v, { linhas: 3, lados: 40, espessura: 0.006 });
    losango(item.ouro, P(0, torn(0) + 0.004, F + 0.013), 0.014, 0.022, 0.006);

    peDaBota(ctx, item, base, l);
  }
}

function peDaBota(ctx, item, base, l) {
  const { corpo } = ctx;
  const m = corpo.paraModelo(base.articulacoes[`${l}Foot`]);
  const pesar = (z) => {
    const ponta = smoothstep(z, 0.07, 0.11);
    return corpo.porNome([[`${l}Foot`, 1 - ponta], [`${l}ToeBase`, ponta]]);
  };
  const ponto = (x, y, z) => V(x, CHAO_PE + y, z).applyMatrix4(m);
  const z0 = PE[0].z;
  const z1 = PE[PE.length - 1].z;
  const sola = (z) => lerp(0.03, 0.01, smoothstep(z, -0.01, 0.05));
  const fecha = (z) => smoothstep(Math.min(z - z0, z1 - z), 0, 0.012);

  const cabedal = (z, a, extra = 0) => {
    const { w, h } = secaoPe(z);
    const b0 = sola(z) - 0.003;
    const c = Math.cos(a);
    const sn = Math.sin(a);
    const alto = Math.max(0.004, h - b0);
    const abre = c > 0 ? 0.75 : 0.25;
    const y = c > 0 ? b0 + alto * 0.3 + alto * 0.7 * c ** 0.8 : b0 + alto * 0.3 * (1 + c);
    const x = Math.sign(sn) * Math.abs(sn) ** abre * (w + extra);
    return [x, lerp(b0 + alto * 0.3, y + extra * Math.max(0, c), lerp(0.15, 1, fecha(z)))];
  };
  const tuboPe = (peca, forma, de = z0, ate = z1, n = 56) => {
    let anterior = null;
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      const z = lerp(de, ate, lerp(t, 0.5 - 0.5 * Math.cos(t * Math.PI), 0.6));
      const w = pesar(z);
      const anel = [];
      for (let k = 0; k < 24; k += 1) {
        const [x, y] = forma(z, (k / 24) * VOLTA);
        anel.push(peca.vertice(ponto(x, y, z), w));
      }
      if (anterior) peca.ligar(anterior, anel);
      else peca.tampar(anel, true);
      anterior = anel;
    }
    peca.tampar(anterior, false);
  };
  tuboPe(item.branco, (z, a) => cabedal(z, a));
  tuboPe(item.ouro, (z, a) => {
    const { w } = secaoPe(z);
    const f = fecha(z);
    const h = sola(z) * lerp(0.2, 1, f);
    const c = Math.cos(a);
    const sn = Math.sin(a);
    return [Math.sign(sn) * Math.abs(sn) ** 0.5 * (w + 0.003 * f), sola(z) / 2 + Math.sign(c) * Math.abs(c) ** 0.5 * (h / 2)];
  });

  const noPe = (z, a, extra) => {
    const [x, y] = cabedal(z, a, extra);
    const normal = V(Math.sin(a), Math.cos(a), 0).transformDirection(m);
    return { p: ponto(x, y, z), normal, pesos: pesar(z) };
  };
  /* Calcanhar lilás. */
  tuboPe(item.lilas, (z, a) => cabedal(z, a, 0.0018), z0, -0.008, 24);
  const bordaCalcanhar = [];
  for (let k = 0; k <= 24; k += 1) bordaCalcanhar.push(noPe(-0.008, lerp(-1.8, 1.8, k / 24), 0.003));
  friso(item.ouro, bordaCalcanhar, 0.0022);
  /* Faixas lilás nas laterais do peito do pé. */
  for (const lado of [1, -1]) {
    const faixaPe = amostrar(4, 12, (u, v) => noPe(lerp(0.0, 0.12, v), lado * lerp(0.75, 1.35, u) + lado * 0.2 * v, 0.0018));
    placa(item.lilas, faixaPe, { espessura: 0.002 });
  }
  /* Frisos dourados no peito do pé e na biqueira. */
  for (const z of [0.06, 0.125]) {
    const pts = [];
    for (let k = 0; k <= 20; k += 1) {
      const a = lerp(-1.6, 1.6, k / 20);
      pts.push(noPe(z + 0.012 * Math.abs(Math.sin(a)), a, 0.003));
    }
    friso(item.ouro, pts, 0.0022);
  }
}

/* ---------- montagem ---------- */

/**
 * Armadura da princesa lilás vestida no corpo liso.
 * @param {ReturnType<typeof import("./malha-manequim.js").criarManequimLowPoly>} base
 * @param {THREE.SkinnedMesh} malhaCorpo
 * @returns {Record<string, THREE.SkinnedMesh[]>} malhas de cada item do inventário
 */
export function criarTrajePrincesaLilas(base, malhaCorpo) {
  const ctx = criarContexto(base, malhaCorpo);
  const materiais = {
    branco: new THREE.MeshStandardMaterial({ color: 0xf2eff2, vertexColors: true, roughness: 0.3, metalness: 0.05, side: THREE.DoubleSide }),
    lilas: new THREE.MeshStandardMaterial({ color: 0x9a6cc4, vertexColors: true, roughness: 0.32, metalness: 0.35, side: THREE.DoubleSide }),
    ouro: new THREE.MeshStandardMaterial({ color: 0xd6aa72, vertexColors: true, roughness: 0.3, metalness: 0.6, side: THREE.DoubleSide }),
  };
  base.disposaveis.push(...Object.values(materiais));

  const montagens = [
    ["tiara-lilas", (item) => tiara(ctx, item)],
    ["gola-lilas", (item) => gola(ctx, item)],
    ["top-lilas", (item) => top(ctx, item)],
    ["bracadeiras-lilas", (item) => bracadeiras(ctx, item, base)],
    ["braceletes-lilas", (item) => braceletes(ctx, item, base)],
    ["calcinha-lilas", (item) => calcinha(ctx, item)],
    ["botas-lilas", (item) => botas(ctx, item, base)],
  ];
  const malhas = {};
  for (const [id, montar] of montagens) {
    const item = { branco: criarPeca(), lilas: criarPeca(), ouro: criarPeca() };
    montar(item);
    malhas[id] = Object.entries(item)
      .filter(([, peca]) => peca.pontos.length)
      .map(([nome, peca]) => vestirPeca(base, malhaCorpo, `${id}-${nome}`, peca.geometria(), materiais[nome]));
  }
  return malhas;
}
