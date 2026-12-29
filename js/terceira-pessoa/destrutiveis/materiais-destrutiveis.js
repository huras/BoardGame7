import * as THREE from "three";
import { criarSorteio } from "../../manequim-lowpoly/geometria.js";

/**
 * Materiais PBR dos props destrutíveis, com texturas procedurais em canvas (semente fixa):
 * faces de caixa com relevo próprio, corpos de tambor com rótulo (UV: volta × altura), tampas,
 * atlas de furos (metal, metal com tinta lascada, madeira, queimado) com mapa normal gerado
 * do relevo, e máscara de poça.
 */

const ANISOTROPIA = 8;
/** Células do atlas de furos (2 × 2). */
export const CELULA_FURO = { metal: 0, metalTinta: 1, madeira: 2, queimado: 3 };

function criarCanvas(largura, altura = largura) {
  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  return { canvas, ctx: canvas.getContext("2d") };
}

function texturaDe(canvas, { cor = true, repetir = false } = {}) {
  const textura = new THREE.CanvasTexture(canvas);
  textura.colorSpace = cor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repetir) {
    textura.wrapS = THREE.RepeatWrapping;
    textura.wrapT = THREE.RepeatWrapping;
  }
  textura.anisotropy = ANISOTROPIA;
  return textura;
}

