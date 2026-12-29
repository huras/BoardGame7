/**
 * Traje da guerreira da savana: top de tecido vermelho, cinto de couro com tiras e caudas de pelo,
 * colar de várias voltas e pulseiras empilhadas.
 */
import * as THREE from "three";
import { criarSorteio } from "./geometria.js";
import { criarPeca, criarSuperficieCorpo, misturarPesos, vestirPeca } from "./peca-vestida.js";
import { gradeDaTanga, montarTanga } from "./tanga-continua.js";
import { conta, criarPainel, montarGrade, painelNoCorpo, tuboCor } from "./traje-contas.js";
import { criarContexto, tubo } from "./traje-ossos.js";

const { lerp, smoothstep } = THREE.MathUtils;
const VOLTA = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cor = (hex) => new THREE.Color(hex);

const COR = {
  couro: cor(0x7a4426),
  couroClaro: cor(0x9a5c34),
  couroEscuro: cor(0x4a2a18),
  madeira: cor(0xa0683a),
  osso: cor(0xd8c4a0),
  vermelho: cor(0xb3261e),
  laranja: cor(0xd0602a),
  amarelo: cor(0xd8a020),
  preto: cor(0x1c1612),
  marrom: cor(0x5a3420),
  branco: cor(0xe8e0d4),
};

/* ---------- texturas ---------- */

const ATLAS = {
  top: [0, 0, 0.5, 0.5],
  couro: [0.5, 0, 0.5, 0.5],
  pelo: [0, 0.5, 0.5, 0.5],
  cinto: [0.5, 0.5, 0.5, 0.5],
};

