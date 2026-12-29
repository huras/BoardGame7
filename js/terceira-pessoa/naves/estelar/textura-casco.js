import * as THREE from "three";
import { criarSorteio } from "../../../manequim-lowpoly/geometria.js";

/**
 * Texturas procedurais do casco: um ladrilho de painéis (cor, normal e rugosidade derivados do
 * mesmo mapa de altura, então frisos, rebites e tampas de inspeção batem nas três) e um atlas de
 * decalques (matrícula, nome, avisos, divisas, emblema) para planos transparentes sobre o casco.
 */

/** Metros que uma repetição do ladrilho cobre (as UVs das geometrias estão em metros). */
export const METROS_LADRILHO = 2;

const LADO = 512;
const ANISOTROPIA = 8;

function criarCanvas(largura, altura = largura) {
  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  return { canvas, ctx: canvas.getContext("2d") };
}

function texturaDe(canvas, { cor, repetir = true }) {
  const t = new THREE.CanvasTexture(canvas);
  if (cor) t.colorSpace = THREE.SRGBColorSpace;
  if (repetir) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  t.anisotropy = ANISOTROPIA;
  return t;
}

/**
 * Painéis por subdivisão recursiva do ladrilho (começa no ladrilho inteiro, então as bordas
 * casam ao repetir). Devolve retângulos em pixels.
 */
function subdividirPaineis(sorteio) {
  const paineis = [];
  const pilha = [{ x: 0, y: 0, l: LADO, a: LADO, nivel: 0 }];
  while (pilha.length) {
    const r = pilha.pop();
    const podeDividir = r.nivel < 2 || (r.nivel < 4 && sorteio() < 0.55);
    if (!podeDividir || Math.min(r.l, r.a) < 70) {
      paineis.push(r);
      continue;
    }
    const vertical = r.l > r.a * 1.3 ? true : r.a > r.l * 1.3 ? false : sorteio() < 0.5;
    const f = 0.32 + sorteio() * 0.36;
    if (vertical) {
      const c = Math.round(r.l * f);
      pilha.push({ x: r.x, y: r.y, l: c, a: r.a, nivel: r.nivel + 1 }, { x: r.x + c, y: r.y, l: r.l - c, a: r.a, nivel: r.nivel + 1 });
    } else {
      const c = Math.round(r.a * f);
      pilha.push({ x: r.x, y: r.y, l: r.l, a: c, nivel: r.nivel + 1 }, { x: r.x, y: r.y + c, l: r.l, a: r.a - c, nivel: r.nivel + 1 });
    }
  }
  return paineis;
}

/** Contorno de retângulo que atravessa a borda do ladrilho aparecendo do outro lado. */
function contornoEnvolvendo(ctx, x, y, l, a) {
  for (const dx of [-LADO, 0, LADO]) {
    for (const dy of [-LADO, 0, LADO]) ctx.strokeRect(x + dx, y + dy, l, a);
  }
}

/**
 * Mapa de altura em cinza (claro = alto): chapa a 0,7, frisos afundados, rebites e parafusos
 * em relevo, tampas de inspeção com friso próprio e grelhas de ventilação.
 */
