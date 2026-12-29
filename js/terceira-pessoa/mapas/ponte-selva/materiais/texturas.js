import * as THREE from "three";
import { criarSorteio, limitar, misturar, suave } from "../../../menus/comum/ruido.js";
import { criarCelulas, texturaDados } from "../../../menus/comum/texturas.js";
import { criarFbm, criarRuidoPeriodico } from "../../fuga-palacio/materiais/ruido.js";

const byte = (v) => Math.round(limitar(v, 0, 1) * 255);

/**
 * Conjunto PBR azulejável a partir de um campo.
 * `campo(u, v, s)` preenche s.cor (rgb 0..1), s.h e s.r.
 * Em `dados`, r é a oclusão, g a rugosidade e b a altura.
 */
export function criarPbr(lado, campo, forca = 3) {
  const n = lado * lado;
  const altura = new Float32Array(n);
  const cor = new Uint8Array(n * 4);
  const dados = new Uint8Array(n * 4);
  const normal = new Uint8Array(n * 4);
  const s = { cor: [1, 1, 1], h: 0, r: 0.8, ao: 1 };
  for (let y = 0; y < lado; y += 1) {
    for (let x = 0; x < lado; x += 1) {
      const i = y * lado + x;
      s.ao = 1;
      campo(x / lado, y / lado, s);
      altura[i] = s.h;
      const o = i * 4;
      cor[o] = byte(s.cor[0]);
      cor[o + 1] = byte(s.cor[1]);
      cor[o + 2] = byte(s.cor[2]);
      cor[o + 3] = 255;
      dados[o] = byte(s.ao);
      dados[o + 1] = byte(s.r);
      dados[o + 2] = byte(s.h);
      dados[o + 3] = 255;
    }
  }
  const k = forca * (lado / 256);
  for (let y = 0; y < lado; y += 1) {
    for (let x = 0; x < lado; x += 1) {
      const o = (y * lado + x) * 4;
      const dx = altura[y * lado + ((x + 1) % lado)] - altura[y * lado + ((x + lado - 1) % lado)];
      const dy = altura[((y + 1) % lado) * lado + x] - altura[((y + lado - 1) % lado) * lado + x];
      const nx = -dx * k;
      const ny = -dy * k;
      const l = Math.hypot(nx, ny, 1);
      normal[o] = byte((nx / l) * 0.5 + 0.5);
      normal[o + 1] = byte((ny / l) * 0.5 + 0.5);
      normal[o + 2] = byte((1 / l) * 0.5 + 0.5);
      normal[o + 3] = 255;
    }
  }
  return { cor: texturaDados(cor, lado, { cor: true }), dados: texturaDados(dados, lado), normal: texturaDados(normal, lado) };
}

const pintar = (s, a, b, t, luz = 1) => {
  s.cor[0] = misturar(a[0], b[0], t) * luz;
  s.cor[1] = misturar(a[1], b[1], t) * luz;
  s.cor[2] = misturar(a[2], b[2], t) * luz;
};
const volta = (v) => ((v % 1) + 1) % 1;

/** Rocha úmida em camadas, com fendas e escorridos. */
export function criarTexturaRochaUmida(lado = 512) {
  const grande = criarFbm(101, 4, 5);
  const fino = criarFbm(103, 32, 3);
  const blocos = criarCelulas(107, 5);
  const lascas = criarCelulas(109, 14);
  const escorrido = criarRuidoPeriodico(113, 32);
  const escura = [0.2, 0.2, 0.18];
  const clara = [0.46, 0.44, 0.39];
  return criarPbr(lado, (u, v, s) => {
    const g = grande(u, v);
    const f = fino(u, v);
    const b = blocos(volta(u + (g - 0.5) * 0.12), volta(v * 2 + (g - 0.5) * 0.1));
    const fenda = suave(0, 0.06, b.d2 - b.d1);
    const id = b.id;
    const l = lascas(volta(u + f * 0.03), volta(v * 2));
    const lasca = suave(0, 0.08, l.d2 - l.d1);
    const camada = Math.sin((v * 8 + g * 1.5) * Math.PI * 2) * 0.5 + 0.5;
    const molhado = suave(0.55, 0.8, escorrido(u * 32, 1 + Math.sin(v * Math.PI * 2)));
    s.h = limitar(g * 0.45 + f * 0.2 + camada * 0.12 + id * 0.15 + lasca * 0.1 - (1 - fenda) * 0.3, 0, 1);
    pintar(s, escura, clara, limitar(g * 0.8 + id * 0.3 + (f - 0.5) * 0.5, 0, 1), (0.55 + 0.45 * fenda) * (1 - molhado * 0.35));
    s.r = misturar(0.82, 0.32, molhado) + (f - 0.5) * 0.1;
    s.ao = 0.5 + 0.5 * fenda;
  }, 5);
}

