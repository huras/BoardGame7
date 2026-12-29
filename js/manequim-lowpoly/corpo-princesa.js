import * as THREE from "three";
import { esculpirAnatomia, moldarCorpoLiso } from "./anatomia-princesa.js";
import { pontoDaSecao, secaoEm } from "./armadura-comum.js";
import { bordaDoTop, criarPeleDoPeito } from "./armadura-princesa.js";
import { fimDaBarriga, pesosDaBarriga, pontoDaBarriga } from "./calca-princesa.js";
import { TOPO_QUADRIL_NU, alturaNua, montarPernas, pontoDoQuadrilNu } from "./pernas-princesa.js";

const { lerp, smoothstep, clamp } = THREE.MathUtils;
const VOLTA = Math.PI * 2;

/** Colunas em volta do tronco; 0 é a frente e COLUNAS/4 o lado esquerdo. */
const COLUNAS = 64;
/** Abertura de cada braço no tronco, em colunas e linhas. */
const MEIA_ABERTURA = 5;
const LINHAS_ABERTURA = 10;
const LADOS_BRACO = 4 * MEIA_ABERTURA + 2 * LINHAS_ABERTURA;
const METADE_BRACO = LADOS_BRACO / 2;
const ABERTURA_CIMA = 1.355;
const ABERTURA_BAIXO = 1.252;

/** Pescoço fino que se abre numa curva suave até a linha quase reta dos ombros. */
const OMBROS = [
  { y: 1.46, rx: 0.03, zf: 0.033, zb: 0.033, cz: -0.006 },
  { y: 1.435, rx: 0.031, zf: 0.034, zb: 0.034, cz: -0.008 },
  { y: 1.4, rx: 0.031, zf: 0.033, zb: 0.033, cz: -0.012 },
  { y: 1.388, rx: 0.032, zf: 0.033, zb: 0.034, cz: -0.012 },
  { y: 1.38, rx: 0.036, zf: 0.034, zb: 0.036, cz: -0.012 },
  { y: 1.373, rx: 0.043, zf: 0.036, zb: 0.039, cz: -0.012 },
  { y: 1.367, rx: 0.054, zf: 0.039, zb: 0.042, cz: -0.011 },
  { y: 1.362, rx: 0.067, zf: 0.042, zb: 0.045, cz: -0.01 },
  { y: 1.357, rx: 0.079, zf: 0.045, zb: 0.048, cz: -0.009 },
  { y: 1.351, rx: 0.09, zf: 0.049, zb: 0.052, cz: -0.008 },
  { y: 1.342, rx: 0.098, zf: 0.053, zb: 0.056, cz: -0.007 },
  { y: 1.325, rx: 0.102, zf: 0.059, zb: 0.061, cz: -0.006 },
  { y: 1.3, rx: 0.103, zf: 0.064, zb: 0.065, cz: -0.003 },
];
const FIM_PEITO = 1.19;
const INICIO_BARRIGA = 1.16;
const INICIO_COSTAS = 1.24;
const FIM_COSTAS = 1.09;

/** Raio do braço ao longo do comprimento, do ombro até a ponta da palma: [s, rx, rz]. */
const PERFIL_BRACO = [
  [0.05, 0.033, 0.038],
  [0.1, 0.031, 0.035],
  [0.15, 0.029, 0.032],
  [0.208, 0.027, 0.03],
  [0.26, 0.028, 0.03],
  [0.33, 0.024, 0.027],
  [0.38, 0.018, 0.021],
  [0.413, 0.0145, 0.019],
  [0.44, 0.013, 0.025],
  [0.47, 0.011, 0.029],
  [0.484, 0.009, 0.028],
];
const INICIO_BRACO = 0.06;
const FIM_PALMA = 0.484;

const DEDOS = [
  ["Thumb", 0.0088],
  ["Index", 0.0074],
  ["Middle", 0.0077],
  ["Ring", 0.0073],
  ["Pinky", 0.0064],
];

function perfilEm(tabela, s) {
  let i = tabela.findIndex(([v]) => v > s);
  if (i <= 0) i = i === 0 ? 1 : tabela.length - 1;
  const a = tabela[i - 1];
  const b = tabela[i];
  const antes = tabela[Math.max(0, i - 2)];
  const depois = tabela[Math.min(tabela.length - 1, i + 1)];
  const h = b[0] - a[0];
  const t = clamp((s - a[0]) / h, 0, 1);
  const t2 = t * t;
  const t3 = t2 * t;
  return [1, 2].map((k) => {
    const m0 = ((b[k] - antes[k]) / (b[0] - antes[0])) * h;
    const m1 = ((depois[k] - a[k]) / (depois[0] - a[0])) * h;
    return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * m1;
  });
}

