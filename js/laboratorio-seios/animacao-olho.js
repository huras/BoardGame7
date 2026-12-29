/**
 * Animação dos olhos: olhar pro mouse + piscada natural.
 *
 * Neutro = offsets 0 (pose do FLA). olhoRepousoX/Y é só micro-ajuste opcional.
 * Com mouse, o delta local soma em cima do neutro — cada olho usa a própria matrix.
 */

import { matAplicar, matInversa } from "./matriz.js";

/**
 * @typedef {Object} OlharOlho
 * @property {number} x
 * @property {number} y
 */

/**
 * @typedef {Object} ExtrasAnimOlho
 * @property {number} olharX  alias de olharE.x (compat)
 * @property {number} olharY
 * @property {OlharOlho} olharE
 * @property {OlharOlho} olharD
 * @property {number} piscada  0 aberto … 1 fechado
 */

/**
 * @typedef {Object} OlhoMundo
 * @property {number} x
 * @property {number} y
 * @property {number} [a]
 * @property {number} [b]
 * @property {number} [c]
 * @property {number} [d]
 * @property {number} [rotRad]
 * @property {number} [escalaX]
 * @property {number} [escalaY]
 */

/**
 * @typedef {Object} ContextoAtualizarOlho
 * @property {number} dt
 * @property {{ x: number, y: number } | null} mouseCena
 * @property {OlhoMundo | null} olhoMundoE
 * @property {OlhoMundo | null} [olhoMundoD]
 * @property {import("./params.js").ParamsLaboratorioSeios} params
 */

/** @param {number} a @param {number} b @param {number} t */
function misturar(a, b, t) {
  return a + (b - a) * t;
}

/** @param {number} t */
function suave(t) {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  return x * x * (3 - 2 * x);
}

/**
 * @param {OlhoMundo} olho
 * @param {number} wx
 * @param {number} wy
 */
function mundoParaOlho(olho, wx, wy) {
  const dx = wx - olho.x;
  const dy = wy - olho.y;
  if (olho.a != null && olho.d != null) {
    const inv = matInversa({
      a: olho.a,
      b: olho.b ?? 0,
      c: olho.c ?? 0,
      d: olho.d,
    });
    if (inv) return matAplicar(inv, dx, dy);
  }
  const c = Math.cos(-(olho.rotRad || 0));
  const s = Math.sin(-(olho.rotRad || 0));
  const sx = olho.escalaX || 1;
  const sy = olho.escalaY || 1;
  return {
    x: (dx * c - dy * s) / sx,
    y: (dx * s + dy * c) / sy,
  };
}

/**
 * @param {number} x
 * @param {number} y
 * @param {number} rx
 * @param {number} ry
 */
function clamparElipse(x, y, rx, ry) {
  const ax = Math.max(1e-6, rx);
  const ay = Math.max(1e-6, ry);
  const nx = x / ax;
  const ny = y / ay;
  const m2 = nx * nx + ny * ny;
  if (m2 <= 1) return { x, y };
  const inv = 1 / Math.sqrt(m2);
  return { x: nx * inv * ax, y: ny * inv * ay };
}

/**
 * @param {number} atual
 * @param {number} alvo
 * @param {number} lambda
 * @param {number} dt
 */
function seguir(atual, alvo, lambda, dt) {
  const k = 1 - Math.exp(-lambda * dt);
  return atual + (alvo - atual) * k;
}

