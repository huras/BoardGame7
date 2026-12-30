/**
 * Peças de roupa comuns às personagens dos planetas: envoltória do corpo, saias longas com ossos
 * próprios, corpetes, mangas, biquínis, macacões, joias e sandálias.
 */
import * as THREE from "three";
import { pesosDoTronco } from "./corpo-princesa.js";
import { naCabeca } from "./malha-guerreira.js";
import { alisar, criarPeca, criarSuperficieCorpo, dobrarBorda, indicesSemPeleCoberta, lerCorpo, misturarPesos, recortar, vestirPeca } from "./peca-vestida.js";
import { gradeDaTanga, montarTanga } from "./tanga-continua.js";
import { tubo } from "./traje-ossos.js";
import { amostrar, contornar, faixa, friso, losango, membro, placa, superficieEsferica, superficiePlana } from "./traje-princesa-lilas.js";
import { criarFrenteEsticada, criarOssosSaia, criarSandalias, medirRaios } from "./vestido-dama-veu.js";

const { lerp, smoothstep, clamp } = THREE.MathUtils;
const VOLTA = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ehBraco = (n) => /Arm|Hand/.test(n);
const angulo = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const LOBO_ORELHA = V(0.086, 1.456, -0.008);

/* ---------- envoltória do corpo ---------- */

const LADOS = 64;
const TOPO_ENV = 1.42;
const BASE_ENV = 0.1;
const PASSO_ENV = 0.01;
const LINHAS_ENV = Math.round((TOPO_ENV - BASE_ENV) / PASSO_ENV);
const centroEnv = (y) => lerp(0, -0.03, smoothstep(1.0 - y, 0.05, 0.8));

const ENVOLTORIAS = new Map();

/** Tabela de raios e pesos em volta do corpo, sem os braços. Guardada por porte. */
function medirEnvoltoria(corpo, porte) {
  if (ENVOLTORIAS.has(porte)) return ENVOLTORIAS.get(porte);
  const semBraco = corpo.pesos.map((w) => corpo.pesoDe(w, ehBraco) < 0.25);
  const medir = medirRaios(corpo.pontos, corpo.indices, (i) => semBraco[i], TOPO_ENV, BASE_ENV, PASSO_ENV, LADOS, centroEnv);
  const raios = [];
  for (let j = 0; j <= LINHAS_ENV; j += 1) {
    const y = TOPO_ENV - j * PASSO_ENV;
    raios.push(Array.from({ length: LADOS }, (_, k) => medir(y, (k / LADOS) * VOLTA)));
  }
  /* Pesos da pele mais próxima de cada célula. */
  const pesos = raios.map((l) => l.map(() => null));
  const melhor = raios.map((l) => l.map(() => -1));
  corpo.pontos.forEach((p, i) => {
    if (!semBraco[i] || p.y > TOPO_ENV + PASSO_ENV || p.y < BASE_ENV - PASSO_ENV) return;
    const j = clamp(Math.round((TOPO_ENV - p.y) / PASSO_ENV), 0, LINHAS_ENV);
    const cz = centroEnv(p.y);
    const a = Math.atan2(p.x, p.z - cz);
    const k = (Math.round((a / VOLTA) * LADOS) + LADOS) % LADOS;
    const r = Math.hypot(p.x, p.z - cz);
    if (r > melhor[j][k]) {
      melhor[j][k] = r;
      pesos[j][k] = corpo.pesos[i];
    }
  });
  for (let vez = 0; vez < 80; vez += 1) {
    let falta = false;
    for (let j = 0; j <= LINHAS_ENV; j += 1) {
      for (let k = 0; k < LADOS; k += 1) {
        if (pesos[j][k]) continue;
        const viz = pesos[j][(k + 1) % LADOS] ?? pesos[j][(k + LADOS - 1) % LADOS] ?? pesos[j - 1]?.[k] ?? pesos[j + 1]?.[k];
        if (viz) pesos[j][k] = viz;
        else falta = true;
      }
    }
    if (!falta) break;
  }
  const env = { raios, pesos };
  ENVOLTORIAS.set(porte, env);
  return env;
}

function lerTabela(tabela, y, a) {
  const fy = clamp((TOPO_ENV - y) / PASSO_ENV, 0, LINHAS_ENV - 1e-4);
  const j = Math.floor(fy);
  const fa = ((((a / VOLTA) % 1) + 1) % 1) * LADOS;
  const k = Math.floor(fa) % LADOS;
  const k1 = (k + 1) % LADOS;
  const t = fa - Math.floor(fa);
  const l0 = lerp(tabela[j][k], tabela[j][k1], t);
  const l1 = lerp(tabela[j + 1][k], tabela[j + 1][k1], t);
  return lerp(l0, l1, fy - j);
}

function suavizarTabela(tabela, vezes, minimo = null) {
  let t = tabela.map((l) => [...l]);
  for (let v = 0; v < vezes; v += 1) {
    t = t.map((l, j) => l.map((r, k) => {
      const m = (2 * r + l[(k + 1) % LADOS] + l[(k + LADOS - 1) % LADOS] + t[Math.max(0, j - 1)][k] + t[Math.min(LINHAS_ENV, j + 1)][k]) / 6;
      return minimo ? Math.max(m, minimo[j][k]) : m;
    }));
  }
  return t;
}

/**
 * Tecido que cai solto a partir do busto e do quadril.
 * `queda`: quanto o raio pode encolher por centímetro descido.
 */
function tabelaSolta(raios, queda, desde = 1.3) {
  const t = raios.map((l) => [...l]);
  for (let j = 1; j <= LINHAS_ENV; j += 1) {
    const y = TOPO_ENV - j * PASSO_ENV;
    if (y > desde) continue;
    for (let k = 0; k < LADOS; k += 1) t[j][k] = Math.max(t[j][k], t[j - 1][k] - queda);
  }
  return suavizarTabela(t, 6, raios);
}

