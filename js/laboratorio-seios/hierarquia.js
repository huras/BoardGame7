/**
 * Hierarquia de ossos / pivôs do laboratório de seios.
 *
 *   ossoCentral (mundo)
 *   ├── torsoBaixo
 *   │   └── pelvis (atrás do torso baixo na pintura)
 *   │       ├── pernaSupD  (direita do personagem = esquerda da tela)
 *   │       │     └── pernaInfD  (canela)
 *   │       │           └── peD  (pé)
 *   │       └── pernaSupE  (esquerda do personagem = direita da tela)
 *   │             └── pernaInfE  (canela)
 *   │                   └── peE  (pé)
 *   ├── torsoCentro  (girl-2, opcional)
 *   ├── pussy        (girl-2, opcional)
 *   ├── torso
 *   │   ├── bracoSupD  (direita do personagem — atrás do torso)
 *   │   │     └── bracoInfD
 *   │   │           └── maoD
 *   │   ├── bracoSupE  (esquerda do personagem)
 *   │   │     └── bracoInfE
 *   │   │           └── maoE
 *   │   ├── pescoco
 *   │   │   └── cabeca
 *   │   │       ├── orelhaE / orelhaD
 *   │   │       ├── cabeloTras / mechaTras* (vento + física; sem distorção do peito)
 *   │   │       ├── cabeloFrontal (rígido — sem vento/física)
 *   │   │       ├── franjaD / franjaE (vento + física)
 *   │   │       ├── olhoE / olhoD
 *   │   │       │     ├── branco · máscara→íris/pupila/reflexo
 *   │   │       │     ├── pálpebras · início pálpebra · sombrancelha
 *   │   │       ├── boca / nariz
 *   │   └── ossoPeito → seioE → mamiloE (posição herda squash/shear; sprite rígido)
 *   │                → seioD → mamiloD
 *   └── umbigo
 *
 * Jiggle (pêndulo + shear + squash) aplica nos sprites dos seios.
 * Mamilos acompanham a distorção na distância raiz→mamilo; o desenho fica rígido.
 * E/D = esquerda/direita do personagem de frente, não da tela.
 */

import { grausParaRadianos } from "../minigame-penetracao/utilitarios.js";
import { calcularExtrasIkPerna } from "./ik-pernas.js";
import { calcularExtrasIkBraco } from "./ik-bracos.js";
import { matDeRotShearEscala, matMultiplicar } from "./matriz.js";
import { resolverNo, tmDe } from "./resolver-no.js";
import { chavesMechaTras } from "./params.js";

/** @typedef {import("./resolver-no.js").TransformMundo} TransformMundo */

/**
 * @typedef {Object} PoseResolvida
 * @property {TransformMundo} ossoCentral
 * @property {TransformMundo} torso
 * @property {TransformMundo | null} torsoCentro
 * @property {TransformMundo} torsoBaixo
 * @property {TransformMundo | null} pussy
 * @property {TransformMundo} pelvis
 * @property {TransformMundo} pernaSupD
 * @property {TransformMundo} pernaInfD
 * @property {TransformMundo} peD
 * @property {TransformMundo} pernaSupE
 * @property {TransformMundo} pernaInfE
 * @property {TransformMundo} peE
 * @property {TransformMundo} bracoSupE
 * @property {TransformMundo} bracoInfE
 * @property {TransformMundo} maoE
 * @property {TransformMundo} bracoSupD
 * @property {TransformMundo} bracoInfD
 * @property {TransformMundo} maoD
 * @property {TransformMundo} pescoco
 * @property {TransformMundo} cabeca
 * @property {TransformMundo | null} boca
 * @property {TransformMundo | null} nariz
 * @property {TransformMundo} orelhaE
 * @property {TransformMundo} orelhaD
 * @property {TransformMundo} cabeloTras
 * @property {TransformMundo[]} mechasTras
 * @property {TransformMundo} cabeloFrontal
 * @property {TransformMundo} franjaD
 * @property {TransformMundo} franjaE
 * @property {TransformMundo} olhoE
 * @property {TransformMundo} brancoOlhoE
 * @property {TransformMundo} mascaraPupilaE
 * @property {TransformMundo} irisOlhoE
 * @property {TransformMundo} pupilaOlhoE
 * @property {TransformMundo} reflexoOlhoE
 * @property {TransformMundo} palpebraInfE
 * @property {TransformMundo} palpebraSupE
 * @property {TransformMundo} inicioPalpebraSupE
 * @property {TransformMundo} sombrancelhaE
 * @property {TransformMundo | null} olhoD
 * @property {TransformMundo | null} brancoOlhoD
 * @property {TransformMundo | null} mascaraPupilaD
 * @property {TransformMundo | null} irisOlhoD
 * @property {TransformMundo | null} pupilaOlhoD
 * @property {TransformMundo | null} reflexoOlhoD
 * @property {TransformMundo | null} palpebraInfD
 * @property {TransformMundo | null} palpebraSupD
 * @property {TransformMundo | null} inicioPalpebraSupD
 * @property {TransformMundo | null} sombrancelhaD
 * @property {TransformMundo} umbigo
 * @property {TransformMundo} ossoPeito
 * @property {TransformMundo} seioE
 * @property {TransformMundo} seioD
 * @property {TransformMundo} mamiloE
 * @property {TransformMundo} mamiloD
 */

