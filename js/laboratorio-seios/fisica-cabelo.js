/**
 * Física de cabelo: mechas com mola + vento mundial.
 * Ativo: cabeloTras, mechaTras*, franjaD/E.
 * cabeloFrontal é rígido (sem física) — tratado só na hierarquia.
 */

const PASSO_FIXO = 1 / 120;
const MAX_SUBPASSOS = 6;
const LIM_ANG_VEL = 180;

/**
 * @typedef {Object} EstadoMechaCabelo
 * @property {number} angulo
 * @property {number} angVel
 * @property {number} tipX
 * @property {number} tipY
 * @property {number} tipVx
 * @property {number} tipVy
 */

/**
 * @typedef {Object} DefMechaCabelo
 * @property {string} chave
 * @property {number} ganhoVento
 * @property {number} ganhoResp
 * @property {number} massaMul
 * @property {number} limFrac
 * @property {number} sinal
 */

/**
 * Catálogo fixo O(1)/quadro.
 * Sinal: lado D (tela ←) negativo; lado E (tela →) positivo.
 * @type {readonly DefMechaCabelo[]}
 */
const MECHAS = Object.freeze([
  {
    chave: "cabeloTras",
    ganhoVento: 0.4,
    ganhoResp: 0.45,
    massaMul: 1.45,
    limFrac: 0.35,
    sinal: 1,
  },
  {
    chave: "mechaTras1",
    ganhoVento: 1.1,
    ganhoResp: 1,
    massaMul: 0.7,
    limFrac: 1,
    sinal: -1,
  },
  {
    chave: "mechaTras2",
    ganhoVento: 1.15,
    ganhoResp: 1,
    massaMul: 0.68,
    limFrac: 1,
    sinal: -1,
  },
  {
    chave: "mechaTras3",
    ganhoVento: 1.05,
    ganhoResp: 0.95,
    massaMul: 0.72,
    limFrac: 0.95,
    sinal: -1,
  },
  {
    chave: "mechaTras4",
    ganhoVento: 0.75,
    ganhoResp: 0.7,
    massaMul: 0.9,
    limFrac: 0.7,
    sinal: 1,
  },
  {
    chave: "mechaTras5",
    ganhoVento: 1.15,
    ganhoResp: 1,
    massaMul: 0.68,
    limFrac: 1,
    sinal: 1,
  },
  {
    chave: "mechaTras6",
    ganhoVento: 1.05,
    ganhoResp: 0.95,
    massaMul: 0.72,
    limFrac: 0.95,
    sinal: 1,
  },
  {
    chave: "mechaTras7",
    ganhoVento: 1.1,
    ganhoResp: 1,
    massaMul: 0.7,
    limFrac: 1,
    sinal: 1,
  },
  {
    chave: "franjaD",
    ganhoVento: 1.15,
    ganhoResp: 1.05,
    massaMul: 0.75,
    limFrac: 1,
    sinal: -1,
  },
  {
    chave: "franjaE",
    ganhoVento: 1.2,
    ganhoResp: 1.05,
    massaMul: 0.75,
    limFrac: 1,
    sinal: 1,
  },
]);

/** @returns {EstadoMechaCabelo} */
function criarEstadoMecha() {
  return {
    angulo: 0,
    angVel: 0,
    tipX: 0,
    tipY: 0,
    tipVx: 0,
    tipVy: 0,
  };
}

