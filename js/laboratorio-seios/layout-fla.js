/**
 * Aplica layout-fla.json (gerado por npm run fla:svg) → offsets/pivôs do lab.
 */

import { matAplicar, matInversa, matMultiplicar } from "./matriz.js";
import {
  MAPA_TEX_MECHA_TRAS,
  MAX_MECHAS_TRAS,
  chavesMechaTras,
} from "./params.js";

/**
 * @typedef {{ minX: number, minY: number, width: number, height: number }} ViewBox
 * @typedef {{ arquivo: string, viewBox: ViewBox, pivo?: { x: number, y: number } }} SimboloFla
 * @typedef {{ nome: string, simbolo?: string, tx: number, ty: number, a?: number, b?: number, c?: number, d?: number, pivoX: number, pivoY: number, pivoMundo: { x: number, y: number }, centerX?: number, centerY?: number }} InstStage
 * @typedef {{ nome: string, camada?: string, tx: number, ty: number, a?: number, b?: number, c?: number, d?: number, pivoX: number, pivoY: number, escala?: number }} InstComposto
 */

/** @param {InstStage | undefined} st */
function linearStage(st) {
  return {
    a: st?.a ?? 1,
    b: st?.b ?? 0,
    c: st?.c ?? 0,
    d: st?.d ?? 1,
  };
}

/**
 * Stage guarda matrix no espaço do documento. Filhos hierárquicos precisam
 * da matrix LOCAL: L = inv(L_pai_stage) · L_filho_stage.
 * (ex.: pé E e canela E são ambos espelhados no FLA — se copiar a=-1 no pé
 * como local, o flip cancela com o da canela.)
 * @param {InstStage | undefined} paiSt
 * @param {InstStage | undefined} filhoSt
 */
function linearLocalNoPai(paiSt, filhoSt) {
  const Lf = linearStage(filhoSt);
  if (!paiSt) return Lf;
  const inv = matInversa(linearStage(paiSt));
  if (!inv) return Lf;
  return matMultiplicar(inv, Lf);
}

/**
 * Offset pivô→pivô no espaço linear do pai (não em px de stage crus).
 * @param {InstStage | undefined} paiSt
 * @param {InstStage | undefined} filhoSt
 */
function offsetLocalNoPai(paiSt, filhoSt) {
  if (!filhoSt?.pivoMundo) return { x: 0, y: 0 };
  if (!paiSt?.pivoMundo) {
    return { x: filhoSt.pivoMundo.x, y: filhoSt.pivoMundo.y };
  }
  const dx = filhoSt.pivoMundo.x - paiSt.pivoMundo.x;
  const dy = filhoSt.pivoMundo.y - paiSt.pivoMundo.y;
  const inv = matInversa(linearStage(paiSt));
  if (!inv) return { x: dx, y: dy };
  return matAplicar(inv, dx, dy);
}

/**
 * @param {SimboloFla | undefined} simb
 * @param {{ x: number, y: number }} pivoPx
 */
export function pivoParaUv(simb, pivoPx) {
  if (!simb) return { pivoX: 0.5, pivoY: 0.5 };
  const { minX, minY, width, height } = simb.viewBox;
  return {
    pivoX: clampar01((pivoPx.x - minX) / Math.max(1e-6, width)),
    pivoY: clampar01((pivoPx.y - minY) / Math.max(1e-6, height)),
  };
}

/** @param {number} v */
function clampar01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** @param {number} v */
function r3(v) {
  return Math.round(v * 1000) / 1000;
}

/**
 * Resolve nome do stage/símbolo com aliases body/… e eye/….
 * @param {Record<string, any>} mapa
 * @param {...string} nomes
 */
function pegar(mapa, ...nomes) {
  for (const n of nomes) {
    if (mapa[n]) return mapa[n];
  }
  return undefined;
}

/**
 * @param {import("./params.js").ParamsLaboratorioSeios} base
 * @param {any} layout
 * @returns {import("./params.js").ParamsLaboratorioSeios}
 */
