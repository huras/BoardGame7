/**
 * Anatomia do corpo à mostra da princesa.
 *
 * Trabalha sobre as formas alternativas do corpo (`semTop` e `semCalca`), que só aparecem quando a
 * roupa sai. As regiões de detalhe ganham mais triângulos, o quadril é assentado sobre uma
 * superfície implícita e, por fim, entram os relevos finos. A pigmentação acompanha cada forma
 * como cor de vértice.
 */
import * as THREE from "three";
import { pesosDaBarriga, pesosDaPerna } from "./calca-princesa.js";
import { secaoDaPernaNua, secaoDoQuadrilNu } from "./pernas-princesa.js";
import { ajustarRemendo, alisarRegiao, normaisDaMalha, refinarMalha, vizinhosDaMalha } from "./refinamento-malha.js";
import { assentarNoCampo, cruzar, elipsoide, secao, unir } from "./superficie-implicita.js";

const { lerp, smoothstep, clamp } = THREE.MathUtils;

/** Multiplicadores da cor da pele nas áreas pigmentadas. */
const PIGMENTO_AREOLA = [0.84, 0.64, 0.62];
const PIGMENTO_MAMILO = [0.74, 0.5, 0.49];
const PIGMENTO_VULVA = [0.86, 0.66, 0.64];
const PIGMENTO_MUCOSA = [0.8, 0.52, 0.52];

const gauss = (d, r) => Math.exp(-((d / r) ** 2));
/** Faixa suave entre `a` e `b`, com bordas de largura `borda`. */
const faixa = (v, a, b, borda) => smoothstep(v, a - borda, a) * (1 - smoothstep(v, b, b + borda));

/* ---------- ferramentas de escultura ---------- */

function regiaoDe(pontos, peso) {
  const regiao = new Map();
  pontos.forEach((p, i) => {
    const k = peso(p, i);
    if (k > 1e-3) regiao.set(i, k);
  });
  return regiao;
}

/** Divide os triângulos da região até as arestas ficarem menores que `tamanho`. */
function detalhar(malha, forma, dentro, tamanho, niveis = 4) {
  const pontos = malha.formas[forma];
  const centro = new THREE.Vector3();
  for (let n = 0; n < niveis; n += 1) {
    let divididos = 0;
    refinarMalha(malha, (a, b, c) => {
      const pa = pontos[a];
      const pb = pontos[b];
      const pc = pontos[c];
      centro.copy(pa).add(pb).add(pc).divideScalar(3);
      if (!dentro(centro)) return false;
      const maior = Math.max(pa.distanceTo(pb), pb.distanceTo(pc), pc.distanceTo(pa));
      if (maior <= tamanho) return false;
      divididos += 1;
      return true;
    });
    if (!divididos) break;
  }
}

/** Desloca os vértices ao longo da normal da superfície. */
function relevar(pontos, indices, altura) {
  const normais = normaisDaMalha(pontos, indices);
  const desloc = pontos.map((p, i) => altura(p, normais[i], i));
  desloc.forEach((h, i) => {
    if (h) pontos[i].addScaledVector(normais[i], h);
  });
}

function criarPigmento() {
  const tons = new Map();
  return {
    tons,
    pintar(i, tom, forca) {
      if (forca <= 1e-3) return;
      const atual = tons.get(i) ?? [1, 1, 1];
      tons.set(i, atual.map((c, k) => lerp(c, tom[k], clamp(forca, 0, 1))));
    },
  };
}

const noQuadril = (p) => Math.abs(p.x) < 0.21 && p.y > 0.6 && p.y < 1.0;

/* ---------- seios ---------- */

const SEIO = { x: 0.052, y: 1.224, z: 0.052 };
const AREOLA = 0.0165;
const MAMILO = 0.0048;

/** Suaviza a superfície dos seios à mostra. */
function alisarSeios(malha, prenderMeio = false) {
  const { semTop } = malha.formas;
  const regiao = regiaoDe(semTop, (p) => {
    if (p.y < 1.12 || p.y > 1.3 || p.z < 0.0 || Math.abs(p.x) > 0.13) return 0;
    return faixa(p.y, 1.16, 1.27, 0.03) * smoothstep(p.z, 0.01, 0.05) * (1 - smoothstep(Math.abs(p.x), 0.1, 0.13));
  });
  const meio = prenderMeio ? new Set([...regiao.keys()].filter((i) => Math.abs(semTop[i].x) < 1e-6)) : null;
  alisarRegiao(semTop, vizinhosDaMalha(semTop.length, malha.indices), regiao, 12, 0.5, meio);
}