/* ---------- contexto ---------- */

/**
 * Contexto de vestir uma personagem dos planetas.
 * @param {ReturnType<typeof import("./malha-manequim.js").criarManequimLowPoly>} base
 * @param {THREE.SkinnedMesh} malhaCorpo
 */
export function criarContextoRoupa(base, malhaCorpo) {
  base.grupo.updateMatrixWorld(true);
  const corpo = lerCorpo(malhaCorpo, base);
  const porte = malhaCorpo.userData.porte;
  const env = medirEnvoltoria(corpo, porte);
  const justo = (env.justo ??= suavizarTabela(env.raios, 2, env.raios));
  const tronco = criarSuperficieCorpo(corpo, (p, w) => p.y > 0.7 && corpo.pesoDe(w, ehBraco) < 0.6);
  const cache = new Map();
  const noTronco = (x, y, sentido = 1) => {
    const chave = `${x.toFixed(4)},${y.toFixed(4)},${sentido}`;
    if (!cache.has(chave)) cache.set(chave, tronco.tocar(V(x, y, sentido), V(0, 0, -sentido)));
    return cache.get(chave);
  };

  let apice = null;
  for (const p of corpo.pontos) {
    if (p.x < 0.02 || p.x > 0.14 || p.y < 1.12 || p.y > 1.3 || p.z < 0.08) continue;
    if (!apice || p.z > apice.z) apice = p;
  }

  const ctx = {
    base, malhaCorpo, corpo, tronco, noTronco, env, justo,
    seio: apice.clone(),
    cheio: porte === "cheio",
    cabeca: corpo.porNome([["Head", 1]]),
    peito: corpo.porNome([["Spine2", 1]]),
    quadril: corpo.porNome([["Hips", 1]]),
    saia: null,
    membros: new Map(),
  };

  ctx.pesosEnv = (y, a) => {
    const j = clamp(Math.round((TOPO_ENV - y) / PASSO_ENV), 0, LINHAS_ENV);
    const k = (Math.round((a / VOLTA) * LADOS) % LADOS + LADOS) % LADOS;
    return env.pesos[j][k];
  };
  ctx.raio = (y, a) => lerTabela(justo, y, a);
  ctx.membro = (nome) => {
    if (!ctx.membros.has(nome)) ctx.membros.set(nome, membro(ctx, base, nome));
    return ctx.membros.get(nome);
  };
  /** Superfície paramétrica em volta do corpo sobre uma tabela de raios. */
  ctx.emVolta = (tabela = justo, pesar = null) => (a, y, f = 0) => {
    const r = lerTabela(tabela, y, a) + f;
    const d = V(Math.sin(a), 0, Math.cos(a));
    const p = V(d.x * r, y, centroEnv(y) + d.z * r);
    return { p, normal: d, pesos: pesar ? pesar(a, y, p) : ctx.pesosEnv(y, a) };
  };
  ctx.solta = (queda, desde) => {
    const chave = `${queda}|${desde}`;
    env.soltas ??= new Map();
    if (!env.soltas.has(chave)) env.soltas.set(chave, tabelaSolta(env.raios, queda, desde));
    return env.soltas.get(chave);
  };
  ctx.frente = (x0, x1, y0, y1, sentido = 1, opcoes) => superficiePlana(ctx, x0, x1, y0, y1, sentido, opcoes);
  /** Superfície do tronco que acompanha a pele de verdade, sem atravessar o vão do busto. */
  ctx.pele = () => {
    env.pele ??= medirPele(ctx);
    return env.pele;
  };
  return ctx;
}

/** Raios medidos por raios de fora para dentro no tronco, com o tecido caindo um pouco sob o busto. */
function medirPele(ctx) {
  const tabela = ctx.env.raios.map((l) => [...l]);
  const j0 = Math.round((TOPO_ENV - 1.38) / PASSO_ENV);
  const j1 = Math.round((TOPO_ENV - 0.96) / PASSO_ENV);
  for (let j = j0; j <= j1; j += 2) {
    const y = TOPO_ENV - j * PASSO_ENV;
    for (let k = 0; k < LADOS; k += 1) {
      const a = (k / LADOS) * VOLTA;
      const d = V(Math.sin(a), 0, Math.cos(a));
      const c = V(0, y, centroEnv(y));
      const t = ctx.tronco.tocar(c.clone().addScaledVector(d, 0.4), d.clone().negate());
      if (t) tabela[j][k] = t.ponto.distanceTo(c);
    }
  }
  for (let j = j0 + 1; j < j1; j += 2) for (let k = 0; k < LADOS; k += 1) tabela[j][k] = (tabela[j - 1][k] + tabela[j + 1][k]) / 2;
  const base = tabela.map((l) => [...l]);
  for (let j = j0 + 1; j <= j1; j += 1) for (let k = 0; k < LADOS; k += 1) tabela[j][k] = Math.max(tabela[j][k], tabela[j - 1][k] - 0.012);
  return suavizarTabela(tabela, 3, base);
}

/* ---------- saia ---------- */