export function aplicarLayoutFla(base, layout) {
  if (!layout?.stage || !layout?.simbolos) return base;

  /** @type {Record<string, InstStage>} */
  const stage = {};
  // 1) nome da camada/instância (único quando o FLA usa left-foot / right-foot)
  for (const s of layout.stage) {
    if (!stage[s.nome]) stage[s.nome] = s;
  }
  // 2) símbolo da library só se a chave ainda estiver livre
  //    (evita left-foot com simbolo right-foot sobrescrever right-foot)
  for (const s of layout.stage) {
    if (s.simbolo && !stage[s.simbolo]) stage[s.simbolo] = s;
  }

  /** @type {Record<string, SimboloFla>} */
  const simb = layout.simbolos;

  const umbigoS = pegar(stage, "belly-button");
  const torsoS = pegar(stage, "body/torso", "torso");
  const baixoS = pegar(stage, "bottom-torso");
  if (!umbigoS || !torsoS || !baixoS) return base;

  const origem = umbigoS.pivoMundo;

  /**
   * @param {{ x: number, y: number }} paiMundo
   * @param {...string} nomes
   */
  function offsetEm(paiMundo, ...nomes) {
    const s = pegar(stage, ...nomes);
    if (!s) return { x: 0, y: 0 };
    return {
      x: s.pivoMundo.x - paiMundo.x,
      y: s.pivoMundo.y - paiMundo.y,
    };
  }

  /**
   * @param {string[]} nomesFla
   * @param {{ x: number, y: number }} off
   * @param {number} [escala]
   * @param {number} [rot]
   * @param {{ a: number, b: number, c: number, d: number } | null} [linearLocal]
   */
  function noDeNomes(nomesFla, off, escala = 1, rot = 0, linearLocal = null) {
    const st = pegar(stage, ...nomesFla);
    const sym = st?.simbolo || nomesFla[0];
    const s = pegar(simb, sym, ...nomesFla);
    const pivoPx = st
      ? { x: st.pivoX, y: st.pivoY }
      : s?.pivo || { x: 0, y: 0 };
    const uv = pivoParaUv(s, pivoPx);
    /** @type {import("./params.js").NoPeca} */
    const no = {
      x: Math.round(off.x),
      y: Math.round(off.y),
      escala,
      rotacao: rot,
      pivoX: Math.round(uv.pivoX * 100) / 100,
      pivoY: Math.round(uv.pivoY * 100) / 100,
      opacidade: 1,
    };
    const mat = linearLocal || (st ? linearStage(st) : null);
    if (mat) {
      const ka = mat.a;
      const kb = mat.b;
      const kc = mat.c;
      const kd = mat.d;
      const matKid =
        Math.abs(ka - 1) > 0.02 ||
        Math.abs(kb) > 0.02 ||
        Math.abs(kc) > 0.02 ||
        Math.abs(kd - 1) > 0.02;
      if (matKid) {
        no.a = r3(ka);
        no.b = r3(kb);
        no.c = r3(kc);
        no.d = r3(kd);
      }
    }
    return no;
  }

  /**
   * Filho hierárquico: offset + matrix no espaço do pai (instâncias irmãs no FLA).
   * @param {string[]} nomesPai
   * @param {string[]} nomesFilho
   */
  function noFilhoHierarquico(nomesPai, nomesFilho) {
    const paiSt = pegar(stage, ...nomesPai);
    const filhoSt = pegar(stage, ...nomesFilho);
    const off = offsetLocalNoPai(paiSt, filhoSt);
    const lin = linearLocalNoPai(paiSt, filhoSt);
    return noDeNomes(nomesFilho, off, 1, 0, lin);
  }

  const p = { ...base };

  p.ossoCentral = {
    x: base.ossoCentral.x,
    y: base.ossoCentral.y,
    rotacao: 0,
  };

  p.umbigo = {
    ...noDeNomes(["belly-button"], { x: 0, y: 0 }),
    escala: base.umbigo.escala,
  };

  p.torso = noDeNomes(
    ["body/torso", "torso"],
    offsetEm(origem, "body/torso", "torso"),
  );
  p.torsoBaixo = noDeNomes(
    ["bottom-torso"],
    offsetEm(origem, "bottom-torso"),
  );

  const pelvisS = pegar(stage, "body/pelvis", "pelvis");
  p.pelvis = noDeNomes(
    ["body/pelvis", "pelvis"],
    offsetEm(baixoS.pivoMundo, "body/pelvis", "pelvis"),
  );

  const pelvisM = pelvisS?.pivoMundo || baixoS.pivoMundo;
  p.pernaSupD = noDeNomes(
    ["right-upper-leg"],
    offsetEm(pelvisM, "right-upper-leg"),
  );
  // Canela/pé: matrix local relativa ao pai (FLA = irmãos no stage)
  if (pegar(stage, "right-lower-leg")) {
    p.pernaInfD = noFilhoHierarquico(
      ["right-upper-leg"],
      ["right-lower-leg"],
    );
  }
  if (pegar(stage, "right-foot")) {
    p.peD = noFilhoHierarquico(["right-lower-leg"], ["right-foot"]);
  }
  p.pernaSupE = noDeNomes(
    ["left-upper-leg"],
    offsetEm(pelvisM, "left-upper-leg"),
  );
  if (pegar(stage, "left-lower-leg")) {
    p.pernaInfE = noFilhoHierarquico(
      ["left-upper-leg"],
      ["left-lower-leg"],
    );
  }
  if (pegar(stage, "left-foot")) {
    p.peE = noFilhoHierarquico(["left-lower-leg"], ["left-foot"]);
  }

  // Pivôs vêm do transformationPoint do FLA (Free Transform) — sem remapeamento.

  // Braço E: filho do torso; antebraço filho do braço
  const torsoM = torsoS.pivoMundo;
  if (pegar(stage, "left-upper-arm")) {
    p.bracoSupE = noDeNomes(
      ["left-upper-arm"],
      offsetEm(torsoM, "left-upper-arm"),
    );
  }
  if (pegar(stage, "left-lower-arm")) {
    p.bracoInfE = noFilhoHierarquico(
      ["left-upper-arm"],
      ["left-lower-arm"],
    );
  }
  // Braço D (upper/lower-right-arm) — camada right-arm atrás do torso no FLA
  if (pegar(stage, "upper-right-arm")) {
    p.bracoSupD = noDeNomes(
      ["upper-right-arm"],
      offsetEm(torsoM, "upper-right-arm"),
    );
  }
  if (pegar(stage, "lower-right-arm")) {
    p.bracoInfD = noFilhoHierarquico(
      ["upper-right-arm"],
      ["lower-right-arm"],
    );
  }

  const neckM = pegar(stage, "neck")?.pivoMundo || origem;
  p.pescoco = noDeNomes(
    ["neck"],
    offsetEm(torsoS.pivoMundo, "neck"),
  );
  p.cabeca = pegar(stage, "head")
    ? noDeNomes(["head"], offsetEm(neckM, "head"))
    : base.cabeca;

  // Orelhas: mesma camada "ear" + símbolo left-ear; D = menor X (espelhada)
  const ears = /** @type {InstStage[]} */ (
    layout.stage.filter((s) => s.nome === "ear" || s.simbolo === "left-ear")
  ).slice();
  ears.sort((a, b) => a.pivoMundo.x - b.pivoMundo.x);
  const headSt = pegar(stage, "head");
  if (ears.length >= 1 && headSt) {
    const earD = ears[0];
    const offD = offsetLocalNoPai(headSt, earD);
    const linD = linearLocalNoPai(headSt, earD);
    p.orelhaD = noDeNomes(["left-ear"], offD, 1, 0, linD);
  }
  if (ears.length >= 2 && headSt) {
    const earE = ears[ears.length - 1];
    const offE = offsetLocalNoPai(headSt, earE);
    const linE = linearLocalNoPai(headSt, earE);
    p.orelhaE = noDeNomes(["left-ear"], offE, 1, 0, linE);
  }

  // Cabelo traseiro rígido (filhos da cabeça; sem física)
  if (headSt && pegar(stage, "back-hair")) {
    const trasSt = pegar(stage, "back-hair");
    p.cabeloTras = noDeNomes(
      ["back-hair"],
      offsetLocalNoPai(headSt, trasSt),
      1,
      0,
      linearLocalNoPai(headSt, trasSt),
    );
  }

  // Mechas traseiras: todas as instâncias (ordem do documento = paint atrás→frente)
  const bangsTras = /** @type {InstStage[]} */ (
    layout.stage.filter((s) => s.nome === "back-hair-bangs")
  );
  const slotsTras = chavesMechaTras();
  for (let i = 0; i < MAX_MECHAS_TRAS; i++) {
    const chave = slotsTras[i];
    const st = bangsTras[i];
    if (!headSt || !st) {
      p[chave] = {
        ...(base[chave] || { x: 0, y: 0, escala: 1, rotacao: 0, pivoX: 0.5, pivoY: 0.5 }),
        opacidade: 0,
      };
      continue;
    }
    const sym = st.simbolo || "back-hair-bang-1";
    const s = pegar(simb, sym);
    const uv = pivoParaUv(s, { x: st.pivoX, y: st.pivoY });
    const off = offsetLocalNoPai(headSt, st);
    const lin = linearLocalNoPai(headSt, st);
    /** @type {import("./params.js").NoPeca} */
    const no = {
      x: Math.round(off.x),
      y: Math.round(off.y),
      escala: 1,
      rotacao: 0,
      pivoX: Math.round(uv.pivoX * 100) / 100,
      pivoY: Math.round(uv.pivoY * 100) / 100,
      opacidade: 1,
      simbolo: sym,
      tex: MAPA_TEX_MECHA_TRAS[sym] || "mechaTrasBang1",
    };
    const matKid =
      Math.abs(lin.a - 1) > 0.02 ||
      Math.abs(lin.b) > 0.02 ||
      Math.abs(lin.c) > 0.02 ||
      Math.abs(lin.d - 1) > 0.02;
    if (matKid) {
      no.a = r3(lin.a);
      no.b = r3(lin.b);
      no.c = r3(lin.c);
      no.d = r3(lin.d);
    }
    p[chave] = no;
  }

  // Cabelo frontal + franjas (filhos da cabeça; franjas na frente no render)
  if (headSt && pegar(stage, "frontal-hair", "hairs/frontal-hair")) {
    const hairSt = pegar(stage, "frontal-hair", "hairs/frontal-hair");
    p.cabeloFrontal = noDeNomes(
      ["hairs/frontal-hair", "frontal-hair"],
      offsetLocalNoPai(headSt, hairSt),
      1,
      0,
      linearLocalNoPai(headSt, hairSt),
    );
  }
  const bangs = /** @type {InstStage[]} */ (
    layout.stage.filter((s) => s.nome === "frontal-bangs")
  ).slice();
  bangs.sort((a, b) => a.pivoMundo.x - b.pivoMundo.x);
  if (headSt && bangs.length >= 1) {
    const bD = bangs[0];
    p.franjaD = noDeNomes(
      [bD.simbolo || "hairs/hair-mecha-2"],
      offsetLocalNoPai(headSt, bD),
      1,
      0,
      linearLocalNoPai(headSt, bD),
    );
  }
  if (headSt && bangs.length >= 2) {
    const bE = bangs[bangs.length - 1];
    p.franjaE = noDeNomes(
      [bE.simbolo || "hairs/hair-mecha-3"],
      offsetLocalNoPai(headSt, bE),
      1,
      0,
      linearLocalNoPai(headSt, bE),
    );
  }

  const seioE = pegar(stage, "body/left-boob", "left-boob");
  const seioD = pegar(stage, "body/right-boob", "right-boob");
  if (seioE && seioD) {
    const peitoMundo = {
      x: (seioE.pivoMundo.x + seioD.pivoMundo.x) * 0.5,
      y: (seioE.pivoMundo.y + seioD.pivoMundo.y) * 0.5,
    };
    p.ossoPeito = {
      x: Math.round(peitoMundo.x - torsoS.pivoMundo.x),
      y: Math.round(peitoMundo.y - torsoS.pivoMundo.y),
      escala: 1,
      rotacao: 0,
      pivoX: 0.5,
      pivoY: 0.5,
      opacidade: 1,
    };
    p.seioE = {
      ...noDeNomes(
        ["body/left-boob", "left-boob"],
        {
          x: seioE.pivoMundo.x - peitoMundo.x,
          y: seioE.pivoMundo.y - peitoMundo.y,
        },
      ),
      rotacao: base.seioE.rotacao,
      aberturaMax: base.seioE.aberturaMax,
    };
    p.seioD = {
      ...noDeNomes(
        ["body/right-boob", "right-boob"],
        {
          x: seioD.pivoMundo.x - peitoMundo.x,
          y: seioD.pivoMundo.y - peitoMundo.y,
        },
      ),
      rotacao: base.seioD.rotacao,
      aberturaMax: base.seioD.aberturaMax,
    };
  }

  const nipples = layout.stage.filter(
    (s) => s.nome === "body/right-nipple" || s.nome === "right-nipple",
  );
  if (nipples.length >= 2 && seioE && seioD) {
    const nE = nipples[1];
    const nD = nipples[0];
    const uv = pivoParaUv(
      pegar(simb, "body/right-nipple", "right-nipple"),
      { x: nE.pivoX, y: nE.pivoY },
    );
    p.mamiloE = {
      x: Math.round(nE.pivoMundo.x - seioE.pivoMundo.x),
      y: Math.round(nE.pivoMundo.y - seioE.pivoMundo.y),
      escala: base.mamiloE.escala,
      rotacao: 0,
      pivoX: uv.pivoX,
      pivoY: uv.pivoY,
      opacidade: 1,
    };
    p.mamiloD = {
      x: Math.round(nD.pivoMundo.x - seioD.pivoMundo.x),
      y: Math.round(nD.pivoMundo.y - seioD.pivoMundo.y),
      escala: base.mamiloD.escala,
      rotacao: 0,
      pivoX: uv.pivoX,
      pivoY: uv.pivoY,
      opacidade: 1,
    };
  }

  const headM = pegar(stage, "head")?.pivoMundo;
  if (headM) {
    const bocaS = pegar(stage, "mouth");
    const narizS = pegar(stage, "nose");
    if (bocaS) {
      p.boca = {
        ...noDeNomes(
          ["mouth"],
          {
            x: bocaS.pivoMundo.x - headM.x,
            y: bocaS.pivoMundo.y - headM.y,
          },
        ),
      };
    }
    if (narizS) {
      p.nariz = {
        ...noDeNomes(
          ["nose"],
          {
            x: narizS.pivoMundo.x - headM.x,
            y: narizS.pivoMundo.y - headM.y,
          },
        ),
      };
    }
  }

  /**
   * @param {InstComposto[]} kids
   * @param {InstStage | undefined} eyeStage
   * @param {string} sufixo  "E" | "D"
   */
  function aplicarOlho(kids, eyeStage, sufixo) {
    if (!eyeStage || !headM) return;

    const a = eyeStage.a ?? 1;
    const b = eyeStage.b ?? 0;
    const c = eyeStage.c ?? 0;
    const d = eyeStage.d ?? 1;
    const usaMat =
      Math.abs(a - 1) > 0.02 ||
      Math.abs(b) > 0.02 ||
      Math.abs(c) > 0.02 ||
      Math.abs(d - 1) > 0.02;

    // Origem do símbolo (0,0) no stage = (tx, ty); filhos são relativos a isso
    p[`olho${sufixo}`] = {
      x: Math.round(eyeStage.tx - headM.x),
      y: Math.round(eyeStage.ty - headM.y),
      escala: 1,
      rotacao: 0,
      ...(usaMat
        ? { a: r3(a), b: r3(b), c: r3(c), d: r3(d) }
        : {}),
      pivoX: 0.5,
      pivoY: 0.5,
      opacidade: 1,
    };

    const pivOlho = { x: 0, y: 0 };

    /**
     * @param {InstComposto | undefined} kid
     * @param {string} chaveParam
     * @param {string[]} nomesSimb
     */
    const aplicarFilho = (kid, chaveParam, nomesSimb) => {
      const s = pegar(simb, ...nomesSimb);
      if (!kid || !s) return;
      const ka = kid.a ?? 1;
      const kb = kid.b ?? 0;
      const kc = kid.c ?? 0;
      const kd = kid.d ?? 1;
      // Flash: pivô no pai = M · pivoLocal + T  (não tx+pivo)
      const pivKid = {
        x: ka * kid.pivoX + kc * kid.pivoY + kid.tx,
        y: kb * kid.pivoX + kd * kid.pivoY + kid.ty,
      };
      const uv = pivoParaUv(s, { x: kid.pivoX, y: kid.pivoY });
      const matKid =
        Math.abs(ka - 1) > 0.02 ||
        Math.abs(kb) > 0.02 ||
        Math.abs(kc) > 0.02 ||
        Math.abs(kd - 1) > 0.02;

      /** @type {import("./params.js").NoPeca} */
      const no = {
        x: Math.round(pivKid.x - pivOlho.x),
        y: Math.round(pivKid.y - pivOlho.y),
        escala: 1,
        rotacao: 0,
        pivoX: Math.round(uv.pivoX * 100) / 100,
        pivoY: Math.round(uv.pivoY * 100) / 100,
        opacidade: 1,
      };
      if (matKid) {
        no.a = r3(ka);
        no.b = r3(kb);
        no.c = r3(kc);
        no.d = r3(kd);
      } else {
        const sx = Math.hypot(ka, kb) * (Math.sign(ka) || Math.sign(kb) || 1);
        const sy = Math.hypot(kc, kd) * (Math.sign(kd) || Math.sign(kc) || 1);
        if (Math.abs(sx - 1) > 0.02 || Math.abs(sy - 1) > 0.02) {
          if (Math.abs(sx - sy) < 0.02) no.escala = r3(sx);
          else {
            no.escalaX = r3(sx);
            no.escalaY = r3(sy);
          }
        }
      }
      p[chaveParam] = no;
    };

    /** @param {string} nomeFla @param {string} [camada] */
    const acharKid = (nomeFla, camada) =>
      kids.find(
        (k) =>
          k.nome === nomeFla &&
          (camada == null || (k.camada || "") === camada),
      );

    const suf = sufixo;
    aplicarFilho(
      acharKid("eye/lft-eye-white-part"),
      `brancoOlho${suf}`,
      ["eye/lft-eye-white-part"],
    );
    const maskKid =
      acharKid("eye/pupil-mask") ||
      acharKid("pupil-mask") ||
      kids.find((k) => (k.nome || "").includes("pupil-mask"));
    aplicarFilho(maskKid, `mascaraPupila${suf}`, [
      "eye/pupil-mask",
      "pupil-mask",
    ]);
    aplicarFilho(acharKid("eye/lft-eye-iris"), `irisOlho${suf}`, [
      "eye/lft-eye-iris",
    ]);
    aplicarFilho(acharKid("eye/lft-eye-pupil"), `pupilaOlho${suf}`, [
      "eye/lft-eye-pupil",
    ]);
    aplicarFilho(acharKid("eye/lft-eye-iris-reflex"), `reflexoOlho${suf}`, [
      "eye/lft-eye-iris-reflex",
    ]);
    aplicarFilho(
      acharKid("eye/lft-eye-bottom-eye-lid"),
      `palpebraInf${suf}`,
      ["eye/lft-eye-bottom-eye-lid"],
    );
    aplicarFilho(
      acharKid("eye/lft-eye-upper-eye-lid"),
      `palpebraSup${suf}`,
      ["eye/lft-eye-upper-eye-lid"],
    );
    aplicarFilho(
      acharKid("eye/upper-eye-lid-start", "upper-eye-lid-start") ||
        acharKid("upper-eye-lid-start", "upper-eye-lid-start"),
      `inicioPalpebraSup${suf}`,
      ["eye/upper-eye-lid-start", "upper-eye-lid-start"],
    );
    aplicarFilho(
      acharKid("eye/upper-eye-lid-start", "sombrancelha") ||
        acharKid("upper-eye-lid-start", "sombrancelha") ||
        acharKid("eye/sombrancelha"),
      `sombrancelha${suf}`,
      ["eye/sombrancelha", "eye/upper-eye-lid-start", "upper-eye-lid-start"],
    );
  }

  const kidsE = /** @type {InstComposto[]} */ (
    layout.compostos?.["eye/left-eye"] || []
  );
  const kidsD = /** @type {InstComposto[]} */ (
    layout.compostos?.["eye/right-eye"] || []
  );
  aplicarOlho(kidsE, pegar(stage, "eye/left-eye"), "E");
  aplicarOlho(kidsD, pegar(stage, "eye/right-eye"), "D");

  return p;
}

