import * as THREE from "three";
import { criarFbm } from "../../mapas/fuga-palacio/materiais/ruido.js";
import { criarSorteio, limitar, suave } from "./ruido.js";
import { criarCelulas, criarSuperficie } from "./texturas.js";

/** Chão de savana: terra seca, cascalho e palha. */
export function criarTexturaSolo(lado) {
  const a = criarFbm(301, 6, 5);
  const b = criarFbm(303, 48, 2);
  const cel = criarCelulas(305, 40);
  const s = criarSorteio(307);
  return criarSuperficie(
    (u, v, o) => {
      const w = a(u, v);
      const f = b(u, v);
      const c = cel((u + w * 0.05) % 1, (v + f * 0.02) % 1);
      const grao = (1 - suave(0.1, 0.6, c.d1)) * c.id;
      const px = s();
      o.h = limitar(w * 0.45 + f * 0.3 + grao * 0.25 + px * 0.05, 0, 1);
      o.c = limitar(0.35 + w * 0.4 + (f - 0.5) * 0.5 + grao * 0.3 + (px - 0.5) * 0.2, 0, 1);
      o.r = 0.9 + px * 0.1;
    },
    lado,
    5,
  );
}

/** Rocha da savana: grão e veios suaves, sem a rede de rachaduras. */
export function criarTexturaRochaSavana(lado) {
  const a = criarFbm(311, 4, 5);
  const b = criarFbm(313, 16, 3);
  const c = criarFbm(317, 64, 2);
  return criarSuperficie(
    (u, v, o) => {
      const w = a(u, v);
      const f = b(u, v);
      const g = c(u, v);
      const veio = 1 - Math.abs(b((u + w * 0.2) % 1, (v * 2) % 1) * 2 - 1);
      o.h = limitar(w * 0.6 + f * 0.3 + g * 0.1 - suave(0.8, 1, veio) * 0.15, 0, 1);
      o.c = limitar(0.4 + w * 0.6 + (f - 0.5) * 0.4 + (g - 0.5) * 0.2 - suave(0.8, 1, veio) * 0.15, 0, 1);
      o.r = 0.8 + g * 0.2;
    },
    lado,
    3,
  );
}

export function tela(lado) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = lado;
  const ctx = canvas.getContext("2d");
  ctx.scale(lado / 256, lado / 256);
  return { canvas, ctx };
}

