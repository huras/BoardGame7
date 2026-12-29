import { EMPURRAO_REACAO_DESIGN } from "./espaco-cena.js";
import {
  anguloEntrePontosGraus,
  distancia,
  grausParaRadianos,
  lerp,
} from "./utilitarios.js";

const AMP_PROVOCACAO_CINTURA = 22;
const AMP_PROVOCACAO_COLUNA = 12;
const AMP_PROVOCACAO_PESCOCO = 8;
const FREQ_PROVOCACAO = 1.35;

const AMP_ENCONTRO = 38;
const AMP_ENCONTRO_COLUNA = 18;
const SUAVIZACAO_ENCONTRO = 6;

const FRAC_COLUNA_REACAO = 0.55;
/** Pescoço parado na penetração. */
const FRAC_PESCOCO_REACAO = 0;

function clonarPonto(p) {
  return { x: p.x, y: p.y };
}

function deslocar(p, dx, dy) {
  return { x: p.x + dx, y: p.y + dy };
}

/**
 * Motor de pose do tronco (coluna / pescoço / cintura).
 * Separado da estocada do pau e do IK das pernas.
 */
export function criarMotorPoseMulher() {
  const estado = {
    modoId: "idle",
    tempo: 0,
    cintura: { x: 0, y: 0 },
    coluna: { x: 0, y: 0 },
    pescoco: { x: 0, y: 0 },
    tiltRad: 0,
    engajado: false,
  };

  function definirModo(id) {
    estado.modoId = id || "idle";
  }

  function obterModoId() {
    return estado.modoId;
  }

  function sincronizarBind(mulher) {
    estado.cintura = clonarPonto(mulher.cintura);
    estado.coluna = clonarPonto(mulher.coluna || mulher.cintura);
    estado.pescoco = clonarPonto(mulher.pescoco || mulher.pivo);
  }

  function obterTroncoAnim() {
    return {
      cintura: estado.cintura,
      coluna: estado.coluna,
      pescoco: estado.pescoco,
      tiltRad: estado.tiltRad,
      engajado: estado.engajado,
    };
  }

  function atualizar(dt, ctx) {
    const {
      mulher,
      penis,
      faseEstocada = 0,
      paramsEstocada = { reacao: 0, tiltMaxGraus: 0 },
      engajado = false,
    } = ctx;

    const dtClamped = Math.min(0.05, Math.max(0, dt || 0));
    estado.tempo += dtClamped;
    estado.engajado = Boolean(engajado);

    const bindC = mulher.cintura;
    const bindCol = mulher.coluna || bindC;
    const bindPes = mulher.pescoco || mulher.pivo;

    let dxC = 0;
    let dyC = 0;
    let dxCol = 0;
    let dyCol = 0;
    let dxPes = 0;
    let dyPes = 0;
    let tiltRad = 0;

    const modo = estado.modoId;

    if (modo === "provocacao") {
      const onda = Math.sin(estado.tempo * FREQ_PROVOCACAO * Math.PI * 2);
      const onda2 = Math.sin(estado.tempo * FREQ_PROVOCACAO * Math.PI * 2 + 1.1);
      // Balanço perpendicular ao eixo coluna→cintura (tease lateral/vertical).
      const ang = grausParaRadianos(
        anguloEntrePontosGraus(bindCol.x, bindCol.y, bindC.x, bindC.y)
      );
      const px = -Math.sin(ang);
      const py = Math.cos(ang);
      dxC = px * AMP_PROVOCACAO_CINTURA * onda;
      dyC = py * AMP_PROVOCACAO_CINTURA * onda;
      dxCol = px * AMP_PROVOCACAO_COLUNA * onda2;
      dyCol = py * AMP_PROVOCACAO_COLUNA * onda2;
      dxPes = px * AMP_PROVOCACAO_PESCOCO * -onda;
      dyPes = py * AMP_PROVOCACAO_PESCOCO * -onda;
      tiltRad = grausParaRadianos(3.5) * onda;
    } else if (modo === "reacaoEstocada" && engajado) {
      const ang = grausParaRadianos(
        anguloEntrePontosGraus(penis.x, penis.y, bindC.x, bindC.y)
      );
      const dirX = Math.cos(ang);
      const dirY = Math.sin(ang);
      const empurrão =
        (paramsEstocada.reacao || 0) * faseEstocada * EMPURRAO_REACAO_DESIGN;
      dxC = dirX * empurrão;
      dyC = dirY * empurrão;
      dxCol = dirX * empurrão * FRAC_COLUNA_REACAO;
      dyCol = dirY * empurrão * FRAC_COLUNA_REACAO;
      dxPes = dirX * empurrão * FRAC_PESCOCO_REACAO;
      dyPes = dirY * empurrão * FRAC_PESCOCO_REACAO;
      const tiltMax = grausParaRadianos(paramsEstocada.tiltMaxGraus || 0);
      tiltRad = tiltMax * (faseEstocada - 0.5) * 2 * Math.sign(dirX || 1);
    } else if (modo === "encontroBunda") {
      const ang = grausParaRadianos(
        anguloEntrePontosGraus(bindC.x, bindC.y, penis.x, penis.y)
      );
      const dirX = Math.cos(ang);
      const dirY = Math.sin(ang);
      const dist = distancia(bindC.x, bindC.y, penis.x, penis.y);
      const alcance = penis.comprimento + (mulher.raioBuceta || 64) + 80;
      const t = Math.min(1, Math.max(0, 1 - dist / Math.max(alcance, 1)));
      const alvoAmp = AMP_ENCONTRO * (0.35 + 0.65 * t);
      // Seek suavizado em direção ao pau.
      const alvoX = dirX * alvoAmp;
      const alvoY = dirY * alvoAmp;
      const atualX = estado.cintura.x - bindC.x;
      const atualY = estado.cintura.y - bindC.y;
      const k = 1 - Math.exp(-SUAVIZACAO_ENCONTRO * dtClamped);
      dxC = lerp(atualX, alvoX, k);
      dyC = lerp(atualY, alvoY, k);
      dxCol = dxC * (AMP_ENCONTRO_COLUNA / AMP_ENCONTRO);
      dyCol = dyC * (AMP_ENCONTRO_COLUNA / AMP_ENCONTRO);
      dxPes = dxC * 0.15;
      dyPes = dyC * 0.15;
    }
    // idle: offsets 0

    estado.cintura = deslocar(bindC, dxC, dyC);
    estado.coluna = deslocar(bindCol, dxCol, dyCol);
    estado.pescoco = deslocar(bindPes, dxPes, dyPes);
    estado.tiltRad = tiltRad;

    return obterTroncoAnim();
  }

  return {
    definirModo,
    obterModoId,
    sincronizarBind,
    atualizar,
    obterTroncoAnim,
  };
}
