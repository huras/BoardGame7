import * as THREE from "three";
import { criarSorteio, limitar, misturar, suave } from "../../../menus/comum/ruido.js";
import { criarCelulas } from "../../../menus/comum/texturas.js";
import { criarFbm, criarRuidoPeriodico } from "../../fuga-palacio/materiais/ruido.js";
import { criarPbr } from "../../ponte-selva/materiais/texturas.js";

const pintar = (s, a, b, t, luz = 1) => {
  for (let c = 0; c < 3; c += 1) s.cor[c] = misturar(a[c], b[c], t) * luz;
};
const misturarCor = (s, cor, t) => {
  for (let c = 0; c < 3; c += 1) s.cor[c] = misturar(s.cor[c], cor[c], t);
};
const volta = (v) => ((v % 1) + 1) % 1;
const hash = (i, s = 0) => {
  const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * Palha em fios. U atravessa o beiral e V desce pela água do telhado. Cada repetição de V é uma
 * fiada, com a ponta solta em v = 0.
 */
export function criarTexturaPalha(lado = 512) {
  const mancha = criarFbm(811, 2, 3);
  const fino = criarRuidoPeriodico(813, 64);
  const ondas = criarRuidoPeriodico(817, 8);
  const escura = [0.2, 0.17, 0.13];
  const clara = [0.6, 0.53, 0.42];
  const cinza = [0.46, 0.44, 0.4];
  const FIOS = 128;
  return criarPbr(lado, (u, v, s) => {
    const m = mancha(u, v);
    const desvio = (ondas(u * 8, v * 8) - 0.5) * 6;
    let melhor = 0;
    let tom = 0;
    for (let camada = 0; camada < 3; camada += 1) {
      const x = u * FIOS + desvio * (camada - 1 + 0.5) + camada * 0.37 + (camada - 1) * 4 * v;
      const i = ((Math.floor(x) % FIOS) + FIOS) % FIOS;
      const f = x - Math.floor(x);
      const fase = volta(v * 1 + hash(i, camada + 1));
      const ponta = suave(0, 0.05, fase) * (1 - suave(0.7, 1, fase) * 0.7);
      const fio = Math.sin(f * Math.PI) * ponta * (1 - camada * 0.15);
      if (fio > melhor) {
        melhor = fio;
        tom = hash(i, camada + 7);
      }
    }
    const feixe = ondas(u * 16, v * 8);
    const g = fino(u * 64, v * 16 * 4);
    /* A fiada é mais clara e cheia perto da ponta. */
    const fiada = faseFiada(v);
    s.h = limitar(melhor * 0.7 + feixe * 0.15 + g * 0.05 + fiada * 0.1, 0, 1);
    pintar(s, escura, clara, limitar(0.2 + tom * 0.45 + melhor * 0.35 + (g - 0.5) * 0.15, 0, 1), 0.84 + m * 0.24);
    misturarCor(s, cinza, suave(0.4, 0.7, m) * 0.25);
    const luz = 0.75 + 0.25 * fiada;
    for (let c = 0; c < 3; c += 1) s.cor[c] *= luz;
    s.r = 0.92;
    s.ao = limitar(0.35 + melhor * 0.5 + fiada * 0.15, 0, 1);
  }, 4);
}

const faseFiada = (v) => 0.55 + 0.45 * Math.sin(v * Math.PI);

/** Madeira seca e lascada. Veios ao longo de U. */
export function criarTexturaMadeiraSeca(lado = 512) {
  const torcao = criarFbm(821, 4, 4);
  const veio = criarRuidoPeriodico(823, 16);
  const fibra = criarRuidoPeriodico(827, 32);
  const racha = criarRuidoPeriodico(829, 8);
  const corta = criarRuidoPeriodico(831, 8);
  const escura = [0.24, 0.19, 0.14];
  const clara = [0.58, 0.49, 0.39];
  const cinza = [0.5, 0.47, 0.42];
  return criarPbr(lado, (u, v, s) => {
    const t = torcao(u, v);
    const vv = v + (t - 0.5) * 0.03;
    const linha = 0.6 * veio(u * 16, vv * 96) + 0.4 * veio(u * 32 + 5, vv * 160);
    const fib = fibra(u * 32, vv * 256);
    const r = racha(u * 8, vv * 48);
    const onde = suave(0.7, 0.85, corta(u * 8, v * 16));
    const fenda = suave(0.9, 0.95, r) * onde;
    const lasca = suave(0.82, 0.9, r) * (1 - fenda) * onde;
    s.h = limitar(0.3 + linha * 0.35 + fib * 0.25 + lasca * 0.15 - fenda * 0.45, 0, 1);
    pintar(s, escura, clara, limitar(0.3 + linha * 0.45 + (fib - 0.5) * 0.4 + (t - 0.5) * 0.25 + lasca * 0.15, 0, 1));
    misturarCor(s, cinza, suave(0.4, 0.65, t) * 0.3);
    const k = 1 - fenda * 0.35;
    for (let c = 0; c < 3; c += 1) s.cor[c] *= k;
    s.r = 0.82 + fib * 0.12;
    s.ao = 1 - fenda * 0.4;
  }, 3);
}

/** Trama de esteira ou cesto. */
export function criarTexturaTrama(lado = 256) {
  const mancha = criarFbm(841, 4, 3);
  const fibra = criarRuidoPeriodico(843, 32);
  const escura = [0.38, 0.29, 0.17];
  const clara = [0.72, 0.6, 0.4];
  const N = 16;
  return criarPbr(lado, (u, v, s) => {
    const x = u * N;
    const y = v * N;
    const i = Math.floor(x);
    const j = Math.floor(y);
    const fx = x - i;
    const fy = y - j;
    const deitada = (i + j) % 2 === 0;
    const atraves = deitada ? fy : fx;
    const ao = deitada ? fx : fy;
    const tira = Math.pow(Math.sin(atraves * Math.PI), 0.5);
    const curva = 0.65 + 0.35 * Math.sin(ao * Math.PI);
    const f = deitada ? fibra(u * 32, v * 160) : fibra(u * 160, v * 32);
    const id = hash(deitada ? j : i + 40);
    s.h = limitar(tira * curva * 0.85 + f * 0.15, 0, 1);
    pintar(s, escura, clara, limitar(0.25 + id * 0.4 + tira * curva * 0.35 + (f - 0.5) * 0.3, 0, 1), 0.8 + mancha(u, v) * 0.35);
    s.r = 0.88;
    s.ao = 0.45 + 0.55 * tira * curva;
  }, 3);
}

/** Barro cozido, com marcas de torno e faixa pintada. */
export function criarTexturaBarro(lado = 256) {
  const mancha = criarFbm(851, 4, 4);
  const grao = criarFbm(853, 32, 2);
  const escura = [0.38, 0.2, 0.12];
  const clara = [0.66, 0.4, 0.26];
  const tinta = [0.22, 0.13, 0.09];
  return criarPbr(lado, (u, v, s) => {
    const m = mancha(u, v);
    const g = grao(u, v);
    const torno = Math.sin((v * 28 + m * 0.8) * Math.PI * 2) * 0.5 + 0.5;
    const faixa = suave(0.52, 0.54, v) * (1 - suave(0.62, 0.64, v));
    const zigue = Math.abs(volta(u * 12) - 0.5) * 0.12 + 0.7;
    const desenho = 1 - suave(0.008, 0.016, Math.abs(v - zigue));
    s.h = limitar(0.5 + torno * 0.15 + (g - 0.5) * 0.4 + (m - 0.5) * 0.3, 0, 1);
    pintar(s, escura, clara, limitar(m * 0.8 + (g - 0.5) * 0.4 + 0.1, 0, 1));
    misturarCor(s, tinta, Math.max(faixa, desenho) * (0.55 + m * 0.4));
    s.r = 0.75 + g * 0.15;
    s.ao = 0.85 + torno * 0.15;
  }, 2.5);
}

/** Bambu com gomos. U dá a volta e V segue o comprimento. */
export function criarTexturaBambu(lado = 256) {
  const mancha = criarFbm(861, 4, 3);
  const fibra = criarRuidoPeriodico(863, 32);
  return criarPbr(lado, (u, v, s) => {
    const f = volta(v * 2);
    const gomil = 1 - suave(0.0, 0.04, Math.min(f, 1 - f));
    const m = mancha(u, v);
    const fb = fibra(u * 64, v * 32);
    s.h = limitar(0.4 + gomil * 0.4 + fb * 0.15, 0, 1);
    pintar(s, [0.42, 0.37, 0.27], [0.64, 0.58, 0.44], limitar(m * 0.7 + fb * 0.3, 0, 1), 1 - gomil * 0.35);
    s.r = 0.55 + fb * 0.2;
    s.ao = 1 - gomil * 0.25;
  }, 2);
}

/** Terra batida com pedriscos. */
export function criarTexturaTerra(lado = 512) {
  const mancha = criarFbm(871, 4, 5);
  const grao = criarFbm(873, 64, 2);
  const pedrisco = criarCelulas(877, 28);
  return criarPbr(lado, (u, v, s) => {
    const m = mancha(u, v);
    const g = grao(u, v);
    const c = pedrisco(volta(u + (m - 0.5) * 0.05), volta(v));
    const pedra = (1 - suave(0.12, 0.26, c.d1)) * suave(0.72, 0.8, c.id);
    s.h = limitar(m * 0.45 + g * 0.3 + pedra * 0.35, 0, 1);
    pintar(s, [0.36, 0.29, 0.21], [0.62, 0.52, 0.4], limitar(m * 0.9 + (g - 0.5) * 0.6 + 0.05, 0, 1));
    misturarCor(s, [0.55, 0.52, 0.47], pedra * 0.6);
    s.r = 0.9 - pedra * 0.2;
    s.ao = 0.7 + m * 0.3;
  }, 3);
}

/** Capim rasteiro em manchas. */
export function criarTexturaCapimChao(lado = 512) {
  const mancha = criarFbm(881, 4, 4);
  const tufos = criarCelulas(883, 20);
  const lamina = criarRuidoPeriodico(887, 32);
  return criarPbr(lado, (u, v, s) => {
    const m = mancha(u, v);
    const t = tufos(u, v);
    const tufo = 1 - suave(0.1, 0.75, t.d1);
    const dir = Math.floor(t.id * 4);
    const fios = dir === 0 ? lamina(u * 192, v * 64)
      : dir === 1 ? lamina(u * 64, v * 192)
        : dir === 2 ? lamina((u + v) * 160, (v - u + 1) * 64)
          : lamina((u - v + 1) * 160, (u + v) * 64);
    s.h = limitar(tufo * 0.4 + fios * 0.6, 0, 1);
    pintar(s, [0.15, 0.19, 0.08], [0.4, 0.46, 0.2], limitar(fios * 0.6 + tufo * 0.3 + (m - 0.5) * 0.5 + 0.05, 0, 1));
    misturarCor(s, [0.48, 0.44, 0.26], suave(0.5, 0.75, m) * 0.45);
    s.r = 0.9;
    s.ao = 0.55 + 0.45 * s.h;
  }, 3);
}

/** Folhiço de folhas secas. */
export function criarTexturaFolhico(lado = 512) {
  const mancha = criarFbm(891, 4, 4);
  const camadas = [criarCelulas(893, 10), criarCelulas(897, 14)];
  return criarPbr(lado, (u, v, s) => {
    const m = mancha(u, v);
    pintar(s, [0.14, 0.1, 0.07], [0.28, 0.2, 0.13], m);
    let h = m * 0.3;
    camadas.forEach((cel, k) => {
      const c = cel(volta(u + k * 0.37 + (m - 0.5) * 0.1), volta(v * 2 + k * 0.11));
      const folha = 1 - suave(0.32, 0.42, c.d1);
      if (c.id > 0.35 && folha > 0) {
        const tom = c.id;
        const cor = tom > 0.85 ? [0.5, 0.38, 0.18] : tom > 0.65 ? [0.36, 0.3, 0.14] : [0.3, 0.2, 0.11];
        misturarCor(s, cor, folha * 0.85);
        h = Math.max(h, 0.4 + folha * 0.3 + k * 0.15);
      }
    });
    s.h = limitar(h, 0, 1);
    s.r = 0.78;
    s.ao = 0.5 + s.h * 0.5;
  }, 3);
}

/** Franja de palha solta, com recorte. Prende em cima (v = 1) e as pontas caem. */
export function criarTexturaFranja(lado = 256) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = lado;
  const ctx = canvas.getContext("2d");
  ctx.scale(lado / 256, lado / 256);
  const s = criarSorteio(901);
  for (let i = 0; i < 260; i += 1) {
    const x = s() * 256;
    const comp = 90 + s() * 165;
    const tom = 120 + s() * 110;
    ctx.strokeStyle = `rgb(${tom},${Math.round(tom * 0.93)},${Math.round(tom * 0.8)})`;
    ctx.lineWidth = 1.2 + s() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    const dx = (s() - 0.5) * 26;
    ctx.quadraticCurveTo(x + dx * 0.3, comp * 0.5, x + dx, comp);
    ctx.stroke();
    if (x < 20 || x > 236) {
      ctx.save();
      ctx.translate(x < 20 ? 256 : -256, 0);
      ctx.stroke();
      ctx.restore();
    }
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