/** Malha indexada com pesos de pele por nome de osso. */
function criarMalha() {
  const pontos = [];
  const pesos = [];
  const indices = [];
  const vertice = (p, w) => {
    pontos.push(p.clone());
    pesos.push(w);
    return pontos.length - 1;
  };
  const quad = (a, b, c, d) => indices.push(a, c, b, b, c, d);
  const ligar = (cima, baixo) => {
    for (let k = 0; k < cima.length; k += 1) {
      const n = (k + 1) % cima.length;
      quad(cima[k], cima[n], baixo[k], baixo[n]);
    }
  };
  const tampar = (anel, paraCima) => {
    const c = new THREE.Vector3();
    for (const i of anel) c.add(pontos[i]);
    c.divideScalar(anel.length);
    const centro = vertice(c, pesos[anel[0]]);
    for (let k = 0; k < anel.length; k += 1) {
      const n = (k + 1) % anel.length;
      if (paraCima) indices.push(centro, anel[k], anel[n]);
      else indices.push(centro, anel[n], anel[k]);
    }
  };
  /* Formas do corpo à mostra quando uma peça de roupa sai. */
  const semTop = new Map();
  const nu = new Map();
  return { pontos, pesos, indices, vertice, quad, ligar, tampar, semTop, nu };
}

/** Mistura duas listas de pesos [osso, peso]. */
function misturar(a, b, t) {
  return [...a.map(([o, w]) => [o, w * (1 - t)]), ...b.map(([o, w]) => [o, w * t])];
}

/** Cadeia de juntas que seguem para -Y, medida em comprimento a partir da primeira. */
function criarCadeia(juntas, paraModelo) {
  const trechos = [];
  let inicio = 0;
  for (const no of juntas) {
    const filho = no.children.find((o) => o.isGroup);
    trechos.push({ nome: no.name, inicio, matriz: paraModelo(no) });
    inicio += -filho.position.y;
  }
  return trechos;
}

/** Ponto no espaço do modelo a `s` do começo da cadeia, com passagem suave nas juntas. */
function pontoNaCadeia(trechos, s, x, z, faixa) {
  const em = (t) => new THREE.Vector3(x, -(s - t.inicio), z).applyMatrix4(t.matriz);
  for (let i = 1; i < trechos.length; i += 1) {
    const j = trechos[i].inicio;
    if (s < j - faixa) return em(trechos[i - 1]);
    if (s < j + faixa) return em(trechos[i - 1]).lerp(em(trechos[i]), smoothstep(s, j - faixa, j + faixa));
  }
  return em(trechos[trechos.length - 1]);
}

function pesosNaCadeia(trechos, s, faixa) {
  for (let i = 1; i < trechos.length; i += 1) {
    const j = trechos[i].inicio;
    if (s < j + faixa) {
      const t = smoothstep(s, j - faixa, j + faixa);
      return [[trechos[i - 1].nome, 1 - t], [trechos[i].nome, t]];
    }
  }
  return [[trechos[trechos.length - 1].nome, 1]];
}

function alturasDoTronco() {
  const alturas = [];
  const trecho = (de, ate, n) => {
    for (let i = 0; i < n; i += 1) alturas.push(lerp(de, ate, i / n));
  };
  trecho(1.445, 1.39, 6);
  trecho(1.39, ABERTURA_CIMA, 14);
  const primeira = alturas.length;
  trecho(ABERTURA_CIMA, ABERTURA_BAIXO, LINHAS_ABERTURA);
  trecho(ABERTURA_BAIXO, FIM_PEITO, 20);
  trecho(FIM_PEITO, INICIO_BARRIGA, 10);
  alturas.push(INICIO_BARRIGA);
  return { alturas, primeira };
}

function criarSuperficieTronco(torax, semTop = false) {
  const peito = criarPeleDoPeito(torax, semTop);
  const peitoComTop = semTop ? criarPeleDoPeito(torax) : peito;
  const ombros = (ang, y) => {
    const d = 0.003;
    const a = secaoEm(OMBROS, y + d);
    const b = secaoEm(OMBROS, y);
    const c = secaoEm(OMBROS, y - d);
    const s = { y };
    for (const k of ["rx", "zf", "zb", "cz"]) s[k] = (a[k] + 2 * b[k] + c[k]) / 4;
    return pontoDaSecao(s, ang);
  };
  const base = (ang, y) => {
    if (semTop && y < INICIO_COSTAS) {
      /* Sem o top, as costas descem numa rampa longa até a cintura. */
      const costas = smoothstep(Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang))), 1.1, 1.7);
      const inicio = lerp(INICIO_BARRIGA, FIM_COSTAS, costas);
      const fim = lerp(FIM_PEITO, INICIO_COSTAS, costas);
      if (y < fim) {
        const barriga = pontoDaBarriga(ang, y);
        if (y <= inicio) return barriga;
        const t = smoothstep(y, inicio, fim);
        const yc = lerp(Math.max(y, INICIO_BARRIGA), fim, costas);
        const busto = peito(ang, yc);
        const p = barriga.lerp(busto, t).setY(y);
        /* E a parte de baixo do busto continua inteira até a barriga. */
        return p.addScaledVector(busto.sub(peitoComTop(ang, yc)), 1 - t);
      }
    }
    if (y <= INICIO_BARRIGA) return pontoDaBarriga(ang, y);
    if (y < FIM_PEITO) return pontoDaBarriga(ang, y).lerp(peito(ang, y), smoothstep(y, INICIO_BARRIGA, FIM_PEITO));
    if (y >= 1.335) return ombros(ang, y);
    if (y > 1.3) return peito(ang, y).lerp(ombros(ang, y), smoothstep(y, 1.3, 1.335));
    return peito(ang, y);
  };
  return (ang, y) => {
    const p = base(ang, y);
    if (y < 1.2 || y > 1.36) return p;
    /* O alto do peito desce em rampa suave do pescoço até o busto. */
    const frente = Math.max(0, Math.cos(ang));
    p.z += 0.007 * frente * frente * smoothstep(y, 1.26, 1.3) * (1 - smoothstep(y, 1.31, 1.355));
    /* A lateral do peito enche rumo ao braço, para a axila sair do tronco sem degrau. */
    const a = Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang)));
    const lateral = Math.exp(-(((a - 1.4) / 0.55) ** 2));
    const borda = bordaDoTop(ang);
    const altura = smoothstep(y, borda + 0.002, Math.max(borda + 0.025, ABERTURA_BAIXO)) * (1 - smoothstep(y, 1.29, 1.35));
    const enche = 0.014 * lateral * altura;
    const r = Math.hypot(p.x, p.z) || 1;
    p.x += (p.x / r) * enche;
    p.z += (p.z / r) * enche;
    return p;
  };
}

