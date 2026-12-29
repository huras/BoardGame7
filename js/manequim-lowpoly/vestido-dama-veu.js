/**
 * Vestido da Dama de Véu: vestido longo e justo de manga comprida, frisos dourados em V e nos
 * punhos, hijab com véu no rosto e sandálias rasteiras.
 */
import * as THREE from "three";
import { secaoEm } from "./armadura-comum.js";
import { pontoNoCranio } from "./cabelo.js";
import { pesosDoTronco } from "./corpo-princesa.js";
import { alisar, arestasDeBorda, criarPeca, criarSuperficieCorpo, dobrarBorda, grade, lerCorpo, misturarPesos, recortar, vestirPeca } from "./peca-vestida.js";
import { normaisDaMalha } from "./refinamento-malha.js";
import { PERFIL_CABECA } from "./rosto.js";

const { lerp, smoothstep, clamp } = THREE.MathUtils;
const VOLTA = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const gauss = (d, r) => Math.exp(-((d / r) ** 2));

const GOLA = 1.372;
/** Altura em que o corpete recortado do corpo vira a saia. */
const CINTURA = 1.0;
const BARRA = 0.07;
/** Fim da manga, medido a partir do cotovelo. */
const FIM_MANGA = 0.196;
const PUNHO = 0.032;
const FOLGA = 0.004;
const CHAO_PE = -0.088;

const anguloDe = (p, cz = 0) => Math.atan2(p.x, p.z - cz);
const normalizarAngulo = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ehBraco = (n) => /^(Left|Right)(Arm|ForeArm|Hand)/.test(n);

/* ---------- medidas do corpo ---------- */

function medirBracos(corpo, base) {
  return [1, -1].map((lado) => {
    const l = lado > 0 ? "Left" : "Right";
    const m = corpo.paraModelo(base.articulacoes[`${l}ForeArm`]);
    return { lado, l, m, inv: m.clone().invert() };
  });
}

/** Envoltória convexa de pontos no plano XZ. */
function envoltoria(pontos) {
  const ps = pontos.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cruz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const metade = (lista) => {
    const h = [];
    for (const p of lista) {
      while (h.length >= 2 && cruz(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop();
      h.push(p);
    }
    h.pop();
    return h;
  };
  return [...metade(ps), ...metade(ps.slice().reverse())];
}

/** Raio da envoltória na direção `ang`, a partir de (0, cz). */
function raioDaEnvoltoria(h, ang, cz) {
  const dx = Math.sin(ang);
  const dz = Math.cos(ang);
  let melhor = 0;
  for (let i = 0; i < h.length; i += 1) {
    const a = h[i];
    const b = h[(i + 1) % h.length];
    const ax = a[0];
    const az = a[1] - cz;
    const ex = b[0] - a[0];
    const ez = b[1] - a[1];
    const den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-12) continue;
    const t = (ax * ez - az * ex) / den;
    const u = (ax * dz - az * dx) / den;
    if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) melhor = Math.max(melhor, t);
  }
  return melhor;
}

/** Agrupa os triângulos por faixa de altura para cortar a malha depressa. */
function criarCortador(pontos, indices, valido) {
  const FAIXA = 0.02;
  const faixas = new Map();
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i];
    const b = indices[i + 1];
    const c = indices[i + 2];
    if (!valido(a) || !valido(b) || !valido(c)) continue;
    const ys = [pontos[a].y, pontos[b].y, pontos[c].y];
    for (let f = Math.floor(Math.min(...ys) / FAIXA); f <= Math.floor(Math.max(...ys) / FAIXA); f += 1) {
      if (!faixas.has(f)) faixas.set(f, []);
      faixas.get(f).push(i);
    }
  }
  return (y) => {
    const saida = [];
    for (const i of faixas.get(Math.floor(y / FAIXA)) ?? []) {
      for (let k = 0; k < 3; k += 1) {
        const a = pontos[indices[i + k]];
        const b = pontos[indices[i + ((k + 1) % 3)]];
        if ((a.y - y) * (b.y - y) > 0 || a.y === b.y) continue;
        const u = (y - a.y) / (b.y - a.y);
        saida.push([lerp(a.x, b.x, u), lerp(a.z, b.z, u)]);
      }
    }
    return saida;
  };
}

/** Tabela de raios em volta do corpo, de `topo` a `base`. */
export function medirRaios(pontos, indices, valido, topo, base, passo, lados, centroEm) {
  const cortar = criarCortador(pontos, indices, valido);
  const linhas = [];
  for (let y = topo; y >= base - 1e-6; y -= passo) {
    const corte = cortar(y);
    if (corte.length < 3) continue;
    const h = envoltoria(corte);
    const cz = centroEm(y);
    linhas.push({ y, raios: Array.from({ length: lados }, (_, k) => raioDaEnvoltoria(h, (k / lados) * VOLTA, cz)) });
  }
  return (y, ang) => {
    let i = 0;
    while (i < linhas.length - 2 && linhas[i + 1].y > y) i += 1;
    const a = linhas[i];
    const b = linhas[i + 1];
    const t = clamp((a.y - y) / (a.y - b.y), 0, 1);
    const f = ((((ang / VOLTA) % 1) + 1) % 1) * lados;
    const k0 = Math.floor(f) % lados;
    const k1 = (k0 + 1) % lados;
    const u = f - Math.floor(f);
    return lerp(lerp(a.raios[k0], a.raios[k1], u), lerp(b.raios[k0], b.raios[k1], u), t);
  };
}

/* ---------- corpete ---------- */

/** Mapa de profundidade da frente do tronco, com os vales preenchidos como tecido esticado. */
export function criarFrenteEsticada(pontos, usar) {
  const P = 0.006;
  const x0 = -0.15;
  const y0 = 1.06;
  const nx = 51;
  const ny = 50;
  const z = new Float32Array(nx * ny).fill(-1);
  pontos.forEach((p, i) => {
    if (!usar(i) || p.z < 0) return;
    const ix = Math.round((p.x - x0) / P);
    const iy = Math.round((p.y - y0) / P);
    if (ix < 0 || iy < 0 || ix >= nx || iy >= ny) return;
    const k = iy * nx + ix;
    z[k] = Math.max(z[k], p.z);
  });
  /* Preenche buracos. */
  for (let vez = 0; vez < 4; vez += 1) {
    for (let iy = 1; iy < ny - 1; iy += 1) for (let ix = 1; ix < nx - 1; ix += 1) {
      const k = iy * nx + ix;
      if (z[k] >= 0) continue;
      const viz = [z[k - 1], z[k + 1], z[k - nx], z[k + nx]].filter((v) => v >= 0);
      if (viz.length >= 2) z[k] = viz.reduce((s, v) => s + v, 0) / viz.length;
    }
  }
  const original = z.slice();
  /* O tecido cai em rampa por baixo do busto e atravessa o vão entre os seios. */
  for (let ix = 0; ix < nx; ix += 1) {
    for (let iy = ny - 2; iy >= 0; iy -= 1) {
      const k = iy * nx + ix;
      if (z[k] < 0 || z[k + nx] < 0) continue;
      z[k] = Math.max(z[k], z[k + nx] - P * 1.1);
    }
  }
  for (let iy = 0; iy < ny; iy += 1) {
    const linha = iy * nx;
    const meio = Math.floor(nx / 2);
    let pico = 0;
    let onde = meio;
    for (let ix = meio; ix < nx; ix += 1) if (z[linha + ix] > pico) { pico = z[linha + ix]; onde = ix; }
    if (onde === meio) continue;
    for (let d = 0; d < onde - meio; d += 1) {
      const t = d / (onde - meio);
      const alvo = pico - 0.012 * (1 - t * t);
      for (const ix of [meio + d, meio - d]) if (z[linha + ix] >= 0) z[linha + ix] = Math.max(z[linha + ix], alvo);
    }
  }
  for (let vez = 0; vez < 8; vez += 1) {
    const c = z.slice();
    for (let iy = 1; iy < ny - 1; iy += 1) for (let ix = 1; ix < nx - 1; ix += 1) {
      const k = iy * nx + ix;
      const viz = [c[k - 1], c[k + 1], c[k - nx], c[k + nx]];
      if (c[k] < 0 || viz.some((v) => v < 0)) continue;
      z[k] = Math.max(original[k], (c[k] * 2 + viz.reduce((s, v) => s + v, 0)) / 6);
    }
  }
  return (x, y) => {
    const fx = (x - x0) / P;
    const fy = (y - y0) / P;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    if (ix < 0 || iy < 0 || ix >= nx - 1 || iy >= ny - 1) return null;
    const k = iy * nx + ix;
    const q = [z[k], z[k + 1], z[k + nx], z[k + nx + 1]];
    if (q.some((v) => v < 0)) return null;
    const u = fx - ix;
    const v = fy - iy;
    return lerp(lerp(q[0], q[1], u), lerp(q[2], q[3], u), v);
  };
}

