import * as THREE from "three";
import { criarFbm } from "../../../mapas/fuga-palacio/materiais/ruido.js";
import { criarSorteio, limitar, suave } from "../../comum/ruido.js";
import { criarCelulas, criarSuperficie } from "../../comum/texturas.js";

export { criarTexturaAgua } from "../../comum/texturas-savana.js";
export { criarTexturaCasca, criarTexturaRocha, criarTexturaRuido } from "../../comum/texturas.js";

/** Copa vista de longe: bolhas de árvores. */
export function criarTexturaCopa(lado) {
  const cel = criarCelulas(29, 12);
  const cel2 = criarCelulas(31, 32);
  const f = criarFbm(33, 8, 3);
  return criarSuperficie(
    (u, v, s) => {
      const c = cel(u, v);
      const bolha = 1 - suave(0.1, 0.75, c.d1);
      const id = c.id;
      const c2 = cel2(u, v);
      const folha = 1 - suave(0.1, 0.8, c2.d1);
      s.h = limitar(bolha * 0.75 + folha * 0.25, 0, 1);
      s.c = limitar(0.35 + bolha * 0.5 + id * 0.2 + (f(u, v) - 0.5) * 0.3, 0, 1);
      s.r = 0.9;
    },
    lado,
    3,
  );
}

/** Pinta um tufo denso de folhinhas miúdas, iluminado de cima. */
function tufoMiudo(ctx, r, x, y, raio, quantidade, luzBase = 0) {
  for (let i = 0; i < quantidade; i += 1) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * raio;
    const px = x + Math.cos(a) * d;
    const py = y + Math.sin(a) * d * 0.85;
    const luz = limitar(0.68 + luzBase - ((py - y) / raio) * 0.28 + (r() - 0.5) * 0.3, 0.15, 1);
    const t = Math.round(luz * 255);
    ctx.fillStyle = `rgb(${t},${t},${Math.round(t * 0.92)})`;
    ctx.beginPath();
    ctx.arc(px, py, 2 + r() * 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Massa de folhagem miúda para as copas das árvores do vale. */
export function criarTexturaFolhagemFina(lado = 256) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = lado;
  const ctx = canvas.getContext("2d");
  const r = criarSorteio(83);
  ctx.scale(lado / 256, lado / 256);
  ctx.fillStyle = "rgb(95,95,88)";
  ctx.beginPath();
  ctx.arc(128, 128, 62, 0, Math.PI * 2);
  ctx.fill();
  const lobos = Array.from({ length: 14 }, () => {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 72;
    return [128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 22 + r() * 16];
  }).sort((a, b) => b[1] - a[1]);
  for (const [x, y, raio] of lobos) tufoMiudo(ctx, r, x, y, raio, 110, (128 - y) / 400);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Árvore inteira vista de lado, com tronco e copa, para os impostores distantes. */
export function criarTexturaImpostor(lado = 256) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = lado;
  const ctx = canvas.getContext("2d");
  const r = criarSorteio(91);
  ctx.scale(lado / 256, lado / 256);
  ctx.fillStyle = "rgb(52,44,40)";
  ctx.beginPath();
  ctx.moveTo(118, 256);
  ctx.lineTo(124, 110);
  ctx.lineTo(132, 110);
  ctx.lineTo(138, 256);
  ctx.fill();
  ctx.strokeStyle = "rgb(52,44,40)";
  ctx.lineWidth = 5;
  for (const dx of [-40, 36]) {
    ctx.beginPath();
    ctx.moveTo(128, 175);
    ctx.lineTo(128 + dx, 120);
    ctx.stroke();
  }
  ctx.fillStyle = "rgb(95,95,88)";
  ctx.beginPath();
  ctx.ellipse(128, 92, 78, 58, 0, 0, Math.PI * 2);
  ctx.fill();
  const lobos = Array.from({ length: 22 }, () => {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r());
    return [128 + Math.cos(a) * d * 82, 90 + Math.sin(a) * d * 58, 18 + r() * 14];
  }).sort((a, b) => b[1] - a[1]);
  for (const [x, y, raio] of lobos) tufoMiudo(ctx, r, x, y, raio, 90, (95 - y) / 160);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Cacho de folhas com alfa, desenhado em canvas. */
export function criarTexturaFolhas(lado = 256) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = lado;
  const ctx = canvas.getContext("2d");
  const r = criarSorteio(77);
  const k = lado / 256;
  ctx.scale(k, k);
  ctx.strokeStyle = "rgb(70,60,50)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(128, 250);
  ctx.quadraticCurveTo(120, 140, 128, 30);
  ctx.stroke();
  for (let i = 0; i < 70; i += 1) {
    const ang = r() * Math.PI * 2;
    const raio = Math.sqrt(r()) * 92;
    const x = 128 + Math.cos(ang) * raio;
    const y = 128 + Math.sin(ang) * raio;
    const comp = 16 + r() * 16;
    const larg = comp * (0.38 + r() * 0.15);
    const tom = 150 + Math.floor(r() * 105);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang + (r() - 0.5) * 1.4);
    const g = ctx.createLinearGradient(-comp, 0, comp, 0);
    g.addColorStop(0, `rgb(${tom * 0.7},${tom * 0.72},${tom * 0.6})`);
    g.addColorStop(1, `rgb(${tom},${tom},${tom * 0.85})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-comp, 0);
    ctx.quadraticCurveTo(0, -larg * 1.6, comp, 0);
    ctx.quadraticCurveTo(0, larg * 1.6, -comp, 0);
    ctx.fill();
    ctx.strokeStyle = "rgba(60,50,40,0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-comp, 0);
    ctx.lineTo(comp, 0);
    ctx.stroke();
    ctx.restore();
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
