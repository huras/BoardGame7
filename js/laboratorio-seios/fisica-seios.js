/**
 * Física estilo Flash / anime: pêndulo + shear + squash/stretch.
 * Vertical bounce (corpo ↑↓) é o eixo principal do “boing”.
 */

import { grausParaRadianos } from "../minigame-penetracao/utilitarios.js";

const PASSO_FIXO = 1 / 120;
const MAX_SUBPASSOS = 6;
/** Reservatório de acel. do arraste — evita peito “grudado” amassado */
const LIM_AX_ARRASTE = 28;
const LIM_AY_ARRASTE = 36;
const LIM_STRETCH_VEL = 5.5;
const LIM_SHEAR_VEL = 4.5;
const LIM_ANG_VEL = 140;

/**
 * @typedef {Object} EstadoSeio
 * @property {number} angulo
 * @property {number} angVel
 * @property {number} stretch
 * @property {number} stretchVel
 * @property {number} shear
 * @property {number} shearVel
 * @property {number} tipX
 * @property {number} tipY
 * @property {number} escalaX
 * @property {number} escalaY
 * @property {number} rotExtra
 */

/** @returns {EstadoSeio} */
function criarEstadoSeio() {
  return {
    angulo: 0,
    angVel: 0,
    stretch: 0,
    stretchVel: 0,
    shear: 0,
    shearVel: 0,
    tipX: 0,
    tipY: 0,
    escalaX: 1,
    escalaY: 1,
    rotExtra: 0,
  };
}

/**
 * @param {number} v
 * @param {number} min
 * @param {number} max
 */
