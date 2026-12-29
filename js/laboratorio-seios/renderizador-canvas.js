import { ALTURA_CENA, LARGURA_CENA } from "./params.js";
import {
  desenharGuiasHierarquia,
  desenharSpriteMundo,
  resolverHierarquia,
} from "./hierarquia.js";
import { criarBufferOlho, desenharCamadasComMascara } from "./olho.js";

/**
 * @typedef {import("./recursos.js").PacoteTexturas} PacoteTexturas
 * @typedef {import("./fisica-seios.js").EstadoSeio} EstadoSeio
 * @typedef {import("./params.js").ParamsLaboratorioSeios} ParamsLaboratorioSeios
 * @typedef {import("./hierarquia.js").PoseResolvida} PoseResolvida
 */

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {number} passo
 */
function desenharGrade(ctx, w, h, passo) {
  ctx.save();
  ctx.strokeStyle = "rgba(120, 180, 220, 0.12)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= w; x += passo) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += passo) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 */
/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} chaoY
 */
function desenharChao(ctx, chaoY) {
  const grad = ctx.createLinearGradient(0, chaoY - 8, 0, ALTURA_CENA);
  grad.addColorStop(0, "rgba(196, 176, 152, 0.5)");
  grad.addColorStop(0.12, "rgba(132, 112, 94, 0.82)");
  grad.addColorStop(1, "rgba(88, 72, 62, 0.92)");
  ctx.save();
  ctx.fillStyle = grad;
  ctx.fillRect(0, chaoY, LARGURA_CENA, ALTURA_CENA - chaoY);
  ctx.strokeStyle = "rgba(96, 80, 68, 0.65)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(32, chaoY);
  ctx.lineTo(LARGURA_CENA - 32, chaoY);
  ctx.stroke();
  ctx.restore();
}