/** Acha o ponto do mamilo no alto de cada seio, um pouco para fora e para baixo. */
function acharMamilo(pontos, normais, lado, seio = SEIO) {
  const direcao = new THREE.Vector3(lado * 0.16, -0.08, 1).normalize();
  const centro = new THREE.Vector3(lado * seio.x, seio.y, seio.z);
  let melhor = -1;
  let alcance = -Infinity;
  const d = new THREE.Vector3();
  pontos.forEach((p, i) => {
    if (p.x * lado <= 0.01 || p.y < seio.y - 0.074 || p.y > seio.y + 0.076 || p.z < 0.05) return;
    d.subVectors(p, centro);
    const ao = d.dot(direcao);
    const fora = d.addScaledVector(direcao, -ao).length();
    const nota = ao - fora * 1.5;
    if (nota > alcance) {
      alcance = nota;
      melhor = i;
    }
  });
  const normal = normais[melhor].clone().lerp(direcao, 0.5).normalize();
  return { centro: pontos[melhor].clone(), normal };
}

function esculpirMamilos(malha, mamilos, pigmento, areola = PIGMENTO_AREOLA, mamilo = PIGMENTO_MAMILO, escala = 1) {
  const { semTop } = malha.formas;
  const d = new THREE.Vector3();
  const raioAreola = AREOLA * escala;
  const raioMamilo = MAMILO * escala;
  semTop.forEach((p, i) => {
    const { centro, normal } = p.x > 0 ? mamilos[0] : mamilos[1];
    if (Math.abs(p.y - centro.y) > 0.08 || p.z < 0.05) return;
    d.subVectors(p, centro);
    const ao = d.dot(normal);
    if (Math.abs(ao) > 0.02) return;
    const r = d.addScaledVector(normal, -ao).length();
    if (r > raioAreola * 1.3) return;
    /* Cúpula baixa da aréola e o bico arredondado do mamilo. */
    const cupula = 0.0014 * escala * Math.sqrt(Math.max(0, 1 - (r / raioAreola) ** 2));
    const u = r / raioMamilo;
    const bico = 0.0042 * escala * (1 - smoothstep(u, 0.3, 1.3));
    const ponta = u < 1 ? 0.0007 * escala * (1 - u * u) : 0;
    pigmento.pintar(i, areola, 0.9 * (1 - smoothstep(r, raioAreola * 0.65, raioAreola * 1.08)));
    pigmento.pintar(i, mamilo, 1 - smoothstep(u, 0.6, 1.35));
    p.addScaledVector(normal, cupula + bico + ponta);
  });
}

/* ---------- volumes do quadril ---------- */

/** Volume de cada nádega. */
const GLUTEO = { x: 0.07, y: 0.862, z: -0.058, rx: 0.078, ry: 0.088, rz: 0.076 };

/** Tabela de seções amostradas por altura, para consultar o campo depressa. */
function tabelaDeSecoes(medir, de, ate, passo = 0.004) {
  const lista = [];
  for (let y = de; y <= ate + 1e-6; y += passo) lista.push(medir(y));
  const saida = { rx: 0, zf: 0, zb: 0, cx: 0, cz: 0 };
  const fim = lista.length - 1.001;
  return (y) => {
    const f = clamp((y - de) / passo, 0, fim);
    const i = Math.floor(f);
    const t = f - i;
    const a = lista[i];
    const b = lista[i + 1];
    saida.rx = a.rx + (b.rx - a.rx) * t;
    saida.zf = a.zf + (b.zf - a.zf) * t;
    saida.zb = a.zb + (b.zb - a.zb) * t;
    saida.cx = a.cx + (b.cx - a.cx) * t;
    saida.cz = a.cz + (b.cz - a.cz) * t;
    return saida;
  };
}
const quadrilEm = tabelaDeSecoes(secaoDoQuadrilNu, 0.78, 1.0);
const coxaEm = tabelaDeSecoes(secaoDaPernaNua, 0.6, 0.88);

const gluteo = (x, y, z) => elipsoide(x, y, z, GLUTEO.x, GLUTEO.y, GLUTEO.z, GLUTEO.rx, GLUTEO.ry, GLUTEO.rz);

