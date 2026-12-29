import { contornoSala, vaoDaPorta } from "./geometria-minimapa.js";
import { COR_MAPA } from "./icones-mapa.js";

/** Pulso das portas trancadas (Hz) e espessuras (px de tela). */
const PULSO = 5;
const LINHA = { atual: 2, visitada: 1.25, revelada: 1, porta: 2.4, portaTrancada: 3.6 };

/**
 * Salas, paredes e portas da planta em `Path2D` no espaço do mundo. Refeitas só quando a névoa
 * muda; quem desenha aplica a própria transformação antes.
 * @param {import("../../cenario.js").PlantaMinimapa} planta
 */
export function criarCamadaPlanta(planta) {
  const porSala = new Map(
    planta.salas.map((s) => {
      const fundo = new Path2D();
      const borda = new Path2D();
      if (s.contorno) {
        s.contorno.forEach(([x, z], i) => (i ? fundo.lineTo(x, z) : fundo.moveTo(x, z)));
        fundo.closePath();
        return [s.id, { fundo, borda: fundo }];
      }
      fundo.rect(s.x[0], s.z[0], s.x[1] - s.x[0], s.z[1] - s.z[0]);
      for (const [x0, z0, x1, z1] of contornoSala(s, planta.portas)) {
        borda.moveTo(x0, z0);
        borda.lineTo(x1, z1);
      }
      return [s.id, { fundo, borda }];
    }),
  );
  const vaos = new Map(planta.portas.map((p) => [p.id, vaoDaPorta(p)]));

  let visitadasFundo = new Path2D();
  let visitadasBorda = new Path2D();
  let reveladasBorda = new Path2D();
  let reveladasFundo = new Path2D();
  const portasVisiveis = [];
  const traco = [0, 0];
  const semTraco = [];

  /** Refaz as camadas da névoa (chamar quando `exploracao.versao` mudar). */
  function reconstruir(exploracao) {
    visitadasFundo = new Path2D();
    visitadasBorda = new Path2D();
    reveladasBorda = new Path2D();
    reveladasFundo = new Path2D();
    for (const id of exploracao.reveladas) {
      const s = porSala.get(id);
      if (!s) continue;
      if (exploracao.visitadas.has(id)) {
        visitadasFundo.addPath(s.fundo);
        visitadasBorda.addPath(s.borda);
      } else {
        reveladasBorda.addPath(s.borda);
        reveladasFundo.addPath(s.fundo);
      }
    }
    portasVisiveis.length = 0;
    for (const porta of planta.portas) {
      if (exploracao.visitadas.has(porta.a) || exploracao.visitadas.has(porta.b)) portasVisiveis.push(porta);
    }
  }

  /** Alguma porta visível piscando (trancada ou liberando): o quadro precisa redesenhar. */
  function portaAnimada() {
    if (!planta.estadoPorta) return false;
    for (const porta of portasVisiveis) if (planta.estadoPorta(porta.id) !== "livre") return true;
    return false;
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} mundoPx metros por px de tela
   * @param {string | null} salaAtual
   * @param {boolean} [preencher]
   */
  function desenharSalas(ctx, mundoPx, salaAtual, preencher = true) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    traco[0] = traco[1] = 3 * mundoPx;
    ctx.setLineDash(traco);
    ctx.lineWidth = LINHA.revelada * mundoPx;
    ctx.strokeStyle = COR_MAPA.revelada;
    ctx.stroke(reveladasBorda);
    ctx.setLineDash(semTraco);

    if (preencher) {
      ctx.fillStyle = COR_MAPA.visitadaFundo;
      ctx.fill(visitadasFundo);
    }
    ctx.lineWidth = LINHA.visitada * mundoPx;
    ctx.strokeStyle = COR_MAPA.visitadaBorda;
    ctx.stroke(visitadasBorda);

    const atual = salaAtual ? porSala.get(salaAtual) : null;
    if (atual) {
      if (preencher) {
        ctx.fillStyle = COR_MAPA.atualFundo;
        ctx.fill(atual.fundo);
      }
      ctx.lineWidth = LINHA.atual * mundoPx;
      ctx.strokeStyle = COR_MAPA.atualBorda;
      ctx.stroke(atual.borda);
    }
  }

  function desenharPortas(ctx, mundoPx, tempo) {
    for (const porta of portasVisiveis) {
      const estado = planta.estadoPorta?.(porta.id) ?? "livre";
      const [v0, v1] = vaos.get(porta.id);
      const trancada = estado === "trancada";
      ctx.globalAlpha = trancada ? 0.65 + 0.35 * Math.sin(tempo * PULSO * Math.PI * 2) : estado === "liberando" ? 0.9 : 0.8;
      ctx.strokeStyle = COR_MAPA.porta[estado] ?? COR_MAPA.porta.livre;
      ctx.lineWidth = (trancada ? LINHA.portaTrancada : LINHA.porta) * mundoPx;
      ctx.beginPath();
      if (porta.eixo === "x") {
        ctx.moveTo(porta.plano, v0);
        ctx.lineTo(porta.plano, v1);
      } else {
        ctx.moveTo(v0, porta.plano);
        ctx.lineTo(v1, porta.plano);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  return {
    reconstruir,
    portaAnimada,
    desenharSalas,
    desenharPortas,
    get visitadasFundo() {
      return visitadasFundo;
    },
    get reveladasFundo() {
      return reveladasFundo;
    },
  };
}
