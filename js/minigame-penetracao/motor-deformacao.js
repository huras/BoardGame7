import { distancia, lerp } from "./utilitarios.js";

const COLUNAS = 7;
const LINHAS = 9;

/** Raio (design px) da sola plantada — só os pés ficam no chão. */
const RAIO_PLANTAO_PE = 100;
/** Trava visual do pescoço (parado na penetração). */
const RAIO_PLANTAO_PESCOCO = 95;

function pesoGauss(dist, raio) {
  if (raio <= 0) return 0;
  const t = dist / raio;
  return Math.exp(-t * t * 2.2);
}

/** 0 = livre, 1 = sola/pescoço plantados no bind (joelhos livres). */
function calcularPlantaoPe(px, py, poseBind) {
  const peE = pesoGauss(
    distancia(px, py, poseBind.peEsquerdo.x, poseBind.peEsquerdo.y),
    RAIO_PLANTAO_PE
  );
  const peD = pesoGauss(
    distancia(px, py, poseBind.peDireito.x, poseBind.peDireito.y),
    RAIO_PLANTAO_PE
  );
  const pescoco = poseBind.pescoco || poseBind.pivo;
  const pes = pesoGauss(
    distancia(px, py, pescoco.x, pescoco.y),
    RAIO_PLANTAO_PESCOCO
  );
  const sola = Math.max(peE, peD);
  return Math.min(1, Math.pow(Math.max(sola, pes * 0.95), 0.7) * 1.25);
}

function influenciasVertice(px, py, poseBind) {
  const coluna = poseBind.coluna || poseBind.pivo;
  const pescoco = poseBind.pescoco || poseBind.pivo;
  const plantao = calcularPlantaoPe(px, py, poseBind);
  const segmentos = [
    { id: "canelaE", a: poseBind.peEsquerdo, b: poseBind.joelhoEsquerdo },
    { id: "coxaE", a: poseBind.joelhoEsquerdo, b: poseBind.cintura },
    { id: "canelaD", a: poseBind.peDireito, b: poseBind.joelhoDireito },
    { id: "coxaD", a: poseBind.joelhoDireito, b: poseBind.cintura },
    { id: "troncoInferior", a: poseBind.pivo, b: coluna },
    { id: "troncoSuperior", a: coluna, b: pescoco },
    { id: "quadril", a: coluna, b: poseBind.cintura },
  ];

  const pesos = [];
  let soma = 0;
  for (const seg of segmentos) {
    const mx = (seg.a.x + seg.b.x) * 0.5;
    const my = (seg.a.y + seg.b.y) * 0.5;
    const comprimento = Math.max(
      19,
      distancia(seg.a.x, seg.a.y, seg.b.x, seg.b.y)
    );
    const d = distancia(px, py, mx, my);
    // Só a sola fica travada; canela/joelho seguem o IK.
    const atenuacao =
      seg.id.startsWith("coxa") ||
      seg.id.startsWith("tronco") ||
      seg.id === "quadril"
        ? 1 - plantao * 0.9
        : seg.id.startsWith("canela")
          ? 1 - plantao * 0.35
          : 1 - plantao * 0.5;
    const w = (pesoGauss(d, comprimento * 0.85) + 0.02) * Math.max(0.04, atenuacao);
    pesos.push({ id: seg.id, w });
    soma += w;
  }

  // Âncora forte nos pés (chão) + pescoço parado + pivô.
  const peFixo =
    pesoGauss(
      distancia(px, py, poseBind.peEsquerdo.x, poseBind.peEsquerdo.y),
      88
    ) *
      2.2 +
    pesoGauss(
      distancia(px, py, poseBind.peDireito.x, poseBind.peDireito.y),
      88
    ) *
      2.2 +
    pesoGauss(
      distancia(
        px,
        py,
        (poseBind.pescoco || poseBind.pivo).x,
        (poseBind.pescoco || poseBind.pivo).y
      ),
      72
    ) *
      2.4 +
    pesoGauss(distancia(px, py, poseBind.pivo.x, poseBind.pivo.y), 64);
  const wAncora = peFixo * (4.5 + plantao * 6) + 0.01;
  pesos.push({ id: "ancora", w: wAncora });
  soma += wAncora;

  for (const p of pesos) p.w /= soma;
  return pesos;
}

function transformarPontoPorSegmento(px, py, aBind, bBind, aAnim, bAnim) {
  const bx = bBind.x - aBind.x;
  const by = bBind.y - aBind.y;
  const lenBind = Math.hypot(bx, by) || 1;
  const ax = bAnim.x - aAnim.x;
  const ay = bAnim.y - aAnim.y;
  const lenAnim = Math.hypot(ax, ay) || 1;

  const ux = bx / lenBind;
  const uy = by / lenBind;
  const vx = -uy;
  const vy = ux;
  const localX = (px - aBind.x) * ux + (py - aBind.y) * uy;
  const localY = (px - aBind.x) * vx + (py - aBind.y) * vy;

  const ux2 = ax / lenAnim;
  const uy2 = ay / lenAnim;
  const vx2 = -uy2;
  const vy2 = ux2;
  const escala = lenAnim / lenBind;

  return {
    x: aAnim.x + ux2 * localX * escala + vx2 * localY,
    y: aAnim.y + uy2 * localX * escala + vy2 * localY,
  };
}