function manchas(ctx, largura, altura, sorteio, { quantidade, raio: [r0, r1], cor, alfa: [a0, a1] }) {
  for (let i = 0; i < quantidade; i += 1) {
    const x = sorteio() * largura;
    const y = sorteio() * altura;
    const r = r0 + sorteio() * (r1 - r0);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${cor},${a0 + sorteio() * (a1 - a0)})`);
    g.addColorStop(1, `rgba(${cor},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function pontilhar(ctx, largura, altura, sorteio, quantidade, cores) {
  for (let i = 0; i < quantidade; i += 1) {
    ctx.fillStyle = cores[Math.floor(sorteio() * cores.length)];
    const t = 1 + sorteio() * 2;
    ctx.fillRect(sorteio() * largura, sorteio() * altura, t, t);
  }
}

/** Riscos finos (desgaste de manuseio) numa cor. */
function riscos(ctx, largura, altura, sorteio, quantidade, cor) {
  ctx.lineCap = "round";
  for (let i = 0; i < quantidade; i += 1) {
    const x = sorteio() * largura;
    const y = sorteio() * altura;
    const ang = sorteio() * Math.PI;
    const c = 4 + sorteio() * 26;
    ctx.strokeStyle = cor;
    ctx.globalAlpha = 0.15 + sorteio() * 0.4;
    ctx.lineWidth = 0.6 + sorteio() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * c, y + Math.sin(ang) * c);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Texto de estêncil gasto: desenhado à parte e roído por pontos antes de ir para a textura. */
function estencil(ctx, sorteio, texto, x, y, { fonte, cor, desgaste = 0.25, giro = 0, alfa = 0.85 }) {
  ctx.save();
  ctx.font = fonte;
  const medida = ctx.measureText(texto);
  const largura = Math.ceil(medida.width + 20);
  const altura = Math.ceil(parseInt(fonte.match(/(\d+)px/)?.[1] ?? "40", 10) * 1.4);
  ctx.restore();
  const { canvas, ctx: c } = criarCanvas(largura, altura);
  c.font = fonte;
  c.fillStyle = cor;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(texto, largura / 2, altura / 2);
  c.globalCompositeOperation = "destination-out";
  for (let i = 0; i < largura * altura * desgaste * 0.02; i += 1) {
    const r = 0.6 + sorteio() * 2.4;
    c.beginPath();
    c.arc(sorteio() * largura, sorteio() * altura, r, 0, Math.PI * 2);
    c.fill();
  }
  ctx.save();
  ctx.globalAlpha = alfa;
  ctx.translate(x, y);
  ctx.rotate(giro);
  ctx.drawImage(canvas, -largura / 2, -altura / 2);
  ctx.restore();
}

/** Veios de madeira horizontais dentro de um retângulo. */
function veios(ctx, sorteio, x, y, w, h, base) {
  ctx.fillStyle = base;
  ctx.fillRect(x, y, w, h);
  const linhas = Math.max(6, Math.floor(h / 4));
  for (let i = 0; i < linhas; i += 1) {
    ctx.strokeStyle = `rgba(70,40,18,${0.06 + sorteio() * 0.16})`;
    ctx.lineWidth = 0.8 + sorteio() * 1.8;
    const yy = y + sorteio() * h;
    const fase = sorteio() * 10;
    ctx.beginPath();
    ctx.moveTo(x, yy);
    for (let px = 0; px <= w; px += 16) ctx.lineTo(x + px, yy + Math.sin(px * 0.025 + fase) * 2.2);
    ctx.stroke();
  }
  // Nós da madeira.
  if (sorteio() < 0.5) {
    const nx = x + sorteio() * w;
    const ny = y + h * (0.3 + sorteio() * 0.4);
    const g = ctx.createRadialGradient(nx, ny, 0, nx, ny, 7);
    g.addColorStop(0, "rgba(60,32,12,0.75)");
    g.addColorStop(1, "rgba(60,32,12,0)");
    ctx.fillStyle = g;
    ctx.fillRect(nx - 9, ny - 7, 18, 14);
  }
}

const corTabua = (sorteio, claro = 0) => {
  const v = 168 + claro + Math.floor((sorteio() - 0.5) * 36);
  return `rgb(${v},${Math.floor(v * 0.74)},${Math.floor(v * 0.47)})`;
};

/* ---------------- caixas ---------------- */

/** Face de caixote: moldura, tábuas verticais com fresta, travessa diagonal, pregos e estêncil. */
function canvasCaixaMadeira(sorteio) {
  const L = 512;
  const cor = criarCanvas(L);
  const rel = criarCanvas(L);
  const { ctx } = cor;
  const r = rel.ctx;
  r.fillStyle = "#808080";
  r.fillRect(0, 0, L, L);

  const tabuas = 4;
  const larg = L / tabuas;
  for (let i = 0; i < tabuas; i += 1) {
    ctx.save();
    ctx.translate(i * larg + larg, 0);
    ctx.rotate(Math.PI / 2);
    veios(ctx, sorteio, 0, 0, L, larg, corTabua(sorteio));
    ctx.restore();
    ctx.fillStyle = "rgba(20,12,6,0.85)";
    ctx.fillRect(i * larg, 0, 3, L);
    r.fillStyle = "#202020";
    r.fillRect(i * larg, 0, 4, L);
  }
  // Travessa diagonal (em relevo).
  ctx.save();
  ctx.translate(L / 2, L / 2);
  ctx.rotate(-Math.PI / 4);
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 10;
  veios(ctx, sorteio, -L * 0.7, -34, L * 1.4, 68, corTabua(sorteio, 12));
  ctx.restore();
  r.save();
  r.translate(L / 2, L / 2);
  r.rotate(-Math.PI / 4);
  r.fillStyle = "#d8d8d8";
  r.fillRect(-L * 0.7, -34, L * 1.4, 68);
  r.restore();
  // Moldura (as quinas 3D ficam por conta da geometria; aqui só a sombra de contato).
  for (const [a, b, w, h, gx0, gy0, gx1, gy1] of [
    [0, 0, L, 30, 0, 0, 0, 30],
    [0, L - 30, L, 30, 0, L, 0, L - 30],
    [0, 0, 30, L, 0, 0, 30, 0],
    [L - 30, 0, 30, L, L, 0, L - 30, 0],
  ]) {
    const s = ctx.createLinearGradient(gx0, gy0, gx1, gy1);
    s.addColorStop(0, "rgba(0,0,0,0.5)");
    s.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = s;
    ctx.fillRect(a, b, w, h);
  }
  // Pregos nas pontas das tábuas e da travessa.
  for (let i = 0; i < tabuas; i += 1) {
    for (const y of [46, L - 46]) {
      const x = i * larg + larg / 2 + (sorteio() - 0.5) * 8;
      ctx.fillStyle = "#3b3a38";
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(120,60,20,0.45)";
      ctx.beginPath();
      ctx.arc(x + 2, y + 5, 7, 0, Math.PI * 2);
      ctx.fill();
      r.fillStyle = "#b0b0b0";
      r.beginPath();
      r.arc(x, y, 4.5, 0, Math.PI * 2);
      r.fill();
    }
  }
  estencil(ctx, sorteio, "FRÁGIL", L * 0.5, L * 0.3, { fonte: "900 64px Arial Black, Arial", cor: "#7a1d12", desgaste: 0.5, giro: -0.03 });
  estencil(ctx, sorteio, "▲ ▲  PRATA  ▲ ▲", L * 0.5, L * 0.72, { fonte: "800 34px Arial, sans-serif", cor: "#1d1a17", desgaste: 0.4 });
  manchas(ctx, L, L, sorteio, { quantidade: 30, raio: [20, 90], cor: "40,25,10", alfa: [0.04, 0.14] });
  pontilhar(ctx, L, L, sorteio, 2500, ["rgba(0,0,0,0.12)", "rgba(255,240,220,0.08)"]);
  return { cor: cor.canvas, relevo: rel.canvas };
}

/** Tábua solta (quinas do caixote e destroços). */
function canvasTabua(sorteio) {
  const { canvas, ctx } = criarCanvas(256, 64);
  veios(ctx, sorteio, 0, 0, 256, 64, corTabua(sorteio, -6));
  ctx.fillStyle = "rgba(20,12,6,0.4)";
  ctx.fillRect(0, 0, 256, 2);
  ctx.fillRect(0, 62, 256, 2);
  return canvas;
}

/** Face de caixa de chapa pintada: moldura estampada, nervuras em X, rebites e desgaste na quina. */
function canvasCaixaMetal(sorteio) {
  const L = 512;
  const cor = criarCanvas(L);
  const rel = criarCanvas(L);
  const { ctx } = cor;
  const r = rel.ctx;
  ctx.fillStyle = "#3e5a6e";
  ctx.fillRect(0, 0, L, L);
  manchas(ctx, L, L, sorteio, { quantidade: 40, raio: [30, 140], cor: "255,255,255", alfa: [0.02, 0.06] });
  manchas(ctx, L, L, sorteio, { quantidade: 40, raio: [30, 140], cor: "0,0,0", alfa: [0.04, 0.12] });
  r.fillStyle = "#707070";
  r.fillRect(0, 0, L, L);
  // Moldura estampada e nervuras em X (relevo).
  const borda = 44;
  r.fillStyle = "#c8c8c8";
  r.fillRect(0, 0, L, borda);
  r.fillRect(0, L - borda, L, borda);
  r.fillRect(0, 0, borda, L);
  r.fillRect(L - borda, 0, borda, L);
  r.strokeStyle = "#b0b0b0";
  r.lineWidth = 26;
  r.lineCap = "round";
  r.beginPath();
  r.moveTo(borda + 20, borda + 20);
  r.lineTo(L - borda - 20, L - borda - 20);
  r.moveTo(L - borda - 20, borda + 20);
  r.lineTo(borda + 20, L - borda - 20);
  r.stroke();
  r.filter = "blur(3px)";
  r.drawImage(rel.canvas, 0, 0);
  r.filter = "none";
  // A cor acompanha o relevo: a moldura recebe luz e a quina perde tinta.
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  ctx.fillRect(0, 0, L, borda);
  ctx.fillRect(0, 0, borda, L);
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  ctx.fillRect(0, L - borda, L, borda);
  ctx.fillRect(L - borda, 0, borda, L);
  for (let i = 0; i < 900; i += 1) {
    // Tinta descascada concentrada nas bordas.
    const lado = Math.floor(sorteio() * 4);
    const t = sorteio() * L;
    const d = Math.pow(sorteio(), 3) * 40;
    const x = lado === 0 ? t : lado === 1 ? t : lado === 2 ? d : L - d;
    const y = lado === 0 ? d : lado === 1 ? L - d : t;
    ctx.fillStyle = sorteio() < 0.7 ? "rgba(170,176,182,0.8)" : "rgba(110,60,30,0.6)";
    ctx.fillRect(x, y, 1 + sorteio() * 3, 1 + sorteio() * 3);
  }
  riscos(ctx, L, L, sorteio, 160, "#c9ced3");
  for (const x of [22, L - 22]) {
    for (let y = 22; y < L; y += 78) {
      for (const [px, py] of [[x, y], [y, x]]) {
        ctx.fillStyle = "#2b3d4a";
        ctx.beginPath();
        ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.25)";
        ctx.beginPath();
        ctx.arc(px - 1.5, py - 1.5, 2.5, 0, Math.PI * 2);
        ctx.fill();
        r.fillStyle = "#ffffff";
        r.beginPath();
        r.arc(px, py, 6, 0, Math.PI * 2);
        r.fill();
      }
    }
  }
  estencil(ctx, sorteio, "P-07", L * 0.5, L * 0.5, { fonte: "900 92px Arial Black, Arial", cor: "#e9e4d6", desgaste: 0.35, alfa: 0.8 });
  estencil(ctx, sorteio, "PEÇAS · PRATA", L * 0.5, L * 0.64, { fonte: "700 30px Arial, sans-serif", cor: "#e9e4d6", desgaste: 0.3, alfa: 0.7 });
  pontilhar(ctx, L, L, sorteio, 3000, ["rgba(0,0,0,0.12)", "rgba(255,255,255,0.06)"]);
  return { cor: cor.canvas, relevo: rel.canvas };
}

/** Face de caixa de aço escuro: chapa grossa escovada, cantos com faixas de perigo e rebites. */
function canvasCaixaAco(sorteio) {
  const L = 512;
  const cor = criarCanvas(L);
  const rel = criarCanvas(L);
  const { ctx } = cor;
  const r = rel.ctx;
  ctx.fillStyle = "#2a2d32";
  ctx.fillRect(0, 0, L, L);
  // Escovado horizontal.
  for (let i = 0; i < 700; i += 1) {
    ctx.fillStyle = sorteio() < 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.08)";
    ctx.fillRect(0, sorteio() * L, L, 1);
  }
  manchas(ctx, L, L, sorteio, { quantidade: 25, raio: [40, 160], cor: "0,0,0", alfa: [0.05, 0.15] });
  r.fillStyle = "#606060";
  r.fillRect(0, 0, L, L);
  // Cantos de perigo (triângulos listrados).
  const canto = 130;
  for (const [cx, cy, sx, sy] of [[0, 0, 1, 1], [L, 0, -1, 1], [0, L, 1, -1], [L, L, -1, -1]]) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + sx * canto, cy);
    ctx.lineTo(cx, cy + sy * canto);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = "#d9a414";
    ctx.fillRect(cx - canto, cy - canto, canto * 2, canto * 2);
    ctx.strokeStyle = "#151515";
    ctx.lineWidth = 16;
    for (let k = -canto * 2; k < canto * 2; k += 36) {
      ctx.beginPath();
      ctx.moveTo(cx + k, cy - canto);
      ctx.lineTo(cx + k + canto * 2, cy + canto);
      ctx.stroke();
    }
    ctx.restore();
    r.fillStyle = "#909090";
    r.beginPath();
    r.moveTo(cx, cy);
    r.lineTo(cx + sx * canto, cy);
    r.lineTo(cx, cy + sy * canto);
    r.closePath();
    r.fill();
  }
  // Chapa central rebaixada com rebites.
  r.fillStyle = "#3a3a3a";
  r.fillRect(90, 90, L - 180, L - 180);
  ctx.strokeStyle = "rgba(0,0,0,0.6)";
  ctx.lineWidth = 4;
  ctx.strokeRect(90, 90, L - 180, L - 180);
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 2;
  ctx.strokeRect(94, 94, L - 188, L - 188);
  for (let k = 0; k <= 6; k += 1) {
    const t = 90 + (k * (L - 180)) / 6;
    for (const [px, py] of [[t, 70], [t, L - 70], [70, t], [L - 70, t]]) {
      ctx.fillStyle = "#1a1c1f";
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.beginPath();
      ctx.arc(px - 2, py - 2, 3, 0, Math.PI * 2);
      ctx.fill();
      r.fillStyle = "#ffffff";
      r.beginPath();
      r.arc(px, py, 7, 0, Math.PI * 2);
      r.fill();
    }
  }
  estencil(ctx, sorteio, "AÇO BLINDADO", L * 0.5, L * 0.47, { fonte: "900 44px Arial Black, Arial", cor: "#c9ccd0", desgaste: 0.3, alfa: 0.55 });
  estencil(ctx, sorteio, "CARGA 2T", L * 0.5, L * 0.58, { fonte: "700 30px Arial, sans-serif", cor: "#c9ccd0", desgaste: 0.3, alfa: 0.45 });
  riscos(ctx, L, L, sorteio, 220, "#9aa0a8");
  return { cor: cor.canvas, relevo: rel.canvas };
}