export function textura(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Raminho de acácia com folíolos miúdos. */
export function criarTexturaAcacia(lado = 256) {
  const { canvas, ctx } = tela(lado);
  const r = criarSorteio(401);
  for (let i = 0; i < 26; i += 1) {
    const ang = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 80;
    const cx = 128 + Math.cos(ang) * d;
    const cy = 128 + Math.sin(ang) * d * 0.8;
    const dir = r() * Math.PI * 2;
    const comp = 22 + r() * 22;
    for (let k = 0; k < 12; k += 1) {
      const t = k / 11;
      const x = cx + Math.cos(dir) * comp * t;
      const y = cy + Math.sin(dir) * comp * t;
      for (const lado2 of [-1, 1]) {
        const tom = Math.round(120 + r() * 135);
        ctx.fillStyle = `rgb(${tom},${tom},${Math.round(tom * 0.95)})`;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(dir + lado2 * 1.4) * 4, y + Math.sin(dir + lado2 * 1.4) * 4, 4.5, 2.4, dir + lado2 * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  return textura(canvas);
}

/** Tufo de capim recortado, usado nos cartões de média distância. */
export function criarTexturaCapim(lado = 256) {
  const { canvas, ctx } = tela(lado);
  const r = criarSorteio(411);
  ctx.lineCap = "round";
  for (let i = 0; i < 70; i += 1) {
    const x0 = 128 + (r() - 0.5) * 150;
    const h = 90 + r() * 150;
    const curva = (r() - 0.5) * 90;
    const tom = Math.round(130 + r() * 125);
    const g = ctx.createLinearGradient(0, 256, 0, 256 - h);
    g.addColorStop(0, `rgb(${tom * 0.35},${tom * 0.35},${tom * 0.35})`);
    g.addColorStop(1, `rgb(${tom},${tom},${tom})`);
    ctx.strokeStyle = g;
    ctx.lineWidth = 2 + r() * 2.5;
    ctx.beginPath();
    ctx.moveTo(x0, 256);
    ctx.quadraticCurveTo(x0 + curva * 0.2, 256 - h * 0.6, x0 + curva, 256 - h);
    ctx.stroke();
  }
  return textura(canvas);
}

/** Silhueta de acácia para o horizonte. */
export function criarTexturaImpostorAcacia(lado = 256) {
  const { canvas, ctx } = tela(lado);
  const r = criarSorteio(421);
  ctx.strokeStyle = "rgb(60,60,70)";
  ctx.lineCap = "round";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(128, 256);
  ctx.lineTo(128, 150);
  ctx.stroke();
  ctx.lineWidth = 5;
  for (const dx of [-70, -30, 30, 70]) {
    ctx.beginPath();
    ctx.moveTo(128, 160);
    ctx.quadraticCurveTo(128 + dx * 0.4, 110, 128 + dx, 80);
    ctx.stroke();
  }
  for (let i = 0; i < 1400; i += 1) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r());
    const x = 128 + Math.cos(a) * d * 118;
    const y = 72 + Math.sin(a) * d * 30;
    const tom = Math.round(limitar(0.5 - (y - 72) / 60 + (r() - 0.5) * 0.3, 0.1, 1) * 255);
    ctx.fillStyle = `rgb(${tom},${tom},${tom})`;
    ctx.fillRect(x, y, 5, 4);
  }
  return textura(canvas);
}

/** Ondulação da água. */
export function criarTexturaAgua(lado) {
  const a = criarFbm(51, 8, 4);
  const b = criarFbm(53, 16, 3);
  return criarSuperficie(
    (u, v, s) => {
      s.h = a(u, v) * 0.7 + b(u, v) * 0.3;
      s.c = s.h;
      s.r = 0.1;
    },
    lado,
    6,
  );
}

/** Disco lunar com mares e crateras. */
export function criarTexturaLua(lado = 512) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = lado;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(lado, lado);
  const mares = criarFbm(501, 3, 5);
  const fino = criarFbm(503, 24, 3);
  const crateras = criarCelulas(505, 14);
  const miudas = criarCelulas(507, 40);
  for (let y = 0; y < lado; y += 1) {
    for (let x = 0; x < lado; x += 1) {
      const nx = (x / lado) * 2 - 1;
      const ny = (y / lado) * 2 - 1;
      const r2 = nx * nx + ny * ny;
      const i = (y * lado + x) * 4;
      if (r2 > 1) continue;
      const nz = Math.sqrt(1 - r2);
      // Projeção esférica para as bordas se comprimirem.
      const u = 0.5 + Math.atan2(nx, nz) / Math.PI;
      const v = 0.5 + Math.asin(ny) / Math.PI;
      const m = suave(0.48, 0.6, mares(u, v));
      const f = fino(u, v);
      const c = crateras(u, v);
      const cratera = c.id > 0.55 ? suave(0.25, 0.32, c.d1) * (1 - suave(0.32, 0.4, c.d1)) * 0.12 - (1 - suave(0, 0.25, c.d1)) * 0.08 : 0;
      const c2 = miudas(u, v);
      const miuda = c2.id > 0.7 ? (1 - suave(0.05, 0.2, c2.d1)) * 0.08 : 0;
      const limbo = 0.78 + 0.22 * nz;
      const l = limitar((0.95 - m * 0.32 + (f - 0.5) * 0.25 + cratera + miuda) * limbo, 0, 1);
      img.data[i] = l * 235;
      img.data[i + 1] = l * 238;
      img.data[i + 2] = l * 255;
      img.data[i + 3] = 255 * (1 - suave(0.985, 1, r2));
    }
  }
  ctx.putImageData(img, 0, 0);
  return textura(canvas);
}
