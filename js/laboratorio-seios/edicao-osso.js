/**
 * Catálogo de ossos editáveis + operações de edição espacial.
 * - Pivô: move a origem; arte e filhos ficam no mundo (compensa UV + offsets).
 * - Peça: move origem + arte juntos; filhos acompanham a hierarquia.
 */

import { matAplicar, matInversa } from "./matriz.js";

/**
 * @typedef {{ chave: string, pose: string, paiPose: string | null, filhos: string[], tex?: string | null, rotulo: string }} DefOssoArraste
 */

/** @type {readonly DefOssoArraste[]} */
export const OSSOS_ARRASTAVEIS = Object.freeze([
  {
    chave: "ossoCentral",
    pose: "ossoCentral",
    paiPose: null,
    filhos: ["torso", "torsoBaixo", "umbigo"],
    tex: null,
    rotulo: "Osso",
  },
  {
    chave: "torso",
    pose: "torso",
    paiPose: "ossoCentral",
    filhos: ["pescoco", "ossoPeito", "bracoSupE", "bracoSupD"],
    tex: "torso",
    rotulo: "Torso",
  },
  {
    chave: "bracoSupE",
    pose: "bracoSupE",
    paiPose: "torso",
    filhos: ["bracoInfE"],
    tex: "bracoSupE",
    rotulo: "Braço E",
  },
  {
    chave: "bracoInfE",
    pose: "bracoInfE",
    paiPose: "bracoSupE",
    filhos: ["maoE"],
    tex: "bracoInfE",
    rotulo: "Antebr. E",
  },
  {
    chave: "maoE",
    pose: "maoE",
    paiPose: "bracoInfE",
    filhos: [],
    tex: "maoE",
    rotulo: "Mão E",
  },
  {
    chave: "bracoSupD",
    pose: "bracoSupD",
    paiPose: "torso",
    filhos: ["bracoInfD"],
    tex: "bracoSupD",
    rotulo: "Braço D",
  },
  {
    chave: "bracoInfD",
    pose: "bracoInfD",
    paiPose: "bracoSupD",
    filhos: ["maoD"],
    tex: "bracoInfD",
    rotulo: "Antebr. D",
  },
  {
    chave: "maoD",
    pose: "maoD",
    paiPose: "bracoInfD",
    filhos: [],
    tex: "maoD",
    rotulo: "Mão D",
  },
  {
    chave: "pescoco",
    pose: "pescoco",
    paiPose: "torso",
    filhos: ["cabeca"],
    tex: "pescoco",
    rotulo: "Pescoço",
  },
  {
    chave: "cabeca",
    pose: "cabeca",
    paiPose: "pescoco",
    filhos: [
      "boca",
      "nariz",
      "olhoE",
      "olhoD",
      "orelhaE",
      "orelhaD",
      "cabeloTras",
      "mechaTras1",
      "mechaTras2",
      "mechaTras3",
      "mechaTras4",
      "mechaTras5",
      "mechaTras6",
      "mechaTras7",
      "mechaTras8",
      "cabeloFrontal",
      "franjaD",
      "franjaE",
    ],
    tex: "cabeca",
    rotulo: "Cabeça",
  },
  {
    chave: "cabeloTras",
    pose: "cabeloTras",
    paiPose: "cabeca",
    filhos: [],
    tex: "cabeloTras",
    rotulo: "Cabelo trás",
  },
  {
    chave: "mechaTras1",
    pose: "mechaTras1",
    paiPose: "cabeca",
    filhos: [],
    tex: "mechaTrasBang1",
    rotulo: "Mecha trás 1",
  },
  {
    chave: "mechaTras2",
    pose: "mechaTras2",
    paiPose: "cabeca",
    filhos: [],
    tex: "mechaTrasBang2",
    rotulo: "Mecha trás 2",
  },
  {
    chave: "mechaTras3",
    pose: "mechaTras3",
    paiPose: "cabeca",
    filhos: [],
    tex: "mechaTrasBang3",
    rotulo: "Mecha trás 3",
  },
  {
    chave: "mechaTras4",
    pose: "mechaTras4",
    paiPose: "cabeca",
    filhos: [],
    tex: "mechaTrasCentral",
    rotulo: "Mecha trás 4",
  },
  {
    chave: "mechaTras5",
    pose: "mechaTras5",
    paiPose: "cabeca",
    filhos: [],
    tex: "mechaTrasBang2",
    rotulo: "Mecha trás 5",
  },
  {
    chave: "mechaTras6",
    pose: "mechaTras6",
    paiPose: "cabeca",
    filhos: [],
    tex: "mechaTrasBang3",
    rotulo: "Mecha trás 6",
  },
  {
    chave: "mechaTras7",
    pose: "mechaTras7",
    paiPose: "cabeca",
    filhos: [],
    tex: "mechaTrasBang1",
    rotulo: "Mecha trás 7",
  },
  {
    chave: "cabeloFrontal",
    pose: "cabeloFrontal",
    paiPose: "cabeca",
    filhos: [],
    tex: "cabeloFrontal",
    rotulo: "Cabelo",
  },
  {
    chave: "franjaD",
    pose: "franjaD",
    paiPose: "cabeca",
    filhos: [],
    tex: "franjaD",
    rotulo: "Franja D",
  },
  {
    chave: "franjaE",
    pose: "franjaE",
    paiPose: "cabeca",
    filhos: [],
    tex: "franjaE",
    rotulo: "Franja E",
  },
  {
    chave: "orelhaE",
    pose: "orelhaE",
    paiPose: "cabeca",
    filhos: [],
    tex: "orelhaE",
    rotulo: "Orelha E",
  },
  {
    chave: "orelhaD",
    pose: "orelhaD",
    paiPose: "cabeca",
    filhos: [],
    tex: "orelhaD",
    rotulo: "Orelha D",
  },
  {
    chave: "torsoBaixo",
    pose: "torsoBaixo",
    paiPose: "ossoCentral",
    filhos: ["pelvis"],
    tex: "torsoBaixo",
    rotulo: "Baixo",
  },
  {
    chave: "pelvis",
    pose: "pelvis",
    paiPose: "torsoBaixo",
    filhos: ["pernaSupD", "pernaSupE"],
    tex: "pelvis",
    rotulo: "Pelvis",
  },
  {
    chave: "pernaSupD",
    pose: "pernaSupD",
    paiPose: "pelvis",
    filhos: ["pernaInfD"],
    tex: "pernaSupD",
    rotulo: "Coxa D",
  },
  {
    chave: "pernaInfD",
    pose: "pernaInfD",
    paiPose: "pernaSupD",
    filhos: ["peD"],
    tex: "pernaInfD",
    rotulo: "Canela D",
  },
  {
    chave: "peD",
    pose: "peD",
    paiPose: "pernaInfD",
    filhos: [],
    tex: "peD",
    rotulo: "Pé D",
  },
  {
    chave: "pernaSupE",
    pose: "pernaSupE",
    paiPose: "pelvis",
    filhos: ["pernaInfE"],
    tex: "pernaSupE",
    rotulo: "Coxa E",
  },
  {
    chave: "pernaInfE",
    pose: "pernaInfE",
    paiPose: "pernaSupE",
    filhos: ["peE"],
    tex: "pernaInfE",
    rotulo: "Canela E",
  },
  {
    chave: "peE",
    pose: "peE",
    paiPose: "pernaInfE",
    filhos: [],
    tex: "peE",
    rotulo: "Pé E",
  },
  {
    chave: "umbigo",
    pose: "umbigo",
    paiPose: "ossoCentral",
    filhos: [],
    tex: "umbigo",
    rotulo: "Umbigo",
  },
  {
    chave: "ossoPeito",
    pose: "ossoPeito",
    paiPose: "torso",
    filhos: ["seioE", "seioD"],
    tex: null,
    rotulo: "Peito",
  },
  {
    chave: "seioE",
    pose: "seioE",
    paiPose: "ossoPeito",
    filhos: ["mamiloE"],
    tex: "seioE",
    rotulo: "Seio E",
  },
  {
    chave: "seioD",
    pose: "seioD",
    paiPose: "ossoPeito",
    filhos: ["mamiloD"],
    tex: "seioD",
    rotulo: "Seio D",
  },
  {
    chave: "mamiloE",
    pose: "mamiloE",
    paiPose: "seioE",
    filhos: [],
    tex: "mamilo",
    rotulo: "Mam E",
  },
  {
    chave: "mamiloD",
    pose: "mamiloD",
    paiPose: "seioD",
    filhos: [],
    tex: "mamilo",
    rotulo: "Mam D",
  },
]);