/** Tábua gasta: veios ao longo de U, rachaduras e manchas de umidade. */
export function criarTexturaMadeira(lado = 512) {
  const veio = criarRuidoPeriodico(201, 8);
  const torcao = criarFbm(203, 4, 4);
  const fino = criarFbm(205, 32, 3);
  const racha = criarRuidoPeriodico(207, 4);
  const escura = [0.24, 0.18, 0.12];
  const clara = [0.52, 0.42, 0.31];
  const cinza = [0.42, 0.4, 0.36];
  return criarPbr(lado, (u, v, s) => {
    const t = torcao(u, v);
    const f = fino(u, v);
    const linha = veio(u * 8 + t * 2, v * 64);
    const anel = Math.sin((v * 24 + t * 3 + linha) * Math.PI * 2) * 0.5 + 0.5;
    /* Rachaduras finas acompanhando o veio. */
    const r = racha(u * 4 + t, v * 32);
    const fenda = 1 - suave(0.78, 0.86, r) * suave(0.4, 0.6, t);
    s.h = limitar(linha * 0.5 + anel * 0.25 + f * 0.25 - (1 - fenda) * 0.4, 0, 1);
    pintar(s, escura, clara, limitar(0.25 + linha * 0.5 + anel * 0.2 + (f - 0.5) * 0.4, 0, 1));
    const gasto = suave(0.45, 0.7, t);
    for (let c = 0; c < 3; c += 1) s.cor[c] = misturar(s.cor[c], cinza[c], gasto * 0.35) * (0.5 + 0.5 * fenda);
    s.r = 0.78 + f * 0.15 - gasto * 0.1;
    s.ao = 0.6 + 0.4 * fenda;
  }, 3);
}

/** Corda torcida: pernas em espiral e fibras finas. U dá a volta e V segue o comprimento. */
export function criarTexturaCorda(lado = 256) {
  const fibra = criarRuidoPeriodico(301, 64);
  const mancha = criarFbm(303, 4, 3);
  const escura = [0.3, 0.25, 0.18];
  const clara = [0.55, 0.47, 0.35];
  return criarPbr(lado, (u, v, s) => {
    const fase = volta(u * 3 + v * 2);
    const perna = Math.sqrt(Math.sin(fase * Math.PI));
    const fios = Math.sin((u * 24 - v * 12) * Math.PI * 2) * 0.5 + 0.5;
    const f = fibra(u * 64, v * 64);
    const m = mancha(u, v);
    s.h = limitar(perna * 0.7 + fios * 0.18 + f * 0.12, 0, 1);
    pintar(s, escura, clara, limitar(perna * 0.6 + fios * 0.2 + f * 0.2, 0, 1), 0.85 + m * 0.3);
    s.r = 0.9;
    s.ao = 0.7 + 0.3 * perna;
  }, 3);
}

