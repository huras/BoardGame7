import { criarSorteio, limitar, misturar, suave } from "../../../../menus/comum/ruido.js";
import { criarFbm, criarRuidoPeriodico } from "../../../fuga-palacio/materiais/ruido.js";
import { criarPbr } from "../../../ponte-selva/materiais/texturas.js";

/** Conjuntos PBR procedurais e azulejáveis dos prédios da universidade. */

const pintar = (s, a, b, t, k = 1) => {
  s.cor[0] = misturar(a[0], b[0], t) * k;
  s.cor[1] = misturar(a[1], b[1], t) * k;
  s.cor[2] = misturar(a[2], b[2], t) * k;
};
const cinza = (s, v) => {
  s.cor[0] = s.cor[1] = s.cor[2] = v;
};

/** Fileiras de tábuas com emendas desencontradas. Devolve a tábua e a posição dentro dela. */
function criarTabuado(semente, fileiras, porFileira) {
  const r = criarSorteio(semente);
  const linhas = Array.from({ length: fileiras }, () => {
    const pesos = Array.from({ length: porFileira }, () => 0.6 + r() * 0.8);
    const soma = pesos.reduce((a, b) => a + b, 0);
    let acc = 0;
    const tabuas = pesos.map((p) => {
      const t = { ini: acc, fim: acc + p / soma, tom: r(), fase: r(), veio: 0.5 + r() };
      acc = t.fim;
      return t;
    });
    tabuas[tabuas.length - 1].fim = 1.0001;
    return { desvio: r(), tabuas };
  });
  const saida = { t: null, a: 0, b: 0, borda: 0, topo: 0 };
  return (ao, atraves) => {
    const f = atraves * fileiras;
    const i = Math.min(fileiras - 1, Math.floor(f));
    const l = linhas[i];
    const x = (ao + l.desvio) % 1;
    let t = l.tabuas[0];
    for (const c of l.tabuas) if (x >= c.ini) t = c;
    saida.t = t;
    saida.a = x - t.ini;
    saida.b = f - i;
    saida.borda = Math.min(saida.b, 1 - saida.b);
    saida.topo = Math.min(x - t.ini, t.fim - x);
    return saida;
  };
}

/** Assoalho de bordo envernizado: réguas estreitas ao longo de U. Cobre 2,4 m. */
export function criarTexturaAssoalho(lado = 1024) {
  const fileiras = 36;
  const tab = criarTabuado(7101, fileiras, 3);
  const veio = criarRuidoPeriodico(7103, 16);
  const fino = criarRuidoPeriodico(7105, 64);
  const gasto = criarFbm(7107, 4, 4);
  const escuro = [0.76, 0.53, 0.31];
  const claro = [0.9, 0.7, 0.47];
  const px = fileiras / lado;
  return criarPbr(lado, (u, v, s) => {
    const q = tab(u, v);
    const t = q.t;
    const onda = veio(q.a * 16 * 0.5 + t.fase * 16, q.b * 2 + t.fase * 7);
    const g = fino(q.a * 64 * 0.25 + t.fase * 40, (q.b * 6 + onda * 2) * t.veio + t.fase * 20);
    const anel = Math.sin((q.b * 3 * t.veio + onda * 2.5 + t.fase * 9) * Math.PI) * 0.5 + 0.5;
    const junta = Math.min(suave(0, px * 1.3, q.borda), suave(0, 1.3 / lado, q.topo));
    const w = gasto(u, v);
    pintar(s, escuro, claro, limitar(0.25 + t.tom * 0.6 + (g - 0.5) * 0.35 + (anel - 0.5) * 0.12, 0, 1), 0.8 + 0.2 * junta);
    s.h = 0.5 + junta * 0.3 + (g - 0.5) * 0.08 + (t.tom - 0.5) * 0.04;
    s.r = limitar(0.16 + (w - 0.5) * 0.08 + (t.fase - 0.5) * 0.03 + (1 - junta) * 0.15, 0.08, 0.6);
    s.ao = 0.75 + 0.25 * junta;
  }, 0.8);
}