/** Alisa a peça pela vizinhança no espaço. */
function alisarNoEspaco(peca, forca, raio, vezes) {
  const regiao = [];
  peca.pontos.forEach((_, i) => {
    const k = forca(i);
    if (k > 1e-3) regiao.push([i, k]);
  });
  const chave = (x, y, z) => (x + 500) * 1e6 + (y + 500) * 1e3 + (z + 500);
  const centro = V(0, 0, 0);
  for (let vez = 0; vez < vezes; vez += 1) {
    const normais = normaisDaMalha(peca.pontos, peca.indices);
    const celulas = new Map();
    peca.pontos.forEach((p, i) => {
      if (p.y < 1.04 || p.y > 1.36 || Math.abs(p.x) > 0.16) return;
      const k = chave(Math.floor(p.x / raio), Math.floor(p.y / raio), Math.floor(p.z / raio));
      const lista = celulas.get(k);
      if (lista) lista.push(i);
      else celulas.set(k, [i]);
    });
    const novos = regiao.map(([i, peso]) => {
      const p = peca.pontos[i];
      const n = normais[i];
      const gx = Math.floor(p.x / raio);
      const gy = Math.floor(p.y / raio);
      const gz = Math.floor(p.z / raio);
      centro.set(0, 0, 0);
      let soma = 0;
      for (let a = -1; a <= 1; a += 1) for (let b = -1; b <= 1; b += 1) for (let c = -1; c <= 1; c += 1) {
        for (const j of celulas.get(chave(gx + a, gy + b, gz + c)) ?? []) {
          const d2 = p.distanceToSquared(peca.pontos[j]);
          if (d2 > raio * raio || n.dot(normais[j]) < 0.2) continue;
          const w = Math.exp(-d2 / (raio * raio * 0.25));
          centro.addScaledVector(peca.pontos[j], w);
          soma += w;
        }
      }
      if (!soma) return p.clone();
      const h = centro.divideScalar(soma).sub(p).dot(n);
      return p.clone().addScaledVector(n, h * peso * 0.6);
    });
    regiao.forEach(([i], k) => (peca.pontos[i] = novos[k]));
  }
}

function criarCorpete(corpo, bracos) {
  const pesoBraco = (w) => corpo.pesoDe(w, ehBraco);
  const bracoDe = (p) => bracos[p.x > 0 ? 0 : 1];
  const noAntebraco = (p) => -p.clone().applyMatrix4(bracoDe(p).inv).y;

  const { peca, origem } = recortar(corpo, (p, w) => {
    if (pesoBraco(w) > 0.5) return FIM_MANGA - noAntebraco(p);
    return Math.min(p.y - CINTURA, GOLA - p.y);
  });
  const mistura = origem.map((_, i) => smoothstep(pesoBraco(peca.pesos[i]), 0.1, 0.8));
  origem.forEach(({ p, n }, i) => peca.pontos[i].copy(p).addScaledVector(n, FOLGA));

  /* Tecido esticado sobre o busto. */
  const frente = criarFrenteEsticada(peca.pontos, (i) => mistura[i] < 0.2);
  origem.forEach(({ p }, i) => {
    const q = peca.pontos[i];
    const alvo = frente(q.x, q.y);
    if (alvo === null || alvo <= q.z) return;
    const k = (1 - mistura[i]) * smoothstep(p.z, 0.0, 0.04) * (1 - smoothstep(Math.abs(p.x), 0.07, 0.11)) * smoothstep(p.y, 1.08, 1.12) * (1 - smoothstep(p.y, 1.28, 1.32));
    q.z = lerp(q.z, Math.min(alvo, q.z + 0.035), k);
  });

  const troncoDe = (i) => {
    if (origem[i].borda) return 0;
    const p = origem[i].p;
    return (1 - mistura[i]) * smoothstep(p.y, CINTURA, CINTURA + 0.03) * (1 - smoothstep(p.y, 1.3, 1.36));
  };
  alisar(peca, (i) => (origem[i].borda ? 0 : Math.max(troncoDe(i), 0.5 * (1 - Math.abs(mistura[i] * 2 - 1)))), 16);
  /* Alisa o peito no espaço, sem depender do tamanho dos triângulos. */
  alisarNoEspaco(peca, (i) => troncoDe(i) * smoothstep(origem[i].p.y, 1.08, 1.12) * (1 - smoothstep(origem[i].p.y, 1.28, 1.32)) * smoothstep(origem[i].p.z, -0.02, 0.03), 0.014, 4);

  /* Perto da cintura o corpete segue só o tronco, como o alto da saia. */
  const pesar = (p) => corpo.porNome(pesosDoTronco(V(p.x, Math.max(p.y, 1.03), p.z)));
  origem.forEach(({ p }, i) => {
    const k = (1 - mistura[i]) * (1 - smoothstep(p.y, CINTURA + 0.01, CINTURA + 0.08));
    if (k > 0) peca.pesos[i] = misturarPesos(peca.pesos[i], pesar(peca.pontos[i]), k);
  });

  dobrarBorda(peca, (v) => peca.pontos[v].clone().lerp(origem[v].p, 0.8), (p) => p.y > 1.3 || Math.abs(p.x) > 0.2);
  return { peca, origem, noAntebraco };
}

/** Laço de borda em volta da cintura, no sentido das faces. */
function lacoDaCintura(peca) {
  const perto = (v) => Math.abs(peca.pontos[v].y - CINTURA) < 0.02 && Math.abs(peca.pontos[v].x) < 0.2;
  const bordas = arestasDeBorda(peca).filter(([a, b]) => perto(a) && perto(b));
  const proximo = new Map(bordas);
  const inicio = bordas[0][0];
  const laco = [inicio];
  let v = proximo.get(inicio);
  while (v !== undefined && v !== inicio && laco.length <= bordas.length) {
    laco.push(v);
    v = proximo.get(v);
  }
  return laco;
}

/* ---------- saia ---------- */

const PAINEIS = 8;
const LINHAS_SAIA = 48;

