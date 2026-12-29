import * as THREE from "three";
import { SEIO_CHEFE } from "./corpo-chefe.js";
import { criarPeca, misturarPesos, vestirPeca } from "./peca-vestida.js";
import { gradeDaTanga } from "./tanga-continua.js";
import { criarContexto, tubo } from "./traje-ossos.js";

const { lerp } = THREE.MathUtils;
const VOLTA = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const COR = {
  madeira: new THREE.Color(0xa8713f),
  clara: new THREE.Color(0xc9955c),
  escura: new THREE.Color(0x2a211c),
  branca: new THREE.Color(0xe6dcc6),
  prata: new THREE.Color(0xb8b4aa),
};

/* ---------- textura do trançado de contas ---------- */

/** Regiões do atlas: [x, y, largura, altura] em fração. */
const ATLAS = {
  top: [0, 0, 0.5, 0.5],
  tanga: [0.5, 0, 0.5, 0.5],
  pingente: [0, 0.5, 0.5, 0.5],
  faixa: [0.5, 0.5, 0.5, 0.5],
};

function desenharContas() {
  const lado = 512;
  const canvas = document.createElement("canvas");
  canvas.width = lado * 2;
  canvas.height = lado * 2;
  const ctx = canvas.getContext("2d");
  const tons = { m: "#a8713f", c: "#c48c52", e: "#2b221d", b: "#e2d6bd", p: "#9c988e", o: "#c46a2a" };
  const regiao = (nome, colunas, linhas, padrao) => {
    const [ax, ay] = ATLAS[nome];
    const x0 = ax * lado * 2;
    const y0 = ay * lado * 2;
    ctx.fillStyle = "#1c1511";
    ctx.fillRect(x0, y0, lado, lado);
    const w = lado / colunas;
    const h = lado / linhas;
    for (let j = 0; j < linhas; j += 1) {
      for (let i = 0; i < colunas; i += 1) {
        const cor = tons[padrao(i / (colunas - 1), j / (linhas - 1), i, j)];
        const cx = x0 + (i + 0.5) * w;
        const cy = y0 + (j + 0.5) * h;
        ctx.fillStyle = cor;
        ctx.beginPath();
        ctx.ellipse(cx, cy, w * 0.47, h * 0.47, 0, 0, VOLTA);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 240, 220, 0.22)";
        ctx.beginPath();
        ctx.ellipse(cx - w * 0.12, cy - h * 0.14, w * 0.18, h * 0.16, 0, 0, VOLTA);
        ctx.fill();
      }
    }
  };
  /* Top: listras escuras e um losango claro embaixo. */
  regiao("top", 22, 26, (u, v, i, j) => {
    if (v > 0.7 && v < 0.92 && Math.abs(u - 0.5) < 0.2) {
      const d = Math.abs(u - 0.5) / 0.2 + Math.abs(v - 0.81) / 0.11;
      return d < 0.6 ? "b" : d < 1 ? "p" : "e";
    }
    if (v > 0.7) return "e";
    return Math.floor(j / 3) % 2 ? "e" : (i + j) % 5 ? "m" : "c";
  });
  /* Tanga: painel escuro com desenho laranja e barra clara. */
  regiao("tanga", 26, 26, (u, v, i, j) => {
    const dx = Math.abs(u - 0.5);
    if (dx < 0.27 && v > 0.06 && v < 0.58) {
      if (v > 0.5) return i % 2 ? "b" : "e";
      const d = dx / 0.14 + Math.abs(v - 0.28) / 0.15;
      if (d < 0.45) return "o";
      if (d > 0.8 && d < 1.15) return "c";
      return "e";
    }
    if (dx < 0.32 && v > 0.03 && v < 0.63) return "e";
    return (i + j) % 4 ? "m" : "c";
  });
  /* Pingente quadrado com molduras. */
  regiao("pingente", 14, 16, (u, v) => {
    const d = Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5));
    if (d < 0.1) return "o";
    if (d < 0.18) return "c";
    if (d < 0.28) return "e";
    if (d < 0.36) return "p";
    if (d < 0.44) return "e";
    return "m";
  });
  /* Faixa comprida com blocos alternados. */
  regiao("faixa", 8, 24, (u, v, i, j) => (Math.floor(j / 6) % 2 ? (j % 6 === 3 ? "c" : "e") : (i + j) % 3 ? "m" : "c"));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Painel com coordenadas de textura num atlas. */