function mapaSegmento(poseBind, poseAnim, id) {
  switch (id) {
    case "canelaE":
      return {
        aBind: poseBind.peEsquerdo,
        bBind: poseBind.joelhoEsquerdo,
        aAnim: poseAnim.peEsquerdo,
        bAnim: poseAnim.joelhoEsquerdo,
      };
    case "coxaE":
      return {
        aBind: poseBind.joelhoEsquerdo,
        bBind: poseBind.cintura,
        aAnim: poseAnim.joelhoEsquerdo,
        bAnim: poseAnim.cintura,
      };
    case "canelaD":
      return {
        aBind: poseBind.peDireito,
        bBind: poseBind.joelhoDireito,
        aAnim: poseAnim.peDireito,
        bAnim: poseAnim.joelhoDireito,
      };
    case "coxaD":
      return {
        aBind: poseBind.joelhoDireito,
        bBind: poseBind.cintura,
        aAnim: poseAnim.joelhoDireito,
        bAnim: poseAnim.cintura,
      };
    case "troncoInferior":
      return {
        aBind: poseBind.pivo,
        bBind: poseBind.coluna || poseBind.pivo,
        aAnim: poseAnim.pivo,
        bAnim: poseAnim.coluna || poseAnim.pivo,
      };
    case "troncoSuperior":
      return {
        aBind: poseBind.coluna || poseBind.pivo,
        bBind: poseBind.pescoco || poseBind.pivo,
        aAnim: poseAnim.coluna || poseAnim.pivo,
        bAnim: poseAnim.pescoco || poseAnim.pivo,
      };
    case "quadril":
      return {
        aBind: poseBind.coluna || poseBind.pivo,
        bBind: poseBind.cintura,
        aAnim: poseAnim.coluna || poseAnim.pivo,
        bAnim: poseAnim.cintura,
      };
    case "tronco":
      // Legado: mapeia para quadril.
      return {
        aBind: poseBind.coluna || poseBind.pivo,
        bBind: poseBind.cintura,
        aAnim: poseAnim.coluna || poseAnim.pivo,
        bAnim: poseAnim.cintura,
      };
    default:
      return null;
  }
}