/** Lambri de madeira: réguas verticais (ao longo de V) com frisos. Cobre 2,4 m. */
export function criarTexturaLambri(lado = 512) {
  const fileiras = 16;
  const tab = criarTabuado(7201, fileiras, 1);
  const veio = criarRuidoPeriodico(7203, 16);
  const fino = criarRuidoPeriodico(7205, 64);
  const escuro = [0.5, 0.32, 0.18];
  const claro = [0.76, 0.55, 0.35];
  return criarPbr(lado, (u, v, s) => {
    const q = tab(v, u);
    const t = q.t;
    const onda = veio(v * 16 * 0.25 + t.fase * 16, q.b * 1.5 + t.fase * 5);
    const g = fino(v * 16 + t.fase * 30, q.b * 8 + onda * 3 + t.fase * 11);
    const anel = Math.sin((q.b * 4 * t.veio + onda * 3) * Math.PI) * 0.5 + 0.5;
    const friso = suave(0.01, 0.07, q.borda);
    pintar(s, escuro, claro, limitar(0.2 + t.tom * 0.55 + (g - 0.5) * 0.4 + (anel - 0.5) * 0.15, 0, 1), 0.55 + 0.45 * friso);
    s.h = friso * 0.8 + g * 0.12;
    s.r = 0.48 + (g - 0.5) * 0.15 + (1 - friso) * 0.3;
    s.ao = 0.5 + 0.5 * friso;
  }, 2.5);
}

/** Concreto pintado: quase branco para receber a cor do vértice. Cobre 3 m. */
export function criarTexturaConcreto(lado = 512) {
  const grande = criarFbm(7301, 4, 5);
  const fino = criarFbm(7303, 32, 3);
  return criarPbr(lado, (u, v, s) => {
    const g = grande(u, v);
    const f = fino(u, v);
    cinza(s, 0.9 + (g - 0.5) * 0.1 + (f - 0.5) * 0.05);
    s.h = 0.5 + (f - 0.5) * 0.4 + (g - 0.5) * 0.3;
    s.r = 0.82 + (f - 0.5) * 0.15;
    s.ao = 0.94 + f * 0.06;
  }, 1.2);
}

/** Aço pintado: casca de laranja leve e marcas de uso. Cobre 1,5 m. */
export function criarTexturaAco(lado = 256) {
  const casca = criarFbm(7401, 32, 2);
  const mancha = criarFbm(7403, 4, 4);
  const risco = criarRuidoPeriodico(7405, 64);
  return criarPbr(lado, (u, v, s) => {
    const c = casca(u, v);
    const m = mancha(u, v);
    const r = suave(0.9, 0.97, risco(u * 64 * 0.125, v * 64)) * suave(0.45, 0.6, m);
    cinza(s, 0.9 + (m - 0.5) * 0.1 + r * 0.08);
    s.h = 0.5 + (c - 0.5) * 0.4 - r * 0.2;
    s.r = 0.42 + (m - 0.5) * 0.2 - r * 0.12;
  }, 0.6);
}

/** Metal escovado. Cobre 1 m. */
export function criarTexturaMetal(lado = 256) {
  const escova = criarRuidoPeriodico(7501, 128);
  const mancha = criarFbm(7503, 4, 3);
  return criarPbr(lado, (u, v, s) => {
    const e = escova(u * 128 * 0.0625, v * 128);
    const m = mancha(u, v);
    cinza(s, 0.86 + (e - 0.5) * 0.12);
    s.h = 0.5 + (e - 0.5) * 0.3;
    s.r = 0.3 + (e - 0.5) * 0.12 + (m - 0.5) * 0.12;
  }, 0.4);
}

/** Estofado de vinil com granulado e costuras. Cobre 0,6 m. */
export function criarTexturaEstofado(lado = 256) {
  const grao = criarRuidoPeriodico(7601, 64);
  const dobra = criarFbm(7603, 4, 3);
  return criarPbr(lado, (u, v, s) => {
    const g = grao(u * 64, v * 64);
    const d = dobra(u, v);
    const costura = 1 - suave(0.004, 0.014, Math.min(u, 1 - u));
    cinza(s, (0.9 + (g - 0.5) * 0.08 + (d - 0.5) * 0.1) * (1 - costura * 0.35));
    s.h = 0.5 + (g - 0.5) * 0.25 + (d - 0.5) * 0.4 - costura * 0.4;
    s.r = 0.5 + (g - 0.5) * 0.15;
    s.ao = 1 - costura * 0.4;
  }, 1.5);
}

/** Telha metálica trapezoidal: ondas ao longo de V. Cobre 2 m. */
export function criarTexturaTelha(lado = 256) {
  const mancha = criarFbm(7701, 4, 3);
  return criarPbr(lado, (u, v, s) => {
    const f = (u * 8) % 1;
    const onda = suave(0.1, 0.25, f) * (1 - suave(0.45, 0.6, f));
    const m = mancha(u, v);
    cinza(s, (0.86 + onda * 0.07) * (0.97 + (m - 0.5) * 0.08));
    s.h = onda;
    s.r = 0.55 + (m - 0.5) * 0.15;
    s.ao = 0.9 + 0.1 * onda;
  }, 3);
}