/** Altura do fundo da pelve, entre as pernas. */
const FUNDO_PELVE = 0.8;

/** Superfície lisa do quadril: a pelve em V entre as coxas, o monte púbico, as nádegas e as coxas. */
function campoDoQuadril(x, y, z) {
  const ax = Math.abs(x);
  const q = quadrilEm(y);
  /* A pelve se estreita em V para caber entre as coxas e recua na frente. */
  const desce = clamp((0.95 - y) / (0.95 - FUNDO_PELVE), 0, 1);
  q.rx = lerp(q.rx, 0.04, desce ** 1.35);
  q.zf *= lerp(1, 0.84, desce ** 1.6);
  const fundo = FUNDO_PELVE + 0.008 * smoothstep(ax, 0.01, 0.045) + 0.006 * smoothstep(Math.abs(z + 0.005), 0.02, 0.07);
  /* No meio das costas a pelve recua, abrindo espaço para a fenda. */
  q.zb *= 1 - 0.14 * gauss(ax, 0.03) * (1 - smoothstep(y, 0.88, 0.96));
  let pelve = cruzar(secao(x, z, q, 2.2), fundo - y, 0.045);
  /* Monte púbico baixo e arredondado. */
  pelve = unir(pelve, elipsoide(x, y, z, 0, FUNDO_PELVE + 0.045, 0.028, 0.042, 0.048, 0.046), 0.035);
  /* As duas nádegas se encontram numa fenda estreita. */
  let nadegas = gluteo(ax, y, z);
  if (ax < 0.04) nadegas = unir(nadegas, gluteo(-ax, y, z), 0.005);
  /* Por fora, a nádega se funde devagar com o quadril. */
  pelve = unir(pelve, nadegas, lerp(0.03, 0.06, smoothstep(ax, 0.06, 0.13)));
  const c = coxaEm(y);
  /* Por dentro as coxas se aproximam no alto e se afastam aos poucos ao descer. */
  const alto = smoothstep(y, 0.64, 0.83);
  const vao = lerp(0.014, 0.007, smoothstep(y, 0.68, 0.81));
  const fora = c.cx + c.rx;
  const dentro = lerp(c.cx - c.rx, vao, smoothstep(y, 0.61, 0.69));
  c.cx = (fora + dentro) / 2;
  c.rx = (fora - dentro) / 2;
  c.zf += 0.006 * alto;
  /* O topo da coxa some por dentro do quadril. */
  const topo = smoothstep(y, 0.84, 0.96);
  const encolhe = 1 - 0.4 * topo;
  c.rx *= encolhe;
  c.zf *= 1 - 0.25 * topo;
  c.zb *= encolhe;
  const coxas = cruzar(secao(ax, z, c, lerp(2.2, 2.0, alto)), y - 0.95, 0.04);
  /* Na frente a passagem é mais marcada, formando o vinco da virilha. */
  const concordancia = lerp(0.035, 0.018, smoothstep(z, -0.01, 0.05));
  const quadril = unir(pelve, coxas, concordancia);
  if (z > -0.02 || y > 0.86 || y < 0.72) return quadril;
  /* Dobra sob a nádega, que sobe e some rumo à lateral da coxa. */
  const yDobra = 0.782 + 0.03 * smoothstep(ax, 0.05, 0.15);
  const alcance = smoothstep(ax, 0.03, 0.06) * (1 - smoothstep(ax, 0.09, 0.15));
  return quadril + 0.0035 * gauss(y - yDobra, 0.018) * alcance * smoothstep(-z, 0.03, 0.07);
}

const pesoDoQuadril = (p) => {
  if (!noQuadril(p)) return 0;
  const virilha = (1 - smoothstep(Math.abs(p.x), 0.12, 0.18)) * faixa(p.y, 0.68, 0.9, 0.07);
  const costas = smoothstep(-p.z, -0.02, 0.06) * faixa(p.y, 0.76, 0.9, 0.07) * (1 - smoothstep(Math.abs(p.x), 0.12, 0.19));
  return Math.max(virilha, costas);
};