/** Índice O(1) chave → def */
export const MAPA_OSSOS = (() => {
  /** @type {Map<string, DefOssoArraste>} */
  const m = new Map();
  for (const d of OSSOS_ARRASTAVEIS) m.set(d.chave, d);
  return m;
})();

const RAIO_HIT = 16;

/**
 * @param {import("./hierarquia.js").PoseResolvida} pose
 * @param {number} x
 * @param {number} y
 * @param {number} [raio]
 * @returns {DefOssoArraste | null}
 */
export function ossoSobCursor(pose, x, y, raio = RAIO_HIT) {
  let melhor = null;
  let melhorDist = raio;
  for (let i = 0; i < OSSOS_ARRASTAVEIS.length; i++) {
    const def = OSSOS_ARRASTAVEIS[i];
    const tm = pose[def.pose];
    if (!tm) continue;
    const d = Math.hypot(x - tm.x, y - tm.y);
    if (d < melhorDist) {
      melhorDist = d;
      melhor = def;
    }
  }
  return melhor;
}

/**
 * @param {{ a: number, b: number, c: number, d: number }} m
 * @param {number} dx
 * @param {number} dy
 */
function mundoParaLocal(m, dx, dy) {
  const inv = matInversa(m);
  if (!inv) return { x: dx, y: dy };
  return matAplicar(inv, dx, dy);
}