export { resolverNo } from "./resolver-no.js";

/**
 * Mamilo: offset local sob o seio já distorcido (escala/shear mudam a distância
 * até a raiz). Órbita leve na superfície; o sprite em si fica rígido depois.
 * @param {{ x: number, y: number }} no
 * @param {import("./fisica-seios.js").EstadoSeio | undefined} fis
 * @param {number} liberdade 0–1
 */
function extrasMamiloOrbital(no, fis, liberdade) {
  const lib = Math.max(0, Math.min(1, liberdade));
  if (lib <= 0 || !fis) {
    return { ox: 0, oy: 0, rotExtraDeg: 0 };
  }
  const lx = no.x;
  const ly = no.y;
  const raio = Math.hypot(lx, ly) || 1;
  const ang0 = Math.atan2(ly, lx);
  // Tangente à órbita: deslize leve pelo shear (pele)
  const deslize = Math.max(-0.18, Math.min(0.18, fis.shear * 0.22 * lib));
  const radial = Math.max(-0.1, Math.min(0.1, fis.stretch * 0.08 * lib));
  const raio2 = raio * (1 + radial);
  const ang = ang0 + deslize;
  return {
    ox: Math.cos(ang) * raio2 - lx,
    oy: Math.sin(ang) * raio2 - ly,
    rotExtraDeg: fis.shear * 4 * lib,
  };
}

/**
 * Sprite do mamilo sem squash/shear (posição mundo já veio distorcida do seio).
 * @param {TransformMundo} tm
 * @returns {TransformMundo}
 */
function tornarSpriteRigido(tm) {
  const s = (Math.abs(tm.escalaX) + Math.abs(tm.escalaY)) * 0.5;
  const m = matDeRotShearEscala(tm.rotRad, 0, s, s);
  return tmDe(tm.x, tm.y, m, tm.pivoX, tm.pivoY, 0);
}

/**
 * Filho ancorado na posição do pai, sem herdar escala/shear do pai.
 * Preserva matrix local do FLA (incl. espelho a=-1).
 * @param {TransformMundo} pai
 * @param {import("./params.js").NoPeca} no
 * @param {{ rotExtraDeg?: number, ox?: number, oy?: number }} [extra]
 * @returns {TransformMundo}
 */
function resolverNoSemDistorcao(pai, no, extra = {}) {
  const ox = extra.ox || 0;
  const oy = extra.oy || 0;
  const lx = (no.x || 0) + ox;
  const ly = (no.y || 0) + oy;
  const x = pai.x + pai.a * lx + pai.c * ly;
  const y = pai.y + pai.b * lx + pai.d * ly;

  const Rp = matDeRotShearEscala(pai.rotRad, 0, 1, 1);
  /** @type {{ a: number, b: number, c: number, d: number }} */
  let Lf;
  if (no.a != null && no.d != null) {
    Lf = {
      a: no.a,
      b: no.b ?? 0,
      c: no.c ?? 0,
      d: no.d,
    };
  } else {
    const s = no.escala ?? 1;
    Lf = matDeRotShearEscala(
      grausParaRadianos(no.rotacao || 0),
      0,
      s,
      s,
    );
  }
  if (extra.rotExtraDeg) {
    Lf = matMultiplicar(
      matDeRotShearEscala(grausParaRadianos(extra.rotExtraDeg), 0, 1, 1),
      Lf,
    );
  }
  return tmDe(x, y, matMultiplicar(Rp, Lf), no.pivoX ?? 0.5, no.pivoY ?? 0.5, 0);
}