/** Assenta o quadril à mostra sobre a superfície anatômica. */
function moldarQuadril(malha, meio) {
  const { semCalca } = malha.formas;
  const vizinhos = vizinhosDaMalha(semCalca.length, malha.indices);
  const doBraco = (i) => malha.pesos[i].some(([o, w]) => w > 0.05 && /Arm|Hand/.test(o));
  const regiao = regiaoDe(semCalca, (p, i) => (doBraco(i) ? 0 : pesoDoQuadril(p)));
  const lados = new Map([...regiao.keys()].map((v) => [v, Math.sign(malha.pontos[v].x)]));
  assentarNoCampo(semCalca, vizinhos, regiao, campoDoQuadril, 14, meio);
  /* Nenhum vértice atravessa para o outro lado do corpo. */
  for (const [v, lado] of lados) {
    if (lado && semCalca[v].x * lado < 0.0004) semCalca[v].x = lado * 0.0004;
  }
  /* Alisa a transição com o resto do corpo e suaviza de leve a virilha. */
  const transicao = (p, i) => {
    if (!noQuadril(p) || doBraco(i)) return 0;
    const k = pesoDoQuadril(p);
    const borda = Math.sin(k * Math.PI) * smoothstep(Math.abs(p.x), 0.04, 0.08);
    const virilha = 0.5 * k * smoothstep(p.z, -0.03, 0.02);
    const dobra = 0.6 * k * faixa(p.y, 0.72, 0.82, 0.03) * smoothstep(Math.abs(p.x), 0.01, 0.04);
    return Math.max(borda, virilha, dobra);
  };
  alisarRegiao(semCalca, vizinhos, regiaoDe(semCalca, transicao), 6, 0.5, meio);
}

/** Refaz os pesos do quadril nas posições finais, para a virilha dobrar junto com as coxas. */
function repesarQuadril(malha, meio) {
  malha.formas.semCalca.forEach((p, i) => {
    if (p.y < 0.6 || p.y > 1.0 || Math.abs(p.x) > 0.22) return;
    if (malha.pesos[i].some(([o, w]) => w > 0.05 && /Arm|Hand/.test(o))) return;
    const lado = meio.has(i) || Math.abs(p.x) < 1e-6 ? 0 : Math.sign(p.x);
    malha.pesos[i] = p.y >= 0.94 ? pesosDaBarriga(p) : pesosDaPerna(p, lado);
  });
}

/** Vértices do quadril que ficam no plano de simetria do corpo. */
function verticesDoMeio(malha) {
  const meio = new Set();
  malha.pontos.forEach((p, i) => {
    if (Math.abs(p.x) < 1e-6 && noQuadril(malha.formas.semCalca[i])) meio.add(i);
  });
  return meio;
}

/* ---------- linha do meio ---------- */

/** Linha do meio do períneo sobre a superfície do quadril, da frente para trás, medida em comprimento. */
function linhaDoMeio() {
  const centro = { y: 0.86, z: -0.005 };
  const linha = [];
  const passos = 120;
  for (let i = 0; i <= passos; i += 1) {
    /* Ângulo 0 é a frente; desce pela virilha até as costas. */
    const a = lerp(0.3, -Math.PI - 0.3, i / passos);
    const dy = Math.sin(a);
    const dz = Math.cos(a);
    let dentro = 0;
    let fora = 0.25;
    for (let k = 0; k < 24; k += 1) {
      const r = (dentro + fora) / 2;
      if (campoDoQuadril(0, centro.y + dy * r, centro.z + dz * r) < 0) dentro = r;
      else fora = r;
    }
    const y = centro.y + dy * dentro;
    const z = centro.z + dz * dentro;
    const ultima = linha[i - 1];
    linha.push({ y, z, s: ultima ? ultima.s + Math.hypot(y - ultima.y, z - ultima.z) : 0 });
  }
  return linha;
}

/** Posição ao longo da linha do meio, distância até ela no plano YZ e a normal para fora. */
function naLinha(linha, p) {
  let melhor = 0;
  let menor = Infinity;
  let trecho = 0;
  for (let i = 0; i < linha.length - 1; i += 1) {
    const a = linha[i];
    const b = linha[i + 1];
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const l2 = dy * dy + dz * dz || 1e-9;
    const t = clamp(((p.y - a.y) * dy + (p.z - a.z) * dz) / l2, 0, 1);
    const dist = Math.hypot(p.y - (a.y + dy * t), p.z - (a.z + dz * t));
    if (dist < menor) {
      menor = dist;
      melhor = lerp(a.s, b.s, t);
      trecho = i;
    }
  }
  const a = linha[Math.max(0, trecho - 2)];
  const b = linha[Math.min(linha.length - 1, trecho + 3)];
  /* A linha anda da frente para trás; a normal para fora fica à direita desse sentido. */
  const ny = b.z - a.z;
  const nz = a.y - b.y;
  const l = Math.hypot(ny, nz) || 1;
  return { s: melhor, d: menor, ny: ny / l, nz: nz / l };
}