/**
 * Layout parcial da girl-2 (peças soltas no stage).
 * Origem = umbigo; tronco = upper + center + bottom + pussy.
 * @param {import("./params.js").ParamsLaboratorioSeios} base
 * @param {any} layout
 * @returns {import("./params.js").ParamsLaboratorioSeios}
 */
export function aplicarLayoutGirl2(base, layout) {
  if (!layout?.stage || !layout?.simbolos) return base;

  /** @type {Record<string, InstStage>} */
  const stage = {};
  for (const s of layout.stage) {
    if (!stage[s.nome]) stage[s.nome] = s;
  }
  for (const s of layout.stage) {
    if (s.simbolo && !stage[s.simbolo]) stage[s.simbolo] = s;
  }
  const simb = layout.simbolos;

  const umbigoS = pegar(stage, "umbigo", "girl-2/umbigo");
  if (!umbigoS) return base;
  const origem = umbigoS.pivoMundo;

  /**
   * @param {{ x: number, y: number }} paiMundo
   * @param {...string} nomes
   */
  function offsetEm(paiMundo, ...nomes) {
    const s = pegar(stage, ...nomes);
    if (!s) return { x: 0, y: 0 };
    return {
      x: s.pivoMundo.x - paiMundo.x,
      y: s.pivoMundo.y - paiMundo.y,
    };
  }

  /**
   * @param {string[]} nomesFla
   * @param {{ x: number, y: number }} off
   * @param {InstStage | undefined} [stOverride]
   * @param {{ a: number, b: number, c: number, d: number } | null} [linearLocal]
   */
  function noDe(nomesFla, off, stOverride = undefined, linearLocal = null) {
    const st = stOverride || pegar(stage, ...nomesFla);
    const sym = st?.simbolo || nomesFla[0];
    const s = pegar(simb, sym, ...nomesFla);
    const pivoPx = st
      ? { x: st.pivoX, y: st.pivoY }
      : s?.pivo || { x: 0, y: 0 };
    const uv = pivoParaUv(s, pivoPx);
    /** @type {import("./params.js").NoPeca} */
    const no = {
      x: Math.round(off.x),
      y: Math.round(off.y),
      escala: 1,
      rotacao: 0,
      pivoX: Math.round(uv.pivoX * 100) / 100,
      pivoY: Math.round(uv.pivoY * 100) / 100,
      opacidade: 1,
    };
    const mat = linearLocal || (st ? linearStage(st) : null);
    if (mat) {
      const matKid =
        Math.abs(mat.a - 1) > 0.02 ||
        Math.abs(mat.b) > 0.02 ||
        Math.abs(mat.c) > 0.02 ||
        Math.abs(mat.d - 1) > 0.02;
      if (matKid) {
        no.a = r3(mat.a);
        no.b = r3(mat.b);
        no.c = r3(mat.c);
        no.d = r3(mat.d);
      }
    }
    return no;
  }

  /**
   * @param {InstStage | undefined} paiSt
   * @param {InstStage | undefined} filhoSt
   * @param {string[]} nomesFilho
   */
  function noFilho(paiSt, filhoSt, nomesFilho) {
    return noDe(
      nomesFilho,
      offsetLocalNoPai(paiSt, filhoSt),
      filhoSt,
      linearLocalNoPai(paiSt, filhoSt),
    );
  }

  const p = { ...base };
  p.ossoCentral = {
    x: base.ossoCentral.x,
    y: base.ossoCentral.y,
    rotacao: 0,
  };

  p.umbigo = {
    ...noDe(["umbigo", "girl-2/umbigo"], { x: 0, y: 0 }),
    escala: base.umbigo?.escala ?? 1,
  };

  const torsoSt = pegar(stage, "torso-upper", "girl-2/torso-upper");
  if (torsoSt) {
    p.torso = noDe(
      ["torso-upper", "girl-2/torso-upper"],
      offsetEm(origem, "torso-upper", "girl-2/torso-upper"),
      torsoSt,
    );
  }

  if (pegar(stage, "torso-center", "girl-2/torso-center")) {
    p.torsoCentro = noDe(
      ["torso-center", "girl-2/torso-center"],
      offsetEm(origem, "torso-center", "girl-2/torso-center"),
    );
  }

  const baixoSt = pegar(
    stage,
    "torso-bottom",
    "bottom-torso",
    "girl-2/bottom-torso",
  );
  if (baixoSt) {
    p.torsoBaixo = noDe(
      ["torso-bottom", "bottom-torso", "girl-2/bottom-torso"],
      offsetEm(
        origem,
        "torso-bottom",
        "bottom-torso",
        "girl-2/bottom-torso",
      ),
      baixoSt,
    );
  }

  if (pegar(stage, "pussy", "girl-2/pussy")) {
    p.pussy = noDe(
      ["pussy", "girl-2/pussy"],
      offsetEm(origem, "pussy", "girl-2/pussy"),
    );
  }

  // Pelvis invisível sob o torso baixo (ancora IK / pernas)
  p.pelvis = {
    x: 0,
    y: 0,
    escala: 1,
    rotacao: 0,
    pivoX: 0.5,
    pivoY: 0.5,
    opacidade: 0,
  };

  const neckSt = pegar(stage, "neck", "girl-2/neck");
  const headSt = pegar(stage, "girl-2/head", "head");
  const torsoM = torsoSt?.pivoMundo || origem;

  if (neckSt && torsoSt) {
    p.pescoco = noFilho(torsoSt, neckSt, ["neck", "girl-2/neck"]);
  } else if (neckSt) {
    p.pescoco = noDe(
      ["neck", "girl-2/neck"],
      offsetEm(origem, "neck", "girl-2/neck"),
      neckSt,
    );
  }
  if (headSt && neckSt) {
    p.cabeca = noFilho(neckSt, headSt, ["girl-2/head", "head"]);
  } else if (headSt) {
    p.cabeca = noDe(
      ["girl-2/head", "head"],
      offsetEm(origem, "girl-2/head", "head"),
      headSt,
    );
  }

  const breasts = /** @type {InstStage[]} */ (
    layout.stage
      .filter(
        (s) =>
          s.nome === "right-breast" ||
          s.simbolo === "girl-2/right-breast",
      )
      .slice()
  );
  breasts.sort((a, b) => a.pivoMundo.x - b.pivoMundo.x);
  if (breasts.length >= 1) {
    const bD = breasts[0];
    const bE = breasts[breasts.length - 1];
    const peitoMundo = {
      x: (bD.pivoMundo.x + bE.pivoMundo.x) * 0.5,
      y: (bD.pivoMundo.y + bE.pivoMundo.y) * 0.5,
    };
    p.ossoPeito = {
      x: Math.round(peitoMundo.x - torsoM.x),
      y: Math.round(peitoMundo.y - torsoM.y),
      escala: 1,
      rotacao: 0,
      pivoX: 0.5,
      pivoY: 0.5,
      opacidade: 1,
    };
    p.seioD = {
      ...noDe(
        ["right-breast", "girl-2/right-breast"],
        {
          x: bD.pivoMundo.x - peitoMundo.x,
          y: bD.pivoMundo.y - peitoMundo.y,
        },
        bD,
        linearStage(bD),
      ),
      aberturaMax: base.seioD?.aberturaMax ?? 22,
    };
    p.seioE = {
      ...noDe(
        ["right-breast", "girl-2/right-breast"],
        {
          x: bE.pivoMundo.x - peitoMundo.x,
          y: bE.pivoMundo.y - peitoMundo.y,
        },
        bE,
        linearStage(bE),
      ),
      aberturaMax: base.seioE?.aberturaMax ?? 22,
    };
  }

  const armSupE = pegar(stage, "left-upper-arm");
  const armInfE = pegar(stage, "left-lower-arm");
  const armSupD = pegar(stage, "right-upper-arm");
  const armInfD = pegar(stage, "right-lower-arm");

  if (armSupE && torsoSt) {
    p.bracoSupE = noFilho(torsoSt, armSupE, [
      "left-upper-arm",
      "girl-2/left-upper-arm",
    ]);
  }
  if (armInfE && armSupE) {
    p.bracoInfE = noFilho(armSupE, armInfE, [
      "left-lower-arm",
      "girl-2/left-lower-arm",
    ]);
  }
  if (armSupD && torsoSt) {
    p.bracoSupD = noFilho(torsoSt, armSupD, [
      "right-upper-arm",
      "girl-2/left-upper-arm",
    ]);
  }
  if (armInfD && armSupD) {
    p.bracoInfD = noFilho(armSupD, armInfD, [
      "right-lower-arm",
      "girl-2/left-lower-arm",
    ]);
  }

  // Mãos no tip do antebraço (~altura do SVG)
  if (p.bracoInfE) {
    p.maoE = {
      x: 0,
      y: 152,
      escala: 1,
      rotacao: 0,
      pivoX: 0.5,
      pivoY: 0.5,
      opacidade: 1,
    };
  }
  if (p.bracoInfD) {
    p.maoD = {
      x: 0,
      y: 152,
      escala: 1,
      rotacao: 0,
      pivoX: 0.5,
      pivoY: 0.5,
      opacidade: 1,
    };
  }

  const uppers = /** @type {InstStage[]} */ (
    layout.stage
      .filter(
        (s) =>
          s.nome === "right-upper-leg" ||
          s.simbolo === "girl-2/right-upper-leg",
      )
      .slice()
  );
  uppers.sort((a, b) => a.pivoMundo.x - b.pivoMundo.x);
  const lowers = /** @type {InstStage[]} */ (
    layout.stage
      .filter(
        (s) =>
          s.nome === "right-lower-leg" ||
          s.simbolo === "girl-2/left-lower-leg",
      )
      .slice()
  );
  lowers.sort((a, b) => a.pivoMundo.x - b.pivoMundo.x);

  const raizPernas = baixoSt || umbigoS;
  if (uppers[0]) {
    p.pernaSupD = noFilho(raizPernas, uppers[0], [
      "right-upper-leg",
      "girl-2/right-upper-leg",
    ]);
  }
  if (uppers[1]) {
    p.pernaSupE = noFilho(raizPernas, uppers[1], [
      "right-upper-leg",
      "girl-2/right-upper-leg",
    ]);
  }
  if (lowers[0] && uppers[0]) {
    p.pernaInfD = noFilho(uppers[0], lowers[0], [
      "right-lower-leg",
      "girl-2/left-lower-leg",
    ]);
  }
  if (lowers[1] && uppers[1]) {
    p.pernaInfE = noFilho(uppers[1], lowers[1], [
      "right-lower-leg",
      "girl-2/left-lower-leg",
    ]);
  }

  // Pés placeholder (ainda sem arte) — âncora IK
  if (p.pernaInfD) {
    p.peD = {
      x: 0,
      y: 268,
      escala: 1,
      rotacao: 0,
      pivoX: 0.5,
      pivoY: 0.12,
      opacidade: 0,
    };
  }
  if (p.pernaInfE) {
    p.peE = {
      x: 0,
      y: 268,
      escala: 1,
      rotacao: 0,
      pivoX: 0.5,
      pivoY: 0.12,
      opacidade: 0,
    };
  }

  return p;
}