/* ---------------- tambores ---------------- */

/** Corpo do tambor (u = volta, v = altura): cor, escorridos, rótulo em dois lados. */
function canvasTambor(sorteio, { base, rotulo, faixa = null, ferrugem = 0.2, desenharIcone = null }) {
  const W = 1024;
  const H = 512;
  const { canvas, ctx } = criarCanvas(W, H);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);
  // Escorridos verticais e desgaste.
  for (let i = 0; i < 160; i += 1) {
    const x = sorteio() * W;
    const y = sorteio() * H * 0.4;
    const g = ctx.createLinearGradient(x, y, x, y + 40 + sorteio() * 160);
    const escuro = sorteio() < 0.6;
    g.addColorStop(0, escuro ? "rgba(0,0,0,0.14)" : "rgba(255,255,255,0.06)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 2 + sorteio() * 5, 200);
  }
  manchas(ctx, W, H, sorteio, { quantidade: Math.floor(60 * ferrugem), raio: [10, 60], cor: "110,52,22", alfa: [0.2, 0.55] });
  manchas(ctx, W, H, sorteio, { quantidade: 30, raio: [30, 120], cor: "0,0,0", alfa: [0.04, 0.12] });
  // Faixas escuras nos aros (v ≈ 1/3 e 2/3) e nas bordas.
  for (const v of [0.333, 0.667]) {
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.fillRect(0, H * (1 - v) - 7, W, 14);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(0, H * (1 - v) - 7, W, 3);
  }
  if (faixa) {
    ctx.fillStyle = faixa;
    ctx.fillRect(0, H * 0.06, W, 26);
    ctx.fillRect(0, H * 0.94 - 26, W, 26);
  }
  for (const u of [0.25, 0.75]) {
    const cx = u * W;
    const cy = H * 0.5;
    if (rotulo.fundo) {
      ctx.fillStyle = rotulo.fundo;
      ctx.fillRect(cx - 120, cy - 70, 240, 140);
      ctx.strokeStyle = rotulo.borda ?? "rgba(0,0,0,0.6)";
      ctx.lineWidth = 4;
      ctx.strokeRect(cx - 114, cy - 64, 228, 128);
    }
    desenharIcone?.(ctx, cx, cy - 18);
    estencil(ctx, sorteio, rotulo.texto, cx, cy + (desenharIcone ? 40 : 0), {
      fonte: rotulo.fonte ?? "900 46px Arial Black, Arial",
      cor: rotulo.cor,
      desgaste: 0.25,
      alfa: 0.92,
    });
  }
  riscos(ctx, W, H, sorteio, 180, "rgba(200,205,210,1)");
  pontilhar(ctx, W, H, sorteio, 5000, ["rgba(0,0,0,0.14)", "rgba(255,255,255,0.06)"]);
  return canvas;
}