/** Casca de árvore com sulcos verticais e liquens. */
export function criarTexturaCascaSelva(lado = 512) {
  const grande = criarFbm(401, 4, 4);
  const fino = criarFbm(403, 32, 3);
  const sulcos = criarCelulas(405, 8);
  const liquen = criarFbm(407, 8, 3);
  const escura = [0.16, 0.12, 0.09];
  const clara = [0.4, 0.33, 0.26];
  const verde = [0.3, 0.36, 0.2];
  return criarPbr(lado, (u, v, s) => {
    const g = grande(u, v);
    const f = fino(u, v);
    const c = sulcos(volta(u * 2 + (g - 0.5) * 0.15), volta(v));
    const sulco = suave(0, 0.18, c.d2 - c.d1);
    s.h = limitar(sulco * 0.55 + g * 0.25 + f * 0.2, 0, 1);
    pintar(s, escura, clara, limitar(sulco * 0.6 + g * 0.4 + (f - 0.5) * 0.4, 0, 1));
    const l = suave(0.58, 0.68, liquen(u, v)) * sulco;
    for (let k = 0; k < 3; k += 1) s.cor[k] = misturar(s.cor[k], verde[k], l * 0.6);
    s.r = 0.88;
    s.ao = 0.45 + 0.55 * sulco;
  }, 5);
}

/** Musgo denso. */
export function criarTexturaMusgo(lado = 256) {
  const grande = criarFbm(501, 4, 4);
  const tufos = criarCelulas(503, 24);
  const fino = criarFbm(505, 32, 2);
  const escura = [0.1, 0.16, 0.05];
  const clara = [0.3, 0.4, 0.12];
  return criarPbr(lado, (u, v, s) => {
    const g = grande(u, v);
    const t = tufos(u, v);
    const tufo = 1 - suave(0.1, 0.8, t.d1);
    const f = fino(u, v);
    s.h = limitar(tufo * 0.6 + f * 0.4, 0, 1);
    pintar(s, escura, clara, limitar(tufo * 0.5 + g * 0.5 + (f - 0.5) * 0.5, 0, 1));
    s.r = 0.95;
    s.ao = 0.6 + 0.4 * tufo;
  }, 3);
}

/* ---------- folhagens ---------- */

function tela(lado) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = lado;
  const ctx = canvas.getContext("2d");
  ctx.scale(lado / 256, lado / 256);
  return { canvas, ctx };
}

function texturaTela(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function folha(ctx, x, y, ang, comp, larg, tom) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const g = ctx.createLinearGradient(0, -larg, 0, larg);
  const c = (k) => `rgb(${Math.round(tom * k)},${Math.round(tom * k)},${Math.round(tom * k * 0.9)})`;
  g.addColorStop(0, c(0.72));
  g.addColorStop(0.5, c(1));
  g.addColorStop(1, c(0.8));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(comp * 0.4, -larg * 1.5, comp, 0);
  ctx.quadraticCurveTo(comp * 0.4, larg * 1.5, 0, 0);
  ctx.fill();
  ctx.strokeStyle = "rgba(40,40,30,0.4)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(comp * 0.95, 0);
  ctx.stroke();
  ctx.restore();
}

/** Ramo de folhas largas da copa. */
export function criarTexturaFolhasSelva(lado = 256) {
  const { canvas, ctx } = tela(lado);
  const r = criarSorteio(601);
  ctx.strokeStyle = "rgb(80,70,55)";
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2 + r() * 0.5;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 + Math.cos(a) * 80, 128 + Math.sin(a) * 80);
    ctx.stroke();
  }
  for (let i = 0; i < 90; i += 1) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 88;
    const comp = 22 + r() * 18;
    folha(ctx, 128 + Math.cos(a) * d * 0.85, 128 + Math.sin(a) * d * 0.85, a + (r() - 0.5) * 1.2, comp, comp * 0.3, 140 + r() * 115);
  }
  return texturaTela(canvas);
}