/** Pesos de pele de um ponto do tronco. */
export function pesosDoTronco(p) {
  if (p.y < 1.3) return pesosDaBarriga(p);
  /* Os ombros ficam com o tronco; só a coluna do pescoço acompanha o pescoço. */
  const pescoco = smoothstep(p.y, 1.345, 1.39) * (1 - smoothstep(Math.abs(p.x), 0.04, 0.085));
  const cabeca = smoothstep(p.y, 1.395, 1.44);
  return [["Spine2", 1 - pescoco], ["Neck", pescoco * (1 - cabeca)], ["Head", pescoco * cabeca]];
}

/** Perímetro da abertura do braço, começando na frente e girando no mesmo sentido do anel do braço. */
function perimetroDaAbertura(lado, r0) {
  const centro = lado > 0 ? COLUNAS / 4 : (3 * COLUNAS) / 4;
  const c0 = centro - MEIA_ABERTURA;
  const c1 = centro + MEIA_ABERTURA;
  const r1 = r0 + LINHAS_ABERTURA;
  const meio = r0 + LINHAS_ABERTURA / 2;
  const lista = [];
  const andar = (ca, ra, cb, rb) => {
    const n = Math.max(Math.abs(cb - ca), Math.abs(rb - ra));
    for (let i = 0; i < n; i += 1) lista.push([ca + Math.sign(cb - ca) * i, ra + Math.sign(rb - ra) * i]);
  };
  if (lado > 0) {
    andar(c0, meio, c0, r0);
    andar(c0, r0, c1, r0);
    andar(c1, r0, c1, r1);
    andar(c1, r1, c0, r1);
    andar(c0, r1, c0, meio);
  } else {
    andar(c1, meio, c1, r1);
    andar(c1, r1, c0, r1);
    andar(c0, r1, c0, r0);
    andar(c0, r0, c1, r0);
    andar(c1, r0, c1, meio);
  }
  return { centro, c0, c1, r0, r1, lista };
}

function bezier(a, b, c, d, t) {
  const u = 1 - t;
  return new THREE.Vector3()
    .addScaledVector(a, u * u * u)
    .addScaledVector(b, 3 * u * u * t)
    .addScaledVector(c, 3 * u * t * t)
    .addScaledVector(d, t * t * t);
}