function desenharAltura(ctx, paineis, sorteio) {
  ctx.fillStyle = "rgb(178,178,178)";
  ctx.fillRect(0, 0, LADO, LADO);
  // Leve desnível entre chapas: o reflexo quebra de painel para painel.
  for (const p of paineis) {
    const v = 172 + Math.round(sorteio() * 14);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(p.x + 2, p.y + 2, p.l - 4, p.a - 4);
  }
  ctx.lineJoin = "miter";
  // Friso com ombro: traço largo meio-escuro e miolo escuro (chanfro nos dois lados).
  for (const [largura, cor] of [[6, "rgb(120,120,120)"], [2.5, "rgb(40,40,40)"]]) {
    ctx.lineWidth = largura;
    ctx.strokeStyle = cor;
    for (const p of paineis) contornoEnvolvendo(ctx, p.x, p.y, p.l, p.a);
  }
  const rebite = (x, y, r) => {
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
    g.addColorStop(0, "rgb(235,235,235)");
    g.addColorStop(1, "rgb(178,178,178)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const p of paineis) {
    // Fileiras de rebites em parte das bordas.
    if (sorteio() < 0.6) {
      const passo = 14;
      for (let x = p.x + 10; x < p.x + p.l - 6; x += passo) {
        rebite(x, p.y + 8, 1.7);
        rebite(x, p.y + p.a - 8, 1.7);
      }
    }
    if (sorteio() < 0.35) {
      for (let y = p.y + 10; y < p.y + p.a - 6; y += 14) rebite(p.x + 8, y, 1.7);
    }
    const area = p.l * p.a;
    const sorte = sorteio();
    if (area > 9000 && sorte < 0.3) {
      // Tampa de inspeção com quatro parafusos.
      const l = Math.min(p.l * 0.5, 60 + sorteio() * 40);
      const a = Math.min(p.a * 0.45, 36 + sorteio() * 24);
      const x = p.x + (p.l - l) * (0.25 + sorteio() * 0.5);
      const y = p.y + (p.a - a) * (0.25 + sorteio() * 0.5);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgb(95,95,95)";
      ctx.strokeRect(x, y, l, a);
      for (const [px, py] of [[x + 5, y + 5], [x + l - 5, y + 5], [x + 5, y + a - 5], [x + l - 5, y + a - 5]]) rebite(px, py, 2.4);
    } else if (area > 7000 && sorte < 0.45) {
      // Grelha de ventilação: fendas afundadas.
      const n = 5 + Math.floor(sorteio() * 4);
      const l = Math.min(p.l * 0.55, 70);
      const x = p.x + (p.l - l) / 2;
      const y0 = p.y + p.a * 0.3;
      for (let i = 0; i < n; i += 1) {
        ctx.fillStyle = "rgb(60,60,60)";
        ctx.fillRect(x, y0 + i * 6, l, 2.5);
      }
    }
  }
}

/** Normal tangente (Sobel sobre a altura, envolvendo as bordas). */
function normalDaAltura(dadosAltura, forca) {
  const { canvas, ctx } = criarCanvas(LADO);
  const saida = ctx.createImageData(LADO, LADO);
  const h = (x, y) => dadosAltura[(((y + LADO) % LADO) * LADO + ((x + LADO) % LADO)) * 4] / 255;
  for (let y = 0; y < LADO; y += 1) {
    for (let x = 0; x < LADO; x += 1) {
      const dx = (h(x + 1, y - 1) + 2 * h(x + 1, y) + h(x + 1, y + 1) - h(x - 1, y - 1) - 2 * h(x - 1, y) - h(x - 1, y + 1)) * forca;
      const dy = (h(x - 1, y + 1) + 2 * h(x, y + 1) + h(x + 1, y + 1) - h(x - 1, y - 1) - 2 * h(x, y - 1) - h(x + 1, y - 1)) * forca;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const k = (y * LADO + x) * 4;
      saida.data[k] = (-dx * inv * 0.5 + 0.5) * 255;
      // Canvas cresce para baixo; normal map do three espera +Y para cima da textura.
      saida.data[k + 1] = (dy * inv * 0.5 + 0.5) * 255;
      saida.data[k + 2] = (inv * 0.5 + 0.5) * 255;
      saida.data[k + 3] = 255;
    }
  }
  ctx.putImageData(saida, 0, 0);
  return canvas;
}

/**
 * Cor (cinza: o tom vem do material e da pintura) e rugosidade a partir da altura: frisos
 * escuros com sujeira acumulada, chapas com variação leve, escorridos verticais finos.
 */
function corERugosidade(dadosAltura, sorteio) {
  const cor = criarCanvas(LADO);
  const rug = criarCanvas(LADO);
  const dc = cor.ctx.createImageData(LADO, LADO);
  const dr = rug.ctx.createImageData(LADO, LADO);
  for (let i = 0; i < LADO * LADO; i += 1) {
    const h = dadosAltura[i * 4] / 255;
    const friso = 1 - Math.min(1, Math.max(0, (h - 0.2) / 0.45));
    const c = 246 - friso * 120;
    dc.data[i * 4] = c;
    dc.data[i * 4 + 1] = c;
    dc.data[i * 4 + 2] = c;
    dc.data[i * 4 + 3] = 255;
    const r = 120 + friso * 110;
    dr.data[i * 4 + 1] = r;
    dr.data[i * 4 + 3] = 255;
  }
  cor.ctx.putImageData(dc, 0, 0);
  rug.ctx.putImageData(dr, 0, 0);
  // Escorridos e manchas suaves por cima (envolvendo a borda vertical).
  for (let i = 0; i < 26; i += 1) {
    const x = sorteio() * LADO;
    const y = sorteio() * LADO;
    const comprimento = 30 + sorteio() * 140;
    const alfa = 0.03 + sorteio() * 0.06;
    for (const dy of [-LADO, 0]) {
      const g = cor.ctx.createLinearGradient(0, y + dy, 0, y + dy + comprimento);
      g.addColorStop(0, `rgba(60,55,50,${alfa})`);
      g.addColorStop(1, "rgba(60,55,50,0)");
      cor.ctx.fillStyle = g;
      cor.ctx.fillRect(x, y + dy, 1.5 + sorteio() * 2.5, comprimento);
    }
  }
  for (let i = 0; i < 40; i += 1) {
    const x = sorteio() * LADO;
    const y = sorteio() * LADO;
    const r = 20 + sorteio() * 70;
    const g = rug.ctx.createRadialGradient(x, y, 0, x, y, r);
    const v = sorteio() < 0.5 ? "0,90,0" : "0,170,0";
    g.addColorStop(0, `rgba(${v},0.12)`);
    g.addColorStop(1, `rgba(${v},0)`);
    rug.ctx.fillStyle = g;
    rug.ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return { cor: cor.canvas, rugosidade: rug.canvas };
}

/* ---------------- decalques ---------------- */

/** Regiões do atlas (u0, v0, u1, v1 em 0..1, v de baixo para cima) e proporção largura/altura. */
export const DECALQUES = {
  matricula: { caixa: [0, 0.75, 0.5, 1], proporcao: 4 },
  nome: { caixa: [0.5, 0.75, 1, 1], proporcao: 4 },
  divisas: { caixa: [0, 0.5, 0.5, 0.75], proporcao: 4 },
  perigo: { caixa: [0.5, 0.5, 1, 0.75], proporcao: 4 },
  naoPise: { caixa: [0, 0.25, 0.25, 0.5], proporcao: 2 },
  emblema: { caixa: [0.25, 0.25, 0.375, 0.5], proporcao: 1 },
  setaResgate: { caixa: [0.375, 0.25, 0.625, 0.5], proporcao: 2 },
  numero: { caixa: [0.625, 0.25, 0.75, 0.5], proporcao: 1 },
};

const LARGURA_ATLAS = 2048;
const ALTURA_ATLAS = 1024;

function retanguloAtlas(nome) {
  const [u0, v0, u1, v1] = DECALQUES[nome].caixa;
  return { x: u0 * LARGURA_ATLAS, y: (1 - v1) * ALTURA_ATLAS, l: (u1 - u0) * LARGURA_ATLAS, a: (v1 - v0) * ALTURA_ATLAS };
}

const GRAFITE = "#2b2e33";
const LARANJA = "#e8641e";

function desenharDecalques(ctx) {
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  let r = retanguloAtlas("matricula");
  ctx.fillStyle = GRAFITE;
  ctx.font = `900 ${r.a * 0.62}px "Segoe UI", Arial, sans-serif`;
  ctx.fillText("JM-01", r.x + r.l / 2, r.y + r.a / 2, r.l * 0.94);

  r = retanguloAtlas("nome");
  ctx.font = `italic 800 ${r.a * 0.42}px "Segoe UI", Arial, sans-serif`;
  ctx.fillStyle = LARANJA;
  ctx.fillText("ESTRELA DE FOGO", r.x + r.l / 2, r.y + r.a * 0.42, r.l * 0.94);
  ctx.fillStyle = GRAFITE;
  ctx.fillRect(r.x + r.l * 0.08, r.y + r.a * 0.78, r.l * 0.84, r.a * 0.05);

  // Divisas laranja com fio grafite.
  r = retanguloAtlas("divisas");
  for (let i = 0; i < 3; i += 1) {
    const x = r.x + r.l * (0.08 + i * 0.22);
    const larg = r.l * 0.13;
    ctx.fillStyle = i === 2 ? GRAFITE : LARANJA;
    ctx.beginPath();
    ctx.moveTo(x, r.y + r.a * 0.08);
    ctx.lineTo(x + larg, r.y + r.a * 0.08);
    ctx.lineTo(x + larg + r.a * 0.42, r.y + r.a * 0.5);
    ctx.lineTo(x + larg, r.y + r.a * 0.92);
    ctx.lineTo(x, r.y + r.a * 0.92);
    ctx.lineTo(x + r.a * 0.42, r.y + r.a * 0.5);
    ctx.closePath();
    ctx.fill();
  }

  // Faixa zebrada de perigo.
  r = retanguloAtlas("perigo");
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y + r.a * 0.2, r.l, r.a * 0.6);
  ctx.clip();
  ctx.fillStyle = "#f2b81c";
  ctx.fillRect(r.x, r.y, r.l, r.a);
  ctx.fillStyle = "#1c1c1e";
  for (let x = r.x - r.a; x < r.x + r.l + r.a; x += r.a * 0.5) {
    ctx.beginPath();
    ctx.moveTo(x, r.y + r.a);
    ctx.lineTo(x + r.a * 0.25, r.y + r.a);
    ctx.lineTo(x + r.a * 0.85, r.y);
    ctx.lineTo(x + r.a * 0.6, r.y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  r = retanguloAtlas("naoPise");
  ctx.strokeStyle = GRAFITE;
  ctx.lineWidth = 6;
  ctx.strokeRect(r.x + 10, r.y + 10, r.l - 20, r.a - 20);
  ctx.fillStyle = GRAFITE;
  ctx.font = `800 ${r.a * 0.26}px "Segoe UI", Arial, sans-serif`;
  ctx.fillText("NÃO PISE", r.x + r.l / 2, r.y + r.a / 2, r.l * 0.86);

  // Emblema: anel laranja, estrela de quatro pontas e órbita.
  r = retanguloAtlas("emblema");
  const cx = r.x + r.l / 2;
  const cy = r.y + r.a / 2;
  const raio = r.l * 0.44;
  ctx.fillStyle = GRAFITE;
  ctx.beginPath();
  ctx.arc(cx, cy, raio, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = LARANJA;
  ctx.lineWidth = raio * 0.12;
  ctx.beginPath();
  ctx.arc(cx, cy, raio * 0.86, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#f4f4f2";
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const ang = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 === 0 ? raio * 0.62 : raio * 0.17;
    ctx.lineTo(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#5cc8ff";
  ctx.lineWidth = raio * 0.05;
  ctx.beginPath();
  ctx.ellipse(cx, cy, raio * 0.7, raio * 0.24, -0.5, 0, Math.PI * 2);
  ctx.stroke();

  // Seta de resgate (abertura da capota).
  r = retanguloAtlas("setaResgate");
  ctx.fillStyle = LARANJA;
  ctx.beginPath();
  ctx.moveTo(r.x + r.l * 0.1, r.y + r.a * 0.35);
  ctx.lineTo(r.x + r.l * 0.62, r.y + r.a * 0.35);
  ctx.lineTo(r.x + r.l * 0.62, r.y + r.a * 0.18);
  ctx.lineTo(r.x + r.l * 0.9, r.y + r.a * 0.5);
  ctx.lineTo(r.x + r.l * 0.62, r.y + r.a * 0.82);
  ctx.lineTo(r.x + r.l * 0.62, r.y + r.a * 0.65);
  ctx.lineTo(r.x + r.l * 0.1, r.y + r.a * 0.65);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f4f4f2";
  ctx.font = `800 ${r.a * 0.18}px "Segoe UI", Arial, sans-serif`;
  ctx.fillText("RESGATE", r.x + r.l * 0.42, r.y + r.a * 0.5, r.l * 0.5);

  r = retanguloAtlas("numero");
  ctx.fillStyle = GRAFITE;
  ctx.font = `900 ${r.a * 0.7}px "Segoe UI", Arial, sans-serif`;
  ctx.fillText("01", r.x + r.l / 2, r.y + r.a * 0.54);
}

/**
 * @returns {{ mapa: THREE.Texture, normal: THREE.Texture, rugosidade: THREE.Texture,
 *   decalques: THREE.Texture, liberar: () => void }}
 */
export function criarTexturasCasco() {
  const sorteio = criarSorteio(7001);
  const paineis = subdividirPaineis(sorteio);
  const altura = criarCanvas(LADO);
  desenharAltura(altura.ctx, paineis, sorteio);
  const dadosAltura = altura.ctx.getImageData(0, 0, LADO, LADO).data;
  const { cor, rugosidade } = corERugosidade(dadosAltura, sorteio);
  const mapa = texturaDe(cor, { cor: true });
  const normal = texturaDe(normalDaAltura(dadosAltura, 2.2), { cor: false });
  const rug = texturaDe(rugosidade, { cor: false });

  const atlas = criarCanvas(LARGURA_ATLAS, ALTURA_ATLAS);
  desenharDecalques(atlas.ctx);
  const decalques = texturaDe(atlas.canvas, { cor: true, repetir: false });

  return {
    mapa,
    normal,
    rugosidade: rug,
    decalques,
    liberar() {
      for (const t of [mapa, normal, rug, decalques]) t.dispose();
    },
  };
}