/** Contorno mínimo da saia abaixo do quadril, para o tecido cair solto. */
const CAIMENTO = [
  { y: 0.9, rx: 0.16, zf: 0.09, zb: 0.12, cz: -0.01 },
  { y: 0.78, rx: 0.165, zf: 0.095, zb: 0.115, cz: -0.01 },
  { y: 0.62, rx: 0.148, zf: 0.09, zb: 0.095, cz: -0.012 },
  { y: 0.48, rx: 0.132, zf: 0.085, zb: 0.09, cz: -0.018 },
  { y: 0.34, rx: 0.136, zf: 0.095, zb: 0.098, cz: -0.024 },
  { y: 0.2, rx: 0.152, zf: 0.112, zb: 0.112, cz: -0.028 },
  { y: BARRA, rx: 0.168, zf: 0.13, zb: 0.128, cz: -0.03 },
];

function raioDaSecao(s, ang, cz) {
  const dx = Math.sin(ang);
  const dz = Math.cos(ang);
  const rz = dz > 0 ? s.zf : s.zb;
  const oz = cz - s.cz;
  const A = (dx / s.rx) ** 2 + (dz / rz) ** 2;
  const B = 2 * (oz * dz) / rz ** 2;
  const C = (oz / rz) ** 2 - 1;
  return (-B + Math.sqrt(Math.max(0, B * B - 4 * A * C))) / (2 * A);
}

const centroDaSaia = (y) => lerp(0, -0.03, smoothstep(CINTURA - y, 0.05, 0.8));

function criarSaia(peca, corpo, ossosSaia) {
  const laco = lacoDaCintura(peca);
  const n = laco.length;
  const a0 = laco.map((v) => anguloDe(peca.pontos[v]));
  let giro = 0;
  for (let i = 0; i < n; i += 1) giro += normalizarAngulo(a0[(i + 1) % n] - a0[i]);
  const sentido = Math.sign(giro);
  /* Ângulos desenrolados e depois espaçados por igual. */
  const soltos = [a0[0]];
  for (let i = 1; i < n; i += 1) soltos.push(soltos[i - 1] + normalizarAngulo(a0[i] - a0[i - 1]));
  const regulares = soltos.map((_, i) => soltos[0] + (sentido * i * VOLTA) / n);

  const semBraco = corpo.pesos.map((w) => corpo.pesoDe(w, ehBraco) === 0);
  const raioCorpo = medirRaios(corpo.pontos, corpo.indices, (i) => semBraco[i], CINTURA, 0.12, 0.02, 72, centroDaSaia);

  /* Tabela de raios da saia numa grade regular. */
  const L = 72;
  const tabela = [];
  for (let j = 0; j <= LINHAS_SAIA; j += 1) {
    const y = lerp(CINTURA, BARRA, j / LINHAS_SAIA);
    const cz = centroDaSaia(y);
    const s = secaoEm(CAIMENTO, y);
    const solto = smoothstep(0.95 - y, 0, 0.15);
    tabela.push(Array.from({ length: L }, (_, k) => {
      const ang = (k / L) * VOLTA;
      const justo = raioCorpo(y, ang) + FOLGA + 0.005 * smoothstep(CINTURA - y, 0, 0.25);
      const livre = raioDaSecao(s, ang, cz);
      const d = livre - justo;
      const uniao = Math.max(justo, livre) + 0.25 * 0.04 * Math.max(0, 1 - Math.abs(d) / 0.04) ** 2;
      return lerp(justo, uniao, solto);
    }));
  }
  for (let vez = 0; vez < 10; vez += 1) {
    const novos = tabela.map((l, j) => l.map((r, k) => {
      const e = l[(k + L - 1) % L];
      const d = l[(k + 1) % L];
      const c = tabela[Math.max(0, j - 1)][k];
      const b = tabela[Math.min(LINHAS_SAIA, j + 1)][k];
      return (2 * r + e + d + c + b) / 6;
    }));
    novos.forEach((r, j) => (tabela[j] = r));
  }
  const raioEm = (j, ang) => {
    const f = ((((ang / VOLTA) % 1) + 1) % 1) * L;
    const k0 = Math.floor(f) % L;
    return lerp(tabela[j][k0], tabela[j][(k0 + 1) % L], f - Math.floor(f));
  };

  const topo = laco.map((v) => {
    const p = peca.pontos[v];
    return { y: p.y, r: Math.hypot(p.x, p.z), w: peca.pesos[v] };
  });
  /* Diferença entre a borda do corpete e a tabela, que some aos poucos. */
  const desvio = topo.map((t, i) => t.r - raioEm(0, soltos[i]));

  const pesar = (ang, y, wTopo) => {
    const desce = CINTURA - y;
    const f = ((((ang / VOLTA) * PAINEIS) % PAINEIS) + PAINEIS) % PAINEIS;
    const i0 = Math.floor(f) % PAINEIS;
    const i1 = (i0 + 1) % PAINEIS;
    const t = f - Math.floor(f);
    const p0 = ossosSaia[i0];
    const p1 = ossosSaia[i1];
    const solta = smoothstep(desce, 0.06, 0.24);
    if (solta < 1) {
      const fixo = misturarPesos(wTopo, [[ossosSaia.quadril, 1]], smoothstep(desce, 0, 0.06));
      return misturarPesos(fixo, [[p0.coxa, 1 - t], [p1.coxa, t]], solta);
    }
    const canela = smoothstep(0.58 - y, 0, 0.2);
    return [[p0.coxa, (1 - t) * (1 - canela)], [p1.coxa, t * (1 - canela)], [p0.canela, (1 - t) * canela], [p1.canela, t * canela]];
  };

  let anterior = laco;
  const ligarAbaixo = (cima, baixo) => {
    for (let i = 0; i < n; i += 1) {
      const m = (i + 1) % n;
      peca.tri(cima[m], cima[i], baixo[i]);
      peca.tri(cima[m], baixo[i], baixo[m]);
    }
  };
  for (let j = 1; j <= LINHAS_SAIA; j += 1) {
    const y = lerp(CINTURA, BARRA, j / LINHAS_SAIA);
    const desce = CINTURA - y;
    const cz = centroDaSaia(y);
    const regular = smoothstep(desce, 0, 0.08);
    const casa = 1 - smoothstep(desce, 0, 0.08);
    const dobra = smoothstep(0.72 - y, 0, 0.5);
    const anel = [];
    for (let i = 0; i < n; i += 1) {
      const ang = lerp(soltos[i], regulares[i], regular);
      const onda = Math.sin(ang * 8 + y * 2) * 0.6 + Math.sin(ang * 5 - y * 3) * 0.4;
      const r = raioEm(j, ang) + desvio[i] * casa + 0.006 * dobra * onda;
      const py = y + (topo[i].y - CINTURA) * casa;
      const p = V(Math.sin(ang) * r, py, cz + Math.cos(ang) * r);
      anel.push(peca.vertice(p, pesar(ang, y, topo[i].w), 1 - 0.04 * dobra * (0.5 - 0.5 * onda)));
    }
    ligarAbaixo(anterior, anel);
    anterior = anel;
  }

  /* Barra dobrada para dentro. */
  const czFim = centroDaSaia(BARRA);
  const dentro = anterior.map((v) => {
    const p = peca.pontos[v];
    return peca.vertice(V(p.x * 0.97, p.y + 0.012, czFim + (p.z - czFim) * 0.97), peca.pesos[v], 0.85);
  });
  ligarAbaixo(anterior, dentro);
}

/**
 * Esqueleto do vestido: os ossos do corpo mais painéis da saia, cada um com coxa e canela.
 * Os painéis da frente vão com a perna que avança e os de trás com a que recua.
 */