function montarBraco(malha, grade, abertura, lado, articulacoes, paraModelo) {
  const l = lado > 0 ? "Left" : "Right";
  const braco = articulacoes[`${l}Arm`];
  const antebraco = articulacoes[`${l}ForeArm`];
  const mao = articulacoes[`${l}Hand`];
  const cadeia = [
    { nome: braco.name, inicio: 0, matriz: paraModelo(braco) },
    { nome: antebraco.name, inicio: -antebraco.position.y, matriz: paraModelo(antebraco) },
    { nome: mao.name, inicio: -antebraco.position.y - mao.position.y, matriz: paraModelo(mao) },
  ];
  const clavicula = `${l}Shoulder`;

  const raiz = abertura.lista.map(([c, r]) => grade[r][c]);
  /* Ângulo de cada ponto da abertura em volta do ombro, para casar com o anel do braço. */
  const angulos = abertura.lista.map(([c, r]) => {
    const u = ((c - abertura.centro) / MEIA_ABERTURA) * lado;
    const v = (1 - (2 * (r - abertura.r0)) / LINHAS_ABERTURA) * lado;
    return Math.atan2(v, -u);
  });
  const anelEm = (s) => {
    const [rx, rz] = perfilEm(PERFIL_BRACO, s);
    /* Aos poucos o anel volta a ter espaçamento regular. */
    const regular = smoothstep(s, INICIO_BRACO, INICIO_BRACO + 0.08);
    /* A palma fica mais achatada e larga, pronta para se dividir nos dedos. */
    const palma = smoothstep(s, 0.42, FIM_PALMA);
    return angulos.map((a0, k) => {
      const alvo = (k / LADOS_BRACO) * VOLTA;
      const dif = Math.atan2(Math.sin(a0 - alvo), Math.cos(a0 - alvo));
      const a = alvo + dif * (1 - regular);
      const u = (k % METADE_BRACO) / METADE_BRACO;
      const face = k < METADE_BRACO ? 1 : -1;
      const zPalma = (k < METADE_BRACO ? 1 - 2 * u : 2 * u - 1) * rz;
      const borda = Math.min(1, Math.min(u, 1 - u) * 6);
      const xPalma = face * rx * Math.sqrt(borda);
      /* O alto do braço enche por dentro, encontrando a axila, e por fora no deltoide. */
      const alto = 1 - smoothstep(s, INICIO_BRACO, INICIO_BRACO + 0.08);
      const dentro = Math.max(0, -Math.sin(a) * lado) * alto;
      const deltoide = Math.max(0, Math.sin(a) * lado) * alto;
      const x = lerp(Math.sin(a) * rx * (1 + 0.1 * dentro + 0.08 * deltoide), xPalma, palma);
      const z = lerp(Math.cos(a) * rz, zPalma, palma);
      return pontoNaCadeia(cadeia, s, x, z, 0.03);
    });
  };

  const pesosBraco = (s) => {
    const base = pesosNaCadeia(cadeia, s, s > 0.3 ? 0.022 : 0.045);
    const ombro = 1 - smoothstep(s, -0.03, 0.07);
    return misturar(base, [[clavicula, 0.75], ["Spine2", 0.25]], ombro * 0.45);
  };

  const destino = anelEm(INICIO_BRACO);
  const cimaBraco = new THREE.Vector3(0, 1, 0).transformDirection(cadeia[0].matriz);
  const eixo = pontoNaCadeia(cadeia, INICIO_BRACO, 0, 0, 0.03);
  const meioR = abertura.r0 + LINHAS_ABERTURA / 2;
  /* Cada fio do ombro continua a superfície do tronco e chega alinhado ao braço. */
  const fios = abertura.lista.map(([c, r], k) => {
    const h = malha.pontos[raiz[k]];
    const a = destino[k];
    const dc = Math.abs(c - abertura.centro) === MEIA_ABERTURA ? Math.sign(c - abertura.centro) : 0;
    const dr = Math.abs(r - meioR) === LINHAS_ABERTURA / 2 ? Math.sign(r - meioR) : 0;
    const vizinho = malha.pontos[grade[r + dr * 2][c + dc * 2]];
    const continua = h.clone().sub(vizinho).normalize();
    const radial = a.clone().sub(eixo).normalize();
    const externo = Math.max(0, radial.x * lado);
    const interno = Math.max(0, -radial.x * lado);
    const saida = continua.lerp(new THREE.Vector3(lado, 0, 0), 0.35 + 0.3 * interno).normalize();
    /* O alto do ombro segue quase reto para fora antes de arredondar no deltoide. */
    const topo = smoothstep(radial.x * lado, 0, 0.8);
    saida.lerp(new THREE.Vector3(lado, -0.25, 0).normalize(), 0.6 * topo).normalize();
    const dist = h.distanceTo(a);
    const c1 = h.clone().addScaledVector(saida, dist * (0.4 + 0.1 * externo + 0.08 * topo));
    const c2 = a.clone().addScaledVector(cimaBraco, dist * (0.4 + 0.1 * externo + 0.12 * topo - 0.15 * interno));
    /* Enche a dobra da frente da axila, ligando o peito à parte de baixo do braço. */
    const axila = smoothstep(-radial.x * lado, -0.3, 0.6) * smoothstep(radial.z, -0.2, 0.6);
    const enche = radial.clone().multiplyScalar(0.005 * axila);
    return (t) => bezier(h, c1, c2, a, t).addScaledVector(enche, Math.sin(t * Math.PI));
  });

  const noBraco = cadeia[0].matriz.clone().invert();
  const passos = 12;
  let anterior = raiz;
  const ponte = [];
  for (let j = 1; j <= passos; j += 1) {
    const t = j / passos;
    const anel = raiz.map((i, k) => {
      const p = fios[k](t);
      const s = Math.min(INICIO_BRACO, -p.clone().applyMatrix4(noBraco).y);
      const w = misturar(malha.pesos[i], pesosBraco(s), smoothstep(t, 0, 0.7));
      return malha.vertice(p, w);
    });
    malha.ligar(anterior, anel);
    ponte.push(...anel);
    anterior = anel;
  }

  const amostras = [];
  for (let s = INICIO_BRACO + 0.01; s < FIM_PALMA; s += s > 0.17 && s < 0.25 ? 0.006 : 0.01) amostras.push(s);
  amostras.push(FIM_PALMA);
  const aneis = [anterior];
  for (const s of amostras) {
    const anel = anelEm(s).map((p) => malha.vertice(p, pesosBraco(s)));
    if (s < INICIO_BRACO + 0.04) ponte.push(...anel);
    aneis.push(anel);
  }

  /* Abertura do polegar na borda da frente da palma. */
  const [polegar, raioPolegar] = DEDOS[0];
  const r0 = amostras.findIndex((s) => s >= 0.425) + 1;
  const r1 = r0 + 2;
  const c0 = -2;
  const c1 = 2;
  const em = (r, c) => aneis[r][(c + LADOS_BRACO) % LADOS_BRACO];
  for (let r = 0; r < aneis.length - 1; r += 1) {
    for (let k = 0; k < LADOS_BRACO; k += 1) {
      const c = k > METADE_BRACO ? k - LADOS_BRACO : k;
      if (r >= r0 && r < r1 && c >= c0 && c < c1) continue;
      const n = (k + 1) % LADOS_BRACO;
      malha.quad(aneis[r][k], aneis[r][n], aneis[r + 1][k], aneis[r + 1][n]);
    }
  }
  anterior = aneis[aneis.length - 1];
  const aberturaPolegar = [];
  for (let r = r1; r > r0; r -= 1) aberturaPolegar.push(em(r, c0));
  for (let c = c0; c < c1; c += 1) aberturaPolegar.push(em(r0, c));
  for (let r = r0; r < r1; r += 1) aberturaPolegar.push(em(r, c1));
  for (let c = c1; c > c0; c -= 1) aberturaPolegar.push(em(r1, c));
  montarDedo(malha, `${l}Hand${polegar}`, raioPolegar, mao.name, articulacoes, paraModelo, aberturaPolegar);
  /* A ponta da palma se divide em quatro aberturas, uma para cada dedo. */
  const porDedo = METADE_BRACO / 4;
  const frente = (i) => anterior[i];
  const tras = (i) => anterior[(LADOS_BRACO - i) % LADOS_BRACO];
  const divisorias = [1, 2, 3].map((d) => {
    const i = d * porDedo;
    const a = malha.pontos[frente(i)];
    const b = malha.pontos[tras(i)];
    const baixo = new THREE.Vector3(0, -1, 0).transformDirection(cadeia[2].matriz);
    return [1 / 3, 2 / 3].map((t) => malha.vertice(a.clone().lerp(b, t).addScaledVector(baixo, 0.004), [[mao.name, 1]]));
  });
  DEDOS.slice(1).forEach(([nome, raio], d) => {
    const i0 = d * porDedo;
    const i1 = i0 + porDedo;
    const aberturaDedo = [];
    for (let i = i0; i <= i1; i += 1) aberturaDedo.push(frente(i));
    if (d < 3) aberturaDedo.push(...divisorias[d]);
    for (let i = d < 3 ? i1 : i1 - 1; i >= (d > 0 ? i0 : i0 + 1); i -= 1) aberturaDedo.push(tras(i));
    if (d > 0) aberturaDedo.push(...[...divisorias[d - 1]].reverse());
    montarDedo(malha, `${l}Hand${nome}`, raio, mao.name, articulacoes, paraModelo, aberturaDedo);
  });
  return ponte;
}