export function criarPainel(atlas = ATLAS) {
  const peca = criarPeca();
  const uvs = [];
  const vertice = (p, w, nome, u, v) => {
    const [ax, ay, aw, ah] = atlas[nome];
    const m = 0.004;
    uvs.push(ax + m + u * (aw - 2 * m), 1 - (ay + m + v * (ah - 2 * m)));
    return peca.vertice(p, w);
  };
  const geometria = () => {
    const geo = peca.geometria();
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    return geo;
  };
  return { peca, vertice, geometria };
}

/* ---------- contas soltas ---------- */

/** Conta redonda. */
export function conta(peca, c, r, pesos, cor, escala = [1, 1, 1]) {
  peca.juntar(new THREE.SphereGeometry(r, 7, 5).scale(...escala).translate(c.x, c.y, c.z), pesos, cor);
}

/** Fio de contas ao longo de um caminho. */
function fioDeContas(peca, pontos, pesos, r, corEm) {
  const curva = new THREE.CatmullRomCurve3(pontos);
  const n = Math.max(2, Math.round(curva.getLength() / (r * 1.8)));
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const w = typeof pesos === "function" ? pesos(Math.round(t * (pontos.length - 1))) : pesos;
    conta(peca, curva.getPointAt(t), r, w, typeof corEm === "function" ? corEm(t, i) : corEm);
  }
}

/** Tubo colorido. */
export function tuboCor(peca, pontos, raio, pesos, cor, lados = 6) {
  const inicio = peca.cores.length;
  tubo(peca, pontos, raio, pesos, { lados });
  for (let i = inicio; i < peca.cores.length; i += 1) peca.cores[i] = cor.clone().multiplyScalar(peca.cores[i]);
}

/* ---------- painéis sobre a pele ---------- */

/**
 * Painel assentado na pele. `mapa(u, v)` dá o ponto (x, y) visto de frente ou de trás.
 * Devolve a grade de pontos já afastados da pele.
 */
export function painelNoCorpo(ctx, item, nome, mapa, { sentido = 1, colunas = 14, linhas = 14, folga = 0.004, rigidez = 0 } = {}) {
  const tocar = (x, y) => ctx.noTronco(x, y, sentido);
  const grade = [];
  for (let j = 0; j <= linhas; j += 1) {
    const linha = [];
    for (let i = 0; i <= colunas; i += 1) {
      const [x, y] = mapa(i / colunas, j / linhas);
      let t = tocar(x, y);
      if (!t) t = tocar(x * 0.9, y) ?? linha[i - 1]?.toque ?? grade[j - 1]?.[i].toque;
      const n = t.normal.clone().lerp(V(0, 0, sentido), 0.5).normalize();
      linha.push({ toque: { ...t, normal: n }, p: t.ponto.clone().addScaledVector(n, folga), x, y });
    }
    grade.push(linha);
  }
  /* Alisa a profundidade sem deixar o painel afundar na pele. */
  const base = grade.map((l) => l.map((c) => c.p.clone()));
  for (let k = 0; k < 6; k += 1) {
    for (let j = 0; j <= linhas; j += 1) {
      for (let i = 0; i <= colunas; i += 1) {
        const viz = [grade[j - 1]?.[i], grade[j + 1]?.[i], grade[j][i - 1], grade[j][i + 1]].filter(Boolean);
        const m = viz.reduce((s, c) => s.add(c.p), new THREE.Vector3()).divideScalar(viz.length);
        const c = grade[j][i];
        c.p.lerp(m, 0.4);
        const n = c.toque.normal;
        const falta = base[j][i].clone().sub(c.p).dot(n);
        if (falta > 0) c.p.addScaledVector(n, falta);
      }
    }
  }
  const centro = grade[Math.floor(linhas / 2)][Math.floor(colunas / 2)].toque.pesos;
  const pesar = (c) => (rigidez ? misturarPesos(c.toque.pesos, centro, rigidez) : c.toque.pesos);
  montarGrade(item.painel, nome, grade, pesar);
  for (const l of grade) for (const c of l) c.pesos = pesar(c);
  return grade;
}