/**
 * @param {import("./params.js").ParamsLaboratorioSeios} base
 * @param {any} layout
 * @param {"girl1" | "girl2"} [kind]
 */
export function aplicarLayoutPersonagem(base, layout, kind = "girl1") {
  if (kind === "girl2" || layout?.personagem === "girl-2") {
    return aplicarLayoutGirl2(base, layout);
  }
  return aplicarLayoutFla(base, layout);
}

/** Arte / ossos vindos do Animate — Layout FLA sempre reaplica (pivô Free Transform). */
export const CHAVES_ART_FLA = [
  "torso",
  "torsoCentro",
  "torsoBaixo",
  "pussy",
  "pelvis",
  "umbigo",
  "pescoco",
  "cabeca",
  "boca",
  "nariz",
  "olhoE",
  "olhoD",
  "brancoOlhoE",
  "mascaraPupilaE",
  "irisOlhoE",
  "pupilaOlhoE",
  "reflexoOlhoE",
  "palpebraInfE",
  "palpebraSupE",
  "inicioPalpebraSupE",
  "sombrancelhaE",
  "brancoOlhoD",
  "mascaraPupilaD",
  "irisOlhoD",
  "pupilaOlhoD",
  "reflexoOlhoD",
  "palpebraInfD",
  "palpebraSupD",
  "inicioPalpebraSupD",
  "sombrancelhaD",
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
  "bracoSupE",
  "bracoInfE",
  "bracoSupD",
  "bracoInfD",
  "pernaSupD",
  "pernaInfD",
  "peD",
  "pernaSupE",
  "pernaInfE",
  "peE",
  "seioE",
  "seioD",
  "mamiloE",
  "mamiloD",
  "ossoPeito",
];

/** @deprecated use CHAVES_ART_FLA */
const CHAVES_OLHO_FLA = CHAVES_ART_FLA;

/**
 * Preenche arte/ossos do FLA só quando o config não define a chave
 * (config exportado vence; FLA cobre o que falta).
 * @param {import("./params.js").ParamsLaboratorioSeios} destino
 * @param {import("./params.js").ParamsLaboratorioSeios} fonte
 * @param {Record<string, unknown> | null} [config]
 */
export function mesclarOlhosDoLayout(destino, fonte, config = null) {
  const p = { ...destino };
  for (const chave of CHAVES_ART_FLA) {
    if (config && Object.prototype.hasOwnProperty.call(config, chave)) continue;
    if (fonte[chave]) p[chave] = { ...fonte[chave] };
  }
  return p;
}