/** @param {number} v @param {number} min @param {number} max */
function clampar(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/** @param {number} v @param {number} limite */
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
 */
function passoMola(estado, alvo, k, damp, dt) {
  const a = (alvo - estado.x) * k;
  estado.v += a * dt;
  estado.v *= damp;
  estado.x += estado.v * dt;
}

/**
 * @param {number} tempo
 * @param {import("./params.js").ParamsLaboratorioSeios} params
 * @param {{ x: number, y: number }} rajada
 */
function calcularVentoMundial(tempo, params, rajada) {
  if (!params.ventoAtivo) {
    return {
      x: rajada.x * 0.92,
      y: rajada.y * 0.92,
    };
  }
  const tau = tempo * Math.PI * 2;
  const f = params.ventoFreq ?? 0.18;
  const ax = params.ventoAmpX ?? 10;
  const ay = params.ventoAmpY ?? 4;
  const turb = params.ventoTurbulencia ?? 0.35;

  const baseX =
    Math.sin(tau * f) * ax +
    Math.sin(tau * f * 2.17 + 1.1) * ax * turb * 0.45;
  const baseY =
    Math.sin(tau * f * 0.73 + 0.8) * ay +
    Math.sin(tau * f * 1.61 + 2.4) * ay * turb * 0.4;

  return {
    x: baseX + rajada.x,
    y: baseY + rajada.y,
  };
}

/** @param {import("./params.js").ParamsLaboratorioSeios} params @param {string} chave */
function mechaAtiva(params, chave) {
  if (chave === "cabeloTras" || chave === "franjaD" || chave === "franjaE") {
    return true;
  }
  const no = params[chave];
  return Boolean(no && (no.opacidade ?? 1) > 0.001);
}

export function criarMotorFisicaCabelo() {
  /** @type {Record<string, EstadoMechaCabelo>} */
  const mechas = {};
  for (const def of MECHAS) {
    mechas[def.chave] = criarEstadoMecha();
  }

  let acumulador = 0;
  let tempoAnim = 0;
  let vento = { x: 0, y: 0 };
  let rajada = { x: 0, y: 0 };

  /**
   * @param {EstadoMechaCabelo} mecha
   * @param {DefMechaCabelo} def
   * @param {import("./params.js").ParamsLaboratorioSeios} params
   * @param {number} dt
   * @param {number} ondaRespiracao
   */
  function passoMecha(mecha, def, params, dt, ondaRespiracao) {
    const massa = Math.max(0.12, (params.cabeloMassa ?? 0.7) * def.massaMul);
    const k = Math.max(1, params.cabeloRigidez ?? 42) / massa;
    const damp = clampar(params.cabeloAmortecimento ?? 0.86, 0.5, 0.985);
    const ganhoV = (params.cabeloGanhoVento ?? 1) * def.ganhoVento;
    const ganhoR = (params.cabeloGanhoRespiracao ?? 1) * def.ganhoResp;
    const limAng = Math.max(
      1,
      (params.cabeloLimiteAngulo ?? 14) * def.limFrac,
    );

    const alvoAngBruto =
      vento.x * ganhoV * 0.42 * def.sinal -
      ondaRespiracao * ganhoR * limAng * 0.55 * def.sinal;
    const alvoAng = clampar(saturar(alvoAngBruto, limAng * 1.15), -limAng, limAng);

    const angEstado = { x: mecha.angulo, v: mecha.angVel };
    passoMola(angEstado, alvoAng, k, damp, dt);
    mecha.angulo = clampar(angEstado.x, -limAng, limAng);
    mecha.angVel = clampar(
      saturar(angEstado.v, LIM_ANG_VEL),
      -LIM_ANG_VEL,
      LIM_ANG_VEL,
    );
    if (Math.abs(mecha.angulo) >= limAng - 0.02) mecha.angVel *= -0.28;

    // Raiz fixa — sem deslocamento tipX/tipY
    mecha.tipX = 0;
    mecha.tipY = 0;
    mecha.tipVx = 0;
    mecha.tipVy = 0;
  }

  /**
   * @param {import("./params.js").ParamsLaboratorioSeios} params
   * @param {number} dt
   * @param {{ ondaRespiracao?: number, cabecaMundo?: { x: number, y: number } | null }} [ctx]
   */
  function integrar(params, dt, ctx = {}) {
    if (!params.cabeloFisicaAtiva) {
      for (const def of MECHAS) {
        const m = mechas[def.chave];
        m.angulo *= 0.82;
        m.angVel *= 0.7;
        m.tipX = 0;
        m.tipY = 0;
        m.tipVx = 0;
        m.tipVy = 0;
        if (Math.abs(m.angulo) < 0.02) m.angulo = 0;
      }
      vento = calcularVentoMundial(tempoAnim, params, rajada);
      rajada.x *= 0.9;
      rajada.y *= 0.9;
      return;
    }

    const dtSafe = Math.min(0.05, Math.max(0, dt));
    acumulador += dtSafe;
    let passos = 0;
    const onda = ctx.ondaRespiracao ?? 0;

    while (acumulador >= PASSO_FIXO && passos < MAX_SUBPASSOS) {
      tempoAnim += PASSO_FIXO;
      vento = calcularVentoMundial(tempoAnim, params, rajada);
      rajada.x *= 0.965;
      rajada.y *= 0.965;

      for (let i = 0; i < MECHAS.length; i++) {
        const def = MECHAS[i];
        if (!mechaAtiva(params, def.chave)) continue;
        passoMecha(mechas[def.chave], def, params, PASSO_FIXO, onda);
      }
      acumulador -= PASSO_FIXO;
      passos += 1;
    }
    if (passos === MAX_SUBPASSOS) acumulador = 0;
  }

  function impulsionarRajada(forca = 1) {
    const f = clampar(forca, 0.2, 3);
    const dir = Math.random() > 0.5 ? 1 : -1;
    rajada.x += dir * (28 + Math.random() * 22) * f;
    rajada.y += (Math.random() - 0.35) * 12 * f;
  }

  function obterEstado() {
    /** @type {Record<string, EstadoMechaCabelo | { x: number, y: number }>} */
    const out = { vento: { ...vento } };
    for (const def of MECHAS) {
      out[def.chave] = { ...mechas[def.chave] };
    }
    return out;
  }

  function resetar() {
    for (const def of MECHAS) {
      mechas[def.chave] = criarEstadoMecha();
    }
    acumulador = 0;
    tempoAnim = 0;
    vento = { x: 0, y: 0 };
    rajada = { x: 0, y: 0 };
  }

  return {
    integrar,
    obterEstado,
    resetar,
    impulsionarRajada,
  };
}