function medirPerineo() {
  const linha = linhaDoMeio();
  /* A vulva começa onde o monte púbico vira para baixo e termina antes do ponto mais baixo. */
  const fundo = linha.reduce((m, q) => (q.y < m.y ? q : m), linha[0]);
  const s1 = fundo.s - 0.03;
  const s0 = s1 - 0.062;
  return { linha, s0, s1 };
}

/* ---------- relevos do quadril ---------- */

/** Mais triângulos na virilha, onde fica o relevo fino. */
function detalharVirilha(malha) {
  const virilha = (r) => (p) => Math.hypot(p.x / r, (p.y - FUNDO_PELVE - 0.015) / (r * 1.8), (p.z - 0.045) / (r * 2.2)) < 1;
  detalhar(malha, "semCalca", virilha(0.05), 0.004, 1);
  detalhar(malha, "semCalca", virilha(0.03), 0.0024, 2);
  detalhar(malha, "semCalca", virilha(0.016), 0.0015, 2);
}

function esculpirQuadril(malha, perineo, pigmento, linhaCentral, vulvaTom = PIGMENTO_VULVA, mucosaTom = PIGMENTO_MUCOSA) {
  const { semCalca } = malha.formas;
  const { linha, s0, s1 } = perineo;
  const comprimento = s1 - s0;
  const vulva = [];
  relevar(semCalca, malha.indices, (p, n, i) => {
    if (!noQuadril(p)) return 0;
    const ax = Math.abs(p.x);
    let h = 0;

    if (p.z < -0.01) {
      /* Covinhas do sacro. */
      h -= 0.0018 * gauss(Math.hypot(ax - 0.03, p.y - 0.968), 0.009) * smoothstep(-p.z, 0.05, 0.08);
    }

    if (ax < 0.035 && p.y < 0.89 && p.y > 0.74) {
      const { s, d, ny, nz } = naLinha(linha, p);
      const perto = (1 - smoothstep(d, 0.006, 0.02)) * (1 - smoothstep(ax, 0.02, 0.032));
      const u = (s - s0) / comprimento;
      if (perto > 0 && u > -0.3 && u < 1.3) {
        const ao = smoothstep(u, -0.25, 0.25) * (1 - smoothstep(u, 0.75, 1.25));
        const fenda = smoothstep(u, 0.0, 0.22) * (1 - smoothstep(u, 0.78, 1.0));
        const corpo = Math.sin(clamp(u, 0, 1) * Math.PI);
        /* Grandes lábios: duas almofadas que se juntam nas pontas. */
        const meio = 0.006 + 0.0035 * corpo;
        const grandes = 0.0036 * gauss(ax - meio, 0.0072) * ao;
        /* Sulco central. */
        const sulco = -0.004 * gauss(ax, 0.0024) * fenda;
        /* Pequenos lábios, rentes ao sulco. */
        const pequenos = 0.0012 * gauss(ax - 0.0036, 0.0017) * fenda * faixa(u, 0.3, 0.7, 0.15);
        /* Capuz na ponta de cima. */
        const capuz = 0.0015 * gauss(ax, 0.0034) * gauss(u - 0.1, 0.08);
        vulva.push([p, perto * (grandes + sulco + pequenos + capuz), ny, nz]);
        pigmento.pintar(i, vulvaTom, perto * ao * (1 - smoothstep(ax, 0.004, 0.013)) * 0.7);
        pigmento.pintar(i, mucosaTom, perto * fenda * (1 - smoothstep(ax, 0.0018, 0.005)));
      }
    }
    return h;
  });
  for (const v of linhaCentral) semCalca[v].x = 0;
  for (const [p, h, ny, nz] of vulva) {
    p.y += ny * h;
    p.z += nz * h;
  }
  const vizinhos = vizinhosDaMalha(semCalca.length, malha.indices);
  alisarRegiao(semCalca, vizinhos, regiaoDe(semCalca, (p) => (noQuadril(p) ? faixa(p.y, 0.77, 0.88, 0.02) * smoothstep(p.z, -0.04, -0.01) * (1 - smoothstep(Math.abs(p.x), 0.02, 0.04)) : 0)), 2, 0.5, linhaCentral);
}