/** Dedo contínuo que sai de uma abertura da palma. */
function montarDedo(malha, prefixo, raio, mao, articulacoes, paraModelo, abertura) {
  const juntas = [1, 2, 3].map((i) => articulacoes[`${prefixo}${i}`]);
  const cadeia = criarCadeia(juntas, paraModelo);
  const total = cadeia[2].inicio - articulacoes[`${prefixo}4`].position.y;
  const lados = abertura.length;
  const faixa = 0.006;
  /* Ângulo de cada ponto da abertura no espaço do dedo. */
  const inversa = cadeia[0].matriz.clone().invert();
  const angulos = abertura.map((i) => {
    const p = malha.pontos[i].clone().applyMatrix4(inversa);
    return Math.atan2(p.x, p.z);
  });
  const inicio = angulos[0];
  const aneis = [abertura];
  const passos = 14;
  for (let i = 0; i <= passos; i += 1) {
    const s = lerp(0.004, total, i / passos);
    const u = clamp(s / total, 0, 1);
    const r = raio * lerp(1.02, 0.74, u) * (u > 0.85 ? Math.sqrt(Math.max(0.05, 1 - ((u - 0.85) / 0.16) ** 2)) : 1);
    const w = misturar([[mao, 1]], pesosNaCadeia(cadeia, s, faixa), smoothstep(s, -0.008, 0.008));
    const regular = smoothstep(s, 0, 0.02);
    aneis.push(
      angulos.map((a0, k) => {
        const alvo = inicio + (k / lados) * VOLTA;
        const dif = Math.atan2(Math.sin(a0 - alvo), Math.cos(a0 - alvo));
        const a = alvo + dif * (1 - regular);
        const p = pontoNaCadeia(cadeia, s, Math.sin(a) * r, Math.cos(a) * r, faixa);
        p.lerp(malha.pontos[abertura[k]], 1 - smoothstep(s, -0.002, 0.014));
        return malha.vertice(p, w);
      }),
    );
  }
  for (let i = 0; i < aneis.length - 1; i += 1) malha.ligar(aneis[i], aneis[i + 1]);
  malha.tampar(aneis[aneis.length - 1], false);
}

