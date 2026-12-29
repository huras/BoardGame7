import {
  ALTURA_DESIGN,
  CHAVES_ARTICULACAO,
  LARGURA_DESIGN,
  SEGMENTOS_OSSO,
} from "./dados.js";
import { anguloDe, distancia } from "./utilitarios.js";

const CORES = {
  fundoA: "#07121c",
  fundoB: "#0a1a28",
  grade: "rgba(126, 200, 240, 0.05)",
  gradeForte: "rgba(126, 200, 240, 0.1)",
  osso: ["#c8a060", "#e8c888", "#9a7840"],
  ossoHover: ["#d8c070", "#ffe8a0", "#b09050"],
  ossoAtivo: ["#7ec8f0", "#c8e8ff", "#4a98c0"],
  junta: "#f0a860",
  juntaHover: "#ffd090",
  juntaAtiva: "#a8e0ff",
  juntaMiolo: "#1a2838",
  sombra: "rgba(2, 8, 15, 0.55)",
  halo: "rgba(126, 200, 240, 0.22)",
  texto: "rgba(200, 232, 255, 0.75)",
};

function desenharGrade(ctx, cam) {
  const passo = 50;
  const x0 = Math.floor((-cam.ox / cam.escala) / passo) * passo;
  const y0 = Math.floor((-cam.oy / cam.escala) / passo) * passo;
  const x1 = x0 + cam.largura / cam.escala + passo * 2;
  const y1 = y0 + cam.altura / cam.escala + passo * 2;

  ctx.beginPath();
  for (let x = x0; x <= x1; x += passo) {
    ctx.moveTo(x, y0);
    ctx.lineTo(x, y1);
  }
  for (let y = y0; y <= y1; y += passo) {
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
  }
  ctx.strokeStyle = CORES.grade;
  ctx.lineWidth = 1 / cam.escala;
  ctx.stroke();

  // Cruz central do design
  ctx.beginPath();
  ctx.moveTo(LARGURA_DESIGN * 0.5, 0);
  ctx.lineTo(LARGURA_DESIGN * 0.5, ALTURA_DESIGN);
  ctx.moveTo(0, ALTURA_DESIGN * 0.5);
  ctx.lineTo(LARGURA_DESIGN, ALTURA_DESIGN * 0.5);
  ctx.strokeStyle = CORES.gradeForte;
  ctx.lineWidth = 1.2 / cam.escala;
  ctx.stroke();
}

function tracarCapsula(ctx, ax, ay, bx, by, raioA, raioB) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const ang = Math.atan2(dy, dx);

  ctx.beginPath();
  ctx.moveTo(ax + nx * raioA, ay + ny * raioA);
  ctx.lineTo(bx + nx * raioB, by + ny * raioB);
  ctx.arc(bx, by, raioB, ang - Math.PI / 2, ang + Math.PI / 2);
  ctx.lineTo(ax - nx * raioA, ay - ny * raioA);
  ctx.arc(ax, ay, raioA, ang + Math.PI / 2, ang - Math.PI / 2);
  ctx.closePath();
}

function desenharOsso(ctx, a, b, espessura, estado, escala) {
  const len = distancia(a.x, a.y, b.x, b.y);
  if (len < 0.5) return;

  const rA = espessura * 0.55;
  const rB = espessura * 0.38;
  const cores =
    estado === "ativo"
      ? CORES.ossoAtivo
      : estado === "hover"
        ? CORES.ossoHover
        : CORES.osso;

  // Sombra suave
  ctx.save();
  ctx.translate(2.2 / escala, 3.2 / escala);
  tracarCapsula(ctx, a.x, a.y, b.x, b.y, rA, rB);
  ctx.fillStyle = CORES.sombra;
  ctx.fill();
  ctx.restore();

  const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
  grad.addColorStop(0, cores[0]);
  grad.addColorStop(0.45, cores[1]);
  grad.addColorStop(1, cores[2]);

  tracarCapsula(ctx, a.x, a.y, b.x, b.y, rA, rB);
  ctx.fillStyle = grad;
  ctx.fill();

  // Highlight ao longo do eixo
  const ang = anguloDe(a.x, a.y, b.x, b.y);
  const hx = Math.cos(ang - Math.PI / 2);
  const hy = Math.sin(ang - Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(a.x + hx * rA * 0.35, a.y + hy * rA * 0.35);
  ctx.lineTo(b.x + hx * rB * 0.35, b.y + hy * rB * 0.35);
  ctx.strokeStyle = "rgba(255, 245, 220, 0.35)";
  ctx.lineWidth = Math.max(1, espessura * 0.18);
  ctx.lineCap = "round";
  ctx.stroke();

  if (estado !== "idle") {
    tracarCapsula(ctx, a.x, a.y, b.x, b.y, rA + 2.5 / escala, rB + 2 / escala);
    ctx.strokeStyle = estado === "ativo" ? "rgba(168, 224, 255, 0.85)" : "rgba(255, 220, 140, 0.55)";
    ctx.lineWidth = 1.4 / escala;
    ctx.stroke();
  }
}

function desenharJunta(ctx, p, estado, escala, eEfeito) {
  const base = eEfeito ? 9.5 : 7.5;
  const mult = estado === "ativo" ? 1.28 : estado === "hover" ? 1.12 : 1;
  const r = Math.max(4.5, (base * mult) / Math.max(0.55, Math.sqrt(escala)));

  if (estado !== "idle") {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 5 / escala, 0, Math.PI * 2);
    ctx.fillStyle = CORES.halo;
    ctx.fill();
  }

  const cor =
    estado === "ativo"
      ? CORES.juntaAtiva
      : estado === "hover"
        ? CORES.juntaHover
        : CORES.junta;

  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(
    p.x - r * 0.35,
    p.y - r * 0.4,
    r * 0.1,
    p.x,
    p.y,
    r
  );
  g.addColorStop(0, "#fff6e8");
  g.addColorStop(0.35, cor);
  g.addColorStop(1, CORES.juntaMiolo);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "rgba(6, 16, 24, 0.9)";
  ctx.lineWidth = Math.max(1, 1.15 / escala);
  ctx.stroke();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ pose, hoverJunta, hoverOsso, ativoJunta, ativoOsso, rotuloHover, mostrarGrade, modoIk }} cena
 * @param {{ ox, oy, escala, largura, altura, dpr }} cam
 */