/**
 * Aplica Δ origem no espaço do pai (ou mundo se raiz).
 * @param {import("./params.js").ParamsLaboratorioSeios} p
 * @param {DefOssoArraste} def
 * @param {import("./hierarquia.js").PoseResolvida} pose
 * @param {number} dxMundo
 * @param {number} dyMundo
 * @returns {{ ok: boolean, deltaNoLocal: { x: number, y: number } }}
 */
function aplicarDeltaOrigem(p, def, pose, dxMundo, dyMundo) {
  const noMundo = pose[def.pose];
  if (!noMundo) return { ok: false, deltaNoLocal: { x: 0, y: 0 } };

  const Lno = { a: noMundo.a, b: noMundo.b, c: noMundo.c, d: noMundo.d };
  const deltaNoLocal = mundoParaLocal(Lno, dxMundo, dyMundo);

  if (def.chave === "ossoCentral") {
    p.ossoCentral = {
      ...p.ossoCentral,
      x: p.ossoCentral.x + dxMundo,
      y: p.ossoCentral.y + dyMundo,
    };
    return { ok: true, deltaNoLocal };
  }

  const paiMundo = def.paiPose ? pose[def.paiPose] : null;
  if (!paiMundo || !p[def.chave]) {
    return { ok: false, deltaNoLocal: { x: 0, y: 0 } };
  }
  const dOff = mundoParaLocal(
    { a: paiMundo.a, b: paiMundo.b, c: paiMundo.c, d: paiMundo.d },
    dxMundo,
    dyMundo,
  );
  const no = { ...p[def.chave] };
  no.x = (no.x ?? 0) + dOff.x;
  no.y = (no.y ?? 0) + dOff.y;
  p[def.chave] = no;
  return { ok: true, deltaNoLocal };
}

/**
 * Move só o pivô/joint: arte e filhos ficam no mundo.
 * @param {import("./params.js").ParamsLaboratorioSeios} params
 * @param {DefOssoArraste} def
 * @param {import("./hierarquia.js").PoseResolvida} pose
 * @param {number} dxMundo
 * @param {number} dyMundo
 * @param {import("./recursos.js").PacoteTexturas | null} texturas
 */
export function deslocarPivoOsso(params, def, pose, dxMundo, dyMundo, texturas) {
  if (Math.abs(dxMundo) < 1e-6 && Math.abs(dyMundo) < 1e-6) return params;

  /** @type {import("./params.js").ParamsLaboratorioSeios} */
  const p = { ...params };
  const { ok, deltaNoLocal } = aplicarDeltaOrigem(
    p,
    def,
    pose,
    dxMundo,
    dyMundo,
  );
  if (!ok) return params;

  if (def.chave !== "ossoCentral" && p[def.chave]) {
    const chaveTex = def.tex;
    const tex = chaveTex && texturas ? texturas[chaveTex] : null;
    if (tex && tex.largura > 0 && tex.altura > 0) {
      const no = { ...p[def.chave] };
      no.pivoX = (no.pivoX ?? 0.5) + deltaNoLocal.x / tex.largura;
      no.pivoY = (no.pivoY ?? 0.5) + deltaNoLocal.y / tex.altura;
      p[def.chave] = no;
    }
  }

  for (const filhoChave of def.filhos) {
    const filho = p[filhoChave];
    if (!filho || typeof filho !== "object") continue;
    p[filhoChave] = {
      ...filho,
      x: (filho.x ?? 0) - deltaNoLocal.x,
      y: (filho.y ?? 0) - deltaNoLocal.y,
    };
  }

  return p;
}

/**
 * Move a peça inteira (origem + arte); filhos acompanham.
 * @param {import("./params.js").ParamsLaboratorioSeios} params
 * @param {DefOssoArraste} def
 * @param {import("./hierarquia.js").PoseResolvida} pose
 * @param {number} dxMundo
 * @param {number} dyMundo
 */
export function deslocarPecaOsso(params, def, pose, dxMundo, dyMundo) {
  if (Math.abs(dxMundo) < 1e-6 && Math.abs(dyMundo) < 1e-6) return params;

  /** @type {import("./params.js").ParamsLaboratorioSeios} */
  const p = { ...params };
  const { ok } = aplicarDeltaOrigem(p, def, pose, dxMundo, dyMundo);
  return ok ? p : params;
}