export function criarOssosSaia(base, malhaCorpo) {
  const { articulacoes } = base;
  const quadril = articulacoes.Hips;
  const e = articulacoes.LeftUpLeg;
  const d = articulacoes.RightUpLeg;
  const ossos = [...malhaCorpo.skeleton.bones];
  const novo = (pai, nome, x, y, z) => {
    const o = new THREE.Bone();
    o.name = `Saia${nome}`;
    o.position.set(x, y, z);
    pai.add(o);
    ossos.push(o);
    return ossos.length - 1;
  };
  const tabela = [];
  tabela.quadril = novo(quadril, "Hips", 0, 0, 0);
  const joelho = articulacoes.LeftLeg.position;
  const paineis = [];
  for (let i = 0; i < PAINEIS; i += 1) {
    const ang = (i / PAINEIS) * VOLTA;
    const s = Math.sin(ang);
    const x = s * Math.abs(e.position.x);
    const coxa = novo(quadril, `Coxa${i}`, x, e.position.y, 0);
    const canela = novo(ossos[coxa], `Canela${i}`, -s * Math.abs(joelho.x), joelho.y, joelho.z);
    tabela.push({ coxa, canela });
    paineis.push({ ang, coxa: ossos[coxa], canela: ossos[canela], dc: V(0, -1, 0), dl: V(0, -1, 0) });
  }

  const baixo = V(0, -1, 0);
  const pernas = [e, d].map((coxa, i) => ({
    coxa,
    canela: articulacoes[i === 0 ? "LeftLeg" : "RightLeg"],
    dc: V(0, -1, 0),
    dl: V(0, -1, 0),
  }));
  const q = new THREE.Quaternion();
  const inv = new THREE.Quaternion();
  const tmp = Array.from({ length: PAINEIS }, () => V(0, 0, 0));

  const direcao = (saida, a, b, pesoA, frente) => {
    saida.copy(a).multiplyScalar(pesoA).addScaledVector(b, 1 - pesoA);
    const adiantada = a.z > b.z ? a : b;
    const recuada = a.z > b.z ? b : a;
    const empurra = frente > 0 ? adiantada : recuada;
    const forca = smoothstep(Math.abs(frente), 0.1, 0.9) * 0.85;
    saida.z = lerp(saida.z, empurra.z, forca);
    saida.y = lerp(saida.y, empurra.y, forca);
    return saida.normalize();
  };
  const espalhar = (chave) => {
    paineis.forEach((p, i) => {
      const a = paineis[(i + PAINEIS - 1) % PAINEIS][chave];
      const b = paineis[(i + 1) % PAINEIS][chave];
      tmp[i].copy(p[chave]).multiplyScalar(2).add(a).add(b).normalize();
    });
    paineis.forEach((p, i) => p[chave].copy(tmp[i]));
  };

  const atualizar = () => {
    for (const p of pernas) {
      p.dc.copy(baixo).applyQuaternion(p.coxa.quaternion);
      q.multiplyQuaternions(p.coxa.quaternion, p.canela.quaternion);
      p.dl.copy(baixo).applyQuaternion(q);
    }
    const [E, D] = pernas;
    for (const p of paineis) {
      const s = Math.sin(p.ang);
      const c = Math.cos(p.ang);
      const pesoE = smoothstep(s, -0.8, 0.8);
      direcao(p.dc, E.dc, D.dc, pesoE, c);
      direcao(p.dl, E.dl, D.dl, pesoE, c);
    }
    espalhar("dc");
    espalhar("dl");
    for (const p of paineis) {
      /* O tecido amortece parte do passo. */
      p.dc.lerp(baixo, 0.08).normalize();
      p.dl.lerp(p.dc, 0.25).lerp(baixo, 0.1).normalize();
      p.coxa.quaternion.setFromUnitVectors(baixo, p.dc);
      inv.copy(p.coxa.quaternion).invert();
      p.canela.quaternion.setFromUnitVectors(baixo, p.dl).premultiply(inv);
    }
  };
  return { ossos, tabela, atualizar };
}

/* ---------- frisos ---------- */

/** Superfície do corpete para assentar peças por cima, com pesos interpolados. */
function superficieDoCorpete(corpete, corpo) {
  const { peca } = corpete;
  const normais = normaisDaMalha(peca.pontos, peca.indices);
  const fonte = { pontos: peca.pontos, normais, pesos: peca.pesos, indices: peca.indices };
  const sup = criarSuperficieCorpo(fonte, (p, w) => p.y > 1.02 && corpo.pesoDe(w, ehBraco) < 0.35);
  /* Vizinhos próximos para misturar os pesos. */
  const grade3 = new Map();
  const C = 0.01;
  const chave = (x, y, z) => `${x},${y},${z}`;
  peca.pontos.forEach((p, i) => {
    if (p.y < 1.02 || corpo.pesoDe(peca.pesos[i], ehBraco) >= 0.35) return;
    const k = chave(Math.floor(p.x / C), Math.floor(p.y / C), Math.floor(p.z / C));
    if (!grade3.has(k)) grade3.set(k, []);
    grade3.get(k).push(i);
  });
  const pesosEm = (p, reserva) => {
    const soma = new Map();
    const gx = Math.floor(p.x / C);
    const gy = Math.floor(p.y / C);
    const gz = Math.floor(p.z / C);
    for (let a = -1; a <= 1; a += 1) for (let b = -1; b <= 1; b += 1) for (let c = -1; c <= 1; c += 1) {
      for (const i of grade3.get(chave(gx + a, gy + b, gz + c)) ?? []) {
        const w = Math.exp(-p.distanceToSquared(peca.pontos[i]) / (0.006 ** 2));
        if (w < 1e-3) continue;
        for (const [o, v] of peca.pesos[i]) soma.set(o, (soma.get(o) ?? 0) + v * w);
      }
    }
    return soma.size ? [...soma] : reserva;
  };
  return { tocar: sup.tocar, pesosEm };
}

function criarFrisos(corpete, corpo, sup) {
  const friso = criarPeca();
  const meia = 0.013;

  /* Um V na frente e outro nas costas, com a ponta em bico. */
  for (const [sentido, ponta] of [[1, 1.135], [-1, 1.1]]) {
    const topoY = 1.335;
    const topoX = 0.096;
    const dy = topoY - ponta;
    const comp = Math.hypot(topoX, dy);
    /* Meia largura medida na horizontal. */
    const h = (meia * comp) / dy;
    const passos = 48;
    const colunas = 6;
    for (const lado of [1, -1]) {
      const linhas = [];
      for (let i = 0; i <= passos; i += 1) {
        const t = i / passos;
        const linha = [];
        for (let k = 0; k <= colunas; k += 1) {
          const s = lerp(-1, 1, k / colunas);
          /* Cada fio do friso começa no meio do corpo e sobe até o ombro. */
          const desloca = s * h;
          const y0 = ponta - (desloca * dy) / topoX;
          const y = lerp(y0, topoY, t);
          const x = lado * Math.max(0, ((y - ponta) * topoX) / dy + desloca);
          const toque = sup.tocar(V(x, y, sentido * 0.5), V(0, 0, -sentido));
          if (!toque) {
            linha.push(null);
            continue;
          }
          const borda = k === 0 || k === colunas;
          const p = toque.ponto.clone().addScaledVector(toque.normal, borda ? 0.001 : 0.0026);
          const conta = ((i + k) % 2) * 0.07 + 0.05 * Math.sin(i * 1.7 + k * 2.3);
          linha.push(friso.vertice(p, sup.pesosEm(toque.ponto, toque.pesos), borda ? 0.84 : 0.93 + conta));
        }
        linhas.push(linha);
      }
      for (let i = 0; i < passos; i += 1) {
        for (let k = 0; k < colunas; k += 1) {
          const q = [linhas[i][k], linhas[i][k + 1], linhas[i + 1][k], linhas[i + 1][k + 1]];
          if (q.some((v) => v === null)) continue;
          friso.quad(...q);
        }
      }
    }
  }

  /* Punhos. */
  const { peca, noAntebraco } = corpete;
  const normais = normaisDaMalha(peca.pontos, peca.indices);
  const fonte = { pontos: peca.pontos, normais, pesos: peca.pesos, indices: peca.indices };
  const { peca: punho, origem } = recortar(fonte, (p, w) => {
    if (corpo.pesoDe(w, ehBraco) < 0.5) return -1;
    const s = noAntebraco(p);
    return Math.min(s - (FIM_MANGA - PUNHO), FIM_MANGA + 0.0005 - s);
  });
  const inicio = friso.pontos.length;
  origem.forEach(({ p, n, borda }, i) => {
    const conta = 0.06 * Math.sin(p.x * 700 + p.y * 500 + p.z * 600);
    friso.vertice(p.clone().addScaledVector(n, borda ? 0.001 : 0.0024), punho.pesos[i], borda ? 0.82 : 0.95 + conta);
  });
  for (const i of punho.indices) friso.indices.push(inicio + i);
  return friso.geometria();
}