/** Grade de um painel com espessura. */
export function montarGrade(painel, nome, grade, pesar, espessura = 0.0025, vDe = (j) => j / (grade.length - 1)) {
  const linhas = grade.length - 1;
  const colunas = grade[0].length - 1;
  const frente = [];
  const tras = [];
  for (let j = 0; j <= linhas; j += 1) {
    const f = [];
    const t = [];
    for (let i = 0; i <= colunas; i += 1) {
      const c = grade[j][i];
      const w = pesar(c);
      const n = c.toque?.normal ?? c.normal;
      f.push(painel.vertice(c.p, w, nome, i / colunas, vDe(j)));
      t.push(painel.vertice(c.p.clone().addScaledVector(n, -espessura), w, nome, i / colunas, vDe(j)));
    }
    if (j) {
      painel.peca.ligar(frente[j - 1], f, false);
      painel.peca.ligar(t, tras[j - 1], false);
    }
    frente.push(f);
    tras.push(t);
  }
  const borda = [];
  for (let i = 0; i < colunas; i += 1) borda.push([0, i]);
  for (let j = 0; j < linhas; j += 1) borda.push([j, colunas]);
  for (let i = colunas; i > 0; i -= 1) borda.push([linhas, i]);
  for (let j = linhas; j > 0; j -= 1) borda.push([j, 0]);
  painel.peca.ligar(borda.map(([j, i]) => frente[j][i]), borda.map(([j, i]) => tras[j][i]));
}

/** Contorno de contas em volta de um painel. */
function contornar(item, grade, r = 0.0024) {
  const linhas = grade.length - 1;
  const colunas = grade[0].length - 1;
  const lados = [
    grade[0],
    grade.map((l) => l[colunas]),
    [...grade[linhas]].reverse(),
    grade.map((l) => l[0]).reverse(),
  ];
  for (const lado of lados) {
    const pts = lado.map((c) => c.p.clone().addScaledVector(c.toque?.normal ?? c.normal, 0.0008));
    fioDeContas(item.contas, pts, (i) => lado[i].pesos, r, (t, i) => (i % 3 ? COR.clara : COR.madeira));
  }
}

/** Painel plano pendurado, preso a um único conjunto de pesos. */
function painelSolto(item, nome, topo, largura, altura, normal, pesos, { colunas = 4, linhas = 6 } = {}) {
  const n = normal.clone().normalize();
  const lado = new THREE.Vector3().crossVectors(V(0, 1, 0), n).normalize();
  const baixo = new THREE.Vector3().crossVectors(lado, n).normalize();
  const grade = [];
  for (let j = 0; j <= linhas; j += 1) {
    const l = [];
    for (let i = 0; i <= colunas; i += 1) {
      const p = topo.clone().addScaledVector(lado, (i / colunas - 0.5) * largura).addScaledVector(baixo, (j / linhas) * altura);
      l.push({ p, normal: n, pesos });
    }
    grade.push(l);
  }
  montarGrade(item.painel, nome, grade, () => pesos, 0.004);
  return { grade, baixo, lado, n, fim: topo.clone().addScaledVector(baixo, altura) };
}

/* ---------- top ---------- */

/** Ponto mais à frente de cada seio. */
function frenteDoSeio(ctx, lado) {
  let melhor = null;
  for (const p of ctx.corpo.pontos) {
    if (p.x * lado < 0.02 || Math.abs(p.y - SEIO_CHEFE.y) > 0.08 || p.z < 0.08) continue;
    if (!melhor || p.z > melhor.z) melhor = p;
  }
  return melhor.clone();
}