/** Suaviza a passagem do tronco para o braço sem mexer no resto. */
function alisar(malha, moveis, vezes) {
  const vizinhos = new Map();
  const unir = (a, b) => {
    if (!moveis.has(a)) return;
    if (!vizinhos.has(a)) vizinhos.set(a, new Set());
    vizinhos.get(a).add(b);
  };
  const idx = malha.indices;
  for (let i = 0; i < idx.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = idx[i + k];
      const b = idx[i + ((k + 1) % 3)];
      unir(a, b);
      unir(b, a);
    }
  }
  /* Passos alternados de Taubin, para alisar sem encolher. */
  for (let v = 0; v < vezes * 2; v += 1) {
    const fator = v % 2 ? -0.53 : 0.5;
    const novos = [];
    for (const [i, lista] of vizinhos) {
      const m = new THREE.Vector3();
      for (const j of lista) m.add(malha.pontos[j]);
      m.divideScalar(lista.size);
      novos.push([i, malha.pontos[i].clone().lerp(m, fator * moveis.get(i))]);
    }
    for (const [i, p] of novos) malha.pontos[i] = p;
  }
  /* Os pesos também se espalham, para a dobra do ombro não marcar. */
  const somar = (w, f, alvo) => {
    for (const [o, x] of w) alvo.set(o, (alvo.get(o) ?? 0) + x * f);
  };
  for (let v = 0; v < 6; v += 1) {
    const novos = [];
    for (const [i, lista] of vizinhos) {
      const alvo = new Map();
      somar(malha.pesos[i], 0.5, alvo);
      for (const j of lista) somar(malha.pesos[j], 0.5 / lista.size, alvo);
      novos.push([i, [...alvo]]);
    }
    for (const [i, w] of novos) malha.pesos[i] = w;
  }
}