function iconeChama(ctx, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = "#ffffff";
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-34, -34, 68, 68);
  ctx.rotate(-Math.PI / 4);
  ctx.fillStyle = "#c21b12";
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.bezierCurveTo(18, -8, 18, 10, 0, 22);
  ctx.bezierCurveTo(-18, 10, -16, -6, -4, -12);
  ctx.bezierCurveTo(-4, -4, 2, 0, 0, -30);
  ctx.fill();
  ctx.restore();
}

function iconeGota(ctx, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.bezierCurveTo(22, -2, 22, 22, 0, 24);
  ctx.bezierCurveTo(-22, 22, -22, -2, 0, -30);
  ctx.fill();
  ctx.restore();
}

/** Tampa do tambor: anéis estampados e as duas bocas (cinza neutro; o material tinge). */
function canvasTampa(sorteio) {
  const L = 256;
  const { canvas, ctx } = criarCanvas(L);
  ctx.fillStyle = "#b8b8b8";
  ctx.fillRect(0, 0, L, L);
  for (const [r, a] of [[0.47, 0.35], [0.36, 0.2], [0.22, 0.15]]) {
    ctx.strokeStyle = `rgba(0,0,0,${a})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(L / 2, L / 2, r * L, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(L / 2, L / 2, r * L - 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  manchas(ctx, L, L, sorteio, { quantidade: 14, raio: [8, 40], cor: "80,40,15", alfa: [0.15, 0.4] });
  riscos(ctx, L, L, sorteio, 60, "#ffffff");
  pontilhar(ctx, L, L, sorteio, 1200, ["rgba(0,0,0,0.15)", "rgba(255,255,255,0.1)"]);
  return canvas;
}

/* ---------------- furos e poças ---------------- */

/**
 * Atlas 2 × 2 de decalques (cor com alfa + altura para o mapa normal).
 * @returns {{ cor: HTMLCanvasElement, altura: HTMLCanvasElement }}
 */
function canvasAtlasFuros(sorteio) {
  const C = 256;
  const cor = criarCanvas(C * 2);
  const alt = criarCanvas(C * 2);
  const { ctx } = cor;
  const a = alt.ctx;
  a.fillStyle = "#808080";
  a.fillRect(0, 0, C * 2, C * 2);
  const origem = (celula) => [(celula % 2) * C, Math.floor(celula / 2) * C];

  /** Furo de bala no metal: pétalas de chapa rasgada, anel de metal nu e fuligem. */
  const furoMetal = (celula, comTinta) => {
    const [ox, oy] = origem(celula);
    const cx = ox + C / 2;
    const cy = oy + C / 2;
    if (comTinta) {
      // Tinta lascada em volta: mancha irregular de metal nu.
      ctx.fillStyle = "rgba(160,164,168,0.95)";
      ctx.beginPath();
      for (let k = 0; k <= 24; k += 1) {
        const ang = (k / 24) * Math.PI * 2;
        const r = C * (0.2 + sorteio() * 0.2);
        ctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
      }
      ctx.fill();
    }
    const fuligem = ctx.createRadialGradient(cx, cy, C * 0.05, cx, cy, C * 0.45);
    fuligem.addColorStop(0, "rgba(20,18,16,0.85)");
    fuligem.addColorStop(0.5, "rgba(30,26,22,0.35)");
    fuligem.addColorStop(1, "rgba(30,26,22,0)");
    ctx.fillStyle = fuligem;
    ctx.fillRect(ox, oy, C, C);
    // Anel de metal esticado (brilhante) e pétalas.
    const petalas = 7 + Math.floor(sorteio() * 4);
    for (let k = 0; k < petalas; k += 1) {
      const ang = (k / petalas) * Math.PI * 2 + sorteio() * 0.4;
      const r0 = C * 0.07;
      const r1 = C * (0.14 + sorteio() * 0.06);
      ctx.fillStyle = `rgba(${190 + sorteio() * 40},${190 + sorteio() * 40},${195 + sorteio() * 40},0.95)`;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang - 0.3) * r0, cy + Math.sin(ang - 0.3) * r0);
      ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      ctx.lineTo(cx + Math.cos(ang + 0.3) * r0, cy + Math.sin(ang + 0.3) * r0);
      ctx.fill();
      a.fillStyle = "#e8e8e8";
      a.beginPath();
      a.moveTo(cx + Math.cos(ang - 0.3) * r0, cy + Math.sin(ang - 0.3) * r0);
      a.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      a.lineTo(cx + Math.cos(ang + 0.3) * r0, cy + Math.sin(ang + 0.3) * r0);
      a.fill();
    }
    const borda = a.createRadialGradient(cx, cy, C * 0.06, cx, cy, C * 0.2);
    borda.addColorStop(0, "rgba(255,255,255,0.9)");
    borda.addColorStop(1, "rgba(128,128,128,0)");
    a.fillStyle = borda;
    a.fillRect(ox, oy, C, C);
    // Buraco: fundo escuro e afundado.
    ctx.fillStyle = "#050505";
    ctx.beginPath();
    ctx.arc(cx, cy, C * 0.075, 0, Math.PI * 2);
    ctx.fill();
    a.fillStyle = "#000000";
    a.beginPath();
    a.arc(cx, cy, C * 0.07, 0, Math.PI * 2);
    a.fill();
  };

  /** Furo na madeira: buraco escuro e lascas de madeira clara ao longo do veio. */
  const furoMadeira = (celula) => {
    const [ox, oy] = origem(celula);
    const cx = ox + C / 2;
    const cy = oy + C / 2;
    for (let k = 0; k < 26; k += 1) {
      const lado = sorteio() < 0.5 ? -1 : 1;
      const comp = C * (0.08 + sorteio() * 0.32);
      const desvio = (sorteio() - 0.5) * C * 0.16;
      const larg = 2 + sorteio() * 6;
      ctx.fillStyle = `rgba(${215 + sorteio() * 30},${170 + sorteio() * 30},${110 + sorteio() * 30},0.95)`;
      ctx.beginPath();
      ctx.moveTo(cx, cy + desvio - larg);
      ctx.lineTo(cx + lado * comp, cy + desvio + (sorteio() - 0.5) * 6);
      ctx.lineTo(cx, cy + desvio + larg);
      ctx.fill();
      a.fillStyle = `rgba(230,230,230,${0.6 + sorteio() * 0.4})`;
      a.beginPath();
      a.moveTo(cx, cy + desvio - larg);
      a.lineTo(cx + lado * comp, cy + desvio);
      a.lineTo(cx, cy + desvio + larg);
      a.fill();
    }
    const sombra = ctx.createRadialGradient(cx, cy, 0, cx, cy, C * 0.16);
    sombra.addColorStop(0, "rgba(30,15,5,0.95)");
    sombra.addColorStop(1, "rgba(30,15,5,0)");
    ctx.fillStyle = sombra;
    ctx.fillRect(ox, oy, C, C);
    ctx.fillStyle = "#120a04";
    ctx.beginPath();
    ctx.ellipse(cx, cy, C * 0.07, C * 0.055, 0, 0, Math.PI * 2);
    ctx.fill();
    a.fillStyle = "#000000";
    a.beginPath();
    a.ellipse(cx, cy, C * 0.07, C * 0.055, 0, 0, Math.PI * 2);
    a.fill();
  };

  /** Marca de queimado no chão: fuligem radial irregular, centro carbonizado. */
  const queimado = (celula) => {
    const [ox, oy] = origem(celula);
    const cx = ox + C / 2;
    const cy = oy + C / 2;
    for (let k = 0; k < 40; k += 1) {
      const ang = sorteio() * Math.PI * 2;
      const d = sorteio() * C * 0.3;
      const r = C * (0.08 + sorteio() * 0.14);
      const x = cx + Math.cos(ang) * d;
      const y = cy + Math.sin(ang) * d;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(8,7,6,${0.25 + sorteio() * 0.3})`);
      g.addColorStop(1, "rgba(8,7,6,0)");
      ctx.fillStyle = g;
      ctx.fillRect(ox, oy, C, C);
    }
    // Raios da onda de choque.
    for (let k = 0; k < 28; k += 1) {
      const ang = sorteio() * Math.PI * 2;
      const r1 = C * (0.3 + sorteio() * 0.18);
      ctx.strokeStyle = `rgba(10,9,8,${0.2 + sorteio() * 0.3})`;
      ctx.lineWidth = 2 + sorteio() * 5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * C * 0.12, cy + Math.sin(ang) * C * 0.12);
      ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      ctx.stroke();
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, C, C);
    ctx.clip();
    pontilhar(ctx, C * 2, C * 2, sorteio, 600, ["rgba(60,30,10,0.4)", "rgba(0,0,0,0.5)"]);
    ctx.restore();
  };

  furoMetal(CELULA_FURO.metal, false);
  furoMetal(CELULA_FURO.metalTinta, true);
  furoMadeira(CELULA_FURO.madeira);
  queimado(CELULA_FURO.queimado);
  return { cor: cor.canvas, altura: alt.canvas };
}