function clampar(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/** Soft-clip: grandes puxões não viram velocidade infinita. */
function saturar(v, limite) {
  const L = Math.max(1e-6, limite);
  return L * Math.tanh(v / L);
}

/**
 * @param {{ x: number, v: number }} estado
 * @param {number} alvo
 * @param {number} k
 * @param {number} damp
 * @param {number} dt
 * @param {number} [forcaExtra]
 */
function passoMola(estado, alvo, k, damp, dt, forcaExtra = 0) {
  const a = (alvo - estado.x) * k + forcaExtra;
  estado.v += a * dt;
  estado.v *= damp;
  estado.x += estado.v * dt;
}

export function criarMotorFisicaSeios() {
  const esquerdo = criarEstadoSeio();
  const direito = criarEstadoSeio();

  let acumulador = 0;
  let tempoAnim = 0;
  let axArraste = 0;
  let ayArraste = 0;
  let axProc = 0;
  let ayProc = 0;

  /**
   * @param {EstadoSeio} seio
   * @param {import("./params.js").NoPeca} noSeio
   * @param {import("./params.js").ParamsLaboratorioSeios} params
   * @param {number} dt
   * @param {number} sinalLateral
   */
  function passoSeio(seio, noSeio, params, dt, sinalLateral) {
    const abertura = noSeio.aberturaMax ?? 22;
    const L = params.comprimentoPendulo ?? 48;
    const massa = Math.max(0.2, params.massaSeio ?? 1);
    const kAng = params.rigidezPendulo ?? 28;
    const dampAng = params.amortecimentoPendulo ?? 0.86;
    const kStr = params.rigidezStretch ?? 40;
    // Amortec. muito alto (ex. 0.98) segura o peito amassado — piso pra recuperação
    const dampStr = Math.min(0.92, params.amortecimentoStretch ?? 0.82);
    const kShear = params.rigidezShear ?? 35;
    const dampShear = Math.min(0.9, params.amortecimentoShear ?? 0.8);
    const bounce = params.bounce ?? 0.55;
    const forcaShear = params.forcaShear ?? 0.35;
    const inercia = params.inerciaCorpo ?? 1;
    const limX = params.limiteHorizontal ?? 12;
    const limY = params.limiteVertical ?? 12;

    const ax = (axProc + axArraste) * inercia;
    const ay = (ayProc + ayArraste) * inercia;
    const g = (params.gravidade ?? 50) * 0.001;

    // —— Pêndulo (lateral) ——
    const angRad = grausParaRadianos(seio.angulo);
    const torqueMola = -kAng * seio.angulo;
    const torqueGrav = Math.sin(angRad) * -g * 180 * massa;
    const torqueInercia = -ax * 0.14 - ay * 0.02 * sinalLateral;
    seio.angVel += ((torqueMola + torqueGrav) / massa + torqueInercia) * dt;
    seio.angVel *= dampAng;
    seio.angulo += seio.angVel * dt;

    if (seio.angulo > abertura) {
      seio.angulo = abertura;
      if (seio.angVel > 0) seio.angVel *= -0.35;
      seio.angVel *= 0.7;
    } else if (seio.angulo < -abertura) {
      seio.angulo = -abertura;
      if (seio.angVel < 0) seio.angVel *= -0.35;
      seio.angVel *= 0.7;
    }
    seio.angVel = clampar(seio.angVel, -LIM_ANG_VEL, LIM_ANG_VEL);

    // —— Stretch vertical = coração do “boing” anime ——
    const stretchEstado = { x: seio.stretch, v: seio.stretchVel };
    let forcaStretch =
      -ay * 0.038 * (0.65 + bounce) +
      Math.abs(seio.angVel) * 0.0002 +
      ax * 0.00025 * sinalLateral;
    // Já no limiar de squash: não empurra mais contra a parede
    if (seio.stretch <= -0.55 && forcaStretch < 0) forcaStretch *= 0.15;
    if (seio.stretch >= 0.65 && forcaStretch > 0) forcaStretch *= 0.15;
    passoMola(stretchEstado, 0, kStr / massa, dampStr, dt, forcaStretch);
    seio.stretch = clampar(stretchEstado.x, -0.55, 0.65);
    seio.stretchVel = stretchEstado.v;
    if (seio.stretch <= -0.55) {
      if (seio.stretchVel < 0) seio.stretchVel *= -0.28;
      seio.stretchVel *= 0.55;
    } else if (seio.stretch >= 0.65) {
      if (seio.stretchVel > 0) seio.stretchVel *= -0.28;
      seio.stretchVel *= 0.55;
    }
    seio.stretchVel = clampar(seio.stretchVel, -LIM_STRETCH_VEL, LIM_STRETCH_VEL);

    // —— Shear (follow angular + lag lateral) ——
    const shearAlvo = clampar(
      (seio.angulo / Math.max(1, abertura)) * forcaShear +
        -ax * 0.0016 * forcaShear +
        seio.stretch * forcaShear * 0.1 * sinalLateral,
      -0.55,
      0.55,
    );
    const shearEstado = { x: seio.shear, v: seio.shearVel };
    passoMola(shearEstado, shearAlvo, kShear / massa, dampShear, dt);
    seio.shear = clampar(shearEstado.x, -0.55, 0.55);
    seio.shearVel = clampar(shearEstado.v, -LIM_SHEAR_VEL, LIM_SHEAR_VEL);

    // —— Ponta ——
    const len = L * (1 + seio.stretch * 0.85);
    const a = grausParaRadianos(seio.angulo);
    let tipX = Math.sin(a) * len;
    let tipY = (1 - Math.cos(a)) * len * 0.3 + seio.stretch * L;

    if (tipX > limX) {
      tipX = limX;
      seio.angVel *= 0.75;
    } else if (tipX < -limX) {
      tipX = -limX;
      seio.angVel *= 0.75;
    }
    if (tipY > limY) {
      tipY = limY;
      if (seio.stretchVel > 0) seio.stretchVel *= -0.25;
      seio.stretchVel *= 0.6;
    } else if (tipY < -limY) {
      tipY = -limY;
      if (seio.stretchVel < 0) seio.stretchVel *= -0.25;
      seio.stretchVel *= 0.6;
    }

    seio.tipX = tipX;
    seio.tipY = tipY;

    // —— Squash / stretch bem legível (anime) ——
    const sy =
      1 + seio.stretch * bounce * 1.05 + Math.abs(seio.angVel) * 0.0008 * bounce;
    const sx =
      1 / Math.max(0.6, sy) +
      Math.abs(seio.shear) * bounce * 0.18 -
      seio.stretch * bounce * 0.18;
    seio.escalaY = clampar(sy, 0.62, 1.55);
    seio.escalaX = clampar(sx, 0.62, 1.55);
    seio.rotExtra = seio.angulo;
  }

  /**
   * @param {import("./params.js").ParamsLaboratorioSeios} params
   * @param {number} dtSeg
   */
  function integrar(params, dtSeg) {
    if (!params.fisicaAtiva) {
      tempoAnim += dtSeg;
      return;
    }

    acumulador += Math.min(dtSeg, PASSO_FIXO * MAX_SUBPASSOS);
    tempoAnim += dtSeg;

    const respOnda =
      params.respiracaoAtiva
        ? Math.sin(tempoAnim * Math.PI * 2 * params.respiracaoFreq)
        : 0;
    const micro =
      params.microAgitacao > 0
        ? (Math.sin(tempoAnim * 17.3) + Math.sin(tempoAnim * 23.7)) *
          0.5 *
          params.microAgitacao
        : 0;

    ayProc = respOnda * (params.respiracaoAmplitude || 0) * 10 + micro;
    axProc = Math.sin(tempoAnim * Math.PI * 2 * 0.28 + 0.4) * 0.12;

    let passos = 0;
    while (acumulador >= PASSO_FIXO && passos < MAX_SUBPASSOS) {
      passoSeio(esquerdo, params.seioE, params, PASSO_FIXO, -1);
      passoSeio(direito, params.seioD, params, PASSO_FIXO, 1);
      // Decay mais forte quando o reservatório inchou (puxão forte)
      const cheio =
        Math.abs(axArraste) > LIM_AX_ARRASTE * 0.55 ||
        Math.abs(ayArraste) > LIM_AY_ARRASTE * 0.55;
      const decay = cheio ? 0.7 : 0.84;
      axArraste *= decay;
      ayArraste *= decay;
      if (Math.abs(axArraste) < 1e-4) axArraste = 0;
      if (Math.abs(ayArraste) < 1e-4) ayArraste = 0;
      acumulador -= PASSO_FIXO;
      passos += 1;
    }
  }

  /**
   * Impulso de velocidade/acel. do corpo (já saturado).
   * @param {number} ax
   * @param {number} ay
   * @param {number} [ganho]
   */
  function aplicarAceleracaoCorpo(ax, ay, ganho = 1) {
    const g = Math.max(0, ganho);
    axArraste = saturar(axArraste + saturar(ax * 0.0012 * g, 10), LIM_AX_ARRASTE);
    ayArraste = saturar(ayArraste + saturar(ay * 0.0022 * g, 14), LIM_AY_ARRASTE);
  }

  /**
   * Arraste do corpo: ↑↓ gera boing; ↔ gera pêndulo/shear.
   * @param {number} dx
   * @param {number} dy
   * @param {number} [fator]
   */
  function atrasarComCorpo(dx, dy, fator = 1) {
    const f = Math.max(0.15, fator);
    const dxs = saturar(dx, 22);
    const dys = saturar(dy, 22);
    for (const seio of [esquerdo, direito]) {
      seio.stretchVel = clampar(
        seio.stretchVel - dys * 0.048 * f,
        -LIM_STRETCH_VEL,
        LIM_STRETCH_VEL,
      );
      seio.angVel = clampar(
        seio.angVel - dxs * 0.32 * f,
        -LIM_ANG_VEL,
        LIM_ANG_VEL,
      );
      seio.shearVel = clampar(
        seio.shearVel - dxs * 0.016 * f - dys * 0.005 * f,
        -LIM_SHEAR_VEL,
        LIM_SHEAR_VEL,
      );
    }
    axArraste = saturar(axArraste + dxs * 0.55 * f, LIM_AX_ARRASTE);
    ayArraste = saturar(ayArraste + dys * 1.15 * f, LIM_AY_ARRASTE);
  }

  /**
   * @param {"esquerdo"|"direito"} lado
   * @param {number} fx
   * @param {number} fy
   */
  function empurrar(lado, fx, fy) {
    const alvo = lado === "esquerdo" ? esquerdo : direito;
    alvo.angVel = clampar(alvo.angVel + fx * 1.1, -LIM_ANG_VEL, LIM_ANG_VEL);
    alvo.stretchVel = clampar(
      alvo.stretchVel + fy * 0.09,
      -LIM_STRETCH_VEL,
      LIM_STRETCH_VEL,
    );
    alvo.shearVel = clampar(
      alvo.shearVel + fx * 0.015,
      -LIM_SHEAR_VEL,
      LIM_SHEAR_VEL,
    );
  }

  /** @param {number} intensidade */
  function impulso(intensidade = 1) {
    const base = 18 * intensidade;
    for (const seio of [esquerdo, direito]) {
      seio.angVel += (Math.random() - 0.5) * base * 2.2;
      seio.stretchVel += (Math.random() - 0.5) * base * 0.08;
      seio.shearVel += (Math.random() - 0.5) * base * 0.04;
      seio.angVel = clampar(seio.angVel, -LIM_ANG_VEL, LIM_ANG_VEL);
      seio.stretchVel = clampar(seio.stretchVel, -LIM_STRETCH_VEL, LIM_STRETCH_VEL);
      seio.shearVel = clampar(seio.shearVel, -LIM_SHEAR_VEL, LIM_SHEAR_VEL);
    }
  }

  /** Kick vertical pro “boing boing” de anime. */
  function impulsoBoing(intensidade = 1) {
    const k = Math.max(0.4, intensidade);
    for (const seio of [esquerdo, direito]) {
      seio.stretchVel = clampar(
        seio.stretchVel + 2.2 * k,
        -LIM_STRETCH_VEL,
        LIM_STRETCH_VEL,
      );
      seio.angVel = clampar(
        seio.angVel + (Math.random() - 0.5) * 10 * k,
        -LIM_ANG_VEL,
        LIM_ANG_VEL,
      );
      seio.shearVel = clampar(
        seio.shearVel + (Math.random() - 0.5) * 0.08 * k,
        -LIM_SHEAR_VEL,
        LIM_SHEAR_VEL,
      );
    }
    ayArraste = saturar(ayArraste - 28 * k, LIM_AY_ARRASTE);
  }

  function resetar() {
    for (const seio of [esquerdo, direito]) {
      seio.angulo = 0;
      seio.angVel = 0;
      seio.stretch = 0;
      seio.stretchVel = 0;
      seio.shear = 0;
      seio.shearVel = 0;
      seio.tipX = 0;
      seio.tipY = 0;
      seio.escalaX = 1;
      seio.escalaY = 1;
      seio.rotExtra = 0;
    }
    acumulador = 0;
    axArraste = 0;
    ayArraste = 0;
  }

  /** @returns {{ esquerdo: EstadoSeio, direito: EstadoSeio, tempoAnim: number }} */
  function obterEstado() {
    return { esquerdo, direito, tempoAnim };
  }

  return {
    integrar,
    empurrar,
    impulso,
    impulsoBoing,
    resetar,
    obterEstado,
    aplicarAceleracaoCorpo,
    atrasarComCorpo,
  };
}