function ossosDaSaia(ctx) {
  if (!ctx.saia) {
    const { ossos, tabela } = criarOssosSaia(ctx.base, ctx.malhaCorpo);
    ctx.base.grupo.updateMatrixWorld(true);
    const esqueleto = new THREE.Skeleton(ossos);
    ctx.base.disposaveis.push(esqueleto);
    const { articulacoes } = ctx.base;
    const baixo = V(0, -1, 0);
    const pernas = ["Left", "Right"].map((l) => ({ coxa: articulacoes[`${l}UpLeg`], canela: articulacoes[`${l}Leg`], dc: V(0, -1, 0), dl: V(0, -1, 0) }));
    const q = new THREE.Quaternion();
    const inv = new THREE.Quaternion();
    const dc = V(0, 0, 0);
    const dl = V(0, 0, 0);
    /* Cada lado da saia acompanha a perna dele; a frente vai com a que avança e as costas com a que recua. */
    const seguir = (saida, chave, s, c) => {
      const [E, D] = pernas;
      const lado = smoothstep(s, -0.7, 0.7);
      saida.copy(E[chave]).multiplyScalar(lado).addScaledVector(D[chave], 1 - lado);
      const [adiante, atras] = E[chave].z > D[chave].z ? [E[chave], D[chave]] : [D[chave], E[chave]];
      const empurra = c > 0 ? adiante : atras;
      const forca = smoothstep(Math.abs(c), 0.2, 0.9) * 0.7;
      saida.z = lerp(saida.z, empurra.z, forca);
      saida.y = lerp(saida.y, empurra.y, forca);
      /* O tecido amortece o balanço lateral. */
      saida.x *= 0.6;
      return saida.normalize();
    };
    ctx.saia = {
      esqueleto,
      tabela,
      atualizar: () => {
        for (const p of pernas) {
          p.dc.copy(baixo).applyQuaternion(p.coxa.quaternion);
          p.dl.copy(baixo).applyQuaternion(q.multiplyQuaternions(p.coxa.quaternion, p.canela.quaternion));
        }
        tabela.forEach((painel, i) => {
          const ang = (i / tabela.length) * VOLTA;
          const s = Math.sin(ang);
          const c = Math.cos(ang);
          seguir(dc, "dc", s, c);
          seguir(dl, "dl", s, c).lerp(dc, 0.3).normalize();
          const coxa = ossos[painel.coxa];
          coxa.quaternion.setFromUnitVectors(baixo, dc);
          ossos[painel.canela].quaternion.setFromUnitVectors(baixo, dl).premultiply(inv.copy(coxa.quaternion).invert());
        });
      },
    };
  }
  return ctx.saia;
}

/** Pesos do tecido que desce do quadril: tronco em cima e painéis da saia embaixo. */
export function pesosDaSaia(ctx, topo) {
  const { tabela } = ossosDaSaia(ctx);
  const n = tabela.length;
  return (a, y, p) => {
    const cima = ctx.corpo.porNome(pesosDoTronco(V(p.x, Math.max(y, 1.03), p.z)));
    if (y >= topo) return cima;
    const desce = topo - y;
    const f = ((((a / VOLTA) * n) % n) + n) % n;
    const i0 = Math.floor(f) % n;
    const i1 = (i0 + 1) % n;
    const t = f - Math.floor(f);
    const p0 = tabela[i0];
    const p1 = tabela[i1];
    const solta = smoothstep(Math.min(desce, 1.0 - y + 0.02), 0.06, 0.28);
    if (solta < 1) {
      /* No quadril o tecido segue a própria pele, para ela não atravessar. */
      const pele = misturarPesos(ctx.pesosEnv(y, a), [[tabela.quadril, 1]], 0.3);
      const fixo = misturarPesos(cima, pele, smoothstep(desce, 0, 0.06));
      return misturarPesos(fixo, [[p0.coxa, 1 - t], [p1.coxa, t]], solta);
    }
    const canela = smoothstep(0.58 - y, 0, 0.2);
    return [[p0.coxa, (1 - t) * (1 - canela)], [p1.coxa, t * (1 - canela)], [p0.canela, (1 - t) * canela], [p1.canela, t * canela]];
  };
}

/**
 * Superfície de uma saia longa.
 * @param {{ topo: number, barra?: number, folga?: number, roda?: number, pregas?: number, dobra?: number }} o
 *   roda: quanto a barra abre além do quadril
 */
export function superficieDaSaia(ctx, { topo, barra = 0.04, folga = 0.008, roda = 0.06, pregas = 12, dobra = 0.01 }) {
  const tabela = ctx.solta(0.001, 0.95);
  const pesar = pesosDaSaia(ctx, topo);
  return (a, y, f = 0) => {
    const t = clamp((topo - y) / (topo - barra), 0, 1);
    const solto = smoothstep(0.85 - y, 0, 0.8);
    const onda = Math.sin(a * pregas + y * 1.5) * 0.7 + Math.sin(a * (pregas / 2) - y * 2) * 0.3;
    /* Folga extra na frente das coxas, onde o joelho avança. */
    const coxa = 0.006 * smoothstep(topo - y, 0, 0.06) + 0.016 * smoothstep(0.9 - y, 0, 0.2) * (0.4 + 0.6 * Math.max(0, Math.cos(a)));
    const r = lerTabela(tabela, y, a) + folga + coxa + roda * solto + dobra * smoothstep(t, 0.15, 0.8) * (onda + 1) * 0.7 + f;
    const d = V(Math.sin(a), 0, Math.cos(a));
    const p = V(d.x * r, y, centroEnv(y) + d.z * r);
    return { p, normal: d, pesos: pesar(a, y, p), onda };
  };
}

/** Malha de tecido simples a partir de uma grade { p, normal, pesos }. */
export function pano(peca, grade, { fechada = false, tom = 1, espessura = 0.003 } = {}) {
  return placa(peca, grade, { fechada, tom, espessura });
}

/**
 * Saia longa, inteira ou em painéis separados por fendas.
 * @param {{ topo: number | ((a: number) => number), barra?: number, fendas?: { a: number, y: number, largura: number }[] }} o
 *   fendas: aberturas que começam na altura `y` e se abrem até `largura` (radianos) na barra
 */