/** Mapa normal (tangente) a partir de um canvas de altura em cinza. */
function canvasNormalDeAltura(altura, forca = 3) {
  const w = altura.width;
  const h = altura.height;
  const dados = altura.getContext("2d").getImageData(0, 0, w, h).data;
  const { canvas, ctx } = criarCanvas(w, h);
  const saida = ctx.createImageData(w, h);
  const v = (x, y) => dados[(Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4] / 255;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const dx = (v(x + 1, y) - v(x - 1, y)) * forca;
      const dy = (v(x, y + 1) - v(x, y - 1)) * forca;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      saida.data[i] = (-dx * inv * 0.5 + 0.5) * 255;
      saida.data[i + 1] = (dy * inv * 0.5 + 0.5) * 255;
      saida.data[i + 2] = (inv * 0.5 + 0.5) * 255;
      saida.data[i + 3] = 255;
    }
  }
  ctx.putImageData(saida, 0, 0);
  return canvas;
}

/** Máscara de poça: mancha branca de borda irregular (alfa pelo canal verde). */
function canvasPoca(sorteio) {
  const L = 256;
  const { canvas, ctx } = criarCanvas(L);
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, L, L);
  ctx.filter = "blur(6px)";
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  for (let k = 0; k <= 32; k += 1) {
    const ang = (k / 32) * Math.PI * 2;
    const r = L * (0.36 + sorteio() * 0.1);
    ctx.lineTo(L / 2 + Math.cos(ang) * r, L / 2 + Math.sin(ang) * r);
  }
  ctx.fill();
  for (let k = 0; k < 7; k += 1) {
    const ang = sorteio() * Math.PI * 2;
    const d = L * (0.3 + sorteio() * 0.1);
    ctx.beginPath();
    ctx.arc(L / 2 + Math.cos(ang) * d, L / 2 + Math.sin(ang) * d, L * (0.05 + sorteio() * 0.06), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.filter = "none";
  return canvas;
}

/* ---------------- materiais ---------------- */

/**
 * Todos os materiais dos props (compartilhados entre mapas que usem o campo).
 * Cada tambor tem dois materiais: [corpo, tampa] (grupos da geometria do tambor).
 */
export function criarMateriaisDestrutiveis() {
  const sorteio = criarSorteio(4242);
  const disposaveis = [];
  const guardar = (x) => {
    disposaveis.push(x);
    return x;
  };
  const tex = (canvas, opcoes) => guardar(texturaDe(canvas, opcoes));

  const madeira = canvasCaixaMadeira(sorteio);
  const metal = canvasCaixaMetal(sorteio);
  const aco = canvasCaixaAco(sorteio);
  const tabua = tex(canvasTabua(sorteio), { repetir: true });
  const tampa = tex(canvasTampa(sorteio));
  const atlas = canvasAtlasFuros(sorteio);
  const atlasCor = tex(atlas.cor);
  const atlasNormal = tex(canvasNormalDeAltura(atlas.altura, 4), { cor: false });
  const poca = tex(canvasPoca(sorteio), { cor: false });

  const padrao = (opcoes) => guardar(new THREE.MeshStandardMaterial(opcoes));
  const comRelevo = ({ cor, relevo }, opcoes, escala) =>
    padrao({ map: tex(cor), bumpMap: tex(relevo, { cor: false }), bumpScale: escala, ...opcoes });

  const corpoTambor = (opcoes, extra) => padrao({ map: tex(canvasTambor(sorteio, opcoes)), ...extra });
  const tampaTambor = (cor, extra) => padrao({ map: tampa, color: cor, ...extra });

  const tambores = {
    tamborMetal: [
      corpoTambor(
        { base: "#7d8289", rotulo: { texto: "VAZIO", cor: "#1a1a1a" }, ferrugem: 1 },
        { roughness: 0.5, metalness: 0.8 },
      ),
      tampaTambor(0x8a8f96, { roughness: 0.45, metalness: 0.8 }),
    ],
    tamborExplosivo: [
      corpoTambor(
        {
          base: "#a3170f",
          faixa: "#f2c14e",
          rotulo: { texto: "INFLAMÁVEL", cor: "#ffffff", fonte: "900 34px Arial Black, Arial" },
          desenharIcone: iconeChama,
          ferrugem: 0.25,
        },
        { roughness: 0.38, metalness: 0.35 },
      ),
      tampaTambor(0xa3170f, { roughness: 0.4, metalness: 0.35 }),
    ],
    tamborOleo: [
      corpoTambor(
        {
          base: "#1b2433",
          rotulo: { texto: "ÓLEO", cor: "#101418", fundo: "#e9e4d6", fonte: "900 50px Arial Black, Arial" },
          ferrugem: 0.3,
        },
        { roughness: 0.32, metalness: 0.45 },
      ),
      tampaTambor(0x1b2433, { roughness: 0.3, metalness: 0.45 }),
    ],
    tamborAgua: [
      corpoTambor(
        { base: "#2f6fb0", rotulo: { texto: "ÁGUA", cor: "#ffffff" }, desenharIcone: iconeGota, ferrugem: 0.15 },
        { roughness: 0.36, metalness: 0.35 },
      ),
      tampaTambor(0x2f6fb0, { roughness: 0.36, metalness: 0.35 }),
    ],
  };

  const tabuaMaterial = padrao({ map: tabua, bumpMap: tabua, bumpScale: 1.2, roughness: 0.85 });
  const caixas = {
    caixaMadeira: [comRelevo(madeira, { roughness: 0.84 }, 3), tabuaMaterial],
    caixaMetal: [
      comRelevo(metal, { roughness: 0.5, metalness: 0.2 }, 4),
      padrao({ color: 0x2b3a46, roughness: 0.4, metalness: 0.75 }),
    ],
    caixaAco: [
      comRelevo(aco, { roughness: 0.34, metalness: 0.88 }, 3),
      padrao({ color: 0x1b1d21, roughness: 0.3, metalness: 0.9 }),
    ],
  };

  const decalque = (opcoes) =>
    padrao({
      map: atlasCor,
      normalMap: atlasNormal,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      ...opcoes,
    });

  const materialPoca = (opcoes) =>
    guardar(
      new THREE.MeshPhysicalMaterial({
        alphaMap: poca,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        ...opcoes,
      }),
    );

  const chapa = guardar(tambores.tamborExplosivo[0].clone());
  chapa.side = THREE.DoubleSide;

  return {
    porTipo: { ...caixas, ...tambores },
    tabua: tabuaMaterial,
    /** Chapa rasgada do tambor explosivo (casca aberta: as duas faces aparecem). */
    chapa,
    tampaSolta: tambores.tamborExplosivo[1],
    furos: {
      metal: decalque({ roughness: 0.42, metalness: 0.45 }),
      madeira: decalque({ roughness: 0.85, metalness: 0 }),
      queimado: decalque({ roughness: 0.95, metalness: 0, normalScale: new THREE.Vector2(0.4, 0.4) }),
    },
    pocas: {
      oleo: materialPoca({
        color: 0x060504,
        roughness: 0.05,
        metalness: 0.1,
        iridescence: 1,
        iridescenceIOR: 1.45,
        iridescenceThicknessMinimum: 180,
        iridescenceThicknessMaximum: 620,
        opacity: 0.94,
      }),
      agua: materialPoca({ color: 0x6d8ea4, roughness: 0.02, metalness: 0.05, opacity: 0.55, clearcoat: 1 }),
    },
    liberar() {
      for (const d of disposaveis) d.dispose();
    },
  };
}