function desenharVetor(ctx, x0, y0, x1, y1) {
  ctx.save();
  ctx.strokeStyle = "rgba(232, 120, 120, 0.85)";
  ctx.fillStyle = "rgba(232, 120, 120, 0.85)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  const ang = Math.atan2(y1 - y0, x1 - x0);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - Math.cos(ang - 0.45) * 7, y1 - Math.sin(ang - 0.45) * 7);
  ctx.lineTo(x1 - Math.cos(ang + 0.45) * 7, y1 - Math.sin(ang + 0.45) * 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Só o sprite do seio (shear/squash). Mamilo desenha à parte (posição já
 * acompanha a distorção; sprite rígido).
 * @param {CanvasRenderingContext2D} ctx
 * @param {import("./recursos.js").Textura | HTMLImageElement} imgSeio
 * @param {import("./hierarquia.js").TransformMundo} tmSeio
 * @param {import("./params.js").NoPeca} noSeio
 */
function desenharSeio(ctx, imgSeio, tmSeio, noSeio) {
  if (!imgSeio?.fonte || !tmSeio || !noSeio) return;
  const op = noSeio.opacidade ?? 1;
  if (op <= 0.001) return;
  const w = imgSeio.largura;
  const h = imgSeio.altura;
  ctx.save();
  ctx.globalAlpha = op;
  ctx.translate(tmSeio.x, tmSeio.y);
  ctx.transform(tmSeio.a, tmSeio.b, tmSeio.c, tmSeio.d, 0, 0);
  ctx.drawImage(
    imgSeio.fonte,
    0,
    0,
    imgSeio.bw,
    imgSeio.bh,
    -tmSeio.pivoX * w,
    -tmSeio.pivoY * h,
    w,
    h,
  );
  ctx.restore();
}

/**
 * Draw soft: textura / pose / opacidade ausentes = skip (personagem parcial).
 * @param {CanvasRenderingContext2D} ctx
 * @param {import("./recursos.js").Textura | undefined | null} tex
 * @param {import("./hierarquia.js").TransformMundo | null | undefined} tm
 * @param {{ opacidade?: number } | null | undefined} no
 */
function desenharPeca(ctx, tex, tm, no) {
  if (!tex?.fonte || !tm || !no) return;
  const op = no.opacidade ?? 1;
  if (op <= 0.001) return;
  desenharSpriteMundo(ctx, tex, tm, op);
}

export function criarRenderizadorCanvas(canvas) {
  const ctx = canvas.getContext("2d", { alpha: false, desynchronized: true });

  const estado = {
    dpr: 1,
    larguraCss: LARGURA_CENA,
    alturaCss: ALTURA_CENA,
    /** @type {PoseResolvida | null} */
    ultimaPose: null,
    bufferOlho: criarBufferOlho(),
    bufferOlhoD: criarBufferOlho(),
  };

  function redimensionar(larguraCss, alturaCss, dpr) {
    estado.dpr = dpr;
    estado.larguraCss = larguraCss;
    estado.alturaCss = alturaCss;
    canvas.width = Math.max(1, Math.floor(larguraCss * dpr));
    canvas.height = Math.max(1, Math.floor(alturaCss * dpr));
    canvas.style.width = `${larguraCss}px`;
    canvas.style.height = `${alturaCss}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /**
   * @param {Object} opcoes
   * @param {PacoteTexturas} opcoes.texturas
   * @param {ParamsLaboratorioSeios} opcoes.params
   * @param {{ esquerdo: EstadoSeio, direito: EstadoSeio }} opcoes.fisica
   * @param {import("./fisica-cabelo.js").EstadoFisicaCabelo} [opcoes.fisicaCabelo]
   * @param {number} opcoes.respiracaoEscala
   * @param {number} opcoes.balancoDeg
   * @param {number} [opcoes.idleOx]
   * @param {number} [opcoes.idleOy]
   * @param {import("./animacao-olho.js").ExtrasAnimOlho} [opcoes.olhoAnim]
   * @param {import("./ik-pernas.js").BindIkPernas | null} [opcoes.bindIkPernas]
   * @param {import("./ik-bracos.js").BindIkBracos | null} [opcoes.bindIkBracos]
   * @param {string | null} [opcoes.destaqueOsso]
   * @returns {PoseResolvida}
   */
  function renderizar({
    texturas,
    params,
    fisica,
    fisicaCabelo,
    respiracaoEscala,
    balancoDeg,
    idleOx = 0,
    idleOy = 0,
    olhoAnim,
    bindIkPernas,
    bindIkBracos,
    destaqueOsso = null,
  }) {
    const w = estado.larguraCss;
    const h = estado.alturaCss;
    const cx = LARGURA_CENA * 0.5;
    const cy = ALTURA_CENA * 0.5;
    const zoom = params.zoomCena;

    const chaoY = params.chaoY ?? bindIkPernas?.chaoY ?? 875;
    const pose = resolverHierarquia(params, {
      respiracaoEscala,
      balancoDeg,
      idleOx,
      idleOy,
      fisica,
      fisicaCabelo,
      olhoAnim,
      ikPernas: params.ikPernasAtivo && bindIkPernas
        ? { ativo: true, bind: bindIkPernas, chaoY }
        : undefined,
      ikBracos: params.ikBracosAtivo && bindIkBracos
        ? { ativo: true, bind: bindIkBracos }
        : undefined,
    });
    estado.ultimaPose = pose;

    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = "#f3efe8";
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    const escalaViewport = Math.min(w / LARGURA_CENA, h / ALTURA_CENA) * zoom;
    ctx.scale(escalaViewport, escalaViewport);
    ctx.translate(-cx + (params.panCenaX || 0), -cy + (params.panCenaY || 0));

    if (params.grade) desenharGrade(ctx, LARGURA_CENA, ALTURA_CENA, 32);
    if (params.mostrarChao) desenharChao(ctx, chaoY);

    // Ordem ≈ camadas do FLA (fundo → frente). Braços atrás de pernas/pelvis/torso.
    // left-arm (mais atrás)
    desenharPeca(ctx, texturas.bracoInfE, pose.bracoInfE, params.bracoInfE);
    desenharPeca(ctx, texturas.bracoSupE, pose.bracoSupE, params.bracoSupE);
    desenharPeca(ctx, texturas.maoE, pose.maoE, params.maoE);
    desenharPeca(ctx, texturas.pernaSupE, pose.pernaSupE, params.pernaSupE);
    desenharPeca(ctx, texturas.peD, pose.peD, params.peD);
    desenharPeca(ctx, texturas.peE, pose.peE, params.peE);
    desenharPeca(ctx, texturas.pernaInfD, pose.pernaInfD, params.pernaInfD);
    // right-arm (FLA: lower atrás, upper na frente)
    desenharPeca(ctx, texturas.bracoInfD, pose.bracoInfD, params.bracoInfD);
    desenharPeca(ctx, texturas.bracoSupD, pose.bracoSupD, params.bracoSupD);
    desenharPeca(ctx, texturas.maoD, pose.maoD, params.maoD);
    desenharPeca(ctx, texturas.pernaInfE, pose.pernaInfE, params.pernaInfE);
    desenharPeca(ctx, texturas.pernaSupD, pose.pernaSupD, params.pernaSupD);
    desenharPeca(ctx, texturas.pelvis, pose.pelvis, params.pelvis);
    desenharPeca(ctx, texturas.torsoBaixo, pose.torsoBaixo, params.torsoBaixo);
    desenharPeca(
      ctx,
      texturas.torsoCentro,
      pose.torsoCentro,
      params.torsoCentro,
    );
    desenharPeca(ctx, texturas.pussy, pose.pussy, params.pussy);
    // FLA: bangs → back-hair → neck → ears → head
    {
      for (let i = 0; i < 8; i++) {
        const chave = `mechaTras${i + 1}`;
        const no = params[chave];
        const tm = pose[chave];
        if (!no || !tm || (no.opacidade ?? 1) <= 0.001) continue;
        const texKey = no.tex || "mechaTrasBang1";
        const tex = texturas[texKey];
        if (!tex) continue;
        desenharSpriteMundo(ctx, tex, tm, no.opacidade ?? 1);
      }
    }
    desenharPeca(ctx, texturas.cabeloTras, pose.cabeloTras, params.cabeloTras);
    desenharPeca(ctx, texturas.pescoco, pose.pescoco, params.pescoco);
    desenharPeca(ctx, texturas.orelhaD, pose.orelhaD, params.orelhaD);
    desenharPeca(ctx, texturas.orelhaE, pose.orelhaE, params.orelhaE);
    desenharPeca(ctx, texturas.cabeca, pose.cabeca, params.cabeca);

    // Olhos E e D (mesmas texturas; D = eye/right-eye no FLA)
    /**
     * @param {import("./hierarquia.js").TransformMundo} branco
     * @param {import("./hierarquia.js").TransformMundo} mascara
     * @param {import("./hierarquia.js").TransformMundo} iris
     * @param {import("./hierarquia.js").TransformMundo} pupila
     * @param {import("./hierarquia.js").TransformMundo} reflexo
     * @param {import("./hierarquia.js").TransformMundo} palpebraInf
     * @param {import("./hierarquia.js").TransformMundo} palpebraSup
     * @param {import("./hierarquia.js").TransformMundo} inicioPalpebra
     * @param {import("./hierarquia.js").TransformMundo} sombrancelha
     * @param {{ canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D }} buffer
     */
    function desenharOlho(
      branco,
      mascara,
      iris,
      pupila,
      reflexo,
      palpebraInf,
      palpebraSup,
      inicioPalpebra,
      sombrancelha,
      buffer,
    ) {
      desenharSpriteMundo(
        ctx,
        texturas.brancoOlhoE,
        branco,
        params.brancoOlhoE.opacidade ?? 1,
      );
      desenharCamadasComMascara(
        buffer,
        ctx,
        texturas.mascaraPupilaE,
        mascara,
        params.mascaraPupilaE.opacidade ?? 1,
        [
          {
            img: texturas.irisOlhoE,
            tm: iris,
            op: params.irisOlhoE.opacidade ?? 1,
          },
          {
            img: texturas.pupilaOlhoE,
            tm: pupila,
            op: params.pupilaOlhoE.opacidade ?? 1,
          },
          {
            img: texturas.reflexoOlhoE,
            tm: reflexo,
            op: params.reflexoOlhoE.opacidade ?? 1,
          },
        ],
      );
      desenharSpriteMundo(
        ctx,
        texturas.palpebraInfE,
        palpebraInf,
        params.palpebraInfE.opacidade ?? 1,
      );
      desenharSpriteMundo(
        ctx,
        texturas.palpebraSupE,
        palpebraSup,
        params.palpebraSupE.opacidade ?? 1,
      );
      desenharSpriteMundo(
        ctx,
        texturas.inicioPalpebraSupE,
        inicioPalpebra,
        params.inicioPalpebraSupE.opacidade ?? 1,
      );
      desenharSpriteMundo(
        ctx,
        texturas.sombrancelhaE,
        sombrancelha,
        params.sombrancelhaE.opacidade ?? 1,
      );
    }

    if (
      texturas.brancoOlhoE &&
      texturas.mascaraPupilaE &&
      (params.olhoE?.opacidade ?? 1) > 0.001
    ) {
      desenharOlho(
        pose.brancoOlhoE,
        pose.mascaraPupilaE,
        pose.irisOlhoE,
        pose.pupilaOlhoE,
        pose.reflexoOlhoE,
        pose.palpebraInfE,
        pose.palpebraSupE,
        pose.inicioPalpebraSupE,
        pose.sombrancelhaE,
        estado.bufferOlho,
      );
    }
    if (
      pose.olhoD &&
      pose.brancoOlhoD &&
      pose.mascaraPupilaD &&
      pose.irisOlhoD &&
      pose.pupilaOlhoD &&
      pose.reflexoOlhoD &&
      pose.palpebraInfD &&
      pose.palpebraSupD &&
      pose.inicioPalpebraSupD &&
      pose.sombrancelhaD &&
      texturas.brancoOlhoE &&
      (params.olhoD?.opacidade ?? 1) > 0.001
    ) {
      desenharOlho(
        pose.brancoOlhoD,
        pose.mascaraPupilaD,
        pose.irisOlhoD,
        pose.pupilaOlhoD,
        pose.reflexoOlhoD,
        pose.palpebraInfD,
        pose.palpebraSupD,
        pose.inicioPalpebraSupD,
        pose.sombrancelhaD,
        estado.bufferOlhoD,
      );
    }

    if (pose.nariz && texturas.nariz) {
      desenharSpriteMundo(
        ctx,
        texturas.nariz,
        pose.nariz,
        params.nariz?.opacidade ?? 1,
      );
    }
    if (pose.boca && texturas.boca) {
      desenharSpriteMundo(
        ctx,
        texturas.boca,
        pose.boca,
        params.boca?.opacidade ?? 1,
      );
    }

    // Torso na frente dos braços/pernas (camada torso acima de right-arm/left-arm)
    desenharPeca(ctx, texturas.torso, pose.torso, params.torso);
    desenharPeca(ctx, texturas.umbigo, pose.umbigo, params.umbigo);

    // FLA: left-boob na frente de right-boob (layer mais acima)
    desenharSeio(ctx, texturas.seioD, pose.seioD, params.seioD);
    desenharSeio(ctx, texturas.seioE, pose.seioE, params.seioE);
    desenharPeca(ctx, texturas.mamilo, pose.mamiloD, params.mamiloD);
    desenharPeca(ctx, texturas.mamilo, pose.mamiloE, params.mamiloE);

    // Cabelo frontal atrás das franjas; ambos na frente do resto (FLA)
    desenharPeca(
      ctx,
      texturas.cabeloFrontal,
      pose.cabeloFrontal,
      params.cabeloFrontal,
    );
    desenharPeca(ctx, texturas.franjaD, pose.franjaD, params.franjaD);
    desenharPeca(ctx, texturas.franjaE, pose.franjaE, params.franjaE);

    if (params.vetores) {
      const cT = Math.cos(pose.ossoPeito.rotRad);
      const sT = Math.sin(pose.ossoPeito.rotRad);
      const oxE = fisica.esquerdo.tipX;
      const oyE = fisica.esquerdo.tipY;
      const oxD = fisica.direito.tipX;
      const oyD = fisica.direito.tipY;
      desenharVetor(
        ctx,
        pose.seioE.x - (oxE * cT - oyE * sT),
        pose.seioE.y - (oxE * sT + oyE * cT),
        pose.seioE.x,
        pose.seioE.y,
      );
      desenharVetor(
        ctx,
        pose.seioD.x - (oxD * cT - oyD * sT),
        pose.seioD.y - (oxD * sT + oyD * cT),
        pose.seioD.x,
        pose.seioD.y,
      );
      if (fisicaCabelo?.vento) {
        const vx = fisicaCabelo.vento.x * 2.8;
        const vy = fisicaCabelo.vento.y * 2.8;
        const ox = pose.cabeca.x;
        const oy = pose.cabeca.y - 40;
        desenharVetor(ctx, ox, oy, ox + vx, oy + vy);
        const chavesVet = [
          "cabeloTras",
          "mechaTras1",
          "mechaTras2",
          "mechaTras3",
          "mechaTras4",
          "mechaTras5",
          "mechaTras6",
          "mechaTras7",
          "franjaD",
          "franjaE",
        ];
        for (const chave of chavesVet) {
          const m = fisicaCabelo[chave];
          const p = pose[chave];
          if (!m || !p || typeof p.x !== "number") continue;
          desenharVetor(ctx, p.x - m.tipX, p.y - m.tipY, p.x, p.y);
        }
      }
    }

    if (params.guias) {
      desenharGuiasHierarquia(ctx, pose, params, fisica, destaqueOsso);
    }

    ctx.restore();
    return pose;
  }

  return {
    redimensionar,
    renderizar,
    obterEstado: () => ({ ...estado }),
    obterUltimaPose: () => estado.ultimaPose,
  };
}