function desenharTecidos() {
  const lado = 512;
  const canvas = document.createElement("canvas");
  canvas.width = lado * 2;
  canvas.height = lado * 2;
  const ctx = canvas.getContext("2d");
  const sorteio = criarSorteio(91);
  const regiao = (nome, fundo, desenhar) => {
    const [ax, ay] = ATLAS[nome];
    const x0 = ax * lado * 2;
    const y0 = ay * lado * 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y0, lado, lado);
    ctx.clip();
    ctx.translate(x0, y0);
    ctx.fillStyle = fundo;
    ctx.fillRect(0, 0, lado, lado);
    desenhar();
    ctx.restore();
  };

  /* Tecido vermelho com faixas laranja e amarelas. */
  regiao("top", "#b8241a", () => {
    for (let y = 0; y < lado; y += 128) {
      ctx.fillStyle = "#d8601c";
      ctx.fillRect(0, y + 10, lado, 30);
      ctx.fillStyle = "#e8b030";
      ctx.fillRect(0, y + 46, lado, 8);
      ctx.fillStyle = "#8a1812";
      ctx.fillRect(0, y + 60, lado, 10);
      for (let x = 0; x < lado; x += 64) {
        ctx.fillStyle = "#e8b030";
        ctx.beginPath();
        ctx.moveTo(x + 32, y + 78);
        ctx.lineTo(x + 52, y + 98);
        ctx.lineTo(x + 32, y + 118);
        ctx.lineTo(x + 12, y + 98);
        ctx.fill();
        ctx.fillStyle = "#b8241a";
        ctx.fillRect(x + 26, y + 92, 12, 12);
      }
    }
    ctx.fillStyle = "rgba(232, 176, 48, 0.7)";
    for (const x of [90, 420]) ctx.fillRect(x, 0, 10, lado);
    ctx.fillStyle = "rgba(0, 0, 0, 0.12)";
    for (let i = 0; i < lado; i += 4) {
      ctx.fillRect(i, 0, 1, lado);
      ctx.fillRect(0, i, lado, 1);
    }
  });

  /* Couro com marcas e costura nas bordas. */
  regiao("couro", "#7c4628", () => {
    for (let i = 0; i < 260; i += 1) {
      ctx.fillStyle = sorteio() > 0.5 ? "rgba(40, 18, 8, 0.18)" : "rgba(190, 120, 70, 0.14)";
      ctx.beginPath();
      ctx.ellipse(sorteio() * lado, sorteio() * lado, 6 + sorteio() * 30, 4 + sorteio() * 16, sorteio() * 3, 0, VOLTA);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(30, 14, 6, 0.55)";
    ctx.fillRect(0, 0, 22, lado);
    ctx.fillRect(lado - 22, 0, 22, lado);
    ctx.fillStyle = "#c09060";
    for (let y = 8; y < lado; y += 22) {
      ctx.fillRect(34, y, 6, 12);
      ctx.fillRect(lado - 40, y, 6, 12);
    }
  });

  /* Pelo: fios claros e escuros que multiplicam a cor de vértice. */
  regiao("pelo", "#d8d8d8", () => {
    for (let i = 0; i < 2600; i += 1) {
      const x = sorteio() * lado;
      const y = sorteio() * lado;
      const tom = Math.floor(150 + sorteio() * 105);
      ctx.strokeStyle = `rgb(${tom},${tom},${tom})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (sorteio() - 0.5) * 8, y + 14 + sorteio() * 18);
      ctx.stroke();
    }
  });

  /* Cinto trançado. */
  regiao("cinto", "#6a3a20", () => {
    for (let y = 0; y < lado; y += 32) {
      for (let x = 0; x < lado; x += 32) {
        ctx.fillStyle = (x + y) % 64 ? "#8a5030" : "#5a301a";
        ctx.fillRect(x + 2, y + 2, 28, 28);
      }
    }
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/* ---------- top ---------- */

function frenteDoSeio(ctx, lado) {
  let melhor = null;
  for (const p of ctx.corpo.pontos) {
    if (p.x * lado < 0.02 || p.y < 1.15 || p.y > 1.3 || p.z < 0.07) continue;
    if (!melhor || p.z > melhor.z) melhor = p;
  }
  return melhor.clone();
}

function bordaDoPainel(grade) {
  const linhas = grade.length - 1;
  const colunas = grade[0].length - 1;
  return [
    ...grade[0].slice(0, colunas),
    ...grade.slice(0, linhas).map((l) => l[colunas]),
    ...[...grade[linhas]].reverse().slice(0, colunas),
    ...grade.slice(1).reverse().map((l) => l[0]),
  ];
}

function topSavana(ctx, item) {
  const fora = [];
  const dentro = [];
  let topo = null;
  let baseY = 1.18;
  for (const s of [1, -1]) {
    const f = frenteDoSeio(ctx, s);
    const cx = Math.abs(f.x) + 0.002;
    const apice = [cx + 0.002, f.y + 0.064];
    baseY = f.y - 0.042;
    topo = apice;
    const grade = painelNoCorpo(ctx, item, "top", (u, v) => {
      /* Triângulo de lados levemente curvos. */
      const meia = lerp(0.003, 0.046, v ** 0.75);
      const x = lerp(apice[0], cx - 0.002, v) + (u - 0.5) * 2 * meia;
      const y = lerp(apice[1], baseY, v) - 0.008 * Math.sin(u * Math.PI) * v;
      return [s * x, y];
    }, { colunas: 14, linhas: 16, folga: 0.0035, rigidez: 0.3 });
    const borda = bordaDoPainel(grade);
    tuboCor(item.soltas, borda.map((c) => c.p.clone().addScaledVector(c.toque.normal, 0.0004)), 0.0018, (i) => borda[i].pesos, COR.laranja, 5);
    const ponta = grade[0][7];
    conta(item.soltas, ponta.p.clone().add(V(0, 0.003, 0.002)), 0.0042, ponta.pesos, COR.couroEscuro);
    fora.push(grade[15][14]);
    dentro.push(grade[14][0]);
  }

  /* Ligação entre as duas partes. */
  const [a, b] = dentro;
  const meio = a.p.clone().lerp(b.p, 0.5);
  const peito = ctx.noTronco(0, meio.y, 1);
  if (peito) meio.z = Math.max(meio.z, peito.ponto.z + 0.004);
  const ligacao = new THREE.CatmullRomCurve3([a.p, meio, b.p]).getPoints(8);
  tuboCor(item.soltas, ligacao, 0.0022, (i) => misturarPesos(a.pesos, b.pesos, i / 8), COR.couroEscuro, 5);
  conta(item.soltas, meio, 0.0038, misturarPesos(a.pesos, b.pesos, 0.5), COR.madeira);

  /* Faixa que contorna as costas. */
  const [esq, dir] = fora;
  const a0 = Math.atan2(esq.p.x, esq.p.z);
  const a1 = VOLTA + Math.atan2(dir.p.x, dir.p.z);
  const faixa = baseY - 0.004;
  const ponta = (c) => ({ ponto: c.p.clone().addScaledVector(c.toque.normal, -0.003), normal: c.toque.normal, pesos: c.pesos });
  const costas = [ponta(esq)];
  for (let k = 1; k < 60; k += 1) {
    const t = k / 60;
    const ang = lerp(a0, a1, t);
    const y0 = t < 0.5 ? esq.p.y : dir.p.y;
    const y = lerp(y0, faixa + 0.02 * Math.max(0, -Math.cos(ang)), Math.min(1, Math.min(t, 1 - t) * 6));
    const d = V(Math.sin(ang), 0, Math.cos(ang));
    const toque = ctx.tronco.tocar(V(0, y, 0).addScaledVector(d, 0.5), d.clone().negate());
    if (toque) costas.push(toque);
  }
  costas.push(ponta(dir));
  ctx.corda(costas, { raio: 0.0022, folga: 0.002 });
  ctx.no(ctx.noTronco(0, faixa + 0.02, -1), 1.2);

  /* Alças até o pescoço. */
  const altura = 1.39;
  for (const s of [1, -1]) {
    const chegada = ctx.emVolta(ctx.tronco, V(0, altura, -0.012), s * 0.85);
    if (!chegada) continue;
    const toques = [];
    for (let k = 0; k < 20; k += 1) {
      const t = k / 20;
      const toque = ctx.noTronco(lerp(s * topo[0], chegada.ponto.x, t), lerp(topo[1] + 0.003, altura, t), 1);
      if (toque) toques.push({ ...toque, ponto: toque.ponto.clone() });
    }
    for (let v = 0; v < 8; v += 1) {
      for (let i = 1; i < toques.length - 1; i += 1) {
        toques[i].ponto.z = Math.max(toques[i].ponto.z, (toques[i - 1].ponto.z + toques[i + 1].ponto.z) / 2);
      }
    }
    for (let k = 0; k <= 14; k += 1) {
      const toque = ctx.emVolta(ctx.tronco, V(0, altura, -0.012), s * lerp(0.85, Math.PI, k / 14));
      if (toque) toques.push(toque);
    }
    ctx.corda(toques, { raio: 0.002 });
  }
  ctx.no(ctx.noTronco(0, altura, -1), 1);
}

/* ---------- cinto ---------- */

const EIXO_QUADRIL = -0.01;
const alturaCinto = (ang) => {
  const s = Math.abs(Math.sin(ang));
  const meio = Math.cos(ang) >= 0 ? 0.925 : 0.945;
  return lerp(meio, 0.965, smoothstep(s, 0, 1));
};

function cintoEm(ctx, x, sentido) {
  let y = alturaCinto(sentido > 0 ? 0 : Math.PI);
  for (let i = 0; i < 4; i += 1) {
    const t = ctx.noTronco(Math.abs(x), y, sentido);
    if (!t) break;
    y = alturaCinto(Math.atan2(t.ponto.x, t.ponto.z - EIXO_QUADRIL));
  }
  return y;
}

/** Consulta do quadril e das coxas vista de fora, para as tiras caírem por cima do corpo. */
function criarCaimento(ctx) {
  const { corpo } = ctx;
  const ehBraco = (n) => /Arm|Hand/.test(n);
  const sup = criarSuperficieCorpo(corpo, (p, w) => p.y > 0.55 && p.y < 1.05 && corpo.pesoDe(w, ehBraco) === 0);
  const quadril = corpo.porNome([["Hips", 1]]);
  const tocar = (ang, y) => {
    const d = V(Math.sin(ang), 0, Math.cos(ang));
    const t = sup.tocar(V(0, y, EIXO_QUADRIL).addScaledVector(d, 0.6), d.clone().negate());
    if (!t) return null;
    return { ...t, r: Math.hypot(t.ponto.x, t.ponto.z - EIXO_QUADRIL) };
  };
  /** Pesos da tira: presa ao quadril em cima e acompanhando a coxa mais embaixo. */
  const coxas = { 1: corpo.porNome([["LeftUpLeg", 1]]), [-1]: corpo.porNome([["RightUpLeg", 1]]) };
  const pesar = (toque, t, ang) => {
    const s = Math.sin(ang);
    /* No meio a tira divide o peso entre as duas coxas. */
    const coxa = misturarPesos(coxas[-1], coxas[1], smoothstep(s, -0.35, 0.35));
    const pele = toque ? misturarPesos(coxa, toque.pesos, 0.25) : coxa;
    return misturarPesos(quadril, pele, lerp(0.15, 0.7, smoothstep(t, 0, 0.8)));
  };
  return { tocar, pesar, quadril };
}

/** Caminho de uma tira que desce do cinto, sem entrar no corpo. */
function caminhoDaTira(caimento, ang, comprimento, folga, passos = 14, desvio = 0) {
  const y0 = alturaCinto(ang) - 0.004;
  const lista = [];
  let r = 0;
  for (let j = 0; j <= passos; j += 1) {
    const t = j / passos;
    const y = y0 - t * comprimento;
    const a = ang + desvio * t;
    const toque = caimento.tocar(a, y);
    /* A tira cai reta depois do ponto mais largo do quadril. */
    r = Math.max(r * 0.995, toque ? toque.r : r);
    const d = V(Math.sin(a), 0, Math.cos(a));
    const p = V(0, y, EIXO_QUADRIL).addScaledVector(d, r + folga + 0.006 * t);
    lista.push({ p, normal: d, a, t, pesos: caimento.pesar(toque, t, a) });
  }
  return lista;
}

function tiraDeCouro(item, caimento, ang, comprimento, largura, { folga = 0.014, desvio = 0 } = {}) {
  const caminho = caminhoDaTira(caimento, ang, comprimento, folga, 14, desvio);
  const colunas = 6;
  const grade = caminho.map((c) => {
    const lado = V(c.normal.z, 0, -c.normal.x);
    const meia = largura * 0.5 * lerp(0.8, 1, smoothstep(c.t, 0, 0.3)) * (1 - 0.85 * smoothstep(c.t, 0.7, 1));
    const linha = [];
    for (let i = 0; i <= colunas; i += 1) {
      const u = (i / colunas) * 2 - 1;
      const p = c.p.clone().addScaledVector(lado, u * meia).addScaledVector(c.normal, -0.006 * u * u);
      linha.push({ p, normal: c.normal, pesos: c.pesos });
    }
    return linha;
  });
  montarGrade(item.painel, "couro", grade, (c) => c.pesos, 0.003);
}

/** Cauda de pelo pendurada no cinto. */
function caudaDePelo(item, caimento, ang, comprimento, raio, corEm, sorteio, { folga = 0.016, desvio = 0 } = {}) {
  const passos = 30;
  const caminho = caminhoDaTira(caimento, ang, comprimento, folga + raio * 0.4, passos, desvio);
  const lados = 16;
  const fase = sorteio() * VOLTA;
  let anterior = null;
  let primeiro = null;
  const peca = item.painel.peca;
  caminho.forEach((c, j) => {
    const lado = V(c.normal.z, 0, -c.normal.x);
    const perfil = lerp(0.5, 1, smoothstep(c.t, 0, 0.2)) * (1 - 0.9 * smoothstep(c.t, 0.55, 1) ** 1.3);
    const anel = [];
    for (let k = 0; k <= lados; k += 1) {
      const a = (k / lados) * VOLTA;
      const tufo = 1 + 0.08 * Math.sin(a * 5 + j * 0.7 + fase) + 0.04 * Math.sin(j * 1.3 + a * 3);
      const r = raio * perfil * tufo;
      const p = c.p.clone().addScaledVector(lado, Math.cos(a) * r).addScaledVector(c.normal, Math.sin(a) * r * 0.7);
      const v = item.painel.vertice(p, c.pesos, "pelo", k / lados, c.t);
      peca.cores[v] = corEm(c.t, a, fase).clone().multiplyScalar(0.9 + 0.1 * Math.sin(a * 7 + j));
      anel.push(v);
    }
    if (anterior) peca.ligar(anterior, anel, false);
    else primeiro = anel;
    anterior = anel;
  });
  const tampar = (anel, inverter) => {
    const centro = anel.reduce((s, i) => s.add(peca.pontos[i]), new THREE.Vector3()).divideScalar(anel.length);
    const v = item.painel.vertice(centro, peca.pesos[anel[0]], "pelo", 0.5, 0.5);
    peca.cores[v] = peca.cores[anel[0]];
    for (let k = 0; k < lados; k += 1) {
      if (inverter) peca.tri(v, anel[k + 1], anel[k]);
      else peca.tri(v, anel[k], anel[k + 1]);
    }
  };
  tampar(primeiro, false);
  tampar(anterior, true);
}

const peloAmarelo = (t, a, fase) => {
  const mancha = Math.sin(t * 9 + fase + Math.cos(a) * 0.8);
  return mancha > 0.1 || t > 0.85 ? COR.amarelo : COR.preto;
};
const peloMarrom = (t, a, fase) => {
  const mancha = Math.sin(t * 7 + fase + Math.sin(a) * 0.6);
  if (t > 0.7) return COR.branco;
  return mancha > 0.75 ? COR.branco : mancha < -0.7 ? COR.preto : COR.marrom;
};

function borla(item, caimento, ang, comprimento) {
  const caminho = caminhoDaTira(caimento, ang, comprimento, 0.016, 6);
  tuboCor(item.soltas, caminho.map((c) => c.p), 0.0016, (i) => caminho[i].pesos, COR.vermelho, 5);
  const fim = caminho[caminho.length - 1];
  conta(item.soltas, fim.p, 0.0045, fim.pesos, COR.vermelho);
  const lado = V(fim.normal.z, 0, -fim.normal.x);
  for (let i = -2; i <= 2; i += 1) {
    const a = fim.p.clone().addScaledVector(lado, i * 0.0015);
    const b = a.clone().add(V(0, -0.03, 0)).addScaledVector(lado, i * 0.002).addScaledVector(fim.normal, 0.002);
    tuboCor(item.soltas, [a, b], 0.0014, fim.pesos, COR.vermelho, 4);
  }
}

function cintoSavana(ctx, item, sorteio) {
  const caimento = criarCaimento(ctx);
  /* Tanga de couro por baixo. */
  const tanga = gradeDaTanga(ctx.corpo, {
    topoFrente: (x) => cintoEm(ctx, x, 1),
    topoCostas: (x) => cintoEm(ctx, x, -1),
    frente: 0.1, costas: 0.1, gancho: 0.024, folga: 0.004,
  });
  const inicio = item.soltas.cores.length;
  montarTanga(item.soltas, tanga);
  for (let i = inicio; i < item.soltas.cores.length; i += 1) item.soltas.cores[i] = COR.couroEscuro;

  /* Faixa larga do cinto. */
  const passos = 72;
  const aneis = [];
  for (let k = 0; k <= passos; k += 1) {
    const ang = (k / passos) * VOLTA;
    const y = alturaCinto(ang);
    const coluna = [];
    for (let j = 0; j <= 4; j += 1) {
      const v = j / 4;
      const yy = y + lerp(0.018, -0.018, v);
      const toque = caimento.tocar(ang, yy);
      const d = V(Math.sin(ang), 0, Math.cos(ang));
      const p = V(0, yy, EIXO_QUADRIL).addScaledVector(d, toque.r + 0.005 + 0.002 * Math.sin(v * Math.PI));
      coluna.push({ p, normal: d, r: toque.r, pesos: misturarPesos(toque.pesos, caimento.quadril, 0.6) });
    }
    aneis.push(coluna);
  }
  /* Alisa o contorno para a faixa não marcar as dobras da pele. */
  for (let j = 0; j <= 4; j += 1) {
    const raios = aneis.slice(0, passos).map((c) => c[j].r);
    const lisos = raios.map((r, k) => Math.max(r, (raios[(k + passos - 1) % passos] + r + raios[(k + 1) % passos]) / 3));
    for (let k = 0; k <= passos; k += 1) {
      const c = aneis[k][j];
      c.r = lisos[k % passos];
      c.p.copy(V(0, c.p.y, EIXO_QUADRIL).addScaledVector(c.normal, c.r + 0.005 + 0.002 * Math.sin((j / 4) * Math.PI)));
    }
  }
  const grade = [0, 1, 2, 3, 4].map((j) => aneis.map((c) => c[j]));
  montarGrade(item.painel, "cinto", grade, (c) => c.pesos, 0.004);

  /* Voltas de couro enroladas por cima. */
  for (let n = 0; n < 5; n += 1) {
    const pts = [];
    const pesos = [];
    for (let k = 0; k < passos; k += 1) {
      const ang = (k / passos) * VOLTA;
      const v = lerp(0.4, 3.6, n / 4) + 0.3 * Math.sin(ang * 2 + n * 1.7);
      const j0 = Math.min(3, Math.max(0, Math.floor(v)));
      const a = aneis[k][j0];
      const b = aneis[k][j0 + 1];
      const u = v - j0;
      pts.push(V(0, lerp(a.p.y, b.p.y, u), EIXO_QUADRIL).addScaledVector(a.normal, lerp(a.r, b.r, u) + 0.0085));
      pesos.push(a.pesos);
    }
    const ini = item.soltas.cores.length;
    tubo(item.soltas, pts, 0.0036, (i) => pesos[i], { lados: 6, fechado: true });
    const tom = [COR.couroClaro, COR.couro, COR.madeira, COR.couroClaro, COR.couroEscuro][n];
    for (let i = ini; i < item.soltas.cores.length; i += 1) item.soltas.cores[i] = tom.clone().multiplyScalar(item.soltas.cores[i]);
  }

  /* Tiras de couro e caudas de pelo em volta do quadril. */
  const couros = [
    [0.62, 0.2, 0.065, 0.08], [-0.62, 0.2, 0.065, -0.08],
    [1.4, 0.17, 0.06, 0.05], [-1.4, 0.17, 0.06, -0.05],
    [2.2, 0.16, 0.06, 0.05], [-2.2, 0.16, 0.06, -0.05],
  ];
  for (const [ang, comp, larg, desvio] of couros) tiraDeCouro(item, caimento, ang, comp, larg, { desvio, folga: 0.016 });
  tiraDeCouro(item, caimento, 0, 0.16, 0.075, { folga: 0.014 });

  const caudas = [
    [0.32, 0.23, 0.022, peloMarrom], [-0.32, 0.22, 0.022, peloMarrom],
    [1.0, 0.16, 0.02, peloAmarelo], [-1.0, 0.16, 0.02, peloAmarelo],
    [2.72, 0.24, 0.024, peloAmarelo], [-2.72, 0.24, 0.024, peloAmarelo],
    [Math.PI, 0.26, 0.024, peloMarrom],
    [1.8, 0.15, 0.018, peloAmarelo], [-1.8, 0.15, 0.018, peloAmarelo],
  ];
  for (const [ang, comp, raio, tom] of caudas) caudaDePelo(item, caimento, ang, comp, raio, tom, sorteio, { folga: 0.022 });

  for (const ang of [0.15, -0.15, 0.75, -0.75, 1.15, -1.15]) borla(item, caimento, ang, 0.04 + sorteio() * 0.02);
}

/* ---------- colar ---------- */

function colarSavana(ctx, item) {
  const voltas = [
    [1.4, 0.014, COR.laranja, 0.0026, false],
    [1.396, 0.024, COR.couroClaro, 0.0026, true],
    [1.392, 0.034, COR.couroEscuro, 0.003, false],
    [1.388, 0.044, COR.madeira, 0.0026, true],
    [1.384, 0.054, COR.couro, 0.0032, false],
    [1.38, 0.064, COR.couroClaro, 0.003, false],
  ];
  voltas.forEach(([y0, queda, tom, raio, contas], n) => {
    const toques = [];
    const passos = 56;
    for (let k = 0; k < passos; k += 1) {
      const ang = (k / passos) * VOLTA;
      const y = y0 - queda * Math.max(0, Math.cos(ang)) ** 1.4;
      const t = ctx.emVolta(ctx.tronco, V(0, y, -0.012), ang);
      if (t) toques.push(t);
    }
    const pts = toques.map((t) => ctx.afastar(t, 0.005 + n * 0.0008));
    const m = pts.length;
    for (let v = 0; v < 4; v += 1) {
      const antes = pts.map((p) => p.clone());
      pts.forEach((p, i) => {
        p.lerp(antes[(i + m - 1) % m].clone().add(antes[(i + 1) % m]).multiplyScalar(0.5), 0.5);
        const t = toques[i];
        const falta = 0.004 - p.clone().sub(t.ponto).dot(t.normal);
        if (falta > 0) p.addScaledVector(t.normal, falta);
      });
    }
    const ini = item.soltas.cores.length;
    tubo(item.soltas, pts, raio, (i) => toques[i].pesos, { lados: 6, fechado: true });
    for (let i = ini; i < item.soltas.cores.length; i += 1) item.soltas.cores[i] = tom.clone().multiplyScalar(item.soltas.cores[i]);
    if (!contas) return;
    pts.forEach((p, i) => {
      if (i % 2 || p.z < -0.02) return;
      conta(item.soltas, p, raio * 1.6, toques[i].pesos, i % 6 ? COR.osso : COR.vermelho);
    });
  });
}

/* ---------- pulseiras ---------- */

function pulseirasSavana(ctx, item, base) {
  const tons = [COR.couroEscuro, COR.madeira, COR.couroClaro, COR.couro, COR.osso, COR.madeira, COR.couroEscuro, COR.couroClaro, COR.madeira, COR.couro, COR.couroEscuro];
  for (const l of ["Left", "Right"]) {
    const ante = ctx.corpo.paraModelo(base.articulacoes[`${l}ForeArm`]);
    tons.forEach((tom, n) => {
      const d = 0.105 + n * 0.0082;
      const centro = V(0, -d, 0).applyMatrix4(ante);
      const toques = [];
      for (let k = 0; k < 24; k += 1) {
        const t = ctx.emVolta(ctx.bracos, centro, (k / 24) * VOLTA);
        if (t) toques.push(t);
      }
      if (toques.length < 12) return;
      const raio = n % 3 === 1 ? 0.0044 : 0.0038;
      const pts = toques.map((t) => ctx.afastar(t, raio + 0.0008));
      const ini = item.soltas.cores.length;
      tubo(item.soltas, pts, raio, (i) => toques[i].pesos, { lados: 6, fechado: true });
      for (let i = ini; i < item.soltas.cores.length; i += 1) item.soltas.cores[i] = tom.clone().multiplyScalar(item.soltas.cores[i]);
      if (n === 3 || n === 7) {
        for (let i = 0; i < pts.length; i += 3) conta(item.soltas, pts[i], raio * 1.35, toques[i].pesos, i % 2 ? COR.madeira : COR.osso);
      }
    });
  }
}

/**
 * Traje da guerreira da savana vestido no corpo liso.
 * @param {ReturnType<typeof import("./malha-manequim.js").criarManequimLowPoly>} base
 * @param {THREE.SkinnedMesh} malhaCorpo
 * @param {{ corda: THREE.Material }} mat
 * @returns {Record<string, THREE.SkinnedMesh[]>} malhas de cada item do inventário
 */
export function criarTrajeSavana(base, malhaCorpo, mat) {
  const ctx = criarContexto(base, malhaCorpo);
  const sorteio = criarSorteio(57);
  const tex = desenharTecidos();
  const tecido = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, vertexColors: true, side: THREE.DoubleSide });
  const soltas = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, vertexColors: true, side: THREE.DoubleSide });
  base.disposaveis.push(tex, tecido, soltas);
  const malhas = {};
  const montagens = [
    ["colar-savana", (item) => colarSavana(ctx, item)],
    ["top-savana", (item) => topSavana(ctx, item)],
    ["pulseiras-savana", (item) => pulseirasSavana(ctx, item, base)],
    ["cinto-savana", (item) => cintoSavana(ctx, item, sorteio)],
  ];
  for (const [id, montar] of montagens) {
    ctx.usarItem(id);
    const item = { painel: criarPainel(ATLAS), soltas: criarPeca() };
    montar(item);
    const partes = [];
    if (item.painel.peca.pontos.length) partes.push(vestirPeca(base, malhaCorpo, `${id}-painel`, item.painel.geometria(), tecido));
    if (item.soltas.pontos.length) partes.push(vestirPeca(base, malhaCorpo, `${id}-pecas`, item.soltas.geometria(), soltas));
    const corda = ctx.itens.get(id).corda;
    if (corda.pontos.length) partes.push(vestirPeca(base, malhaCorpo, `${id}-corda`, corda.geometria(), mat.corda));
    malhas[id] = partes;
  }
  return malhas;
}