/* ---------- umbigo ---------- */

const UMBIGO = { y: 1.035, rx: 0.0065, ry: 0.009 };

function esculpirUmbigo(malha, pigmento, tom) {
  const perto = (r) => (p) => p.z > 0.02 && Math.hypot(p.x, p.y - UMBIGO.y) < r;
  detalhar(malha, "semTop", perto(0.03), 0.004, 2);
  detalhar(malha, "semTop", perto(0.016), 0.0018, 3);
  const { semTop, semCalca } = malha.formas;
  let centro = null;
  for (const p of semTop) {
    if (p.z > 0.02 && (!centro || Math.hypot(p.x, p.y - UMBIGO.y) < Math.hypot(centro.x, centro.y - UMBIGO.y))) centro = p;
  }
  const c = centro.clone().setX(0);
  const normal = new THREE.Vector3(0, 0, 1);
  const antes = semTop.map((p) => p.z);
  ajustarRemendo(semTop, c, normal, 0.028);
  semTop.forEach((p, i) => {
    if (p.z > 0.02) {
      const r = Math.hypot(p.x / UMBIGO.rx, (p.y - UMBIGO.y) / UMBIGO.ry);
      if (r < 2.4) {
        /* Cova oval com uma borda levemente levantada em cima. */
        const cova = -0.0075 * (1 - smoothstep(r, 0.15, 1.25));
        const borda = 0.0012 * gauss(r - 1.5, 0.4) * smoothstep(p.y - UMBIGO.y, -0.004, 0.006);
        p.z += cova + borda;
        pigmento.pintar(i, tom, 1 - smoothstep(r, 0.3, 1.15));
      }
    }
    const dz = p.z - antes[i];
    if (dz) {
      semCalca[i].z += dz;
      malha.pontos[i].z += dz;
    }
  });
}

/* ---------- montagem ---------- */

/**
 * Corpo com o tronco e o quadril à mostra numa forma só, para roupas curtas. Com `pigmentos`,
 * ganha umbigo, mamilos na forma `semTop` e a vulva na forma `semCalca`, nessas cores.
 * @param {{ pontos: THREE.Vector3[], pesos: [string, number][][], indices: number[], formas: Record<string, THREE.Vector3[]> }} malha
 * @param {{ areola: number[], mamilo: number[], umbigo: number[], vulva: number[], mucosa: number[] } | null} [pigmentos]
 * @param {{ moldar: Function, seio: { x: number, y: number, z: number }, escalaMamilo?: number } | null} [porte]
 * @returns {{ pontos: THREE.Vector3[], tons: Map<number, number[]>, semTop: Map<number, number[]> | null, semCalca?: Map<number, number[]> }}
 */
