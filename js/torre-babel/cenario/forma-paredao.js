import { ANGULO_PORTAO_BABEL, VOLTA, hash, distanciaAngular } from "../geometria-babel.js";
import { alturaTerreno } from "../../torre-infinita/savana.js";

/**
 * Forma do paredão de cânion que fecha o vale da Babel. Tudo aqui é função
 * pura do ângulo (ang = atan2(x, z)), então setores vizinhos, LODs,
 * cachoeiras e vegetação amostram exatamente o mesmo perfil.
 */

export const RAIO_MEDIO_PAREDAO = 1400;
export const LARGURA_RAMPA_PAREDAO = 150;
export const ALTURA_RAMPA_PAREDAO = 26;
export const PATAMARES = 5;
const ALTURA_MEDIA = 520;
const FRACOES_PATAMAR = [0.25, 0.22, 0.2, 0.18, 0.15];
const RAIO_EXTERNO = 3800;
const MEIA_PASSAGEM = 0.032;
const MEIA_RAVINA = 0.03;
const FUNDO_RAVINA = 38;

function criarOndas(semente, kMin, kMax, amplitude) {
  const ondas = [];
  for (let k = kMin; k <= kMax; k++) {
    ondas.push({ k, fase: hash(semente, k) * VOLTA, amp: amplitude(k) * (0.5 + hash(semente + 1, k)) });
  }
  return ondas;
}

function somarOndas(ondas, ang) {
  let soma = 0;
  for (const o of ondas) soma += o.amp * Math.sin(o.k * ang + o.fase);
  return soma;
}

function suavizar(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

const ONDAS_RAIO = criarOndas(41, 1, 9, (k) => 0.05 / Math.pow(k, 0.8));
const ONDAS_ALTURA = criarOndas(57, 1, 7, (k) => 0.12 / Math.sqrt(k));
const ONDAS_BORDA = Array.from({ length: PATAMARES }, (_, p) => criarOndas(70 + p * 5, 2, 14, () => 0.22));
const ONDAS_FRACAO = Array.from({ length: PATAMARES }, (_, p) => criarOndas(110 + p * 5, 1, 8, () => 0.08));

/** Ângulos das ravinas com cachoeira, fora da passagem da trilha. */
export const ANGULOS_CACHOEIRAS = (() => {
  const total = 13;
  const lista = [];
  for (let i = 0; i < total; i++) {
    const ang = ANGULO_PORTAO_BABEL + ((i + 0.5) / total) * VOLTA + (hash(i, 901) - 0.5) * 0.25;
    if (distanciaAngular(ang, ANGULO_PORTAO_BABEL) < 0.35) continue;
    lista.push(ang);
  }
  return lista;
})();

/** 0 no meio do desfiladeiro da trilha, 1 no paredão cheio. */
export function fatorPassagem(ang) {
  return suavizar(MEIA_PASSAGEM, MEIA_PASSAGEM * 2.4, distanciaAngular(ang, ANGULO_PORTAO_BABEL));
}

/** Raio do pé do paredão; as ravinas das cachoeiras entram no maciço. */
export function raioParedao(ang) {
  let r = RAIO_MEDIO_PAREDAO * (1 + somarOndas(ONDAS_RAIO, ang));
  for (const a of ANGULOS_CACHOEIRAS) {
    const d = distanciaAngular(ang, a) / MEIA_RAVINA;
    if (d < 3) r += FUNDO_RAVINA * Math.exp(-d * d);
  }
  return r;
}

/** Caneluras verticais nas faces (só no LOD alto). */
function relevoFace(ang, y) {
  return (
    Math.sin(ang * 173 + y * 0.012 + 1.7) * 1.5 +
    Math.sin(ang * 311 + y * 0.04) * 0.9 +
    Math.sin(ang * 97 - y * 0.02 + 0.4) * 1.3
  );
}

/**
 * Perfil radial do paredão no ângulo: pontos { r, y, tipo } de dentro para
 * fora (talude, faces de estrato, rocha de cobertura, bordas dos patamares e
 * platô) e os dados de cada patamar.
 */
export function perfilParedao(ang, relevo = false) {
  const sen = Math.sin(ang);
  const cos = Math.cos(ang);
  const raio = raioParedao(ang);
  const fator = fatorPassagem(ang);
  const yChao = alturaTerreno(sen * raio, cos * raio);
  const base = yChao - 1.5 - 3 * (1 - fator);
  const alturaTotal = ALTURA_MEDIA * (1 + somarOndas(ONDAS_ALTURA, ang));

  const fracoes = FRACOES_PATAMAR.map((f, p) => f * (1 + somarOndas(ONDAS_FRACAO[p], ang)));
  const somaFracoes = fracoes.reduce((a, b) => a + b, 0);

  const pontos = [];
  const patamares = [];
  const empurrar = (r, deslocY, tipo) => pontos.push({ r, y: base + deslocY * fator, tipo });

  empurrar(raio - 8, -4, "talude");
  let rb = raio;
  let acumulado = 0;
  for (let p = 0; p < PATAMARES; p++) {
    const yb = acumulado;
    acumulado += (fracoes[p] / somaFracoes) * alturaTotal;
    const yt = acumulado;
    const h = yt - yb;
    const rel = (y) => (relevo ? relevoFace(ang, base + y) : 0);
    empurrar(rb + rel(yb), yb, "face");
    empurrar(rb + 2.5 + rel(yb + 0.33 * h), yb + 0.33 * h, "face");
    empurrar(rb + 4.5 + rel(yb + 0.72 * h), yb + 0.72 * h, "face");
    empurrar(rb + 3.2, yb + 0.86 * h, "capa");
    empurrar(rb + 3.4, yt, "capa");
    const patamar = {
      rBase: rb,
      rLabio: rb + 3.4,
      yBase: base + yb * fator,
      yTopo: base + yt * fator,
      rBordaIni: rb + 7,
      rBordaFim: null,
    };
    if (p < PATAMARES - 1) {
      const largura = 22 + 40 * Math.min(1, Math.max(0, 0.5 + somarOndas(ONDAS_BORDA[p], ang)));
      empurrar(rb + 7, yt + 0.25, "borda");
      empurrar(rb + 7 + largura * 0.5, yt + 0.4, "borda");
      rb += 7 + largura;
      patamar.rBordaFim = rb;
    } else {
      empurrar(rb + 8, yt + 0.3, "topo");
      empurrar(rb + 70, yt + 0.6, "topo");
      empurrar(rb + 220, yt + 5, "topo");
      empurrar(rb + 600, yt + 12, "topo");
      empurrar(RAIO_EXTERNO, yt + 8, "topo");
      empurrar(RAIO_EXTERNO + 30, -80, "topo");
      patamar.rBordaFim = rb + 220;
    }
    patamares.push(patamar);
  }
  return { pontos, patamares, fator, raio, yChao };
}

/** Pontos por perfil: talude, 7 por patamar intermediário e 11 no último (faces + platô). */
export const LINHAS_PERFIL = 1 + (PATAMARES - 1) * 7 + 5 + 6;