function topChefe(ctx, item) {
  const faixa = SEIO_CHEFE.y - 0.04;
  let topo = null;
  const pontas = [];
  for (const s of [1, -1]) {
    const f = frenteDoSeio(ctx, s);
    const cx = Math.abs(f.x) + 0.004;
    const cy = f.y;
    const apice = [cx + 0.004, cy + 0.058];
    const baseY = cy - 0.036;
    topo = apice;
    const grade = painelNoCorpo(ctx, item, "top", (u, v) => {
      const meia = lerp(0.004, 0.038, v ** 0.9);
      const x = lerp(apice[0], cx, v) + (u - 0.5) * 2 * meia;
      const y = lerp(apice[1], baseY, v) + (u - 0.5) * 0.008 * v;
      return [s * x, y];
    }, { colunas: 12, linhas: 14, folga: 0.0045, rigidez: 0.6 });
    contornar(item, grade);
    const ponta = grade[0][6];
    conta(item.contas, ponta.p.clone().add(V(0, 0.004, 0.002)), 0.0045, ponta.pesos, COR.prata, [1, 1.3, 1]);
    /* Corda que liga a base do top à faixa das costas. */
    pontas.push(grade[13][12]);
  }
  /* Faixa que sai de um lado do top, passa pelas costas e chega ao outro. */
  const [esq, dir] = pontas;
  const a0 = Math.atan2(esq.p.x, esq.p.z);
  const a1 = VOLTA + Math.atan2(dir.p.x, dir.p.z);
  const ponta = (c) => ({ ponto: c.p.clone().addScaledVector(c.toque.normal, -0.003), normal: c.toque.normal, pesos: c.pesos });
  const costas = [ponta(esq)];
  for (let k = 1; k < 60; k += 1) {
    const t = k / 60;
    const ang = lerp(a0, a1, t);
    const borda = Math.min(t, 1 - t);
    const y0 = t < 0.5 ? esq.p.y : dir.p.y;
    const y = lerp(y0, faixa + 0.02 * Math.max(0, -Math.cos(ang)), Math.min(1, borda * 6));
    const d = V(Math.sin(ang), 0, Math.cos(ang));
    /* De fora para dentro, para a corda passar por cima do busto. */
    const toque = ctx.tronco.tocar(V(0, y, 0).addScaledVector(d, 0.5), d.clone().negate());
    if (toque) costas.push(toque);
  }
  costas.push(ponta(dir));
  ctx.corda(costas, { raio: 0.0024 });
  ctx.no(ctx.noTronco(0, faixa + 0.02, -1), 1.5);
  /* Alça que sobe reta até o pescoço e amarra atrás. */
  const altura = 1.392;
  for (const s of [1, -1]) {
    const chegada = ctx.emVolta(ctx.tronco, V(0, altura, -0.012), s * 0.8);
    if (!chegada) continue;
    const toques = [];
    for (let k = 0; k < 20; k += 1) {
      const t = k / 20;
      const toque = ctx.noTronco(lerp(s * topo[0], chegada.ponto.x, t), lerp(topo[1] + 0.004, altura, t), 1);
      if (toque) toques.push({ ...toque, ponto: toque.ponto.clone() });
    }
    /* A corda fica esticada sobre as curvas do peito. */
    for (let v = 0; v < 8; v += 1) {
      for (let i = 1; i < toques.length - 1; i += 1) {
        const m = (toques[i - 1].ponto.z + toques[i + 1].ponto.z) / 2;
        toques[i].ponto.z = Math.max(toques[i].ponto.z, m);
      }
    }
    for (let k = 0; k <= 14; k += 1) {
      const toque = ctx.emVolta(ctx.tronco, V(0, altura, -0.012), s * lerp(0.8, Math.PI, k / 14));
      if (toque) toques.push(toque);
    }
    ctx.corda(toques, { raio: 0.0022 });
  }
  ctx.no(ctx.noTronco(0, altura, -1), 1.1);
}

/* ---------- tanga ---------- */

const alturaTanga = (ang) => {
  const s = Math.abs(Math.sin(ang));
  const meio = Math.cos(ang) >= 0 ? 0.9 : 0.925;
  return lerp(meio, 0.985, s ** 0.9);
};

function tangaEm(ctx, x, sentido) {
  let y = alturaTanga(sentido > 0 ? 0 : Math.PI);
  for (let i = 0; i < 4; i += 1) {
    const t = ctx.noTronco(Math.abs(x), y, sentido);
    if (!t) break;
    y = alturaTanga(Math.atan2(t.ponto.x, t.ponto.z + 0.01));
  }
  return y;
}

function tangaChefe(ctx, item) {
  ctx.volta(ctx.tronco, (ang) => V(0, alturaTanga(ang), -0.01), { raio: 0.0024 }, 64);
  /* Uma peça só, da frente às costas, passando por baixo da virilha. */
  const grade = gradeDaTanga(ctx.corpo, {
    topoFrente: (x) => tangaEm(ctx, x, 1) + 0.002,
    topoCostas: (x) => tangaEm(ctx, x, -1) + 0.002,
    frente: 0.1, costas: 0.095, gancho: 0.024, folga: 0.0045, linhas: 56,
  });
  /* O desenho aparece na frente e nas costas. */
  montarGrade(item.painel, "tanga", grade, (c) => c.pesos, 0.0025, (j) => {
    const t = grade[j][0].t;
    return t <= 1 ? t : 2 - t;
  });
  contornar(item, grade, 0.0023);
}

/* ---------- colar ---------- */