/* ---------- véu ---------- */

const TOPO_CABECA = 1.648;

function perfilEm(y) {
  const base = PERFIL_CABECA[2];
  if (y >= base.y) {
    /* Cúpula arredondada no alto da cabeça. */
    const t = clamp((y - base.y) / (TOPO_CABECA - base.y), 0, 1);
    const k = Math.sqrt(Math.max(0, 1 - t * t));
    const c = lerp((base.zf + base.zb) / 2, -0.02, t * t);
    return { rx: base.rx * k, zf: c + (base.zf - (base.zf + base.zb) / 2) * k, zb: c + (base.zb - (base.zf + base.zb) / 2) * k };
  }
  let i = 1;
  while (i < PERFIL_CABECA.length - 1 && PERFIL_CABECA[i].y > y) i += 1;
  const p = PERFIL_CABECA[i - 1];
  const q = PERFIL_CABECA[i];
  const t = clamp((p.y - y) / (p.y - q.y), 0, 1);
  return { rx: lerp(p.rx, q.rx, t), zf: lerp(p.zf, q.zf, t), zb: lerp(p.zb, q.zb, t) };
}

function superficieDaCabeca(az, y) {
  const base = PERFIL_CABECA[2];
  const h = 0.01 * (1 - smoothstep(y, base.y, TOPO_CABECA - 0.02));
  const a = perfilEm(Math.min(TOPO_CABECA, y + h));
  const b = perfilEm(y);
  const c = perfilEm(y - h);
  const rx = (a.rx + 2 * b.rx + c.rx) / 4;
  const zf = (a.zf + 2 * b.zf + c.zf) / 4;
  const zb = (a.zb + 2 * b.zb + c.zb) / 4;
  const meio = (zf + zb) / 2;
  const cz = lerp(Math.max(Math.min(0.02, meio + 0.03), meio), meio, smoothstep(y, 1.5, 1.63));
  const s = Math.sin(az);
  const co = Math.cos(az);
  const e = 2 / 2.3;
  const x = Math.sign(s) * Math.abs(s) ** e * rx;
  const z = cz + Math.sign(co) * Math.abs(co) ** e * (co > 0 ? zf - cz : cz - zb);
  return V(x, y, z);
}

/** Ponto sobre a cabeça no azimute e na altura dados, afastado de `folga`. */
function naCabeca(az, y, folga) {
  const p = superficieDaCabeca(az, y);
  const lado = superficieDaCabeca(az + 0.02, y).sub(superficieDaCabeca(az - 0.02, y));
  const sobe = superficieDaCabeca(az, Math.min(TOPO_CABECA, y + 0.004)).sub(superficieDaCabeca(az, y - 0.004));
  const fora = lado.cross(sobe);
  if (fora.lengthSq() < 1e-14) fora.set(0, 1, 0);
  return p.addScaledVector(fora.normalize(), folga);
}

/** Meia largura da abertura do rosto, em ângulo, na altura `y`. */
function aberturaDoRosto(y, topo = 1.54, largura = 0.9, arco = 0.04) {
  const d = topo - y;
  if (d <= 0) return 0;
  /* Arco arredondado sobre as sobrancelhas. */
  const t = Math.min(1, d / arco);
  return largura * Math.sqrt(1 - (1 - t) ** 2);
}

/** Azimute da coluna `u`, empurrando só as colunas perto da abertura. */
function azimuteAberto(u, ab) {
  const d = Math.min(u, 1 - u) * VOLTA;
  const alcance = 1.9;
  let a = d;
  if (ab > 0 && d < alcance) {
    const t = d / alcance;
    /* Chega ao alcance com a mesma inclinação do resto da volta. */
    const m = alcance / (alcance - ab);
    const m0 = Math.max(0.2, 2 - m);
    const t2 = t * t;
    const t3 = t2 * t;
    const s = (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) + (t3 - t2) * m;
    a = ab + (alcance - ab) * s;
  }
  return u <= 0.5 ? a : VOLTA - a;
}

function pesosDoVeu(corpo) {
  return (p) => {
    const cabeca = smoothstep(p.y, 1.31, 1.41);
    const tronco = 1 - smoothstep(p.y, 1.26, 1.37);
    const pescoco = Math.max(0, 1 - cabeca - tronco);
    return corpo.porNome([["Head", cabeca], ["Neck", pescoco], ["Spine2", tronco]]);
  };
}

/** Malha em grade aberta na frente, com a costura fechada onde a abertura é zero. */
function cascaAberta(peca, colunas, linhas, ponto, pesar) {
  let anterior = null;
  for (let j = 0; j <= linhas; j += 1) {
    const v = j / linhas;
    const anel = [];
    for (let i = 0; i <= colunas; i += 1) {
      const { p, tom = 1, fechado = false } = ponto(i / colunas, v);
      if (i === colunas && fechado) anel.push(anel[0]);
      else anel.push(peca.vertice(p, pesar(p), tom));
    }
    if (j === 0) {
      /* Fecha o alto da cabeça. */
      const centro = V(0, 0, 0);
      for (let i = 0; i < colunas; i += 1) centro.add(peca.pontos[anel[i]]);
      centro.divideScalar(colunas);
      centro.y += 0.0004;
      const c = peca.vertice(centro, pesar(centro));
      for (let i = 0; i < colunas; i += 1) peca.tri(c, anel[i], anel[i + 1]);
    }
    if (anterior) peca.ligar(anterior, anel, false);
    anterior = anel;
  }
}

const CENTRO_PESCOCO = -0.01;

/** Raio do pescoço e dos ombros do corpo, em volta de `CENTRO_PESCOCO`. */
function medirPescoco(corpo) {
  return medirRaios(corpo.pontos, corpo.indices, (i) => corpo.pesoDe(corpo.pesos[i], ehBraco) < 0.3, 1.44, 1.34, 0.005, 48, () => CENTRO_PESCOCO);
}

const raioNoPescoco = (p) => Math.hypot(p.x, p.z - CENTRO_PESCOCO);