export function criarMotorDeformacao() {
  const estado = {
    pronto: false,
    cols: COLUNAS,
    rows: LINHAS,
    uvs: null,
    bindXY: null,
    animXY: null,
    pesos: null,
    /** Quanto cada vértice está plantado no chão (0–1). */
    plantaoPe: null,
    poseBind: null,
    offLargura: 0,
    offAltura: 0,
    offDpr: 0,
  };

  const offscreen = document.createElement("canvas");
  const ctxOff = offscreen.getContext("2d", { alpha: true });

  function garantirOffscreen(larguraCss, alturaCss, dpr) {
    if (
      estado.offLargura === larguraCss &&
      estado.offAltura === alturaCss &&
      estado.offDpr === dpr
    ) {
      return;
    }
    estado.offLargura = larguraCss;
    estado.offAltura = alturaCss;
    estado.offDpr = dpr;
    offscreen.width = Math.max(1, Math.floor(larguraCss * dpr));
    offscreen.height = Math.max(1, Math.floor(alturaCss * dpr));
  }

  function reconstruir(img, origemX, origemY, escala, poseBind) {
    const largura = img.naturalWidth * escala;
    const altura = img.naturalHeight * escala;
    estado.poseBind = poseBind;

    const total = estado.cols * estado.rows;
    estado.uvs = new Float32Array(total * 2);
    estado.bindXY = new Float32Array(total * 2);
    estado.animXY = new Float32Array(total * 2);
    estado.plantaoPe = new Float32Array(total);
    estado.pesos = new Array(total);

    let i = 0;
    for (let r = 0; r < estado.rows; r++) {
      for (let c = 0; c < estado.cols; c++) {
        const u = c / (estado.cols - 1);
        const v = r / (estado.rows - 1);
        const x = origemX + u * largura;
        const y = origemY + v * altura;
        estado.uvs[i * 2] = u;
        estado.uvs[i * 2 + 1] = v;
        estado.bindXY[i * 2] = x;
        estado.bindXY[i * 2 + 1] = y;
        estado.animXY[i * 2] = x;
        estado.animXY[i * 2 + 1] = y;
        estado.pesos[i] = influenciasVertice(x, y, poseBind);
        estado.plantaoPe[i] = calcularPlantaoPe(x, y, poseBind);
        i++;
      }
    }
    estado.pronto = true;
  }

  function atualizarVertices(poseAnim, tiltRad, eixoTilt) {
    if (!estado.pronto) return;
    const total = estado.cols * estado.rows;
    const ox = eixoTilt?.x ?? 0;
    const oy = eixoTilt?.y ?? 0;

    for (let i = 0; i < total; i++) {
      const bx = estado.bindXY[i * 2];
      const by = estado.bindXY[i * 2 + 1];
      let sx = 0;
      let sy = 0;

      for (const peso of estado.pesos[i]) {
        if (peso.id === "ancora") {
          sx += bx * peso.w;
          sy += by * peso.w;
          continue;
        }
        const mapa = mapaSegmento(estado.poseBind, poseAnim, peso.id);
        if (!mapa) continue;
        const p = transformarPontoPorSegmento(
          bx,
          by,
          mapa.aBind,
          mapa.bBind,
          mapa.aAnim,
          mapa.bAnim
        );
        sx += p.x * peso.w;
        sy += p.y * peso.w;
      }

      // Sola + pescoço voltam ao bind; joelhos/coxas seguem o IK.
      const plantao = estado.plantaoPe[i];
      sx = lerp(sx, bx, plantao);
      sy = lerp(sy, by, plantao);

      // Tilt só no tronco/quadril — pés não giram com a coluna.
      const tilt = (tiltRad || 0) * (1 - plantao);
      if (Math.abs(tilt) < 1e-6) {
        estado.animXY[i * 2] = sx;
        estado.animXY[i * 2 + 1] = sy;
      } else {
        const cos = Math.cos(tilt);
        const sin = Math.sin(tilt);
        const dx = sx - ox;
        const dy = sy - oy;
        estado.animXY[i * 2] = ox + dx * cos - dy * sin;
        estado.animXY[i * 2 + 1] = oy + dx * sin + dy * cos;
      }
    }
  }

  function indice(c, r) {
    return r * estado.cols + c;
  }

  function desenharTriangulo(ctx, img, nw, nh, dpr, i0, i1, i2, ox = 0, oy = 0) {
    const u0 = estado.uvs[i0 * 2] * nw;
    const v0 = estado.uvs[i0 * 2 + 1] * nh;
    const u1 = estado.uvs[i1 * 2] * nw;
    const v1 = estado.uvs[i1 * 2 + 1] * nh;
    const u2 = estado.uvs[i2 * 2] * nw;
    const v2 = estado.uvs[i2 * 2 + 1] * nh;

    const x0 = estado.animXY[i0 * 2] - ox;
    const y0 = estado.animXY[i0 * 2 + 1] - oy;
    const x1 = estado.animXY[i1 * 2] - ox;
    const y1 = estado.animXY[i1 * 2 + 1] - oy;
    const x2 = estado.animXY[i2 * 2] - ox;
    const y2 = estado.animXY[i2 * 2 + 1] - oy;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.closePath();
    ctx.clip();

    const den = u0 * (v1 - v2) + u1 * (v2 - v0) + u2 * (v0 - v1);
    if (Math.abs(den) < 1e-6) {
      ctx.restore();
      return;
    }

    const m11 = (x0 * (v1 - v2) + x1 * (v2 - v0) + x2 * (v0 - v1)) / den;
    const m12 = (x0 * (u2 - u1) + x1 * (u0 - u2) + x2 * (u1 - u0)) / den;
    const m13 =
      (x0 * (u1 * v2 - u2 * v1) +
        x1 * (u2 * v0 - u0 * v2) +
        x2 * (u0 * v1 - u1 * v0)) /
      den;
    const m21 = (y0 * (v1 - v2) + y1 * (v2 - v0) + y2 * (v0 - v1)) / den;
    const m22 = (y0 * (u2 - u1) + y1 * (u0 - u2) + y2 * (u1 - u0)) / den;
    const m23 =
      (y0 * (u1 * v2 - u2 * v1) +
        y1 * (u2 * v0 - u0 * v2) +
        y2 * (u0 * v1 - u1 * v0)) /
      den;

    ctx.setTransform(
      m11 * dpr,
      m21 * dpr,
      m12 * dpr,
      m22 * dpr,
      m13 * dpr,
      m23 * dpr
    );
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }

  function desenhar(ctxDestino, img, larguraCss, alturaCss, dpr, clipMundo = null) {
    if (!estado.pronto || !img) return;
    garantirOffscreen(larguraCss, alturaCss, dpr);
    ctxOff.setTransform(1, 0, 0, 1, 0, 0);
    ctxOff.clearRect(0, 0, offscreen.width, offscreen.height);
    ctxOff.setTransform(dpr, 0, 0, dpr, 0, 0);

    const ox = clipMundo?.x || 0;
    const oy = clipMundo?.y || 0;
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    for (let r = 0; r < estado.rows - 1; r++) {
      for (let c = 0; c < estado.cols - 1; c++) {
        const i00 = indice(c, r);
        const i10 = indice(c + 1, r);
        const i01 = indice(c, r + 1);
        const i11 = indice(c + 1, r + 1);
        desenharTriangulo(ctxOff, img, nw, nh, dpr, i00, i10, i11, ox, oy);
        desenharTriangulo(ctxOff, img, nw, nh, dpr, i00, i11, i01, ox, oy);
      }
    }

    ctxDestino.drawImage(offscreen, ox, oy, larguraCss, alturaCss);
  }

  function estaPronto() {
    return estado.pronto;
  }

  return {
    reconstruir,
    atualizarVertices,
    desenhar,
    estaPronto,
  };
}
