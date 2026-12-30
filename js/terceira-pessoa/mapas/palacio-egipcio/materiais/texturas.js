import { limitar, misturar, suave } from "../../../menus/comum/ruido.js";
import { criarFbm, criarRuidoPeriodico } from "../../fuga-palacio/materiais/ruido.js";
import { criarPbr } from "../../ponte-selva/materiais/texturas.js";

/** Texturas PBR procedurais do palácio: adobe, arenito, reboco pintado, pedra, madeira, linho, ouro e bronze. */

const pintar = (s, a, b, t, k = 1) => {
  s.cor[0] = misturar(a[0], b[0], t) * k;
  s.cor[1] = misturar(a[1], b[1], t) * k;
  s.cor[2] = misturar(a[2], b[2], t) * k;
};

export function criarTexturaAdobe(lado = 512) {
  const f = criarFbm(801, 4, 5);
  const g = criarFbm(803, 18, 2);
  const palha = criarRuidoPeriodico(805, 32);
  const linhas = 9;
  const colunas = 5;
  return criarPbr(lado, (u, v, s) => {
    const ly = v * linhas;
    const l = Math.floor(ly);
    const lx = (u * colunas + (l % 2) * 0.5) % colunas;
    const fx = lx - Math.floor(lx);
    const fy = ly - l;
    const junta = Math.min(Math.min(fx, 1 - fx) * 2.4, Math.min(fy, 1 - fy) * 1.8);
    const tijolo = suave(0.02, 0.1, junta);
    const a = f(u, v);
    const b = g(u, v);
    const fio = palha(u * 32, v * 32);
    const tom = limitar(0.32 + a * 0.42 + (b - 0.5) * 0.16 + (l % 3) * 0.04, 0, 1);
    pintar(s, [0.62, 0.44, 0.26], [0.86, 0.66, 0.4], tom, (0.82 + tijolo * 0.18) * (0.95 + fio * 0.05));
    s.h = tijolo * (0.42 + a * 0.35) + b * 0.12 + fio * 0.08;
    s.r = 0.84 + b * 0.12;
    s.ao = 0.62 + tijolo * 0.28 + a * 0.1;
  }, 4.4);
}

export function criarTexturaArenito(lado = 512) {
  const f = criarFbm(811, 4, 4);
  const linhas = 7;
  const colunas = 4;
  return criarPbr(lado, (u, v, s) => {
    const ly = v * linhas;
    const l = Math.floor(ly);
    const lx = (u * colunas + (l % 2) * 0.5) % colunas;
    const fx = lx - Math.floor(lx);
    const fy = ly - l;
    const junta = Math.min(Math.min(fx, 1 - fx) * 2, Math.min(fy, 1 - fy));
    const dentro = suave(0.01, 0.07, junta);
    const a = f(u, v);
    pintar(s, [0.62, 0.48, 0.32], [0.86, 0.72, 0.5], 0.4 + a * 0.4, 0.78 + dentro * 0.22);
    s.h = dentro * (0.55 + a * 0.4);
    s.r = 0.7 + a * 0.2;
    s.ao = 0.7 + dentro * 0.3;
  }, 3.6);
}

export function criarTexturaReboco(lado = 512) {
  const f = criarFbm(821, 3, 5);
  const g = criarFbm(823, 12, 3);
  return criarPbr(lado, (u, v, s) => {
    const faixa = Math.floor(v * 8);
    const faixaT = (v * 8) % 1;
    const borda = Math.min(faixaT, 1 - faixaT);
    const a = f(u, v);
    const b = g(u, v);
    const tons = [
      [0.84, 0.72, 0.5],
      [0.72, 0.46, 0.32],
      [0.46, 0.56, 0.62],
      [0.8, 0.68, 0.4],
    ];
    const tom = tons[faixa % tons.length];
    pintar(s, tom, [0.9, 0.82, 0.66], 0.18 + a * 0.22, 0.92 + suave(0, 0.08, borda) * 0.08);
    s.h = 0.45 + a * 0.3 + b * 0.15;
    s.r = 0.78 + b * 0.16;
    s.ao = 0.85 + a * 0.15;
  }, 2.4);
}

export function criarTexturaCalcario(lado = 512) {
  const f = criarFbm(831, 4, 4);
  return criarPbr(lado, (u, v, s) => {
    const a = f(u, v);
    const veio = Math.abs(Math.sin((u * 3 + v * 0.4 + a) * Math.PI * 2));
    pintar(s, [0.78, 0.74, 0.66], [0.93, 0.9, 0.84], 0.5 + a * 0.4 - veio * 0.08);
    s.h = a * 0.25;
    s.r = 0.42 + a * 0.2;
    s.ao = 0.88;
  }, 2.2);
}

export function criarTexturaMadeira(lado = 512) {
  const veio = criarRuidoPeriodico(841, 24);
  const f = criarFbm(843, 6, 3);
  return criarPbr(lado, (u, v, s) => {
    const tabuas = 5;
    const t = (v * tabuas) % 1;
    const junta = suave(0, 0.06, Math.min(t, 1 - t));
    const onda = veio(u * 6, v * 24);
    const a = f(u, v);
    pintar(s, [0.32, 0.2, 0.1], [0.55, 0.36, 0.18], 0.4 + onda * 0.4 + a * 0.15, 0.75 + junta * 0.25);
    s.h = junta * (0.45 + onda * 0.4);
    s.r = 0.62 + onda * 0.2;
    s.ao = 0.72 + junta * 0.28;
  }, 2.8);
}

export function criarTexturaLinho(lado = 256) {
  const f = criarFbm(851, 4, 3);
  return criarPbr(lado, (u, v, s) => {
    const trama = Math.sin(u * Math.PI * 96) * Math.sin(v * Math.PI * 96);
    const a = f(u, v);
    pintar(s, [0.72, 0.62, 0.42], [0.9, 0.82, 0.62], 0.5 + a * 0.3 + trama * 0.05);
    s.h = trama * 0.15 + a * 0.2;
    s.r = 0.92;
    s.ao = 0.9;
  }, 1.4);
}

export function criarTexturaOuro(lado = 256) {
  const f = criarFbm(861, 8, 3);
  return criarPbr(lado, (u, v, s) => {
    const a = f(u, v);
    pintar(s, [0.72, 0.52, 0.18], [0.95, 0.78, 0.32], 0.55 + a * 0.4);
    s.h = a;
    s.r = 0.22 + a * 0.18;
    s.ao = 0.95;
  }, 0.8);
}

export function criarTexturaBronze(lado = 256) {
  const f = criarFbm(871, 6, 3);
  return criarPbr(lado, (u, v, s) => {
    const a = f(u, v);
    pintar(s, [0.38, 0.26, 0.12], [0.62, 0.42, 0.2], 0.45 + a * 0.4);
    s.h = a * 0.6;
    s.r = 0.35 + a * 0.2;
    s.ao = 0.9;
  }, 1);
}
