import {
  distancia,
  distanciaPontoSegmento,
  lerp,
} from "../minigame-penetracao/utilitarios.js";
import { SEGMENTOS_OSSO, criarEspessurasPadrao } from "./dados-esqueleto.js";

const COLUNAS = 15;
const LINHAS = 21;

function pesoGauss(dist, raio) {
  if (raio <= 0) return 0;
  const t = dist / raio;
  return Math.exp(-t * t * 2.4);
}

/**
 * Peso por cápsula: só pixels dentro da espessura do osso entram.
 * Fora = 0 (não “rouba” área de outro membro).
 */
function influenciasVertice(px, py, poseBind, espessuras) {
  const pesos = [];
  let soma = 0;
  const mapaEsp = espessuras || criarEspessurasPadrao();

  for (const seg of SEGMENTOS_OSSO) {
    const a = poseBind[seg.a];
    const b = poseBind[seg.b];
    if (!a || !b) continue;
    const esp = Math.max(6, Number(mapaEsp[seg.id]) || 40);
    const d = distanciaPontoSegmento(px, py, a.x, a.y, b.x, b.y);
    if (d > esp) continue;
    const t = d / esp;
    // 1 no eixo do osso → 0 na borda da espessura
    const w = Math.pow(1 - t, 2.2) * 2 + pesoGauss(d, esp) * 0.35;
    if (w <= 1e-6) continue;
    pesos.push({ id: seg.id, w });
    soma += w;
  }

  if (soma < 1e-5) {
    // Sem osso cobrindo: ancora fraca no pivô (não deforma pra outro braço).
    pesos.push({ id: "ancora", w: 1 });
    return pesos;
  }

  const ancora =
    pesoGauss(distancia(px, py, poseBind.pivo.x, poseBind.pivo.y), 48) * 0.35 +
    pesoGauss(distancia(px, py, poseBind.peE.x, poseBind.peE.y), 36) * 0.55 +
    pesoGauss(distancia(px, py, poseBind.peD.x, poseBind.peD.y), 36) * 0.55;
  if (ancora > 0.02) {
    pesos.push({ id: "ancora", w: ancora });
    soma += ancora;
  }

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
  const seg = SEGMENTOS_OSSO.find((s) => s.id === id);
  if (!seg) return null;
  return {
    aBind: poseBind[seg.a],
    bBind: poseBind[seg.b],
    aAnim: poseAnim[seg.a],
    bAnim: poseAnim[seg.b],
  };
}

export function criarMotorDeformacaoCorpo() {
  const estado = {
    pronto: false,
    cols: COLUNAS,
    rows: LINHAS,
    uvs: null,
    bindXY: null,
    animXY: null,
    pesos: null,
    poseBind: null,
    espessuras: criarEspessurasPadrao(),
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

  function reconstruir(img, origemX, origemY, escala, poseBind, espessuras) {
    const largura = img.naturalWidth * escala;
    const altura = img.naturalHeight * escala;
    estado.poseBind = poseBind;
    estado.espessuras = espessuras || criarEspessurasPadrao();

    const total = estado.cols * estado.rows;
    estado.uvs = new Float32Array(total * 2);
    estado.bindXY = new Float32Array(total * 2);
    estado.animXY = new Float32Array(total * 2);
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
        estado.pesos[i] = influenciasVertice(
          x,
          y,
          poseBind,
          estado.espessuras
        );
        i += 1;
      }
    }
    estado.pronto = true;
  }

  function atualizarVertices(poseAnim) {
    if (!estado.pronto) return;
    const total = estado.cols * estado.rows;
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
        if (!mapa?.aBind || !mapa?.bBind || !mapa?.aAnim || !mapa?.bAnim) {
          continue;
        }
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
      estado.animXY[i * 2] = sx;
      estado.animXY[i * 2 + 1] = sy;
    }
  }

  function indice(c, r) {
    return r * estado.cols + c;
  }

  function desenharTriangulo(ctx, img, nw, nh, i0, i1, i2) {
    const u0 = estado.uvs[i0 * 2] * nw;
    const v0 = estado.uvs[i0 * 2 + 1] * nh;
    const u1 = estado.uvs[i1 * 2] * nw;
    const v1 = estado.uvs[i1 * 2 + 1] * nh;
    const u2 = estado.uvs[i2 * 2] * nw;
    const v2 = estado.uvs[i2 * 2 + 1] * nh;

    const x0 = estado.animXY[i0 * 2];
    const y0 = estado.animXY[i0 * 2 + 1];
    const x1 = estado.animXY[i1 * 2];
    const y1 = estado.animXY[i1 * 2 + 1];
    const x2 = estado.animXY[i2 * 2];
    const y2 = estado.animXY[i2 * 2 + 1];

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.closePath();
    ctx.clip();

    const denom = (u0 - u2) * (v1 - v2) - (u1 - u2) * (v0 - v2);
    if (Math.abs(denom) < 1e-6) {
      ctx.restore();
      return;
    }
    const m11 = ((x0 - x2) * (v1 - v2) - (x1 - x2) * (v0 - v2)) / denom;
    const m12 = ((x0 - x2) * (u2 - u1) - (x1 - x2) * (u2 - u0)) / denom;
    const m21 = ((y0 - y2) * (v1 - v2) - (y1 - y2) * (v0 - v2)) / denom;
    const m22 = ((y0 - y2) * (u2 - u1) - (y1 - y2) * (u2 - u0)) / denom;
    const dx = x2 - m11 * u2 - m12 * v2;
    const dy = y2 - m21 * u2 - m22 * v2;
    ctx.setTransform(m11, m21, m12, m22, dx, dy);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }

  function desenhar(ctxDestino, img) {
    if (!estado.pronto || !img) return;
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    garantirOffscreen(nw, nh, 1);
    ctxOff.setTransform(1, 0, 0, 1, 0, 0);
    ctxOff.clearRect(0, 0, nw, nh);

    for (let r = 0; r < estado.rows - 1; r++) {
      for (let c = 0; c < estado.cols - 1; c++) {
        const i00 = indice(c, r);
        const i10 = indice(c + 1, r);
        const i01 = indice(c, r + 1);
        const i11 = indice(c + 1, r + 1);
        desenharTriangulo(ctxOff, img, nw, nh, i00, i10, i11);
        desenharTriangulo(ctxOff, img, nw, nh, i00, i11, i01);
      }
    }

    ctxDestino.drawImage(offscreen, 0, 0, nw, nh);
  }

  return {
    get pronto() {
      return estado.pronto;
    },
    marcarSujo() {
      estado.pronto = false;
    },
    reconstruir,
    atualizarVertices,
    desenhar,
  };
}

export function easeInOut(t) {
  return lerp(0, 1, t * t * (3 - 2 * t));
}