/**
 * @param {import("./params.js").ParamsLaboratorioSeios} params
 * @param {Object} [extras]
 * @param {number} [extras.respiracaoEscala]  1 = neutro; >1 inspira (só o sprite do torso)
 * @param {number} [extras.balancoDeg]
 * @param {number} [extras.idleOx]  offset mundo X na raiz (idle)
 * @param {number} [extras.idleOy]  offset mundo Y na raiz (idle)
 * @param {{ esquerdo?: import("./fisica-seios.js").EstadoSeio, direito?: import("./fisica-seios.js").EstadoSeio }} [extras.fisica]
 * @param {import("./fisica-cabelo.js").EstadoFisicaCabelo} [extras.fisicaCabelo]
 * @param {import("./animacao-olho.js").ExtrasAnimOlho} [extras.olhoAnim]
 * @param {{ ativo?: boolean, bind?: import("./ik-pernas.js").BindIkPernas, chaoY?: number }} [extras.ikPernas]
 * @param {{ ativo?: boolean, bind?: import("./ik-bracos.js").BindIkBracos }} [extras.ikBracos]
 * @returns {PoseResolvida}
 */
export function resolverHierarquia(params, extras = {}) {
  const respiracaoEscala = extras.respiracaoEscala ?? 1;
  const balancoDeg = extras.balancoDeg || 0;
  const idleOx = extras.idleOx || 0;
  const idleOy = extras.idleOy || 0;
  const fisE = extras.fisica?.esquerdo;
  const fisD = extras.fisica?.direito;
  const fisCab = extras.fisicaCabelo;
  const mamiloLib = params.mamiloLiberdade ?? 0.4;
  const olhoAnim = extras.olhoAnim || {
    olharX: 0,
    olharY: 0,
    olharE: { x: 0, y: 0 },
    olharD: { x: 0, y: 0 },
    piscada: 0,
  };

  const rotOsso = grausParaRadianos(params.ossoCentral.rotacao + balancoDeg);
  const Losso = matDeRotShearEscala(rotOsso, 0, 1, 1);
  /** @type {TransformMundo} */
  const ossoCentral = tmDe(
    params.ossoCentral.x + idleOx,
    params.ossoCentral.y + idleOy,
    Losso,
    0.5,
    0.5,
  );

  // Respiração: escala SÓ no sprite do torso — filhos compensam (antiResp)
  const escalaRespY = respiracaoEscala;
  const escalaRespX = 1 + (respiracaoEscala - 1) * 0.7;
  const deltaInspira = respiracaoEscala - 1;
  const afastamentoSeios = deltaInspira * (params.respiracaoAfastamento ?? 240);
  const aberturaPeito = params.respiracaoAberturaPeito ?? 0.55;
  const rotSeios = params.respiracaoRotSeios ?? 6;
  const antiResp = {
    escalaX: 1 / Math.max(1e-6, escalaRespX),
    escalaY: 1 / Math.max(1e-6, escalaRespY),
  };

  const torso = resolverNo(ossoCentral, params.torso, {
    escalaX: escalaRespX,
    escalaY: escalaRespY,
  });
  // Braços / pescoço / peito não incham com a respiração do torso
  /** @type {import("./ik-bracos.js").ExtrasIkBraco | null} */
  let ikBracoD = null;
  /** @type {import("./ik-bracos.js").ExtrasIkBraco | null} */
  let ikBracoE = null;
  const ikBracosCfg = extras.ikBracos;
  if (ikBracosCfg?.ativo && ikBracosCfg.bind) {
    ikBracoD = calcularExtrasIkBraco(
      torso,
      {
        bracoSup: params.bracoSupD,
        bracoInf: params.bracoInfD,
        mao: params.maoD,
      },
      ikBracosCfg.bind.d,
      antiResp,
    );
    ikBracoE = calcularExtrasIkBraco(
      torso,
      {
        bracoSup: params.bracoSupE,
        bracoInf: params.bracoInfE,
        mao: params.maoE,
      },
      ikBracosCfg.bind.e,
      antiResp,
    );
  }

  const bracoSupE = resolverNo(
    torso,
    params.bracoSupE,
    ikBracoE?.sup ?? antiResp,
  );
  const bracoInfE = resolverNo(bracoSupE, params.bracoInfE, ikBracoE?.inf);
  const maoE = resolverNo(bracoInfE, params.maoE, ikBracoE?.mao);
  const bracoSupD = resolverNo(
    torso,
    params.bracoSupD,
    ikBracoD?.sup ?? antiResp,
  );
  const bracoInfD = resolverNo(bracoSupD, params.bracoInfD, ikBracoD?.inf);
  const maoD = resolverNo(bracoInfD, params.maoD, ikBracoD?.mao);
  const pescoco = resolverNo(torso, params.pescoco, antiResp);
  const cabeca = resolverNo(pescoco, params.cabeca);
  const orelhaE = resolverNo(cabeca, params.orelhaE);
  const orelhaD = resolverNo(cabeca, params.orelhaD);
  // Cabelo trás + mechas: só rotação (raiz fixa; sem ox/oy de vento)
  const fisTras = fisCab?.cabeloTras;
  const cabeloTras = resolverNoSemDistorcao(cabeca, params.cabeloTras, {
    rotExtraDeg: fisTras?.angulo || 0,
  });
  /** @type {Record<string, TransformMundo>} */
  const mechasTrasPorChave = {};
  /** @type {TransformMundo[]} */
  const mechasTras = [];
  for (const chave of chavesMechaTras()) {
    const no = params[chave];
    if (!no) continue;
    const fis = fisCab?.[chave];
    const tm = resolverNoSemDistorcao(cabeca, no, {
      rotExtraDeg: fis?.angulo || 0,
    });
    mechasTrasPorChave[chave] = tm;
    if ((no.opacidade ?? 1) > 0.001) mechasTras.push(tm);
  }
  // Frontal-hair: rígido — sem vento, física, escala ou rot extra
  const cabeloFrontal = resolverNoSemDistorcao(cabeca, params.cabeloFrontal);
  const mechaFrD = fisCab?.franjaD;
  const mechaFrE = fisCab?.franjaE;
  const franjaD = resolverNo(cabeca, params.franjaD, {
    rotExtraDeg: mechaFrD?.angulo || 0,
  });
  const franjaE = resolverNo(cabeca, params.franjaE, {
    rotExtraDeg: mechaFrE?.angulo || 0,
  });

  /**
   * @param {import("./params.js").NoPeca} raizOlho
   * @param {{ x: number, y: number }} olhar
   * @param {{
   *   branco: import("./params.js").NoPeca,
   *   mascara: import("./params.js").NoPeca,
   *   iris: import("./params.js").NoPeca,
   *   pupila: import("./params.js").NoPeca,
   *   reflexo: import("./params.js").NoPeca,
   *   palpebraInf: import("./params.js").NoPeca,
   *   palpebraSup: import("./params.js").NoPeca,
   *   inicioPalpebra: import("./params.js").NoPeca,
   *   sombrancelha: import("./params.js").NoPeca,
   * }} pecas
   */
  function resolverOlho(raizOlho, olhar, pecas) {
    const olho = resolverNo(cabeca, raizOlho);
    const gx = olhar.x || 0;
    const gy = olhar.y || 0;
    const rx = gx * 0.82;
    const ry = gy * 0.82;
    const blink = olhoAnim.piscada || 0;
    const cursoSup = params.olhoPiscadaCursoSup ?? 16;
    const cursoInf = params.olhoPiscadaCursoInf ?? 5;
    const syMin = params.olhoPiscadaEscalaYMin ?? 0.04;
    const syBlink = 1 - blink * (1 - syMin);
    const squash = { escalaY: syBlink };
    const syContorno = 1 - blink * (1 - Math.max(syMin, 0.02));

    const branco = resolverNo(olho, pecas.branco, squash);
    const mascara = resolverNo(olho, pecas.mascara, squash);
    const iris = resolverNo(olho, pecas.iris, { ox: gx, oy: gy, ...squash });
    const pupila = resolverNo(olho, pecas.pupila, { ox: gx, oy: gy, ...squash });
    const reflexo = resolverNo(olho, pecas.reflexo, {
      ox: rx,
      oy: ry,
      ...squash,
    });
    const palpebraInf = resolverNo(olho, pecas.palpebraInf, {
      oy: -blink * cursoInf,
    });
    // Contorno/pálpebra sup: comprime no Y (matrix do filho D preservada)
    const palpebraSup = resolverNo(olho, pecas.palpebraSup, {
      escalaY: syContorno,
    });
    const inicioPalpebra = resolverNo(olho, pecas.inicioPalpebra, {
      escalaY: syContorno,
    });
    const sombrancelha = resolverNo(olho, pecas.sombrancelha, {
      oy: blink * cursoSup * 0.22,
    });
    return {
      olho,
      branco,
      mascara,
      iris,
      pupila,
      reflexo,
      palpebraInf,
      palpebraSup,
      inicioPalpebra,
      sombrancelha,
    };
  }

  const pecasE = {
    branco: params.brancoOlhoE,
    mascara: params.mascaraPupilaE,
    iris: params.irisOlhoE,
    pupila: params.pupilaOlhoE,
    reflexo: params.reflexoOlhoE,
    palpebraInf: params.palpebraInfE,
    palpebraSup: params.palpebraSupE,
    inicioPalpebra: params.inicioPalpebraSupE,
    sombrancelha: params.sombrancelhaE,
  };
  const pecasD = {
    branco: params.brancoOlhoD || params.brancoOlhoE,
    mascara: params.mascaraPupilaD || params.mascaraPupilaE,
    iris: params.irisOlhoD || params.irisOlhoE,
    pupila: params.pupilaOlhoD || params.pupilaOlhoE,
    reflexo: params.reflexoOlhoD || params.reflexoOlhoE,
    palpebraInf: params.palpebraInfD || params.palpebraInfE,
    palpebraSup: params.palpebraSupD || params.palpebraSupE,
    inicioPalpebra: params.inicioPalpebraSupD || params.inicioPalpebraSupE,
    sombrancelha: params.sombrancelhaD || params.sombrancelhaE,
  };

  const olharE = olhoAnim.olharE || {
    x: olhoAnim.olharX || 0,
    y: olhoAnim.olharY || 0,
  };
  const olharD = olhoAnim.olharD || olharE;
  const olhoEParts = resolverOlho(params.olhoE, olharE, pecasE);
  const olhoDParts = params.olhoD
    ? resolverOlho(params.olhoD, olharD, pecasD)
    : null;

  const boca = params.boca ? resolverNo(cabeca, params.boca) : null;
  const nariz = params.nariz ? resolverNo(cabeca, params.nariz) : null;

  // Baixo / centro / pussy: filhos do osso, sem escala de respiração
  const torsoBaixo = resolverNo(ossoCentral, params.torsoBaixo, {
    rotExtraDeg: balancoDeg * -0.15,
  });
  const torsoCentro =
    params.torsoCentro && (params.torsoCentro.opacidade ?? 1) > 0.001
      ? resolverNo(ossoCentral, params.torsoCentro, {
          rotExtraDeg: balancoDeg * -0.12,
        })
      : null;
  const pussy =
    params.pussy && (params.pussy.opacidade ?? 1) > 0.001
      ? resolverNo(ossoCentral, params.pussy, {
          rotExtraDeg: balancoDeg * -0.18,
        })
      : null;
  const pelvis = resolverNo(torsoBaixo, params.pelvis);

  /** @type {import("./ik-pernas.js").ExtrasIkPerna | null} */
  let ikD = null;
  /** @type {import("./ik-pernas.js").ExtrasIkPerna | null} */
  let ikE = null;
  const ikCfg = extras.ikPernas;
  if (ikCfg?.ativo && ikCfg.bind) {
    const chaoY = ikCfg.chaoY ?? ikCfg.bind.chaoY;
    const chaoYBind = ikCfg.bind.chaoY;
    ikD = calcularExtrasIkPerna(
      pelvis,
      {
        pernaSup: params.pernaSupD,
        pernaInf: params.pernaInfD,
        pe: params.peD,
      },
      ikCfg.bind.d,
      chaoY,
      chaoYBind,
    );
    ikE = calcularExtrasIkPerna(
      pelvis,
      {
        pernaSup: params.pernaSupE,
        pernaInf: params.pernaInfE,
        pe: params.peE,
      },
      ikCfg.bind.e,
      chaoY,
      chaoYBind,
    );
  }

  const pernaSupD = resolverNo(pelvis, params.pernaSupD, ikD?.sup);
  const pernaInfD = resolverNo(pernaSupD, params.pernaInfD, ikD?.inf);
  const peD = resolverNo(pernaInfD, params.peD, ikD?.pe);
  const pernaSupE = resolverNo(pelvis, params.pernaSupE, ikE?.sup);
  const pernaInfE = resolverNo(pernaSupE, params.pernaInfE, ikE?.inf);
  const peE = resolverNo(pernaInfE, params.peE, ikE?.pe);
  const umbigo = resolverNo(ossoCentral, params.umbigo, {
    rotExtraDeg: balancoDeg * -0.1,
  });
  const ossoPeito = resolverNo(torso, params.ossoPeito, {
    // antiResp + abertura lateral do peito (não herda o “inchaço” Y/X do torso)
    escalaX: antiResp.escalaX * (1 + deltaInspira * aberturaPeito),
    escalaY: antiResp.escalaY,
  });

  // Compensa só a abertura do peito (torso já foi anulado no ossoPeito)
  const compEscalaX = 1 / Math.max(1e-6, 1 + deltaInspira * aberturaPeito);
  const compEscalaY = 1;

  const extraSeioE = {
    rotExtraDeg: (fisE?.angulo || 0) + balancoDeg * -0.2 + deltaInspira * rotSeios,
    ox: (fisE?.tipX || 0) + afastamentoSeios,
    oy: fisE?.tipY || 0,
    escalaX: compEscalaX,
    escalaY: compEscalaY,
  };
  const extraSeioD = {
    rotExtraDeg: (fisD?.angulo || 0) + balancoDeg * 0.2 - deltaInspira * rotSeios,
    ox: (fisD?.tipX || 0) - afastamentoSeios,
    oy: fisD?.tipY || 0,
    escalaX: compEscalaX,
    escalaY: compEscalaY,
  };

  // Sprite do seio com shear/squash (jiggle em cima da compensação)
  const seioE = resolverNo(ossoPeito, params.seioE, {
    ...extraSeioE,
    escalaX: (fisE?.escalaX ?? 1) * compEscalaX,
    escalaY: (fisE?.escalaY ?? 1) * compEscalaY,
    shear: fisE?.shear || 0,
  });
  const seioD = resolverNo(ossoPeito, params.seioD, {
    ...extraSeioD,
    escalaX: (fisD?.escalaX ?? 1) * compEscalaX,
    escalaY: (fisD?.escalaY ?? 1) * compEscalaY,
    shear: fisD?.shear || 0,
  });

  // Posição herda escala/shear do seio; sprite do mamilo permanece rígido
  const mamiloE = tornarSpriteRigido(
    resolverNo(seioE, params.mamiloE, extrasMamiloOrbital(params.mamiloE, fisE, mamiloLib)),
  );
  const mamiloD = tornarSpriteRigido(
    resolverNo(seioD, params.mamiloD, extrasMamiloOrbital(params.mamiloD, fisD, mamiloLib)),
  );

  return {
    ossoCentral,
    torso,
    torsoCentro,
    pescoco,
    cabeca,
    boca,
    nariz,
    orelhaE,
    orelhaD,
    cabeloTras,
    mechasTras,
    mechaTras1: mechasTrasPorChave.mechaTras1,
    mechaTras2: mechasTrasPorChave.mechaTras2,
    mechaTras3: mechasTrasPorChave.mechaTras3,
    mechaTras4: mechasTrasPorChave.mechaTras4,
    mechaTras5: mechasTrasPorChave.mechaTras5,
    mechaTras6: mechasTrasPorChave.mechaTras6,
    mechaTras7: mechasTrasPorChave.mechaTras7,
    mechaTras8: mechasTrasPorChave.mechaTras8,
    cabeloFrontal,
    franjaD,
    franjaE,
    olhoE: olhoEParts.olho,
    brancoOlhoE: olhoEParts.branco,
    mascaraPupilaE: olhoEParts.mascara,
    irisOlhoE: olhoEParts.iris,
    pupilaOlhoE: olhoEParts.pupila,
    reflexoOlhoE: olhoEParts.reflexo,
    palpebraInfE: olhoEParts.palpebraInf,
    palpebraSupE: olhoEParts.palpebraSup,
    inicioPalpebraSupE: olhoEParts.inicioPalpebra,
    sombrancelhaE: olhoEParts.sombrancelha,
    olhoD: olhoDParts?.olho || null,
    brancoOlhoD: olhoDParts?.branco || null,
    mascaraPupilaD: olhoDParts?.mascara || null,
    irisOlhoD: olhoDParts?.iris || null,
    pupilaOlhoD: olhoDParts?.pupila || null,
    reflexoOlhoD: olhoDParts?.reflexo || null,
    palpebraInfD: olhoDParts?.palpebraInf || null,
    palpebraSupD: olhoDParts?.palpebraSup || null,
    inicioPalpebraSupD: olhoDParts?.inicioPalpebra || null,
    sombrancelhaD: olhoDParts?.sombrancelha || null,
    torsoBaixo,
    pussy,
    pelvis,
    pernaSupD,
    pernaInfD,
    peD,
    pernaSupE,
    pernaInfE,
    peE,
    bracoSupE,
    bracoInfE,
    maoE,
    bracoSupD,
    bracoInfD,
    maoD,
    umbigo,
    ossoPeito,
    seioE,
    seioD,
    mamiloE,
    mamiloD,
  };
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {import("./recursos.js").Textura} img
 * @param {TransformMundo} tm
 * @param {number} [opacidade]
 */
export function desenharSpriteMundo(ctx, img, tm, opacidade = 1) {
  const w = img.largura;
  const h = img.altura;
  ctx.save();
  ctx.globalAlpha = opacidade;
  ctx.translate(tm.x, tm.y);
  ctx.transform(tm.a, tm.b, tm.c, tm.d, 0, 0);
  ctx.drawImage(
    img.fonte,
    0,
    0,
    img.bw,
    img.bh,
    -tm.pivoX * w,
    -tm.pivoY * h,
    w,
    h,
  );
  ctx.restore();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {TransformMundo} tm
 * @param {number} aberturaMaxDeg
 * @param {number} anguloDeg
 */
export function desenharConeAbertura(ctx, tm, aberturaMaxDeg, anguloDeg) {
  const raio = 42;
  const base = tm.rotRad - grausParaRadianos(anguloDeg);
  const max = grausParaRadianos(aberturaMaxDeg);

  ctx.save();
  ctx.translate(tm.x, tm.y);

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, raio, base - max, base + max);
  ctx.closePath();
  ctx.fillStyle = "rgba(94, 184, 232, 0.12)";
  ctx.fill();
  ctx.strokeStyle = "rgba(94, 184, 232, 0.45)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(base) * raio, Math.sin(base) * raio);
  ctx.strokeStyle = "rgba(232, 180, 80, 0.9)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(
    Math.cos(tm.rotRad) * (raio * 0.85),
    Math.sin(tm.rotRad) * (raio * 0.85),
  );
  ctx.strokeStyle = "rgba(232, 120, 120, 0.85)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {PoseResolvida} pose
 * @param {import("./params.js").ParamsLaboratorioSeios} [params]
 * @param {{ esquerdo?: import("./fisica-seios.js").EstadoSeio, direito?: import("./fisica-seios.js").EstadoSeio }} [fisica]
 * @param {string | null} [destaqueChave]
 */
export function desenharGuiasHierarquia(ctx, pose, params, fisica, destaqueChave = null) {
  const nos = [
    { t: pose.ossoCentral, r: "Osso", chave: "ossoCentral", tipo: "raiz" },
    { t: pose.torso, r: "Torso", chave: "torso", tipo: "no" },
    ...(pose.torsoCentro
      ? [{ t: pose.torsoCentro, r: "Torso centro", chave: "torsoCentro", tipo: "no" }]
      : []),
    { t: pose.pescoco, r: "Pescoço", chave: "pescoco", tipo: "no" },
    { t: pose.cabeca, r: "Cabeça", chave: "cabeca", tipo: "no" },
    { t: pose.orelhaE, r: "Orelha E", chave: "orelhaE", tipo: "no" },
    { t: pose.orelhaD, r: "Orelha D", chave: "orelhaD", tipo: "no" },
    { t: pose.cabeloTras, r: "Cabelo trás", chave: "cabeloTras", tipo: "no" },
    ...pose.mechasTras.map((t, i) => ({
      t,
      r: `Mecha trás ${i + 1}`,
      chave: `mechaTras${i + 1}`,
      tipo: "no",
    })),
    { t: pose.cabeloFrontal, r: "Cabelo", chave: "cabeloFrontal", tipo: "no" },
    { t: pose.franjaD, r: "Franja D", chave: "franjaD", tipo: "no" },
    { t: pose.franjaE, r: "Franja E", chave: "franjaE", tipo: "no" },
    ...(pose.nariz ? [{ t: pose.nariz, r: "Nariz", chave: "nariz", tipo: "no" }] : []),
    ...(pose.boca ? [{ t: pose.boca, r: "Boca", chave: "boca", tipo: "no" }] : []),
    { t: pose.olhoE, r: "Olho E", chave: "olhoE", tipo: "no" },
    ...(pose.olhoD ? [{ t: pose.olhoD, r: "Olho D", chave: "olhoD", tipo: "no" }] : []),
    { t: pose.mascaraPupilaE, r: "Másc.", chave: "mascaraPupilaE", tipo: "no" },
    { t: pose.torsoBaixo, r: "Baixo", chave: "torsoBaixo", tipo: "no" },
    ...(pose.pussy
      ? [{ t: pose.pussy, r: "Pussy", chave: "pussy", tipo: "no" }]
      : []),
    { t: pose.pelvis, r: "Pelvis", chave: "pelvis", tipo: "no" },
    { t: pose.pernaSupD, r: "Coxa D", chave: "pernaSupD", tipo: "no" },
    { t: pose.pernaInfD, r: "Canela D", chave: "pernaInfD", tipo: "no" },
    { t: pose.peD, r: "Pé D", chave: "peD", tipo: "no" },
    { t: pose.pernaSupE, r: "Coxa E", chave: "pernaSupE", tipo: "no" },
    { t: pose.pernaInfE, r: "Canela E", chave: "pernaInfE", tipo: "no" },
    { t: pose.peE, r: "Pé E", chave: "peE", tipo: "no" },
    { t: pose.bracoSupE, r: "Braço E", chave: "bracoSupE", tipo: "no" },
    { t: pose.bracoInfE, r: "Antebr. E", chave: "bracoInfE", tipo: "no" },
    { t: pose.maoE, r: "Mão E", chave: "maoE", tipo: "no" },
    { t: pose.bracoSupD, r: "Braço D", chave: "bracoSupD", tipo: "no" },
    { t: pose.bracoInfD, r: "Antebr. D", chave: "bracoInfD", tipo: "no" },
    { t: pose.maoD, r: "Mão D", chave: "maoD", tipo: "no" },
    { t: pose.umbigo, r: "Umbigo", chave: "umbigo", tipo: "no" },
    { t: pose.ossoPeito, r: "Peito", chave: "ossoPeito", tipo: "ossoPeito" },
    { t: pose.seioE, r: "Seio E", chave: "seioE", tipo: "no" },
    { t: pose.seioD, r: "Seio D", chave: "seioD", tipo: "no" },
    { t: pose.mamiloE, r: "Mam E", chave: "mamiloE", tipo: "no" },
    { t: pose.mamiloD, r: "Mam D", chave: "mamiloD", tipo: "no" },
  ];

  ctx.save();
  ctx.strokeStyle = "rgba(94, 184, 232, 0.55)";
  ctx.lineWidth = 1.5;
  const ligacoes = [
    [pose.ossoCentral, pose.torso],
    ...(pose.torsoCentro ? [[pose.ossoCentral, pose.torsoCentro]] : []),
    [pose.torso, pose.pescoco],
    [pose.pescoco, pose.cabeca],
    [pose.cabeca, pose.orelhaE],
    [pose.cabeca, pose.orelhaD],
    [pose.cabeca, pose.cabeloTras],
    ...pose.mechasTras.map((t) => [pose.cabeca, t]),
    [pose.cabeca, pose.cabeloFrontal],
    [pose.cabeca, pose.franjaD],
    [pose.cabeca, pose.franjaE],
    ...(pose.nariz ? [[pose.cabeca, pose.nariz]] : []),
    ...(pose.boca ? [[pose.cabeca, pose.boca]] : []),
    [pose.cabeca, pose.olhoE],
    ...(pose.olhoD ? [[pose.cabeca, pose.olhoD]] : []),
    [pose.olhoE, pose.brancoOlhoE],
    [pose.olhoE, pose.mascaraPupilaE],
    [pose.olhoE, pose.irisOlhoE],
    [pose.olhoE, pose.pupilaOlhoE],
    [pose.olhoE, pose.reflexoOlhoE],
    [pose.olhoE, pose.palpebraInfE],
    [pose.olhoE, pose.palpebraSupE],
    [pose.olhoE, pose.inicioPalpebraSupE],
    [pose.olhoE, pose.sombrancelhaE],
    [pose.ossoCentral, pose.torsoBaixo],
    ...(pose.pussy ? [[pose.ossoCentral, pose.pussy]] : []),
    [pose.torsoBaixo, pose.pelvis],
    [pose.pelvis, pose.pernaSupD],
    [pose.pernaSupD, pose.pernaInfD],
    [pose.pernaInfD, pose.peD],
    [pose.pelvis, pose.pernaSupE],
    [pose.pernaSupE, pose.pernaInfE],
    [pose.pernaInfE, pose.peE],
    [pose.torso, pose.bracoSupE],
    [pose.bracoSupE, pose.bracoInfE],
    [pose.bracoInfE, pose.maoE],
    [pose.torso, pose.bracoSupD],
    [pose.bracoSupD, pose.bracoInfD],
    [pose.bracoInfD, pose.maoD],
    [pose.ossoCentral, pose.umbigo],
    [pose.torso, pose.ossoPeito],
    [pose.ossoPeito, pose.seioE],
    [pose.ossoPeito, pose.seioD],
    [pose.seioE, pose.mamiloE],
    [pose.seioD, pose.mamiloD],
  ];
  for (const [a, b] of ligacoes) {
    if (!a || !b) continue;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  if (params) {
    desenharConeAbertura(
      ctx,
      pose.seioE,
      params.seioE.aberturaMax ?? 22,
      fisica?.esquerdo?.angulo ?? 0,
    );
    desenharConeAbertura(
      ctx,
      pose.seioD,
      params.seioD.aberturaMax ?? 22,
      fisica?.direito?.angulo ?? 0,
    );
  }

  for (const { t, r, chave, tipo } of nos) {
    const destacado = Boolean(destaqueChave && chave === destaqueChave);
    const raio =
      (tipo === "raiz" ? 7 : tipo === "ossoPeito" ? 6.5 : 4.5) *
      (destacado ? 1.55 : 1);
    ctx.fillStyle = destacado
      ? "rgba(255, 210, 90, 0.98)"
      : tipo === "raiz"
        ? "rgba(232, 180, 80, 0.95)"
        : tipo === "ossoPeito"
          ? "rgba(180, 120, 220, 0.95)"
          : "rgba(168, 224, 255, 0.9)";
    ctx.strokeStyle = destacado
      ? "rgba(40, 24, 8, 0.9)"
      : "rgba(6, 16, 24, 0.7)";
    ctx.lineWidth = destacado ? 2 : 1;
    ctx.beginPath();
    ctx.arc(t.x, t.y, raio, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(232, 244, 252, 0.92)";
    ctx.font = "10px Nunito Sans, sans-serif";
    ctx.fillText(r, t.x + 8, t.y - 6);
  }
  ctx.restore();
}
