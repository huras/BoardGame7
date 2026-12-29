import { LAYOUT_OLHO, TEMAS_IRIS } from "./constantes.js";

function clamp01(v) {
  return Math.min(1, Math.max(0, v));
}

/**
 * Contorno estilo referência: amêndoa larga, canto externo alado,
 * inferior mais raso. abertura controla a altura da pálpebra superior.
 */
function tracarAbertura(ctx, cx, cy, rx, ry, abertura, inverter) {
  const ab = Math.max(0.001, clamp01(abertura));
  const f = inverter ? -1 : 1;
  const yTopo = cy - ry * (0.12 + 0.88 * ab);
  const yBase = cy + ry * 0.72;
  const rxE = rx * (1 + (1 - ab) * 0.025);

  ctx.beginPath();
  ctx.moveTo(cx - rxE * 0.95 * f, cy + ry * 0.02);
  ctx.bezierCurveTo(
    cx - rxE * 0.5 * f,
    yTopo - ry * 0.05,
    cx + rxE * 0.15 * f,
    yTopo - ry * 0.1,
    cx + rxE * 0.88 * f,
    yTopo + ry * 0.22
  );
  ctx.quadraticCurveTo(
    cx + rxE * 1.08 * f,
    cy - ry * 0.05 * ab,
    cx + rxE * 1.0 * f,
    cy + ry * 0.22 * ab
  );
  ctx.bezierCurveTo(
    cx + rxE * 0.7 * f,
    yBase - ry * 0.05,
    cx - rxE * 0.1 * f,
    yBase + ry * 0.06,
    cx - rxE * 0.95 * f,
    cy + ry * 0.02
  );
  ctx.closePath();
}

/** Íris gem-like: oval vertical com lados levemente achatados */
function caminhoIris(ctx, ix, iy, rx, ry) {
  ctx.beginPath();
  ctx.moveTo(ix, iy - ry);
  ctx.bezierCurveTo(
    ix + rx * 0.92,
    iy - ry * 0.72,
    ix + rx,
    iy - ry * 0.2,
    ix + rx * 0.96,
    iy + ry * 0.15
  );
  ctx.bezierCurveTo(
    ix + rx * 0.88,
    iy + ry * 0.75,
    ix + rx * 0.45,
    iy + ry,
    ix,
    iy + ry
  );
  ctx.bezierCurveTo(
    ix - rx * 0.45,
    iy + ry,
    ix - rx * 0.88,
    iy + ry * 0.75,
    ix - rx * 0.96,
    iy + ry * 0.15
  );
  ctx.bezierCurveTo(
    ix - rx,
    iy - ry * 0.2,
    ix - rx * 0.92,
    iy - ry * 0.72,
    ix,
    iy - ry
  );
  ctx.closePath();
}