export function saia(ctx, peca, o) {
  const topoEm = typeof o.topo === "function" ? o.topo : () => o.topo;
  const barra = o.barra ?? 0.04;
  const topoMax = Math.max(...Array.from({ length: 16 }, (_, i) => topoEm((i / 16) * VOLTA)));
  const sup = o.superficie ?? superficieDaSaia(ctx, { ...o, topo: topoMax, barra });
  const fendas = (o.fendas ?? []).map((f) => ({ ...f, a: ((f.a % VOLTA) + VOLTA) % VOLTA })).sort((x, y) => x.a - y.a);
  const linhas = o.linhas ?? 36;
  const abertura = (f, y) => (f.largura / 2) * smoothstep(f.y - y, 0, f.y - barra) ** 0.6;
  const tom = (c, v) => 1 - 0.08 * smoothstep(v, 0.2, 0.8) * (0.5 - 0.5 * (c.onda ?? 0));
  const bordas = [];
  if (!fendas.length) {
    const grade = amostrar(72, linhas, (u, v) => {
      const a = u * VOLTA;
      return sup(a, lerp(topoEm(a), barra, v));
    }, true);
    pano(peca, grade, { fechada: true, tom: (u, v) => tom(grade[Math.round(v * linhas)][Math.round(u * 72) % 72], v) });
    return { sup, bordas, topo: grade[0], barra: grade[linhas] };
  }
  fendas.forEach((f0, i) => {
    const f1 = fendas[(i + 1) % fendas.length];
    const a0 = f0.a;
    const a1 = i + 1 < fendas.length ? f1.a : f1.a + VOLTA;
    const colunas = Math.max(6, Math.round(((a1 - a0) / VOLTA) * 72));
    const grade = amostrar(colunas, linhas, (u, v) => {
      const am = lerp(a0, a1, u);
      const y = lerp(topoEm(am), barra, v);
      const a = lerp(a0 + abertura(f0, y), a1 - abertura(f1, y), u);
      return sup(a, y);
    });
    pano(peca, grade, { tom: (u, v) => tom(grade[Math.round(v * linhas)][Math.round(u * colunas)], v) });
    bordas.push(grade.map((l) => l[0]).filter((c) => c.p.y <= f0.y), grade.map((l) => l[colunas]).filter((c) => c.p.y <= f1.y));
  });
  return { sup, bordas };
}

/**
 * Painel de tecido sobre uma superfície. `faixaEm(v)` devolve [ângulo inicial, ângulo final, y].
 */
export function painel(peca, sup, faixaEm, { colunas = 16, linhas = 30, folga = 0.006, dobra = 0.004 } = {}) {
  const grade = amostrar(colunas, linhas, (u, v) => {
    const [a0, a1, y] = faixaEm(v);
    const a = lerp(a0, a1, u);
    const onda = dobra * Math.sin(u * Math.PI * 4 + v * 3) * Math.sin(u * Math.PI);
    return sup(a, y, folga + Math.max(0, onda));
  });
  pano(peca, grade, { tom: (u, v) => 0.94 + 0.06 * Math.sin(u * Math.PI * 4 + v * 3) });
  return grade;
}

/* ---------- corpete ---------- */

const antebraco = (ctx, p) => ctx.membro(`${p.x > 0 ? "Left" : "Right"}ForeArm`);
const noAntebraco = (ctx, p) => -p.clone().applyMatrix4(antebraco(ctx, p).inv).y;

/**
 * Peça justa recortada do corpo. `campo(p)` é positivo onde há tecido no tronco;
 * `manga` é o fim da manga medido do cotovelo (null: sem manga).
 */
export function pecaJusta(ctx, destino, campo, { manga = null, folga = 0.004, esticar = true, alisarVezes = 6, tom = 1 } = {}) {
  const { corpo } = ctx;
  const { peca, origem } = recortar(corpo, (p, w) => {
    const b = corpo.pesoDe(w, ehBraco);
    if (manga === null) return Math.min(campo(p), (0.45 - b) * 0.05);
    const m = manga - noAntebraco(ctx, p);
    return lerp(campo(p), m, smoothstep(b, 0.2, 0.6));
  });
  const mistura = origem.map((_, i) => smoothstep(corpo.pesoDe(peca.pesos[i], ehBraco), 0.1, 0.8));
  origem.forEach(({ p, n }, i) => peca.pontos[i].copy(p).addScaledVector(n, folga));
  if (esticar) {
    const frente = criarFrenteEsticada(peca.pontos, (i) => mistura[i] < 0.2);
    origem.forEach(({ p }, i) => {
      const q = peca.pontos[i];
      const alvo = frente(q.x, q.y);
      if (alvo === null || alvo <= q.z) return;
      const k = (1 - mistura[i]) * smoothstep(p.z, 0.0, 0.04) * (1 - smoothstep(Math.abs(p.x), 0.07, 0.11)) * smoothstep(p.y, 1.08, 1.12) * (1 - smoothstep(p.y, 1.28, 1.32));
      q.z = lerp(q.z, Math.min(alvo, q.z + 0.03), k);
    });
  }
  if (alisarVezes) alisar(peca, (i) => (origem[i].borda ? 0 : 0.6), alisarVezes);
  /* O tecido não entra na pele depois de alisado. */
  origem.forEach(({ p, n }, i) => {
    const q = peca.pontos[i];
    const falta = folga * 0.6 - q.clone().sub(p).dot(n);
    if (falta > 0) q.addScaledVector(n, falta);
  });
  dobrarBorda(peca, (v) => peca.pontos[v].clone().lerp(origem[v].p, 0.8));
  const inicio = destino.pontos.length;
  peca.pontos.forEach((p, i) => destino.vertice(p, peca.pesos[i], typeof tom === "function" ? tom(p) : tom * peca.cores[i]));
  for (const i of peca.indices) destino.indices.push(inicio + i);
  return { peca, origem };
}