/** Folhagem miúda e densa para as copas vistas de longe. */
export function criarTexturaCopaDensa(lado = 256) {
  const { canvas, ctx } = tela(lado);
  const r = criarSorteio(611);
  /* Tufos irregulares, para a silhueta não virar um disco. */
  const tufos = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * Math.PI * 2 + r();
    const d = i === 0 ? 0 : 35 + r() * 40;
    return [128 + Math.cos(a) * d, 128 + Math.sin(a) * d * 0.85, 28 + r() * 18];
  });
  for (const [cx, cy, raio] of tufos) {
    for (let i = 0; i < 110; i += 1) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * raio;
      const x = cx + Math.cos(a) * d;
      const y = cy + Math.sin(a) * d;
      const t = Math.round(limitar(190 - (y - cy) * 2.2 + (r() - 0.5) * 90, 60, 255));
      ctx.fillStyle = `rgb(${t},${t},${Math.round(t * 0.9)})`;
      ctx.beginPath();
      ctx.ellipse(x, y, 5 + r() * 5, 3 + r() * 2.5, r() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return texturaTela(canvas);
}

/** Fronde de samambaia ou palmeira, da base (embaixo) à ponta (em cima). */
export function criarTexturaFronde(lado = 256, { foliolos = 22, largura = 0.42, semente = 621 } = {}) {
  const { canvas, ctx } = tela(lado);
  const r = criarSorteio(semente);
  for (let i = 0; i < foliolos; i += 1) {
    const t = i / (foliolos - 1);
    const y = 246 - t * 236;
    const comp = 256 * largura * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) + 6;
    for (const s of [-1, 1]) {
      const ang = s > 0 ? -0.45 - t * 0.4 : Math.PI + 0.45 + t * 0.4;
      folha(ctx, 128, y, ang + (r() - 0.5) * 0.12, comp * (0.9 + r() * 0.15), Math.max(3, 120 / foliolos), 150 + r() * 100);
    }
  }
  ctx.strokeStyle = "rgb(120,115,90)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(128, 256);
  ctx.lineTo(128, 6);
  ctx.stroke();
  return texturaTela(canvas);
}

/** Folha larga inteira, com nervuras. */
export function criarTexturaFolhaLarga(lado = 256) {
  const { canvas, ctx } = tela(lado);
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, "rgb(150,150,135)");
  g.addColorStop(0.5, "rgb(235,235,215)");
  g.addColorStop(1, "rgb(150,150,135)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(128, 250);
  ctx.bezierCurveTo(10, 220, 20, 80, 128, 6);
  ctx.bezierCurveTo(236, 80, 246, 220, 128, 250);
  ctx.fill();
  ctx.strokeStyle = "rgba(70,70,55,0.45)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(128, 250);
  ctx.lineTo(128, 10);
  ctx.stroke();
  ctx.lineWidth = 1.4;
  for (let i = 1; i < 10; i += 1) {
    const y = 250 - i * 24;
    const w = 90 * Math.sin((i / 10) * Math.PI);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(128, y);
      ctx.quadraticCurveTo(128 + s * w * 0.5, y - 10, 128 + s * w, y - 34);
      ctx.stroke();
    }
  }
  return texturaTela(canvas);
}

/** Árvore inteira para os impostores distantes. */
export function criarTexturaImpostorSelva(lado = 256) {
  const { canvas, ctx } = tela(lado);
  const r = criarSorteio(631);
  ctx.fillStyle = "rgb(70,58,48)";
  ctx.fillRect(122, 110, 12, 146);
  ctx.fillStyle = "rgb(80,80,72)";
  ctx.beginPath();
  ctx.ellipse(128, 90, 90, 62, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 1100; i += 1) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r());
    const x = 128 + Math.cos(a) * d * 112;
    const y = 90 + Math.sin(a) * d * 76;
    const t = Math.round(limitar(180 - (y - 90) + (r() - 0.5) * 70, 50, 255));
    ctx.fillStyle = `rgb(${t},${t},${Math.round(t * 0.9)})`;
    ctx.beginPath();
    ctx.arc(x, y, 3 + r() * 5, 0, Math.PI * 2);
    ctx.fill();
  }
  return texturaTela(canvas);
}