/** Touca justa por baixo do lenço: cobre o cabelo, fecha sob o queixo e desce pelo pescoço. */
function criarTouca(corpo, pescoco) {
  const peca = criarPeca();
  const cabeca = corpo.porNome([["Head", 1]]);
  const pesar = (p) => {
    const k = smoothstep(1.42 - p.y, 0, 0.05);
    return k > 0 ? misturarPesos(cabeca, corpo.porNome(pesosDoTronco(p)), k) : cabeca;
  };
  const fim = GOLA - 0.01;
  const noColo = (az, y, folga) => {
    const r = pescoco(clamp(y, 1.34, 1.44), az) + folga;
    return V(Math.sin(az) * r, y, CENTRO_PESCOCO + Math.cos(az) * r);
  };
  cascaAberta(peca, 80, 64, (u, v) => {
    const y = lerp(TOPO_CABECA - 0.001, fim, v);
    const fecha = clamp((1.425 - y) / 0.03, 0, 1);
    const ab = y > 1.425 ? aberturaDoRosto(y) : 0.9 * Math.sqrt(Math.max(0, 1 - fecha * fecha));
    const az = azimuteAberto(u, ab);
    const borda = (u === 0 || u === 1) && ab > 0;
    const folga = borda ? 0.003 : 0.005;
    /* Segue a cabeça e, abaixo dela, passa suavemente para o pescoço. */
    const frente = smoothstep(Math.cos(az), -0.3, 0.7);
    const inicio = lerp(1.49, 1.4, frente);
    const p = naCabeca(az, Math.max(y, inicio), folga);
    if (y < inicio) {
      const t = clamp((inicio - y) / (inicio - (GOLA + 0.006)), 0, 1);
      const k = smoothstep(t, 0, 1);
      const alvo = noColo(az, y, 0.006);
      p.lerp(alvo, k);
      const r = raioNoPescoco(p);
      const minimo = raioNoPescoco(alvo);
      if (r < minimo) p.copy(alvo);
      p.y = y;
    }
    return { p, tom: borda || v === 1 ? 0.86 : 0.95, fechado: ab === 0 };
  }, pesar);
  return peca.geometria();
}

/** Forro do hijab sob o queixo, para o pescoço não aparecer quando a touca é tirada. */
function criarForroHijab(corpo, pescoco) {
  const peca = criarPeca();
  const pesar = pesosDoVeu(corpo);
  grade(peca, 48, 12, (u, v) => {
    const az = u * VOLTA;
    const a = Math.abs(normalizarAngulo(az));
    const topo = lerp(1.39, 1.44, smoothstep(a, 0.3, 1.2));
    const y = lerp(topo, GOLA - 0.01, v);
    const colo = pescoco(clamp(y, 1.34, 1.44), az) + 0.01;
    const rosto = raioNoPescoco(naCabeca(az, Math.max(y, 1.4), 0.004));
    const r = lerp(Math.max(rosto, colo), colo, smoothstep(v, 0, 0.8));
    return V(Math.sin(az) * r, y, CENTRO_PESCOCO + Math.cos(az) * r);
  }, pesar, { fechada: true, tom: (u, v) => (v === 0 ? 0.88 : 0.96) });
  return peca.geometria();
}

const PONTA_VEU = 1.35;
const FOLGA_VEU = 0.009;

/** Véu que cobre o nariz, a boca e o queixo. */
function criarVeuRosto(corpo) {
  const peca = criarPeca();
  const pesar = pesosDoVeu(corpo);
  grade(peca, 40, 24, (u, v) => {
    const az = lerp(-PONTA_VEU, PONTA_VEU, u);
    const a = Math.abs(az);
    const topo = 1.465 - 0.003 * smoothstep(a, 0.2, 0.9) + 0.002 * gauss(az, 0.12) + 0.02 * smoothstep(a, 0.9, PONTA_VEU);
    /* As pontas sobem até perto das orelhas, onde a faixa prende o véu. */
    const base = lerp(1.38, 1.468, smoothstep(a, 0.5, PONTA_VEU));
    const y = lerp(topo, base, v);
    /* Segue o rosto e, abaixo do nariz, cai reto por cima do queixo. */
    const p = naCabeca(az, Math.max(y, 1.45), FOLGA_VEU);
    p.z += 0.008 * gauss(az, 0.25) * gauss(y - 1.455, 0.018);
    const desce = smoothstep(1.45 - y, 0, 0.075);
    p.x *= 1 - 0.25 * desce;
    p.z -= 0.004 * desce + 0.02 * desce * smoothstep(a, 0.5, 1.1);
    p.y = y;
    return p;
  }, pesar, { tom: (u, v) => (v === 0 || v === 1 ? 0.9 : 1) });
  return peca.geometria();
}

/** O mesmo véu por baixo do hijab, mais largo e comprido para não deixar frestas. */
function criarVeuRostoCoberto(corpo) {
  const peca = criarPeca();
  const pesar = pesosDoVeu(corpo);
  grade(peca, 36, 22, (u, v) => {
    const az = lerp(-1.5, 1.5, u);
    const a = Math.abs(az);
    const topo = 1.465 - 0.003 * smoothstep(a, 0.2, 0.9) + 0.002 * gauss(az, 0.12);
    const y = lerp(topo, 1.36, v);
    const p = naCabeca(az, Math.max(y, 1.44), 0.008);
    p.z += 0.007 * gauss(az, 0.25) * gauss(y - 1.455, 0.018);
    const desce = smoothstep(1.44 - y, 0, 0.08);
    const baixo = V(Math.sin(az) * 0.07, y, Math.cos(az) * 0.085);
    p.lerp(baixo, desce * 0.7);
    const queixo = naCabeca(az, clamp(y, 1.4, 1.5), 0.008);
    if (Math.hypot(queixo.x, queixo.z) > Math.hypot(p.x, p.z)) {
      p.x = queixo.x;
      p.z = queixo.z;
    }
    p.y = y;
    return p;
  }, pesar, { tom: (u, v) => (v === 0 ? 0.9 : 1) });
  return peca.geometria();
}

/** Faixa que prende o véu do rosto atrás da cabeça. `sobreCabelo` passa por cima do cabelo. */
function criarFaixaVeu(corpo, sobreCabelo, touca) {
  const peca = criarPeca();
  const cabeca = corpo.porNome([["Head", 1]]);
  grade(peca, 48, 3, (u, v) => {
    const az = lerp(PONTA_VEU - 0.04, VOLTA - PONTA_VEU + 0.04, u);
    const y = lerp(1.482, 1.468, v) + 0.018 * Math.sin(u * Math.PI);
    const p = naCabeca(az, y, FOLGA_VEU + 0.0005);
    const r = raioNoPescoco(p);
    const fora = touca(y, anguloDe(p, CENTRO_PESCOCO)) + 0.004;
    if (fora > r) {
      p.x *= fora / r;
      p.z = CENTRO_PESCOCO + (p.z - CENTRO_PESCOCO) * (fora / r);
    }
    if (sobreCabelo) {
      const sobre = pontoNoCranio(az, y, 0.036);
      sobre.y = y;
      p.lerp(sobre, smoothstep(Math.min(u, 1 - u), 0, 0.15));
    }
    return p;
  }, () => cabeca, { tom: (u, v) => (v === 0 || v === 1 ? 0.86 : 0.94) });
  return peca.geometria();
}