function geometriaCorpo(base, torax, canela, cor, { pernasLivres, liso, pigmentosLiso, porte }) {
  const { grupo, modelo, articulacoes } = base;
  grupo.updateMatrixWorld(true);
  const inversa = modelo.Hips.matrixWorld.clone().invert();
  const paraModelo = (no) => new THREE.Matrix4().multiplyMatrices(inversa, no.matrixWorld);

  const superficie = criarSuperficieTronco(torax);
  const superficieSemTop = criarSuperficieTronco(torax, true);
  const { alturas, primeira } = alturasDoTronco();
  const aberturas = [1, -1].map((lado) => ({ lado, ...perimetroDaAbertura(lado, primeira) }));
  const malha = criarMalha();

  const linhasBarriga = 36;
  const totalLinhas = alturas.length + linhasBarriga;
  const grade = [];
  const moveis = new Map();
  for (let r = 0; r < totalLinhas; r += 1) {
    const linha = [];
    for (let c = 0; c < COLUNAS; c += 1) {
      let ang = (c / COLUNAS) * VOLTA;
      let y = r < alturas.length ? alturas[r] : lerp(INICIO_BARRIGA, fimDaBarriga(ang), (r - alturas.length + 1) / linhasBarriga);
      /* Arredonda a abertura do braço e a vizinhança dela. */
      for (const ab of aberturas) {
        const u = (c - ab.centro) / MEIA_ABERTURA;
        const v = 1 - (2 * (r - ab.r0)) / LINHAS_ABERTURA;
        const q = Math.max(Math.abs(u), Math.abs(v));
        if (q === 0 || q >= 1.6) continue;
        const k = (q / Math.hypot(u, v) - 1) * 0.6 * (1 - smoothstep(q, 1, 1.6));
        ang += (u * k * MEIA_ABERTURA * VOLTA) / COLUNAS;
        y += v * k * ((ABERTURA_CIMA - ABERTURA_BAIXO) / 2);
      }
      const p = superficie(ang, y);
      let w = pesosDoTronco(p);
      for (const ab of aberturas) {
        const dc = Math.max(0, Math.abs(c - ab.centro) - MEIA_ABERTURA);
        const dr = Math.max(0, ab.r0 - r, (r - ab.r1) * 0.7);
        const d = Math.hypot(dc, dr);
        const perto = (1 - smoothstep(d, 0, 7)) * smoothstep(p.y - bordaDoTop(ang), 0, 0.02);
        if (perto <= 0) continue;
        const l = ab.lado > 0 ? "Left" : "Right";
        w = misturar(w, [[`${l}Shoulder`, 0.6], [`${l}Arm`, 0.4]], perto * 0.4);
      }
      const v = malha.vertice(p, w);
      if (y > FIM_COSTAS && y < 1.3) {
        const q = superficieSemTop(ang, y);
        if (q.distanceToSquared(p) > 1e-10) malha.semTop.set(v, q.sub(p));
      }
      if (y < TOPO_QUADRIL_NU) malha.nu.set(v, pontoDoQuadrilNu(ang, alturaNua(ang, y)));
      linha.push(v);
    }
    grade.push(linha);
  }

  const dentro = (c, r) => aberturas.some((ab) => c >= ab.c0 && c < ab.c1 && r >= ab.r0 && r < ab.r1);
  for (let r = 0; r < totalLinhas - 1; r += 1) {
    for (let c = 0; c < COLUNAS; c += 1) {
      if (dentro(c, r)) continue;
      const n = (c + 1) % COLUNAS;
      malha.quad(grade[r][c], grade[r][n], grade[r + 1][c], grade[r + 1][n]);
    }
  }
  malha.tampar(grade[0], true);

  for (const ab of aberturas) {
    for (let r = ab.r0 - 3; r <= ab.r1 + 6; r += 1) {
      for (let c = ab.c0 - 4; c <= ab.c1 + 4; c += 1) {
        const abaixo = r > ab.r1 ? 0.6 : 1;
        const d = Math.hypot(Math.max(0, Math.abs(c - ab.centro) - MEIA_ABERTURA), Math.max(0, ab.r0 - r, (r - ab.r1) * abaixo));
        if (d < 4) moveis.set(grade[r][c], 1 - d / 4);
      }
    }
    const ponte = montarBraco(malha, grade, ab, ab.lado, articulacoes, paraModelo);
    ponte.forEach((i, k) => {
      const t = Math.floor(k / LADOS_BRACO) / (ponte.length / LADOS_BRACO);
      moveis.set(i, 1 - smoothstep(t, 0.5, 1));
    });
  }
  alisar(malha, moveis, 16);
  alisar(malha, montarPernas(malha, grade[totalLinhas - 1], canela, articulacoes, paraModelo), 4);
  malha.formas = prepararFormas(malha);
  let pigmentos = null;
  let tons = null;
  if (liso) {
    const moldado = moldarCorpoLiso(malha, pigmentosLiso, porte);
    malha.pontos = moldado.pontos;
    tons = moldado.tons;
    if (moldado.semTop) pigmentos = { semTop: moldado.semTop, semCalca: moldado.semCalca };
  } else if (pernasLivres) malha.pontos.splice(0, malha.pontos.length, ...malha.formas.semCalca);
  else pigmentos = esculpirAnatomia(malha);

  const ossos = [];
  const indiceOsso = new Map();
  const osso = (nome) => {
    if (!indiceOsso.has(nome)) {
      indiceOsso.set(nome, ossos.length);
      ossos.push(nome);
    }
    return indiceOsso.get(nome);
  };
  const n = malha.pontos.length;
  const pos = new Float32Array(n * 3);
  const cores = new Float32Array(n * 3);
  const skinIndex = new Uint16Array(n * 4);
  const skinWeight = new Float32Array(n * 4);
  for (let i = 0; i < n; i += 1) {
    malha.pontos[i].toArray(pos, i * 3);
    cor.toArray(cores, i * 3);
    const tom = tons?.get(i);
    if (tom) for (let k = 0; k < 3; k += 1) cores[i * 3 + k] *= tom[k];
    const soma = new Map();
    for (const [nome, w] of malha.pesos[i]) if (w > 1e-5) soma.set(nome, (soma.get(nome) ?? 0) + w);
    const maiores = [...soma].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const total = maiores.reduce((s, [, w]) => s + w, 0);
    maiores.forEach(([nome, w], k) => {
      skinIndex[i * 4 + k] = osso(nome);
      skinWeight[i * 4 + k] = w / total;
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(cores, 3));
  geo.setAttribute("skinIndex", new THREE.BufferAttribute(skinIndex, 4));
  geo.setAttribute("skinWeight", new THREE.BufferAttribute(skinWeight, 4));
  geo.setIndex(malha.indices);
  geo.computeVertexNormals();
  if (pigmentos) adicionarFormas(geo, malha, pigmentos, cor);
  return { geo, ossos };
}

/** Alisa uma forma alternativa nas vizinhanças dos vértices dados. */
function alisarForma(malha, pontos, regiao, vezes) {
  const copia = { pontos, pesos: pontos.map(() => []), indices: malha.indices };
  alisar(copia, regiao, vezes);
  return copia.pontos;
}

/** Posições do corpo sem o top e sem a calça. */
function prepararFormas(malha) {
  const base = malha.pontos;
  const semTop = base.map((p, i) => (malha.semTop.has(i) ? p.clone().add(malha.semTop.get(i)) : p.clone()));
  const semCalca = base.map((p, i) => (malha.nu.get(i) ?? p).clone());
  const quadril = new Map();
  for (const [i, p] of malha.nu) {
    const k = smoothstep(p.y, 0.62, 0.7) * (1 - smoothstep(p.y, 0.88, 0.95));
    if (k > 0) quadril.set(i, k);
  }
  alisarForma(malha, semCalca, quadril, 16);
  return { semTop, semCalca };
}

/** Guarda como alvos de morph o corpo sem o top e sem a calça, com a pigmentação de cada um. */
function adicionarFormas(geo, malha, pigmentos, cor) {
  const base = malha.pontos;
  const normal = geo.attributes.normal.array;
  geo.morphTargetsRelative = true;
  geo.morphAttributes.position = [];
  geo.morphAttributes.normal = [];
  geo.morphAttributes.color = [];
  for (const [nome, pontos] of Object.entries(malha.formas)) {
    const pos = new Float32Array(base.length * 3);
    pontos.forEach((p, i) => p.toArray(pos, i * 3));
    const tmp = new THREE.BufferGeometry();
    tmp.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    tmp.setIndex(geo.index);
    tmp.computeVertexNormals();
    const nor = tmp.attributes.normal.array.slice();
    const origem = geo.attributes.position.array;
    for (let i = 0; i < pos.length; i += 1) {
      pos[i] -= origem[i];
      nor[i] -= normal[i];
    }
    const dp = new THREE.BufferAttribute(pos, 3);
    const dn = new THREE.BufferAttribute(nor, 3);
    dp.name = nome;
    dn.name = nome;
    geo.morphAttributes.position.push(dp);
    geo.morphAttributes.normal.push(dn);
    const tom = new Float32Array(base.length * 3);
    for (const [i, [r, g, b]] of pigmentos[nome]) {
      tom[i * 3] = cor.r * (r - 1);
      tom[i * 3 + 1] = cor.g * (g - 1);
      tom[i * 3 + 2] = cor.b * (b - 1);
    }
    const dc = new THREE.BufferAttribute(tom, 3);
    dc.name = nome;
    geo.morphAttributes.color.push(dc);
  }
}

/** Mostra a forma do corpo por baixo de uma peça tirada. `forma`: "semTop" ou "semCalca". */
export function definirFormaCorpo(malha, forma, ativa) {
  malha.morphTargetInfluences[malha.morphTargetDictionary[forma]] = ativa ? 1 : 0;
}

/** Geometrias de corpo já montadas, por nome de molde. */
const MOLDES = new Map();

/**
 * Corpo contínuo da princesa: pescoço, tronco, barriga, braços, mãos, pernas e pés numa malha só,
 * que dobra com o esqueleto do manequim.
 * @param {ReturnType<typeof import("./malha-manequim.js").criarManequimLowPoly>} base
 * @param {object[]} torax seções do tórax do corpo
 * @param {object[]} canela seções da canela do corpo
 * @param {{ pernasLivres?: boolean, liso?: boolean, pigmentosLiso?: { areola: number[], mamilo: number[], umbigo: number[], vulva: number[], mucosa: number[] } }} [opcoes]
 *   pernasLivres: pernas no formato à mostra, para roupa curta, sem formas alternativas
 *   liso: corpo inteiro à mostra e liso, sem formas alternativas
 *   pigmentosLiso: no corpo liso, acrescenta umbigo, mamilos (forma `semTop`) e vulva (forma `semCalca`) nessas cores
 *   porte: no corpo liso, muda as proporções do corpo antes dos detalhes
 *   molde: nome sob o qual a geometria fica guardada, para outros corpos iguais só a copiarem
 */
export function criarCorpoPrincesa(base, torax, canela, { pernasLivres = false, liso = false, pigmentosLiso = null, porte = null, molde = null } = {}) {
  const { modelo, articulacoes, disposaveis, materialPele } = base;
  const pescoco = modelo.Neck.children.find((o) => o.isMesh && o.material === materialPele);
  const cor = new THREE.Color().fromBufferAttribute(pescoco.geometry.attributes.color, 0);
  pescoco.visible = false;
  for (const l of ["Left", "Right"]) {
    for (const membro of [`${l}Arm`, `${l}UpLeg`]) {
      articulacoes[membro].traverse((o) => {
        if (o.isMesh && o.material === materialPele) o.visible = false;
      });
    }
  }

  let geo;
  let nomes;
  if (molde) {
    if (!MOLDES.has(molde)) MOLDES.set(molde, geometriaCorpo(base, torax, canela, cor, { pernasLivres, liso, pigmentosLiso, porte }));
    const guardado = MOLDES.get(molde);
    geo = guardado.geo.clone();
    nomes = guardado.ossos;
  } else {
    ({ geo, ossos: nomes } = geometriaCorpo(base, torax, canela, cor, { pernasLivres, liso, pigmentosLiso, porte }));
  }
  const ossos = nomes.map((nome) => {
    const osso = new THREE.Bone();
    osso.name = `Corpo${nome}`;
    articulacoes[nome].add(osso);
    return osso;
  });
  const malha = new THREE.SkinnedMesh(geo, materialPele);
  malha.name = "corpo-princesa";
  malha.castShadow = true;
  malha.receiveShadow = true;
  malha.frustumCulled = false;
  modelo.Hips.add(malha);
  base.grupo.updateMatrixWorld(true);
  const esqueleto = new THREE.Skeleton(ossos);
  malha.bind(esqueleto);
  disposaveis.push(geo, esqueleto);
  return malha;
}