/** Campo de um decote em V: positivo fora da abertura. */
export function decoteV(p, { fundo, largura, topo = 1.36, sentido = 1 }) {
  if (p.z * sentido < -0.01) return 1;
  const t = clamp((p.y - fundo) / (topo - fundo), 0, 1);
  const meia = largura * t;
  const lado = Math.abs(p.x) - meia;
  return p.y < fundo ? fundo - p.y + Math.abs(p.x) * 0.3 : lado;
}

/** Friso acompanhando um decote em V. */
export function frisoDecote(ctx, peca, { fundo, largura, topo = 1.36, sentido = 1 }, folga = 0.007, raio = 0.0025) {
  const pts = [];
  for (let k = 0; k <= 40; k += 1) {
    const u = (k / 40) * 2 - 1;
    const y = lerp(fundo, topo, Math.abs(u));
    const x = Math.sign(u) * largura * Math.abs(u);
    const t = ctx.noTronco(x, y, sentido);
    if (!t) continue;
    const n = t.normal.clone().lerp(V(0, 0, sentido), 0.5).normalize();
    pts.push({ p: t.ponto.clone().addScaledVector(n, folga), normal: n, pesos: t.pesos });
  }
  /* Alisa o caminho para o friso não serrilhar. */
  for (let v = 0; v < 8; v += 1) {
    for (let i = 1; i < pts.length - 1; i += 1) {
      if (Math.abs(pts[i].p.x) < 0.004) continue;
      pts[i].p.lerp(pts[i - 1].p.clone().add(pts[i + 1].p).multiplyScalar(0.5), 0.4);
    }
  }
  for (const c of pts) c.p.addScaledVector(c.normal, 0.002);
  friso(peca, pts, raio);
}

/* ---------- mangas ---------- */

/**
 * Manga larga que desce pelo braço e cai em direção ao chão.
 * @param {{ inicio?: number, fim?: number, folga?: number, abertura?: number, queda?: number }} o
 *   inicio: distância do ombro; fim: distância do cotovelo; queda: quanto o tecido pende
 */
export function mangaLarga(ctx, peca, { inicio = 0.02, fim = 0.17, folga = 0.008, abertura = 0.05, queda = 0.12, linhas = 24 } = {}) {
  const { corpo, base } = ctx;
  for (const l of ["Left", "Right"]) {
    const s = l === "Left" ? 1 : -1;
    const braco = ctx.membro(`${l}Arm`);
    const ante = ctx.membro(`${l}ForeArm`);
    const comp = -base.articulacoes[`${l}ForeArm`].position.y;
    const total = comp + fim;
    const pesoBraco = corpo.porNome([[`${l}Arm`, 1]]);
    const pesoAnte = corpo.porNome([[`${l}ForeArm`, 1]]);
    const ombro = corpo.porNome([["Spine2", 0.4], [`${l}Arm`, 0.6]]);
    /* O caimento é pensado com o braço pendurado e depois levado de volta à pose de repouso. */
    const pendurado = V(s * 0.14, -1, 0.04).normalize();
    const desfazer = (m) => new THREE.Quaternion().setFromUnitVectors(pendurado, V(0, -1, 0).transformDirection(m.m));
    const voltaBraco = desfazer(braco);
    const voltaAnte = desfazer(ante);
    const giro = new THREE.Quaternion();
    const grade = amostrar(32, linhas, (u, v) => {
      const a = u * VOLTA;
      const d = lerp(inicio, total, v);
      const cotovelo = smoothstep(d, comp - 0.04, comp + 0.04);
      const c0 = braco.ponto(a, Math.min(d, comp), 0);
      const c1 = ante.ponto(a, Math.max(0, d - comp), 0);
      const base0 = c0.p.clone().lerp(c1.p, cotovelo);
      const normal = c0.normal.clone().lerp(c1.normal, cotovelo).normalize();
      const cresce = smoothstep(v, 0.2, 1);
      /* Direção em volta do braço pendurado: frente, fora e trás. */
      const fora = Math.sin(a) * s;
      const tras = clamp(-Math.cos(a), 0, 1);
      const frente = clamp(Math.cos(a), 0, 1);
      const pende = clamp(0.55 * tras + 0.45 * Math.max(0, fora) + 0.25 * tras * Math.max(0, fora), 0, 1);
      const prega = 1 + 0.18 * Math.sin(a * 7 + v * 2) * cresce;
      const abre = abertura * cresce * (0.6 + 0.6 * pende - 0.2 * frente) * prega;
      const desvio = V(Math.sin(a) * abre, -queda * cresce * cresce * pende, Math.cos(a) * abre - 0.04 * cresce * pende);
      giro.slerpQuaternions(voltaBraco, voltaAnte, cotovelo);
      desvio.applyQuaternion(giro);
      const r = lerp(0.003, folga, smoothstep(v, 0, 0.15));
      const p = base0.addScaledVector(normal, r).add(desvio);
      let w = misturarPesos(pesoBraco, pesoAnte, cotovelo);
      w = misturarPesos(ombro, w, smoothstep(d, 0, 0.06));
      return { p, normal, pesos: w };
    }, true);
    pano(peca, grade, { fechada: true, tom: (u, v) => 1 - 0.07 * smoothstep(v, 0.3, 1) * (0.5 + 0.5 * Math.sin(u * VOLTA * 7 + v * 2)) });
  }
}