/** Lenço de fora, com dobras, caindo sobre o peito e as costas. */
function criarLenco(corpo, corpete, pescoco) {
  const peca = criarPeca();
  const pesar = pesosDoVeu(corpo);
  const { peca: c } = corpete;
  const CZ = -0.01;
  const vestido = medirRaios(c.pontos, c.indices, (i) => corpo.pesoDe(c.pesos[i], ehBraco) < 0.3, GOLA - 0.005, 1.18, 0.01, 48, () => CZ);
  const medido = (y, az) => (y > GOLA - 0.005 ? pescoco(y, az) + FOLGA : vestido(y, az));
  /* Raio do corpo suavizado, para o lenço cair liso. */
  const L = 64;
  const Y0 = 1.42;
  const DY = 0.005;
  const NY = 44;
  let campo = Array.from({ length: NY }, (_, j) => Array.from({ length: L }, (_, k) => medido(clamp(Y0 - j * DY, 1.18, 1.4), (k / L) * VOLTA)));
  const bruto = campo.map((l) => l.slice());
  for (let vez = 0; vez < 12; vez += 1) {
    campo = campo.map((l, j) => l.map((r, k) => {
      const m = (2 * r + l[(k + L - 1) % L] + l[(k + 1) % L] + campo[Math.max(0, j - 1)][k] + campo[Math.min(NY - 1, j + 1)][k]) / 6;
      return Math.max(m, bruto[j][k] - 0.004);
    }));
  }
  const raioCorpo = (y, az) => {
    const fy = clamp((Y0 - y) / DY, 0, NY - 1.001);
    const j = Math.floor(fy);
    const f = ((((az / VOLTA) % 1) + 1) % 1) * L;
    const k = Math.floor(f) % L;
    const k1 = (k + 1) % L;
    const t = f - Math.floor(f);
    const linha = (i) => lerp(campo[i][k], campo[i][k1], t);
    return lerp(linha(j), linha(j + 1), fy - j);
  };

  /* Contorno do lenço abaixo da cabeça: estreito nos ombros e mais longo atrás. */
  const contorno = (az, y) => {
    const desce = smoothstep(1.52 - y, 0, 0.16);
    const rx = lerp(0.1, 0.085, smoothstep(1.52 - y, 0, 0.1)) + 0.012 * smoothstep(1.42 - y, 0, 0.1);
    const zf = lerp(0.1, 0.095, desce);
    const zb = lerp(0.11, 0.1, desce);
    const s = Math.sin(az);
    const co = Math.cos(az);
    const rz = co > 0 ? zf : zb;
    return 1 / Math.hypot(s / rx, co / rz);
  };
  const raioLenco = (az, y) => {
    const solto = contorno(az, y);
    const corpoR = raioCorpo(y, az) + 0.014;
    const d = corpoR - solto;
    return Math.max(solto, corpoR) + 0.25 * 0.03 * Math.max(0, 1 - Math.abs(d) / 0.03) ** 2;
  };

  /* Altura da barra em cada azimute: desce na frente e nas costas e para no ombro. */
  const barras = Array.from({ length: L }, (_, k) => {
    const az = (k / L) * VOLTA;
    const a = Math.abs(normalizarAngulo(az));
    const alvo = lerp(1.33, 1.265, smoothstep(a, 0.5, 2.9));
    let y = 1.38;
    while (y > alvo && raioCorpo(y, az) < lerp(0.2, 0.095, smoothstep(a, 0.4, 1.3) * (1 - smoothstep(a, 2.0, 2.9)))) y -= 0.002;
    return y;
  });
  for (let vez = 0; vez < 10; vez += 1) {
    const c = barras.slice();
    for (let k = 0; k < L; k += 1) barras[k] = (2 * c[k] + c[(k + L - 1) % L] + c[(k + 1) % L]) / 4;
  }
  const barraEm = (az) => {
    const f = ((((az / VOLTA) % 1) + 1) % 1) * L;
    const k = Math.floor(f) % L;
    return lerp(barras[k], barras[(k + 1) % L], f - Math.floor(f));
  };

  cascaAberta(peca, 96, 64, (u, v) => {
    const fim = barraEm(u * VOLTA);
    /* Na cabeça as linhas ficam retas; só embaixo acompanham a barra. */
    const MEIO = 1.4;
    const CORTE = 0.68;
    const y = v <= CORTE
      ? lerp(TOPO_CABECA - 0.001, MEIO, (v / CORTE) ** 1.1)
      : lerp(MEIO, fim, (v - CORTE) / (1 - CORTE));
    const ab = y > 1.435 ? aberturaDoRosto(y, 1.572, 0.98, 0.06) : lerp(0.98, 0, smoothstep(1.435 - y, 0, 0.035));
    const az = azimuteAberto(u, ab);
    const a = Math.abs(normalizarAngulo(az));
    const lado = 1 - a / Math.PI;
    const tras = smoothstep(a, 1.0, 2.6);
    const frente = 1 - smoothstep(a, 0.6, 1.8);

    const alto = naCabeca(az, Math.max(y, 1.52), 0.012);
    const p = alto.clone();
    if (y < 1.52) {
      const r0 = Math.hypot(alto.x, alto.z - CZ);
      const k = smoothstep(1.52 - y, 0, 0.1);
      const r = lerp(r0, raioLenco(az, y), k);
      const dir = V(alto.x, 0, alto.z - CZ).normalize().lerp(V(Math.sin(az), 0, Math.cos(az)), k).normalize();
      p.set(dir.x * r, y, CZ + dir.z * r);
    }
    const radial = V(p.x, 0, p.z - CZ).normalize();
    /* Dobras que descem da cabeça. */
    const dobra = smoothstep(1.6 - y, 0, 0.12) * (0.3 + 0.7 * tras) * (1 - smoothstep(lado, 0.8, 1));
    const onda = Math.sin(az * 5 + (1.6 - y) * 10) * 0.65 + Math.sin(az * 3 - (1.6 - y) * 18) * 0.35;
    /* Voltas de tecido em volta do pescoço. */
    const volta = frente * smoothstep(1.43 - y, 0, 0.03) * (1 - smoothstep(1.36 - y, 0, 0.03));
    const anel = Math.sin((y + 0.025 * Math.cos(az)) * 190);
    /* A barra de baixo encosta no vestido. */
    const barra = smoothstep(v, 0.9, 1);
    p.addScaledVector(radial, 0.0045 * dobra * (onda + 0.5) * (1 - barra) + 0.0025 * volta * (anel + 1) - 0.008 * barra);
    const borda = (u === 0 || u === 1) && ab > 0.2;
    /* A beirada do lenço encosta na touca. */
    const beira = (1 - smoothstep(Math.min(u, 1 - u), 0, 0.04)) * smoothstep(1.572 - y, 0, 0.03) * smoothstep(y, 1.47, 1.5);
    p.addScaledVector(radial, -0.004 * beira);
    const tom = (borda ? 0.9 : 1) - 0.06 * dobra * (0.5 - 0.5 * onda) - 0.05 * volta * (0.5 - 0.5 * anel);
    return { p, tom, fechado: ab === 0 };
  }, pesar);
  return peca.geometria();
}

/* ---------- sandálias ---------- */

const SOLA = [
  [-0.05, 0.004],
  [-0.046, 0.014],
  [-0.036, 0.021],
  [-0.015, 0.025],
  [0.02, 0.026],
  [0.05, 0.03],
  [0.08, 0.034],
  [0.105, 0.034],
  [0.125, 0.03],
  [0.138, 0.02],
  [0.145, 0.008],
  [0.147, 0.003],
];