export function moldarCorpoLiso(malha, pigmentos = null, porte = null) {
  detalhar(malha, "semCalca", (p) => Math.abs(p.x) < 0.2 && p.y > 0.62 && p.y < 1.0, 0, 1);
  if (pigmentos) detalharVirilha(malha);
  detalhar(malha, "semCalca", (p) => Math.abs(p.x) < 0.17 && p.y > 0.7 && p.y < 0.98 && p.z < 0.0, 0.007, 1);
  const meio = verticesDoMeio(malha);
  moldarQuadril(malha, meio);
  repesarQuadril(malha, meio);
  detalhar(malha, "semTop", (p) => Math.abs(p.x) < 0.12 && p.y > 1.15 && p.y < 1.3 && p.z > 0.04, 0.006, 1);
  alisarSeios(malha, Boolean(porte));
  if (porte) detalhar(malha, "semTop", (p) => Math.abs(p.x) < 0.14 && p.y > 1.06 && p.y < 1.33 && p.z > 0.0, 0.007, 2);
  const { semTop, semCalca } = malha.formas;
  const juntar = () => malha.pontos.map((p, i) => semCalca[i].clone().add(semTop[i].clone().sub(p)));
  if (porte) {
    /* O porte novo passa a ser a forma única de onde os detalhes partem. */
    const cheio = juntar();
    /* Guarda o quadril original, onde a vulva é medida. */
    if (pigmentos) malha.formas.original = cheio.map((p) => p.clone());
    porte.moldar(cheio, malha.indices, malha.pesos);
    cheio.forEach((p, i) => {
      malha.pontos[i].copy(p);
      semTop[i].copy(p);
      semCalca[i].copy(p);
    });
  }
  if (!pigmentos) return { pontos: juntar(), tons: new Map(), semTop: null };

  const barriga = criarPigmento();
  esculpirUmbigo(malha, barriga, pigmentos.umbigo);
  const seio = porte?.seio ?? SEIO;
  const escala = porte?.escalaMamilo ?? 1;
  const normais = normaisDaMalha(semTop, malha.indices);
  const mamilos = [1, -1].map((lado) => acharMamilo(semTop, normais, lado, seio));
  const pertoDoMamilo = (r) => (p) => Math.abs(p.y - seio.y) < 0.1 && mamilos.some((m) => p.distanceTo(m.centro) < r);
  detalhar(malha, "semTop", pertoDoMamilo(AREOLA * escala * 1.6), 0.0032 * escala, 3);
  detalhar(malha, "semTop", pertoDoMamilo(MAMILO * escala * 2.2), 0.0014 * escala, 3);
  for (const m of mamilos) m.centro = ajustarRemendo(semTop, m.centro, m.normal, AREOLA * escala * 2.6);

  const pontos = juntar();
  const peito = criarPigmento();
  esculpirMamilos(malha, mamilos, peito, pigmentos.areola, pigmentos.mamilo, escala);
  const comMamilos = juntar();

  /* A vulva é esculpida nas medidas originais e o relevo passa para o corpo final. */
  const medida = malha.formas.original ?? pontos;
  const esculpido = medida.map((p) => p.clone());
  const quadril = criarPigmento();
  esculpirQuadril({ indices: malha.indices, formas: { semCalca: esculpido } }, medirPerineo(), quadril, meio, pigmentos.vulva, pigmentos.mucosa);
  const comVulva = pontos.map((p, i) => p.clone().add(esculpido[i].sub(medida[i])));

  malha.formas = { semTop: comMamilos, semCalca: comVulva };
  return { pontos, tons: barriga.tons, semTop: peito.tons, semCalca: quadril.tons };
}

/**
 * Esculpe a anatomia nas formas `semTop` e `semCalca` da malha.
 * @param {{ pontos: THREE.Vector3[], pesos: [string, number][][], indices: number[], formas: Record<string, THREE.Vector3[]> }} malha
 * @returns {Record<string, Map<number, number[]>>} multiplicadores de cor por forma
 */
export function esculpirAnatomia(malha) {
  const { semTop } = malha.formas;
  const pigmentoTop = criarPigmento();
  const pigmentoCalca = criarPigmento();

  /* Mais triângulos onde o relevo é fino. */
  detalhar(malha, "semCalca", (p) => Math.abs(p.x) < 0.2 && p.y > 0.62 && p.y < 1.0, 0, 1);
  /* A virilha é detalhada antes de ser assentada na superfície lisa. */
  detalharVirilha(malha);
  /* As nádegas ganham mais triângulos antes de serem assentadas. */
  detalhar(malha, "semCalca", (p) => Math.abs(p.x) < 0.17 && p.y > 0.7 && p.y < 0.98 && p.z < 0.0, 0.007, 1);
  const meio = verticesDoMeio(malha);
  moldarQuadril(malha, meio);
  detalhar(malha, "semTop", (p) => Math.abs(p.x) < 0.12 && p.y > 1.15 && p.y < 1.3 && p.z > 0.04, 0.006, 1);
  alisarSeios(malha);

  const normais = normaisDaMalha(semTop, malha.indices);
  const mamilos = [1, -1].map((lado) => acharMamilo(semTop, normais, lado));
  const pertoDoMamilo = (r) => (p) => p.y > 1.15 && p.y < 1.3 && mamilos.some((m) => p.distanceTo(m.centro) < r);
  detalhar(malha, "semTop", pertoDoMamilo(AREOLA * 1.6), 0.0032, 3);
  detalhar(malha, "semTop", pertoDoMamilo(MAMILO * 2.2), 0.0014, 3);

  for (const m of mamilos) m.centro = ajustarRemendo(semTop, m.centro, m.normal, AREOLA * 2.6);
  const perineo = medirPerineo();

  esculpirMamilos(malha, mamilos, pigmentoTop);
  esculpirQuadril(malha, perineo, pigmentoCalca, meio);

  return { semTop: pigmentoTop.tons, semCalca: pigmentoCalca.tons };
}