export function renderizarCena(ctx, cena, cam) {
  const { largura, altura, dpr, ox, oy, escala } = cam;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, largura, altura);

  const bg = ctx.createLinearGradient(0, 0, 0, altura);
  bg.addColorStop(0, CORES.fundoB);
  bg.addColorStop(1, CORES.fundoA);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, largura, altura);

  // Vinheta
  const vig = ctx.createRadialGradient(
    largura * 0.5,
    altura * 0.42,
    Math.min(largura, altura) * 0.2,
    largura * 0.5,
    altura * 0.5,
    Math.max(largura, altura) * 0.72
  );
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.45)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, largura, altura);

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(escala, escala);

  if (cena.mostrarGrade) desenharGrade(ctx, cam);

  const pose = cena.pose;
  for (const seg of SEGMENTOS_OSSO) {
    const a = pose[seg.a];
    const b = pose[seg.b];
    if (!a || !b) continue;
    let estado = "idle";
    if (cena.ativoOsso === seg.id) estado = "ativo";
    else if (cena.hoverOsso === seg.id) estado = "hover";
    desenharOsso(ctx, a, b, seg.espessura, estado, escala);
  }

  const efeitos = new Set(["maoE", "maoD", "peE", "peD", "cabeca"]);
  for (const chave of CHAVES_ARTICULACAO) {
    const p = pose[chave];
    if (!p) continue;
    let estado = "idle";
    if (cena.ativoJunta === chave) estado = "ativo";
    else if (cena.hoverJunta === chave) estado = "hover";
    desenharJunta(ctx, p, estado, escala, efeitos.has(chave));
  }

  if (cena.rotuloHover) {
    const { x, y, texto } = cena.rotuloHover;
    ctx.font = `${13 / escala}px "Nunito Sans", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    const padX = 8 / escala;
    const padY = 5 / escala;
    const metrics = ctx.measureText(texto);
    const tw = metrics.width;
    const th = 14 / escala;
    const bx = x;
    const by = y - 14 / escala;
    const rx = bx - tw / 2 - padX;
    const ry = by - th - padY;
    const rw = tw + padX * 2;
    const rh = th + padY * 2;
    const rr = 4 / escala;
    ctx.beginPath();
    ctx.moveTo(rx + rr, ry);
    ctx.arcTo(rx + rw, ry, rx + rw, ry + rh, rr);
    ctx.arcTo(rx + rw, ry + rh, rx, ry + rh, rr);
    ctx.arcTo(rx, ry + rh, rx, ry, rr);
    ctx.arcTo(rx, ry, rx + rw, ry, rr);
    ctx.closePath();
    ctx.fillStyle = "rgba(6, 16, 24, 0.72)";
    ctx.fill();
    ctx.fillStyle = CORES.texto;
    ctx.fillText(texto, bx, by);
  }

  ctx.restore();

  // Badge de modo
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.font = '600 12px "Nunito Sans", sans-serif';
  ctx.fillStyle = "rgba(155, 184, 204, 0.85)";
  const modo = cena.modoIk ? "IK · arraste mãos / pés" : "FK · gire articulações";
  ctx.fillText(modo, 16, altura - 16);
  ctx.restore();
}

export function criarCameraPadrao(largura, altura) {
  const margem = 0.88;
  const escala = Math.min(
    (largura * margem) / LARGURA_DESIGN,
    (altura * margem) / ALTURA_DESIGN
  );
  return {
    ox: (largura - LARGURA_DESIGN * escala) * 0.5,
    oy: (altura - ALTURA_DESIGN * escala) * 0.5,
    escala,
  };
}