export function criarSandalias(corpo, base) {
  const sola = criarPeca();
  const tira = criarPeca();
  for (const lado of [1, -1]) {
    const l = lado > 0 ? "Left" : "Right";
    const m = corpo.paraModelo(base.articulacoes[`${l}Foot`]);
    const inv = m.clone().invert();
    const pesar = (z) => {
      const ponta = smoothstep(z, 0.07, 0.11);
      return corpo.porNome([[`${l}Foot`, 1 - ponta], [`${l}ToeBase`, ponta]]);
    };
    const ponto = (x, y, z) => V(x, CHAO_PE + y, z).applyMatrix4(m);
    const largura = (z) => {
      let i = SOLA.findIndex(([v]) => v > z);
      if (i <= 0) i = i === 0 ? 1 : SOLA.length - 1;
      const [z0, w0] = SOLA[i - 1];
      const [z1, w1] = SOLA[i];
      return lerp(w0, w1, clamp((z - z0) / (z1 - z0), 0, 1));
    };
    /* Contorno da sola, do calcanhar à ponta e de volta. */
    const contorno = [];
    const passos = 32;
    const z0s = SOLA[0][0];
    const z1s = SOLA[SOLA.length - 1][0];
    for (let i = 0; i <= passos; i += 1) {
      const z = lerp(z0s, z1s, i / passos);
      contorno.push([largura(z) + 0.002, z]);
    }
    for (let i = passos; i >= 0; i -= 1) {
      const z = lerp(z0s, z1s, i / passos);
      contorno.push([-(largura(z) + 0.002), z]);
    }
    const camada = (dy, tom = 1) => contorno.map(([x, z]) => {
      const h = lerp(0.009, 0.006, smoothstep(z, -0.01, 0.04));
      return sola.vertice(ponto(x, -0.003 + h * dy, z), pesar(z), tom);
    });
    /* Lateral com vértices próprios, para a quina ficar marcada. */
    sola.ligar(camada(0, 0.85), camada(1, 0.85));
    /* Tampa em tiras, para acompanhar a dobra dos dedos. */
    const tamparSola = (anel, paraCima) => {
      const total = anel.length;
      for (let i = 0; i < passos; i += 1) {
        const a = anel[i];
        const b = anel[i + 1];
        const c = anel[total - 1 - i];
        const d = anel[total - 2 - i];
        if (paraCima) sola.quad(a, c, b, d);
        else sola.quad(a, b, c, d);
      }
    };
    tamparSola(camada(1), true);
    tamparSola(camada(0), false);

    /* Mede o peito do pé para a tira passar por cima dele. */
    const pe = [];
    corpo.pontos.forEach((p, i) => {
      if (p.x * lado <= 0 || p.y > 0.1) return;
      if (corpo.pesoDe(corpo.pesos[i], (n) => n.startsWith(l) && /Foot|ToeBase/.test(n)) < 0.5) return;
      pe.push(p.clone().applyMatrix4(inv));
    });
    const topoDoPe = (z) => {
      let topo = CHAO_PE + 0.015;
      let meia = 0.02;
      for (const q of pe) {
        if (Math.abs(q.z - z) > 0.008) continue;
        topo = Math.max(topo, q.y);
        meia = Math.max(meia, Math.abs(q.x));
      }
      return { topo: topo - CHAO_PE, meia };
    };
    const z0 = 0.055;
    const z1 = 0.098;
    const linhas = [];
    for (let i = 0; i <= 8; i += 1) {
      const z = lerp(z0, z1, i / 8);
      const { topo, meia } = topoDoPe(z);
      const linha = [];
      for (let k = 0; k <= 20; k += 1) {
        const a = lerp(-Math.PI / 2, Math.PI / 2, k / 20);
        const s = Math.sin(a);
        const c = Math.cos(a);
        const x = Math.sign(s) * Math.abs(s) ** 0.7 * (meia + 0.0025);
        const y = 0.002 + Math.max(0, c) ** 0.6 * (topo + 0.0015);
        linha.push(tira.vertice(ponto(x, y, z), pesar(z), i === 0 || i === 8 ? 0.88 : 1));
      }
      linhas.push(linha);
    }
    for (let i = 0; i < 8; i += 1) tira.ligar(linhas[i], linhas[i + 1], false);
  }
  return { sola: sola.geometria(), tira: tira.geometria() };
}

/** Tira da pele o que fica inteiro debaixo do vestido. */
function esconderPeleCoberta(malha, corpo, bracos) {
  const visivel = corpo.pontos.map((p, i) => {
    const w = corpo.pesos[i];
    if (corpo.pesoDe(w, ehBraco) > 0.5) {
      const s = -p.clone().applyMatrix4(bracos[p.x > 0 ? 0 : 1].inv).y;
      return s > FIM_MANGA - 0.03;
    }
    return p.y < BARRA + 0.03 || p.y > GOLA - 0.015;
  });
  const indices = [];
  const todos = corpo.indices;
  for (let i = 0; i < todos.length; i += 3) {
    const a = todos[i];
    const b = todos[i + 1];
    const c = todos[i + 2];
    if (visivel[a] || visivel[b] || visivel[c]) indices.push(a, b, c);
  }
  malha.geometry.setIndex(new THREE.Uint32BufferAttribute(indices, 1));
}

/**
 * Veste a Dama de Véu. O vestido usa os ossos do corpo e painéis próprios na saia, atualizados
 * por `saia.atualizar()`.
 * @param {ReturnType<typeof import("./malha-manequim.js").criarManequimLowPoly>} base
 * @param {THREE.SkinnedMesh} malhaCorpo
 * @param {Record<string, THREE.Material>} mat
 */
export function criarVestidoDamaVeu(base, malhaCorpo, mat) {
  base.grupo.updateMatrixWorld(true);
  const corpo = lerCorpo(malhaCorpo, base);
  const bracos = medirBracos(corpo, base);
  const corpete = criarCorpete(corpo, bracos);
  const frisos = criarFrisos(corpete, corpo, superficieDoCorpete(corpete, corpo));
  const pescoco = medirPescoco(corpo);
  const lenco = criarLenco(corpo, corpete, pescoco);

  const esqueletoSaia = criarOssosSaia(base, malhaCorpo);
  criarSaia(corpete.peca, corpo, esqueletoSaia.tabela);
  const geo = corpete.peca.geometria();
  const vestido = new THREE.SkinnedMesh(geo, mat.vestido);
  vestido.name = "vestido";
  vestido.castShadow = true;
  vestido.receiveShadow = true;
  vestido.frustumCulled = false;
  base.modelo.Hips.add(vestido);
  base.grupo.updateMatrixWorld(true);
  const esqueleto = new THREE.Skeleton(esqueletoSaia.ossos);
  vestido.bind(esqueleto);
  base.disposaveis.push(geo, esqueleto);

  vestirPeca(base, malhaCorpo, "frisos", frisos, mat.friso);
  const touca = vestirPeca(base, malhaCorpo, "touca", criarTouca(corpo, pescoco), mat.vestido);
  const veu = vestirPeca(base, malhaCorpo, "veu-rosto", criarVeuRostoCoberto(corpo), mat.vestido);
  const veuSolto = vestirPeca(base, malhaCorpo, "veu-rosto-solto", criarVeuRosto(corpo), mat.vestido);
  const forro = vestirPeca(base, malhaCorpo, "forro-lenco", criarForroHijab(corpo, pescoco), mat.vestido);
  const pos = touca.geometry.attributes.position;
  const pontosTouca = Array.from({ length: pos.count }, (_, i) => V(0, 0, 0).fromBufferAttribute(pos, i));
  const raioTouca = medirRaios(pontosTouca, touca.geometry.index.array, () => true, 1.51, 1.46, 0.005, 64, () => CENTRO_PESCOCO);
  const faixa = vestirPeca(base, malhaCorpo, "faixa-veu", criarFaixaVeu(corpo, false, raioTouca), mat.vestido);
  const faixaCabelo = vestirPeca(base, malhaCorpo, "faixa-veu-cabelo", criarFaixaVeu(corpo, true, raioTouca), mat.vestido);
  const hijab = vestirPeca(base, malhaCorpo, "lenco", lenco, mat.vestido);
  const { sola, tira } = criarSandalias(corpo, base);
  vestirPeca(base, malhaCorpo, "solas-sandalia", sola, mat.sola);
  vestirPeca(base, malhaCorpo, "tiras-sandalia", tira, mat.sandalia);
  esconderPeleCoberta(malhaCorpo, corpo, bracos);

  return { saia: { atualizar: esqueletoSaia.atualizar, empurrar() {} }, cobertura: { touca, veu, veuSolto, faixa, faixaCabelo, hijab, forro } };
}