/** Manga justa recortada do braço. */
export function mangaJusta(ctx, peca, { inicio = 0.06, fim = 0.2, folga = 0.004 } = {}) {
  const { corpo } = ctx;
  for (const l of ["Left", "Right"]) {
    const s = l === "Left" ? 1 : -1;
    const braco = ctx.membro(`${l}Arm`);
    const ante = ctx.membro(`${l}ForeArm`);
    const { peca: m, origem } = recortar(corpo, (p, w) => {
      if (p.x * s <= 0 || corpo.pesoDe(w, ehBraco) < 0.5) return -1;
      const d0 = -p.clone().applyMatrix4(braco.inv).y;
      const d1 = -p.clone().applyMatrix4(ante.inv).y;
      return Math.min(d0 - inicio, fim - d1);
    });
    const ini = peca.pontos.length;
    origem.forEach(({ p, n }, i) => peca.vertice(p.clone().addScaledVector(n, folga), m.pesos[i]));
    for (const i of m.indices) peca.indices.push(ini + i);
  }
}

const PE = [[-0.066, 0.002, 0.03], [-0.06, 0.02, 0.07], [-0.046, 0.03, 0.085], [-0.02, 0.033, 0.09], [0.01, 0.034, 0.084], [0.04, 0.037, 0.066], [0.08, 0.04, 0.046], [0.11, 0.04, 0.038], [0.135, 0.034, 0.03], [0.155, 0.02, 0.022], [0.166, 0.002, 0.01]];

/** Pés cobertos do macacão, como botas justas. */
export function pesCobertos(ctx, peca) {
  for (const l of ["Left", "Right"]) {
    const m = ctx.corpo.paraModelo(ctx.base.articulacoes[`${l}Foot`]);
    let anterior = null;
    for (let i = 0; i <= 40; i += 1) {
      const z = lerp(PE[0][0], PE[PE.length - 1][0], i / 40);
      let k = PE.findIndex((s) => s[0] > z);
      if (k <= 0) k = k === 0 ? 1 : PE.length - 1;
      const t = clamp((z - PE[k - 1][0]) / (PE[k][0] - PE[k - 1][0]), 0, 1);
      const w = lerp(PE[k - 1][1], PE[k][1], t) * 1.08;
      const h = lerp(PE[k - 1][2], PE[k][2], t);
      const ponta = smoothstep(z, 0.07, 0.11);
      const pesos = ctx.corpo.porNome([[`${l}Foot`, 1 - ponta], [`${l}ToeBase`, ponta]]);
      const anel = [];
      for (let j = 0; j < 20; j += 1) {
        const a = (j / 20) * VOLTA;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const x = Math.sign(s) * Math.abs(s) ** (c > 0 ? 0.75 : 0.3) * w;
        const y = c > 0 ? h * 0.3 + h * 0.7 * c ** 0.8 : h * 0.3 * (1 + c);
        anel.push(peca.vertice(V(x, -0.088 + y, z).applyMatrix4(m), pesos));
      }
      if (anterior) peca.ligar(anterior, anel);
      else peca.tampar(anel, true);
      anterior = anel;
    }
    peca.tampar(anterior, false);
  }
}

/* ---------- biquíni ---------- */