export function criarMotorOlho() {
  /** @type {ExtrasAnimOlho} */
  const extras = {
    olharX: 0,
    olharY: 0,
    olharE: { x: 0, y: 0 },
    olharD: { x: 0, y: 0 },
    piscada: 0,
  };

  let fase = /** @type {"aberta"|"fechando"|"fechada"|"abrindo"} */ ("aberta");
  let tFase = 0;
  let tAtePiscada = 2.2;
  let duplaPendente = false;

  const alvoE = { x: 0, y: 0 };
  const alvoD = { x: 0, y: 0 };

  /**
   * @param {OlhoMundo | null | undefined} olho
   * @param {{ x: number, y: number } | null} mouse
   * @param {number} repX
   * @param {number} repY
   * @param {number} raio
   * @param {number} raioY
   * @param {number} ganho
   * @param {{ x: number, y: number }} out
   */
  function calcularAlvo(olho, mouse, repX, repY, raio, raioY, ganho, out) {
    if (mouse && olho) {
      const local = mundoParaOlho(olho, mouse.x, mouse.y);
      const lim = clamparElipse(
        repX + local.x * ganho,
        repY + local.y * ganho,
        raio,
        raioY,
      );
      out.x = lim.x;
      out.y = lim.y;
    } else {
      out.x = repX;
      out.y = repY;
    }
  }

  /**
   * @param {ContextoAtualizarOlho} ctx
   * @returns {ExtrasAnimOlho}
   */
  function atualizar(ctx) {
    const { dt, mouseCena, olhoMundoE, olhoMundoD, params } = ctx;
    const dtSafe = dt > 0.05 ? 0.05 : dt < 0 ? 0 : dt;

    const ativoOlhar = params.olhoOlharAtivo !== false;
    const ativoPiscada = params.olhoPiscadaAtiva !== false;
    const repX = params.olhoRepousoX ?? 0;
    const repY = params.olhoRepousoY ?? 0;
    const raio = params.olhoOlharRaio ?? 9;
    const raioY = raio * 0.72;
    const lambda = params.olhoOlharSuavidade ?? 12;
    const ganho = 0.085;

    if (ativoOlhar) {
      calcularAlvo(olhoMundoE, mouseCena, repX, repY, raio, raioY, ganho, alvoE);
      calcularAlvo(
        olhoMundoD || olhoMundoE,
        mouseCena,
        repX,
        repY,
        raio,
        raioY,
        ganho,
        alvoD,
      );
    } else {
      alvoE.x = repX;
      alvoE.y = repY;
      alvoD.x = repX;
      alvoD.y = repY;
    }

    const pesoOlhar = 1 - extras.piscada * 0.55;
    extras.olharE.x = seguir(
      extras.olharE.x,
      alvoE.x * pesoOlhar + repX * (1 - pesoOlhar),
      lambda,
      dtSafe,
    );
    extras.olharE.y = seguir(
      extras.olharE.y,
      alvoE.y * pesoOlhar + repY * (1 - pesoOlhar),
      lambda,
      dtSafe,
    );
    extras.olharD.x = seguir(
      extras.olharD.x,
      alvoD.x * pesoOlhar + repX * (1 - pesoOlhar),
      lambda,
      dtSafe,
    );
    extras.olharD.y = seguir(
      extras.olharD.y,
      alvoD.y * pesoOlhar + repY * (1 - pesoOlhar),
      lambda,
      dtSafe,
    );
    extras.olharX = extras.olharE.x;
    extras.olharY = extras.olharE.y;

    if (!ativoPiscada) {
      fase = "aberta";
      extras.piscada = seguir(extras.piscada, 0, 18, dtSafe);
      return extras;
    }

    const tFecha = params.olhoPiscadaFechaMs ?? 55;
    const tFechaHold = params.olhoPiscadaHoldMs ?? 30;
    const tAbre = params.olhoPiscadaAbreMs ?? 110;
    const minInt = params.olhoPiscadaIntervaloMin ?? 1.6;
    const maxInt = params.olhoPiscadaIntervaloMax ?? 5.2;

    tFase += dtSafe;

    if (fase === "aberta") {
      extras.piscada = seguir(extras.piscada, 0, 22, dtSafe);
      tAtePiscada -= dtSafe;
      if (tAtePiscada <= 0) {
        fase = "fechando";
        tFase = 0;
        duplaPendente = Math.random() < 0.18;
      }
    } else if (fase === "fechando") {
      extras.piscada = suave(tFase / (tFecha / 1000));
      if (tFase >= tFecha / 1000) {
        fase = "fechada";
        tFase = 0;
        extras.piscada = 1;
      }
    } else if (fase === "fechada") {
      extras.piscada = 1;
      if (tFase >= tFechaHold / 1000) {
        fase = "abrindo";
        tFase = 0;
      }
    } else if (fase === "abrindo") {
      extras.piscada = 1 - suave(tFase / (tAbre / 1000));
      if (tFase >= tAbre / 1000) {
        extras.piscada = 0;
        if (duplaPendente) {
          duplaPendente = false;
          fase = "fechando";
          tFase = 0;
        } else {
          fase = "aberta";
          tFase = 0;
          tAtePiscada = misturar(minInt, maxInt, Math.random());
        }
      }
    }

    return extras;
  }

  function obterExtras() {
    return extras;
  }

  function resetar() {
    extras.olharX = 0;
    extras.olharY = 0;
    extras.olharE.x = 0;
    extras.olharE.y = 0;
    extras.olharD.x = 0;
    extras.olharD.y = 0;
    extras.piscada = 0;
    fase = "aberta";
    tFase = 0;
    tAtePiscada = 2.2;
    duplaPendente = false;
  }

  function piscarAgora() {
    if (fase === "aberta" || fase === "abrindo") {
      fase = "fechando";
      tFase = 0;
      duplaPendente = false;
    }
  }

  return { atualizar, obterExtras, resetar, piscarAgora };
}
