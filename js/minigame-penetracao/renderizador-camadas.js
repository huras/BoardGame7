import { grausParaRadianos } from "./utilitarios.js";
import { obterCirculosMascara } from "./motor-mascara.js";

const camadaPenis = document.createElement("canvas");
const ctxPenis = camadaPenis.getContext("2d");

function garantirCanvas(canvas, largura, altura, dpr) {
  const w = Math.max(1, Math.floor(largura * dpr));
  const h = Math.max(1, Math.floor(altura * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}

export function calcularEncaixeCena(img, larguraCanvas, alturaCanvas) {
  if (!img) {
    return { x: 0, y: 0, largura: 0, altura: 0, escala: 1 };
  }
  const escala = Math.min(
    larguraCanvas / img.naturalWidth,
    alturaCanvas / img.naturalHeight
  );
  const largura = img.naturalWidth * escala;
  const altura = img.naturalHeight * escala;
  return {
    x: (larguraCanvas - largura) / 2,
    y: (alturaCanvas - altura) / 2,
    largura,
    altura,
    escala,
  };
}

/** Retângulo da mulher no espaço de design (escala de arte = 1). */
export function obterRetanguloMulher(mulherImg, mulher, escalaArte = 1) {
  if (!mulherImg || !escalaArte) {
    return { x: mulher.x, y: mulher.y, largura: 0, altura: 0 };
  }
  return {
    x: mulher.x,
    y: mulher.y,
    largura: mulherImg.naturalWidth * escalaArte,
    altura: mulherImg.naturalHeight * escalaArte,
  };
}

/** Desenha a cena no espaço de design (0,0 → natural), uma vez. */
export function desenharCena(ctx, img, designLargura, designAltura) {
  if (!img) return;
  const w = designLargura || img.naturalWidth;
  const h = designAltura || img.naturalHeight;
  ctx.drawImage(img, 0, 0, w, h);
}

/**
 * Fundo: ocupa a altura útil da tela; na horizontal estica uma cópia
 * até cobrir o viewport (adapta a largura, sem repetir).
 * Parallax = deslocamento suave da janela de origem.
 * @param {number} [fatorParallax] 0 = scroll máximo na arte, 1 = sem scroll extra
 */
export function desenharCenaParallax(
  ctx,
  img,
  camera,
  fatorParallax = 0.68
) {
  if (!img || !camera) return;
  const bw = img.naturalWidth;
  const bh = img.naturalHeight;
  if (bw < 1 || bh < 1) return;

  const f = Math.min(1, Math.max(0, Number(fatorParallax) || 0));
  const pan = Number.isFinite(camera.panX) ? camera.panX : 0;
  const panMin = Number.isFinite(camera.panMin) ? camera.panMin : 0;
  const panMax = Number.isFinite(camera.panMax) ? camera.panMax : panMin;
  const vis = camera.visivel || {
    x: pan,
    y: 0,
    largura: camera.larguraVisivel || bw,
    altura: camera.alturaUtil || bh,
  };

  const destX = vis.x;
  const destW = Math.max(1, vis.largura || bw);
  const destH = Math.max(1, vis.altura || bh);
  const srcH = Math.min(bh, destH);

  // Scroll horizontal na arte conforme o pan (sem tile / sem buraco).
  const spanPan = Math.max(0, panMax - panMin);
  const t = spanPan > 0 ? (pan - panMin) / spanPan : 0;
  const folgaSrc = bw * (1 - f) * 0.35;
  const srcW = Math.max(1, bw - folgaSrc);
  const srcX = Math.min(bw - srcW, Math.max(0, t * folgaSrc));

  ctx.drawImage(img, srcX, 0, srcW, srcH, destX, 0, destW, destH);
}

/**
 * Desenha pênis + máscara no espaço de design.
 * O ctx de destino já deve estar com a câmera do mundo aplicada.
 */
export function desenharPenisComMascara(
  ctx,
  estado,
  penis,
  mascara,
  penisImg,
  desenho = null
) {
  const angulo = grausParaRadianos(penis.rotacaoGraus);
  const dirX = Math.cos(angulo);
  const dirY = Math.sin(angulo);
  const comprimento = desenho?.comprimento ?? penis.comprimento;
  const largura = desenho?.largura ?? penis.largura;
  const baseX = Number.isFinite(desenho?.x) ? desenho.x : penis.x;
  const baseY = Number.isFinite(desenho?.y) ? desenho.y : penis.y;
  const centroX = baseX + dirX * (comprimento / 2);
  const centroY = baseY + dirY * (comprimento / 2);

  const vis = estado.camera?.visivel;
  const margem = 120;
  const ox = vis ? vis.x - margem : 0;
  const oy = vis ? vis.y - margem : 0;
  const dw = vis ? vis.largura + margem * 2 : estado.designLargura || estado.largura;
  const dh = vis ? vis.altura + margem * 2 : estado.designAltura || estado.altura;

  garantirCanvas(camadaPenis, dw, dh, estado.dpr);
  ctxPenis.setTransform(estado.dpr, 0, 0, estado.dpr, 0, 0);
  ctxPenis.clearRect(0, 0, dw, dh);

  ctxPenis.save();
  ctxPenis.translate(centroX - ox, centroY - oy);
  // Arte: bolas embaixo / cabeça em cima → +90° alinha a cabeça com a direção da estocada.
  ctxPenis.rotate(angulo + Math.PI / 2);
  if (penisImg) {
    ctxPenis.drawImage(
      penisImg,
      -largura / 2,
      -comprimento / 2,
      largura,
      comprimento
    );
  } else {
    ctxPenis.fillStyle = penis.cor || "#f3c6a8";
    ctxPenis.beginPath();
    ctxPenis.roundRect(
      -largura / 2,
      -comprimento / 2,
      largura,
      comprimento,
      Math.min(16, largura / 2)
    );
    ctxPenis.fill();
  }
  ctxPenis.restore();

  const circulos = obterCirculosMascara(mascara);
  if (circulos.length > 0) {
    ctxPenis.globalCompositeOperation = "destination-out";
    for (const c of circulos) {
      ctxPenis.beginPath();
      ctxPenis.arc(c.x - ox, c.y - oy, c.raio, 0, Math.PI * 2);
      ctxPenis.fill();
    }
    ctxPenis.globalCompositeOperation = "source-over";
  }

  ctx.drawImage(camadaPenis, ox, oy, dw, dh);
}

function espessuraGuia(camera) {
  const s = camera?.escala > 0 ? camera.escala : 1;
  return Math.max(0.75, 2 / s);
}

function desenharPonto(
  ctx,
  x,
  y,
  corPreenchimento,
  raioTela = 6,
  camera = null,
  corBorda = "#0a1628"
) {
  const s = camera?.escala > 0 ? camera.escala : 1;
  const raio = raioTela / s;
  ctx.beginPath();
  ctx.arc(x, y, raio, 0, Math.PI * 2);
  ctx.fillStyle = corPreenchimento;
  ctx.fill();
  ctx.lineWidth = espessuraGuia(camera);
  ctx.strokeStyle = corBorda;
  ctx.stroke();
}

function poseTemEsqueletoCompleto(pose) {
  return Boolean(
    pose?.peEsquerdo &&
      pose?.peDireito &&
      pose?.joelhoEsquerdo &&
      pose?.joelhoDireito &&
      pose?.cintura &&
      pose?.pivo
  );
}

function desenharRotulo(ctx, x, y, texto, camera, opts = {}) {
  if (!texto) return;
  const s = camera?.escala > 0 ? camera.escala : 1;
  const tamanho = (opts.tamanhoTela ?? 11) / s;
  const dx = (opts.dxTela ?? 8) / s;
  const dy = (opts.dyTela ?? -8) / s;
  ctx.save();
  ctx.font = `600 ${tamanho}px "Nunito Sans", sans-serif`;
  ctx.textBaseline = "middle";
  ctx.textAlign = opts.alinhar || "left";
  ctx.lineWidth = Math.max(2 / s, tamanho * 0.22);
  ctx.strokeStyle = "rgba(6, 16, 24, 0.85)";
  ctx.fillStyle = opts.cor || "rgba(255, 255, 255, 0.92)";
  ctx.strokeText(texto, x + dx, y + dy);
  ctx.fillText(texto, x + dx, y + dy);
  ctx.restore();
}

function desenharOsso(ctx, a, b, cor, camera, nome = null) {
  if (!a || !b) return;
  ctx.strokeStyle = cor;
  ctx.lineWidth = Math.max(1, 3.5 / (camera?.escala || 1));
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  if (nome) {
    desenharRotulo(
      ctx,
      (a.x + b.x) * 0.5,
      (a.y + b.y) * 0.5,
      nome,
      camera,
      { dxTela: 6, dyTela: -6, tamanhoTela: 10, cor: cor }
    );
  }
}

function desenharArticulacao(ctx, ponto, cor, camera, nome, raioTela = 7) {
  if (!ponto) return;
  desenharPonto(ctx, ponto.x, ponto.y, cor, raioTela, camera);
  desenharRotulo(ctx, ponto.x, ponto.y, nome, camera);
}

const CORES_ESQUELETO = {
  ossoEsquerdo: "rgba(40, 190, 220, 0.75)",
  ossoDireito: "rgba(255, 120, 70, 0.75)",
  ossoTronco: "rgba(255, 210, 70, 0.8)",
  ossoColuna: "rgba(180, 255, 140, 0.85)",
  pivo: "#ffe14a",
  coluna: "#9dff6a",
  pescoco: "#c9f5ff",
  cintura: "#ff4ec8",
  buceta: "#ff6eb4",
  pivoProfundidade: "#c44cff",
  joelhoEsquerdo: "#2ee6ff",
  joelhoDireito: "#ff8a3d",
  peEsquerdo: "#4d8dff",
  peDireito: "#ff5a5a",
};

export function desenharGuias(ctx, opts) {
  const {
    mostrar,
    mascara,
    penis,
    mulher,
    retMulher,
    poseAnim,
    raioAlcance = 0,
    mirandoBuceta = false,
    alinhadoEntrada = null,
    entradaEfetivaGraus = null,
    alvoTorque = null,
    alvoBuceta = null,
    contato = null,
    camera = null,
    baseRepouso = null,
    avancoMaxEfetivo = 0,
  } = opts;
  if (!mostrar) return;

  const lw = espessuraGuia(camera);
  ctx.save();

  if (baseRepouso && avancoMaxEfetivo > 2) {
    const ang = grausParaRadianos(penis.rotacaoGraus);
    const ax = baseRepouso.x + Math.cos(ang) * avancoMaxEfetivo;
    const ay = baseRepouso.y + Math.sin(ang) * avancoMaxEfetivo;
    ctx.setLineDash([
      6 / (camera?.escala || 1),
      5 / (camera?.escala || 1),
    ]);
    ctx.strokeStyle = "rgba(255, 200, 120, 0.45)";
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(baseRepouso.x, baseRepouso.y);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.setLineDash([]);
    desenharPonto(
      ctx,
      baseRepouso.x,
      baseRepouso.y,
      "rgba(255, 210, 140, 0.7)",
      4,
      camera
    );
  }

  const raioBuceta = mulher?.raioBuceta ?? contato?.raioBuceta ?? 40;
  const centroBuceta =
    alvoBuceta ||
    mulher?.buceta ||
    poseAnim?.cintura ||
    mulher?.cintura ||
    null;
  if (centroBuceta) {
    ctx.beginPath();
    ctx.arc(centroBuceta.x, centroBuceta.y, raioBuceta, 0, Math.PI * 2);
    ctx.strokeStyle = mirandoBuceta
      ? "rgba(255, 78, 200, 0.85)"
      : alinhadoEntrada
        ? "rgba(120, 220, 160, 0.55)"
        : "rgba(255, 78, 200, 0.4)";
    ctx.lineWidth = lw;
    ctx.setLineDash([]);
    ctx.stroke();
    ctx.fillStyle = mirandoBuceta
      ? "rgba(255, 78, 200, 0.08)"
      : "rgba(255, 78, 200, 0.03)";
    ctx.fill();

    const entrada =
      entradaEfetivaGraus != null
        ? entradaEfetivaGraus
        : mulher?.entradaGraus ?? -90;
    const aceitacao = mulher?.aceitacaoGraus ?? 28;
    const comprimentoCone = raioBuceta * 2.8;
    const corCone = mirandoBuceta
      ? "rgba(120, 220, 160, 0.9)"
      : alinhadoEntrada === false
        ? "rgba(255, 90, 90, 0.75)"
        : "rgba(255, 200, 90, 0.7)";

    ctx.beginPath();
    const ang0 = grausParaRadianos(entrada - aceitacao);
    const ang1 = grausParaRadianos(entrada + aceitacao);
    const ox =
      centroBuceta.x - Math.cos(grausParaRadianos(entrada)) * comprimentoCone;
    const oy =
      centroBuceta.y - Math.sin(grausParaRadianos(entrada)) * comprimentoCone;
    ctx.moveTo(
      centroBuceta.x - Math.cos(ang0) * comprimentoCone,
      centroBuceta.y - Math.sin(ang0) * comprimentoCone
    );
    ctx.lineTo(centroBuceta.x, centroBuceta.y);
    ctx.lineTo(
      centroBuceta.x - Math.cos(ang1) * comprimentoCone,
      centroBuceta.y - Math.sin(ang1) * comprimentoCone
    );
    ctx.strokeStyle = corCone;
    ctx.lineWidth = lw;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(centroBuceta.x, centroBuceta.y);
    const dash = 5 / (camera?.escala || 1);
    ctx.setLineDash([dash, dash * 0.8]);
    ctx.strokeStyle = corCone;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (alvoTorque) {
    desenharPonto(
      ctx,
      alvoTorque.x,
      alvoTorque.y,
      "rgba(120, 255, 180, 0.95)",
      5,
      camera
    );
  }

  // Pivô de profundidade: limite da ponta (sem colisão com o círculo rosa).
  const profGuia =
    contato?.profundidadeX != null && contato?.profundidadeY != null
      ? { x: contato.profundidadeX, y: contato.profundidadeY }
      : mulher?.pivoProfundidade || null;
  if (centroBuceta && profGuia) {
    ctx.beginPath();
    ctx.moveTo(centroBuceta.x, centroBuceta.y);
    ctx.lineTo(profGuia.x, profGuia.y);
    ctx.strokeStyle = "rgba(196, 76, 255, 0.75)";
    ctx.lineWidth = lw;
    const dashP = 4 / (camera?.escala || 1);
    ctx.setLineDash([dashP, dashP]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (raioAlcance > 0) {
    ctx.beginPath();
    ctx.arc(penis.x, penis.y, raioAlcance, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 120, 180, 0.25)";
    ctx.lineWidth = Math.max(0.5, 1.5 / (camera?.escala || 1));
    const dash = 10 / (camera?.escala || 1);
    ctx.setLineDash([dash, dash * 0.8]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const dashM = 6 / (camera?.escala || 1);
  const circulosGuia = obterCirculosMascara(mascara, { ignorarAtiva: true });
  if (mascara && circulosGuia.length > 0) {
    const inativa = mascara.ativa === false;
    ctx.setLineDash([dashM, dashM * 0.85]);
    ctx.strokeStyle = inativa
      ? "rgba(168, 224, 255, 0.3)"
      : "rgba(168, 224, 255, 0.85)";
    ctx.fillStyle = inativa
      ? "rgba(168, 224, 255, 0.04)"
      : "rgba(168, 224, 255, 0.12)";
    ctx.lineWidth = lw;
    for (const c of circulosGuia) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.raio, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.setLineDash([]);
    if (circulosGuia.length >= 2) {
      ctx.beginPath();
      ctx.moveTo(circulosGuia[0].x, circulosGuia[0].y);
      ctx.lineTo(circulosGuia[1].x, circulosGuia[1].y);
      ctx.strokeStyle = inativa
        ? "rgba(168, 224, 255, 0.25)"
        : "rgba(168, 224, 255, 0.55)";
      ctx.lineWidth = lw;
      ctx.stroke();
    }
    desenharPonto(
      ctx,
      mascara.x,
      mascara.y,
      inativa ? "rgba(168, 224, 255, 0.35)" : "rgba(168, 224, 255, 0.95)",
      5,
      camera
    );
  }

  desenharPonto(ctx, penis.x, penis.y, "rgba(255, 180, 120, 0.95)", 6, camera);

  const pontaX = contato?.pontaX ?? penis.x;
  const pontaY = contato?.pontaY ?? penis.y;
  ctx.setLineDash([
    4 / (camera?.escala || 1),
    4 / (camera?.escala || 1),
  ]);
  ctx.strokeStyle = mirandoBuceta
    ? "rgba(255, 120, 180, 0.95)"
    : "rgba(255, 180, 120, 0.9)";
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(penis.x, penis.y);
  ctx.lineTo(pontaX, pontaY);
  ctx.stroke();
  if (contato?.aoAlcance) {
    desenharPonto(ctx, contato.bordaX, contato.bordaY, "#ff4ec8", 5, camera);
  }
  ctx.setLineDash([]);

  if (retMulher.largura > 0) {
    ctx.setLineDash([
      5 / (camera?.escala || 1),
      4 / (camera?.escala || 1),
    ]);
    ctx.strokeStyle = "rgba(220, 140, 220, 0.55)";
    ctx.lineWidth = lw;
    ctx.strokeRect(
      retMulher.x,
      retMulher.y,
      retMulher.largura,
      retMulher.altura
    );
    ctx.setLineDash([]);
  }

  if (poseTemEsqueletoCompleto(poseAnim)) {
    desenharOsso(
      ctx,
      poseAnim.peEsquerdo,
      poseAnim.joelhoEsquerdo,
      CORES_ESQUELETO.ossoEsquerdo,
      camera,
      "canela E"
    );
    desenharOsso(
      ctx,
      poseAnim.joelhoEsquerdo,
      poseAnim.cintura,
      CORES_ESQUELETO.ossoEsquerdo,
      camera,
      "coxa E"
    );
    desenharOsso(
      ctx,
      poseAnim.peDireito,
      poseAnim.joelhoDireito,
      CORES_ESQUELETO.ossoDireito,
      camera,
      "canela D"
    );
    desenharOsso(
      ctx,
      poseAnim.joelhoDireito,
      poseAnim.cintura,
      CORES_ESQUELETO.ossoDireito,
      camera,
      "coxa D"
    );
    if (poseAnim.coluna) {
      desenharOsso(
        ctx,
        poseAnim.pivo,
        poseAnim.coluna,
        CORES_ESQUELETO.ossoColuna,
        camera,
        "tronco inf."
      );
      desenharOsso(
        ctx,
        poseAnim.coluna,
        poseAnim.cintura,
        CORES_ESQUELETO.ossoTronco,
        camera,
        "quadril"
      );
      if (poseAnim.pescoco) {
        desenharOsso(
          ctx,
          poseAnim.coluna,
          poseAnim.pescoco,
          CORES_ESQUELETO.ossoColuna,
          camera,
          "tronco sup."
        );
      }
    } else {
      desenharOsso(
        ctx,
        poseAnim.pivo,
        poseAnim.cintura,
        CORES_ESQUELETO.ossoTronco,
        camera,
        "tronco"
      );
    }

    desenharArticulacao(
      ctx,
      poseAnim.pivo,
      CORES_ESQUELETO.pivo,
      camera,
      "pivô",
      8
    );
    if (poseAnim.coluna) {
      desenharArticulacao(
        ctx,
        poseAnim.coluna,
        CORES_ESQUELETO.coluna,
        camera,
        "coluna",
        7
      );
    }
    if (poseAnim.pescoco) {
      desenharArticulacao(
        ctx,
        poseAnim.pescoco,
        CORES_ESQUELETO.pescoco,
        camera,
        "pescoço",
        7
      );
    }
    desenharArticulacao(
      ctx,
      poseAnim.cintura,
      CORES_ESQUELETO.cintura,
      camera,
      "cintura",
      8
    );
    const bucetaGuia = alvoBuceta || mulher?.buceta;
    if (bucetaGuia) {
      desenharArticulacao(
        ctx,
        bucetaGuia,
        CORES_ESQUELETO.buceta,
        camera,
        "buceta",
        7
      );
    }
    const profPose =
      contato?.profundidadeX != null
        ? { x: contato.profundidadeX, y: contato.profundidadeY }
        : mulher?.pivoProfundidade;
    if (profPose) {
      desenharArticulacao(
        ctx,
        profPose,
        CORES_ESQUELETO.pivoProfundidade,
        camera,
        "profundidade",
        7
      );
    }
    desenharArticulacao(
      ctx,
      poseAnim.joelhoEsquerdo,
      CORES_ESQUELETO.joelhoEsquerdo,
      camera,
      "joelho E",
      7
    );
    desenharArticulacao(
      ctx,
      poseAnim.joelhoDireito,
      CORES_ESQUELETO.joelhoDireito,
      camera,
      "joelho D",
      7
    );
    desenharArticulacao(
      ctx,
      poseAnim.peEsquerdo,
      CORES_ESQUELETO.peEsquerdo,
      camera,
      "pé E",
      7
    );
    desenharArticulacao(
      ctx,
      poseAnim.peDireito,
      CORES_ESQUELETO.peDireito,
      camera,
      "pé D",
      7
    );
  }

  desenharPonto(
    ctx,
    mulher.x + 10,
    mulher.y + 10,
    "rgba(220, 140, 220, 0.95)",
    5,
    camera
  );
  desenharRotulo(ctx, mulher.x + 10, mulher.y + 10, "mulher", camera);
  ctx.restore();
}