/** Bojos triangulares de biquíni. Devolve os cantos de cada bojo. */
export function bojos(ctx, peca, { borda = null, altura = 0.07, largura = 1, redondo = 0 } = {}) {
  const { corpo, seio } = ctx;
  const cantos = [];
  for (const s of [1, -1]) {
    const centro = V(s * (seio.x - 0.008), seio.y - 0.004, 0.065);
    const medir = superficieEsferica(corpo, centro, 0.14);
    const colunas = 22;
    const linhas = 20;
    const amostras = [];
    for (let j = 0; j <= linhas; j += 1) {
      const v = j / linhas;
      const linha = [];
      const tri = lerp(0.08, 1, v ** 0.8);
      const oval = Math.max(0.1, Math.sqrt(1 - (v * 2 - 1) ** 2));
      const meia = lerp(tri, oval, redondo) * largura;
      for (let i = 0; i <= colunas; i += 1) {
        const uu = ((i / colunas) * 2 - 1) * meia;
        const az = 0.42 + uu * (uu > 0 ? 1.55 : 1.0);
        const el = lerp(0.25 + altura * 6, -1.05, v);
        const d = V(s * Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
        const m = medir(d);
        linha.push({ d, r: m.pesos ? m.r : 0.07, pesos: m.pesos ?? ctx.peito });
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
    const grade = amostras.map((l) => l.map((c) => {
      const p = centro.clone().addScaledVector(c.d, c.r + 0.0045);
      if (p.x * s < 0.004) p.x = s * 0.004;
      return { p, normal: c.d.clone(), pesos: misturarPesos(c.pesos, ctx.peito, 0.7) };
    }));
    pano(peca, grade, { espessura: 0.004 });
    if (borda) contornar(borda, grade, 0.0022);
    cantos.push({ topo: grade[0][colunas / 2], dentro: grade[linhas][0], fora: grade[linhas][colunas], grade });
  }
  return cantos;
}

/** Cordão assentado na pele entre pontos { p, normal, pesos }. */
export function cordao(peca, pontos, raio = 0.0022, fechado = false) {
  friso(peca, pontos, raio, { fechado, afastar: 0 });
}

/** Alças do biquíni subindo até o pescoço e amarrando atrás. */
export function alcasNoPescoco(ctx, peca, cantos, { raio = 0.0022, altura = 1.39, laco = true } = {}) {
  for (const [i, s] of [[0, 1], [1, -1]]) {
    const topo = cantos[i].topo;
    const chegada = ctx.emVolta()(s * 0.85, altura, 0.004);
    const pts = [topo];
    for (let k = 1; k < 16; k += 1) {
      const t = k / 16;
      const x = lerp(topo.p.x, chegada.p.x, t);
      const y = lerp(topo.p.y, altura, t);
      const toque = ctx.noTronco(x, y, 1);
      if (!toque) continue;
      const n = toque.normal.clone().lerp(V(0, 0, 1), 0.5).normalize();
      pts.push({ p: toque.ponto.clone().addScaledVector(n, 0.004), normal: n, pesos: toque.pesos });
    }
    for (let v = 0; v < 6; v += 1) {
      for (let k = 1; k < pts.length - 1; k += 1) pts[k].p.z = Math.max(pts[k].p.z, (pts[k - 1].p.z + pts[k + 1].p.z) / 2);
    }
    for (let k = 0; k <= 12; k += 1) pts.push(ctx.emVolta()(s * lerp(0.85, Math.PI, k / 12), altura, 0.004));
    cordao(peca, pts, raio);
  }
  if (laco) no(ctx, peca, Math.PI, altura, 0.09);
}

/** Nó com duas pontas penduradas nas costas. */
export function no(ctx, peca, a, y, comprimento = 0.08) {
  const sup = ctx.emVolta();
  const c = sup(a, y, 0.006);
  conta(peca, c, 0.005);
  for (const s of [1, -1]) {
    const pts = [];
    for (let k = 0; k <= 10; k += 1) {
      const t = k / 10;
      pts.push(sup(a + s * 0.08 * t, y - comprimento * t, 0.006));
    }
    cordao(peca, pts, 0.002);
  }
}

/** Faixa em volta do tronco. */
export function faixaTronco(ctx, peca, cima, baixo, folga = 0.005, opcoes = {}) {
  const sup = opcoes.sup ?? ctx.emVolta();
  return faixa(peca, sup, cima, baixo, folga, { linhas: opcoes.linhas ?? 3, lados: 64, espessura: 0.004, tom: opcoes.tom ?? 1 });
}

/** Calcinha de biquíni com tiras no quadril. */
export function calcinha(ctx, peca, { frente = 0.12, costas = 0.12, gancho = 0.026, altura = 0.9, lado = 0.95, tira = 0.012, borda = null } = {}) {
  const yEm = (a) => lerp(Math.cos(a) >= 0 ? altura : altura + 0.015, lado, Math.abs(Math.sin(a)) ** 0.8);
  const topoEm = (x, sentido) => {
    let y = yEm(sentido > 0 ? 0 : Math.PI);
    for (let i = 0; i < 4; i += 1) {
      const t = ctx.noTronco(Math.abs(x), y, sentido);
      if (!t) break;
      y = yEm(Math.atan2(t.ponto.x, t.ponto.z - centroEnv(y)));
    }
    return y - 0.004;
  };
  const grade = gradeDaTanga(ctx.corpo, {
    topoFrente: (x) => topoEm(x, 1), topoCostas: (x) => topoEm(x, -1),
    frente, costas, gancho, folga: 0.004, linhas: 56, colunas: 20, curvaFrente: 1.2, curvaCostas: 0.9,
  });
  montarTanga(peca, grade, 0.0025);
  if (borda) contornar(borda, grade, 0.0018);
  const sup = ctx.emVolta(ctx.justo, (a, y) => misturarPesos(ctx.pesosEnv(y, a), ctx.quadril, 0.35));
  faixa(peca, sup, (a) => yEm(a) + tira * 0.4, (a) => yEm(a) - tira * 0.6, 0.0055, { linhas: 2, lados: 64, espessura: 0.004 });
  return grade;
}

/* ---------- joias ---------- */

export function conta(peca, c, r, escala = [1, 1, 1]) {
  peca.juntar(new THREE.SphereGeometry(r, 8, 6).scale(...escala).translate(c.p.x, c.p.y, c.p.z), c.pesos);
}

/** Colar em volta do pescoço, caindo na frente, com pingente opcional. */
export function colar(ctx, metal, gema, { altura = 1.395, queda = 0.05, raio = 0.0022, voltas = 1, pingente = 0.018, folga = 0.005 } = {}) {
  const sup = ctx.emVolta();
  for (let n = 0; n < voltas; n += 1) {
    const pts = [];
    for (let k = 0; k < 56; k += 1) {
      const a = (k / 56) * VOLTA;
      const y = altura - n * 0.006 - (queda + n * 0.015) * Math.max(0, Math.cos(a)) ** 1.5;
      pts.push(sup(a, y, folga));
    }
    cordao(metal, pts, raio, true);
  }
  if (pingente) {
    const c = sup(0, altura - queda - pingente * 0.5, folga + 0.004);
    losango(metal, c, pingente * 0.9, pingente * 1.2, 0.005);
    if (gema) losango(gema, { ...c, p: c.p.clone().addScaledVector(c.normal, 0.003) }, pingente * 0.55, pingente * 0.8, 0.005);
  }
}

/** Gargantilha justa no pescoço. */
export function gargantilha(ctx, peca, { y = 1.4, altura = 0.016, folga = 0.004 } = {}) {
  const sup = ctx.emVolta(ctx.justo, (a, yy) => ctx.corpo.porNome(pesosDoTronco(V(Math.sin(a) * 0.03, yy, Math.cos(a) * 0.03))));
  return faixa(peca, sup, y + altura / 2, y - altura / 2, folga, { linhas: 2, lados: 40, espessura: 0.003 });
}

/** Brincos de argola ou gota. */
export function brincos(ctx, metal, { raio = 0.018, gota = false, gema = null } = {}) {
  for (const s of [1, -1]) {
    const c = V(LOBO_ORELHA.x * s, LOBO_ORELHA.y, LOBO_ORELHA.z);
    const pts = [];
    for (let k = 0; k < 28; k += 1) {
      const a = (k / 28) * VOLTA;
      const x = Math.sin(a) * raio * (gota ? 0.6 * (0.6 + 0.4 * (1 - Math.cos(a)) / 2) : 1);
      const y = -raio + Math.cos(a) * raio * (gota ? 1.4 : 1);
      /* Argola virada um pouco para a frente. */
      pts.push(V(c.x + s * (0.004 + x * 0.6), c.y + y - (gota ? raio * 0.4 : 0), c.z + x * 0.8));
    }
    tubo(metal, pts, 0.0022, ctx.cabeca, { lados: 6, fechado: true });
    if (gema) conta(gema, { p: V(c.x + s * 0.004, c.y - raio * 2.1, c.z), pesos: ctx.cabeca }, 0.005);
  }
}

/** Ponto sobre a cabeça, preso ao osso da cabeça. */
export function naTesta(ctx, az, y, folga) {
  const p = naCabeca(az, y, folga);
  const normal = p.clone().sub(V(0, 1.52, -0.015)).normalize();
  return { p, normal, pesos: ctx.cabeca };
}

/** Tiara fina em volta da cabeça com uma joia na testa. */
export function tiara(ctx, peca, gema, { y = 1.575, largura = 0.008, folga = 0.012, joia = 0.016, metalJoia = peca } = {}) {
  const altura = (a) => y - 0.02 * smoothstep(Math.abs(angulo(a)), 0.5, 2.5);
  const afasta = (a) => lerp(0.0025, folga, smoothstep(Math.abs(angulo(a)), 0.55, 1.2));
  const grade = amostrar(64, 2, (u, v) => naTesta(ctx, u * VOLTA, altura(u * VOLTA) + (0.5 - v) * largura, afasta(u * VOLTA)), true);
  pano(peca, grade, { fechada: true, espessura: 0.003 });
  if (joia) {
    const c = naTesta(ctx, 0, y - 0.012, 0.004);
    losango(metalJoia, c, joia * 0.8, joia * 1.2, 0.005);
    if (gema) losango(gema, { ...c, p: c.p.clone().addScaledVector(c.normal, 0.003) }, joia * 0.5, joia * 0.8, 0.005);
  }
  return grade;
}

/** Braceletes nos pulsos. */
export function braceletes(ctx, peca, { de = 0.15, ate = 0.19, folga = 0.005, aneis = 1 } = {}) {
  for (const l of ["Left", "Right"]) {
    const mb = ctx.membro(`${l}ForeArm`);
    const passo = (ate - de) / aneis;
    for (let i = 0; i < aneis; i += 1) {
      const d0 = de + i * passo;
      faixa(peca, mb.ponto, d0, d0 + passo * (aneis > 1 ? 0.75 : 1), folga, { linhas: 2, lados: 24, espessura: 0.004 });
    }
  }
}

/* ---------- montagem ---------- */

/**
 * Veste os itens de uma personagem. Cada item recebe um objeto com uma peça por material.
 * @param {ReturnType<typeof criarContextoRoupa>} ctx
 * @param {Record<string, THREE.Material>} materiais
 * @param {[string, (item: Record<string, ReturnType<typeof criarPeca>>) => void][]} montagens
 */
export function vestirItens(ctx, materiais, montagens) {
  const { base, malhaCorpo } = ctx;
  base.disposaveis.push(...Object.values(materiais));
  const malhas = {};
  const prontos = montagens.map(([id, montar]) => {
    const item = Object.fromEntries(Object.keys(materiais).map((k) => [k, criarPeca()]));
    ctx.itemAtual = id;
    montar(item);
    return [id, item];
  });
  for (const [id, item] of prontos) {
    malhas[id] = Object.entries(item).filter(([, p]) => p.pontos.length).map(([nome, p]) => {
      const mat = materiais[nome];
      const malha = vestirPeca(base, malhaCorpo, `${id}-${nome}`, p.geometria(), mat);
      if (ctx.saia) malha.bind(ctx.saia.esqueleto, malhaCorpo.bindMatrix);
      if (mat.transparent) {
        malha.userData.semSombra = true;
        malha.renderOrder = 2;
      }
      return malha;
    });
  }
  return malhas;
}

/** Sandálias rasteiras. */
export function sandalias(ctx, id, material) {
  const { sola, tira } = criarSandalias(ctx.corpo, ctx.base);
  ctx.base.disposaveis.push(material);
  return [vestirPeca(ctx.base, ctx.malhaCorpo, `${id}-sola`, sola, material), vestirPeca(ctx.base, ctx.malhaCorpo, `${id}-tira`, tira, material)];
}

/**
 * Esconde a pele que fica toda coberta por uma roupa opaca enquanto ela está vestida.
 * @param {(p: THREE.Vector3, w: [number, number][]) => boolean} coberta
 */
export function coberturaDaPele(ctx, coberta) {
  const geo = ctx.malhaCorpo.geometry;
  const estado = ctx.peleCoberta ?? (ctx.peleCoberta = {
    todos: geo.index,
    regras: new Map(),
    vestidas: new Set(),
    cache: new Map(),
  });
  const id = ctx.itemAtual;
  estado.regras.set(id, coberta);
  estado.vestidas.add(id);
  const aplicar = () => {
    if (!estado.vestidas.size) {
      geo.setIndex(estado.todos);
      return;
    }
    const chave = [...estado.vestidas].sort().join("|");
    let parcial = estado.cache.get(chave);
    if (!parcial) {
      const cobertaAgora = (p, w, i) => {
        for (const nome of estado.vestidas) if (estado.regras.get(nome)(p, w, i)) return true;
        return false;
      };
      parcial = new THREE.Uint32BufferAttribute(indicesSemPeleCoberta({ pontos: ctx.corpo.pontos, pesos: ctx.corpo.pesos, indices: estado.todos.array }, cobertaAgora), 1);
      estado.cache.set(chave, parcial);
    }
    geo.setIndex(parcial);
  };
  aplicar();
  return (vestida) => {
    if (vestida) estado.vestidas.add(id);
    else estado.vestidas.delete(id);
    aplicar();
  };
}

export { ehBraco, noAntebraco, angulo, centroEnv };