function desenharIris(ctx, ix, iy, rx, ry, tema, olharX, olharY, brilhos, ab) {
  // squash vertical leve durante o blink
  const squash = 0.88 + 0.12 * ab;
  const irx = rx;
  const iry = ry * squash;
  const ox = olharX * irx * 0.45;
  const oy = olharY * iry * 0.4;

  ctx.save();
  caminhoIris(ctx, ix + ox * 0.15, iy + oy * 0.1, irx, iry);
  ctx.clip();

  // gradiente vertical: escuro no topo → claro embaixo (como a ref)
  const grad = ctx.createLinearGradient(ix, iy - iry, ix, iy + iry);
  grad.addColorStop(0, tema.topo);
  grad.addColorStop(0.42, tema.medio);
  grad.addColorStop(0.78, tema.base);
  grad.addColorStop(1, tema.base);
  ctx.fillStyle = grad;
  ctx.fillRect(ix - irx * 1.2, iy - iry * 1.2, irx * 2.4, iry * 2.4);

  // sombra superior interna (profundidade)
  const sombra = ctx.createLinearGradient(ix, iy - iry, ix, iy);
  sombra.addColorStop(0, "rgba(0,0,0,0.55)");
  sombra.addColorStop(0.55, "rgba(0,0,0,0.12)");
  sombra.addColorStop(1, "transparent");
  ctx.fillStyle = sombra;
  ctx.fillRect(ix - irx * 1.2, iy - iry * 1.2, irx * 2.4, iry * 1.3);

  // limbal ring
  caminhoIris(ctx, ix + ox * 0.15, iy + oy * 0.1, irx * 0.98, iry * 0.98);
  ctx.strokeStyle = tema.limbo;
  ctx.lineWidth = Math.max(2, irx * 0.07);
  ctx.stroke();

  // pupila oval vertical
  const px = ix + ox;
  const py = iy + oy * 0.85;
  const prx = irx * LAYOUT_OLHO.escalaPupilaX;
  const pry = iry * LAYOUT_OLHO.escalaPupilaY;
  ctx.beginPath();
  ctx.ellipse(px, py, prx, pry, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#050308";
  ctx.fill();

  if (brilhos) {
    // highlight secundário suave (inferior)
    ctx.globalAlpha = 0.4;
    const g2 = ctx.createRadialGradient(
      px + irx * 0.15,
      py + iry * 0.35,
      0,
      px + irx * 0.15,
      py + iry * 0.35,
      irx * 0.45
    );
    g2.addColorStop(0, "#ffffff");
    g2.addColorStop(1, "transparent");
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.ellipse(
      px + irx * 0.12,
      py + iry * 0.38,
      irx * 0.28,
      iry * 0.2,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // highlight principal — círculo crisp no topo (sobre a pupila)
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#ffffff";
    const hx = px - prx * 0.15;
    const hy = py - pry * 0.55;
    const hr = Math.max(prx, pry) * 1.15;
    ctx.beginPath();
    ctx.arc(hx, hy, hr, 0, Math.PI * 2);
    ctx.fill();

    // micro brilho
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.arc(px + prx * 0.9, py + pry * 0.5, hr * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.restore();

  // contorno limbal por fora do clip
  caminhoIris(ctx, ix + ox * 0.15, iy + oy * 0.1, irx, iry);
  ctx.strokeStyle = "rgba(8,4,12,0.85)";
  ctx.lineWidth = Math.max(1.5, irx * 0.045);
  ctx.stroke();
}

/**
 * Delineador superior grosso + asa + 2–3 espinhos de cílio (ref manga).
 */
function desenharPalpebraSuperior(ctx, cx, cy, rx, ry, abertura, inverter) {
  const ab = clamp01(abertura);
  if (ab < 0.04) return;

  const f = inverter ? -1 : 1;
  const yTopo = cy - ry * (0.12 + 0.88 * ab);
  const espessura = Math.max(3, ry * 0.22);

  ctx.save();
  ctx.fillStyle = "#0a0610";
  ctx.strokeStyle = "#0a0610";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // corpo do delineador (faixa sólida)
  ctx.beginPath();
  // borda inferior do delineador (encosta na íris)
  ctx.moveTo(cx - rx * 0.95 * f, cy + ry * 0.02);
  ctx.bezierCurveTo(
    cx - rx * 0.5 * f,
    yTopo + espessura * 0.15,
    cx + rx * 0.2 * f,
    yTopo + espessura * 0.35,
    cx + rx * 0.88 * f,
    yTopo + ry * 0.28
  );
  // asa
  ctx.lineTo(cx + rx * 1.14 * f, cy - ry * 0.02);
  ctx.lineTo(cx + rx * 1.02 * f, cy - ry * 0.18 * ab - espessura * 0.35);
  // borda superior do delineador
  ctx.bezierCurveTo(
    cx + rx * 0.35 * f,
    yTopo - espessura * 0.85,
    cx - rx * 0.45 * f,
    yTopo - espessura * 0.55,
    cx - rx * 0.95 * f,
    cy - espessura * 0.15
  );
  ctx.closePath();
  ctx.fill();

  // espinhos de cílio no canto externo (2–3 triângulos)
  if (ab > 0.25) {
    const baseX = cx + rx * 0.72 * f;
    const baseY = yTopo + ry * 0.08;
    const spikes = [
      { dx: 0.08, dy: -0.42, w: 0.07 },
      { dx: 0.22, dy: -0.38, w: 0.065 },
      { dx: 0.36, dy: -0.28, w: 0.055 },
    ];
    for (const s of spikes) {
      const bx = baseX + rx * s.dx * f;
      const by = baseY + ry * 0.05;
      const tipX = bx + rx * 0.04 * f;
      const tipY = by + ry * s.dy;
      const half = rx * s.w;
      ctx.beginPath();
      ctx.moveTo(bx - half * f * 0.3, by);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(bx + half * f, by + ry * 0.04);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}

function desenharLinhaInferior(ctx, cx, cy, rx, ry, abertura, inverter) {
  const ab = clamp01(abertura);
  if (ab < 0.05) return;
  const f = inverter ? -1 : 1;
  const y = cy + ry * 0.7;

  ctx.save();
  ctx.strokeStyle = "rgba(12, 8, 14, 0.85)";
  ctx.lineWidth = Math.max(1.2, ry * 0.035);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.85 * f, cy + ry * 0.08);
  ctx.bezierCurveTo(
    cx - rx * 0.2 * f,
    y + ry * 0.04,
    cx + rx * 0.45 * f,
    y - ry * 0.02,
    cx + rx * 0.92 * f,
    cy + ry * 0.18 * ab
  );
  ctx.stroke();
  ctx.restore();
}

function desenharSobrancelha(ctx, cx, cy, rx, ry, inverter) {
  const f = inverter ? -1 : 1;
  ctx.save();
  ctx.strokeStyle = "rgba(14, 10, 18, 0.9)";
  ctx.lineWidth = Math.max(1.4, ry * 0.045);
  ctx.lineCap = "round";
  ctx.beginPath();
  const y = cy - ry * 1.55;
  ctx.moveTo(cx - rx * 0.75 * f, y + ry * 0.12);
  ctx.quadraticCurveTo(
    cx - rx * 0.05 * f,
    y - ry * 0.15,
    cx + rx * 0.7 * f,
    y + ry * 0.08
  );
  ctx.stroke();
  ctx.restore();
}

function desenharFranja(ctx, cx, cy, rx, ry, inverter) {
  const f = inverter ? -1 : 1;
  ctx.save();
  ctx.strokeStyle = "rgba(10, 8, 14, 0.92)";
  ctx.lineCap = "round";
  const mechas = [
    { x: -0.55, y0: -1.9, y1: -0.55, w: 2.2 },
    { x: -0.15, y0: -2.05, y1: -0.35, w: 2.6 },
    { x: 0.25, y0: -1.95, y1: -0.48, w: 2.0 },
  ];
  for (const m of mechas) {
    ctx.lineWidth = m.w;
    ctx.beginPath();
    const x0 = cx + rx * m.x * f;
    ctx.moveTo(x0, cy + ry * m.y0);
    ctx.quadraticCurveTo(
      x0 + rx * 0.08 * f,
      cy + ry * ((m.y0 + m.y1) * 0.5),
      x0 + rx * 0.04 * f,
      cy + ry * m.y1
    );
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Desenha um olho no estilo da referência manga.
 */
export function desenharOlho(ctx, params) {
  const {
    cx,
    cy,
    rx,
    ry,
    abertura,
    olharX,
    olharY,
    temaChave,
    inverter = false,
    cilios = true,
    brilhos = true,
    sobrancelha = true,
    franja = true,
  } = params;

  const tema = TEMAS_IRIS[temaChave] || TEMAS_IRIS.ametista;
  const ab = clamp01(abertura);

  // sobrancelha atrás / acima
  if (sobrancelha) desenharSobrancelha(ctx, cx, cy, rx, ry, inverter);

  ctx.save();
  tracarAbertura(ctx, cx, cy, rx, ry, Math.max(ab, 0.001), inverter);
  ctx.clip();

  // esclera limpa (quase só a íris aparece na ref)
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(cx - rx * 1.3, cy - ry * 1.3, rx * 2.6, ry * 2.6);

  // sombra leve sob a pálpebra
  const sombra = ctx.createLinearGradient(
    cx,
    cy - ry * ab,
    cx,
    cy + ry * 0.15
  );
  sombra.addColorStop(0, "rgba(0,0,0,0.22)");
  sombra.addColorStop(0.5, "rgba(0,0,0,0.05)");
  sombra.addColorStop(1, "transparent");
  ctx.fillStyle = sombra;
  ctx.fillRect(cx - rx * 1.3, cy - ry * 1.3, rx * 2.6, ry * 1.5);

  const irx = rx * LAYOUT_OLHO.escalaIrisX;
  const iry = ry * LAYOUT_OLHO.escalaIrisY;
  const iy = cy + ry * 0.02;
  desenharIris(ctx, cx, iy, irx, iry, tema, olharX, olharY, brilhos, ab);

  ctx.restore();

  // linha inferior delicada
  desenharLinhaInferior(ctx, cx, cy, rx, ry, ab, inverter);

  // delineador + cílios por cima do clip
  if (cilios) {
    desenharPalpebraSuperior(ctx, cx, cy, rx, ry, ab, inverter);
  }

  // linha fechada quando quase fechado
  if (ab < 0.18) {
    ctx.save();
    ctx.globalAlpha = 1 - ab / 0.18;
    ctx.strokeStyle = "#0a0610";
    ctx.lineWidth = Math.max(2.5, ry * 0.1);
    ctx.lineCap = "round";
    const f = inverter ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(cx - rx * 0.95 * f, cy + ry * 0.02);
    ctx.quadraticCurveTo(
      cx,
      cy + ry * 0.12,
      cx + rx * 1.05 * f,
      cy - ry * 0.02
    );
    ctx.stroke();
    ctx.restore();
  }

  if (franja) desenharFranja(ctx, cx, cy, rx, ry, inverter);
}

export function desenharParOlhos(ctx, largura, altura, estado) {
  const { aberturaEsq, aberturaDir, olhar, tema, cilios, brilhos, aberturaBase } =
    estado;

  const menor = Math.min(largura, altura);
  const rx = menor * 0.195;
  const ry = rx / LAYOUT_OLHO.razaoOrbita;
  const gap = rx * LAYOUT_OLHO.espacoEntre;
  const cx = largura * 0.5;
  const cy = altura * 0.5;

  // fundo neutro (sem glow colorido — mais próximo da ref)
  ctx.save();
  const glow = ctx.createRadialGradient(cx, cy, rx * 0.3, cx, cy, gap * 1.8);
  glow.addColorStop(0, "rgba(255,255,255,0.04)");
  glow.addColorStop(1, "transparent");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, largura, altura);
  ctx.restore();

  // ponte do nariz (traço sutil da ref)
  ctx.save();
  ctx.strokeStyle = "rgba(30, 24, 36, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx, cy + ry * 0.15);
  ctx.lineTo(cx, cy + ry * 0.55);
  ctx.stroke();
  ctx.restore();

  const abE = aberturaBase * aberturaEsq;
  const abD = aberturaBase * aberturaDir;

  desenharOlho(ctx, {
    cx: cx - gap * 0.5,
    cy,
    rx,
    ry,
    abertura: abE,
    olharX: olhar.x,
    olharY: olhar.y,
    temaChave: tema,
    inverter: false,
    cilios,
    brilhos,
  });

  desenharOlho(ctx, {
    cx: cx + gap * 0.5,
    cy,
    rx,
    ry,
    abertura: abD,
    olharX: olhar.x,
    olharY: olhar.y,
    temaChave: tema,
    inverter: true,
    cilios,
    brilhos,
  });
}