function colarChefe(ctx, item) {
  const peito = ctx.corpo.porNome([["Spine2", 1]]);
  /* Gola de contas em volta do pescoço, mais baixa na frente. */
  const gola = [];
  for (let k = 0; k <= 40; k += 1) {
    const ang = lerp(-Math.PI, Math.PI, k / 40);
    const y = 1.39 - 0.035 * Math.max(0, Math.cos(ang)) ** 1.5;
    const t = ctx.emVolta(ctx.tronco, V(0, y, -0.012), ang);
    if (t) gola.push({ t, ang });
  }
  ctx.corda(gola.map((g) => g.t), { raio: 0.0018 });
  for (const { t, ang } of gola) {
    const a = Math.abs(ang);
    if (a > 1.25 || a < 0.12) continue;
    const c = ctx.afastar(t, 0.005);
    const comp = lerp(0.022, 0.01, a / 1.25);
    const dir = V(t.normal.x * 0.3, -1, t.normal.z * 0.3).normalize();
    const cor = Math.round(a * 20) % 3 === 0 ? COR.escura : COR.madeira;
    tuboCor(item.contas, [c.clone().addScaledVector(dir, -comp * 0.4), c.clone().addScaledVector(dir, comp * 0.6)], 0.0028, t.pesos, cor, 5);
  }

  const inicio = ctx.noTronco(0, 1.352, 1);
  if (!inicio) return;
  /* O pingente desce pelo meio do peito, apoiado entre os seios. */
  const apoio = (y) => {
    const t = ctx.noTronco(0, y, 1);
    let z = t ? t.ponto.z : 0.06;
    for (const dx of [-0.016, 0.016]) {
      const l = ctx.noTronco(dx, y, 1);
      if (l) z = Math.max(z, l.ponto.z);
    }
    return z + 0.006;
  };
  const y0 = 1.35;
  const y1 = 1.305;
  const z0 = apoio(y0);
  const z1 = Math.max(apoio(y1), z0 + 0.008);
  const n1 = V(0, (z1 - z0) / (y0 - y1), 1).normalize();
  const pingente = painelSolto(item, "pingente", V(0, y0, z0), 0.036, Math.hypot(y0 - y1, z1 - z0), n1, peito);
  contornar(item, pingente.grade, 0.002);
  /* Contas brancas sob o pingente. */
  for (let i = -2; i <= 2; i += 1) {
    const c = pingente.fim.clone().add(V(i * 0.0065, -0.002, 0));
    tuboCor(item.contas, [c, c.clone().add(V(0, -0.012, 0.002))], 0.0026, peito, COR.branca, 6);
  }
  /* Fios compridos até a faixa pendurada. */
  const yFim = 1.19;
  const zFim = apoio(yFim);
  const topoFaixa = V(0, yFim, zFim);
  for (let i = -2; i <= 2; i += 1) {
    const a = pingente.fim.clone().add(V(i * 0.0065, -0.014, 0.002));
    const b = topoFaixa.clone().add(V(i * 0.004, 0, 0));
    const pts = [];
    for (let k = 0; k <= 8; k += 1) {
      const p = a.clone().lerp(b, k / 8);
      p.z = Math.max(p.z, apoio(p.y));
      pts.push(p);
    }
    fioDeContas(item.contas, pts, peito, 0.0018, (t, k) => (k % 4 ? COR.madeira : COR.escura));
  }
  /* A faixa desce encostada no corpo. */
  const altura = 0.07;
  let zBaixo = apoio(yFim - altura);
  for (let k = 1; k < 6; k += 1) {
    const t = k / 6;
    zBaixo = Math.max(zBaixo, zFim + (apoio(yFim - altura * t) - zFim) / t);
  }
  const n2 = V(0, (zBaixo - zFim) / altura, 1).normalize();
  painelSolto(item, "faixa", topoFaixa, 0.026, Math.hypot(altura, zBaixo - zFim), n2, peito, { colunas: 3, linhas: 8 });
}

/**
 * Traje de contas da chefe goblin: colar comprido, top triangular e tanga.
 * @param {ReturnType<typeof import("./malha-manequim.js").criarManequimLowPoly>} base
 * @param {THREE.SkinnedMesh} malhaCorpo
 * @param {{ corda: THREE.Material }} mat
 * @returns {Record<string, THREE.SkinnedMesh[]>} malhas de cada item do inventário
 */
export function criarTrajeContas(base, malhaCorpo, mat) {
  const ctx = criarContexto(base, malhaCorpo);
  const tex = desenharContas();
  const tecido = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, side: THREE.DoubleSide });
  const soltas = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, vertexColors: true });
  base.disposaveis.push(tex, tecido, soltas);
  const malhas = {};
  for (const [id, montar] of [["colar-contas", colarChefe], ["top-contas", topChefe], ["tanga-contas", tangaChefe]]) {
    ctx.usarItem(id);
    const item = { painel: criarPainel(), contas: criarPeca() };
    montar(ctx, item);
    malhas[id] = [
      vestirPeca(base, malhaCorpo, `${id}-painel`, item.painel.geometria(), tecido),
      vestirPeca(base, malhaCorpo, `${id}-contas`, item.contas.geometria(), soltas),
      vestirPeca(base, malhaCorpo, `${id}-corda`, ctx.itens.get(id).corda.geometria(), mat.corda),
    ];
  }
  return malhas;
}
