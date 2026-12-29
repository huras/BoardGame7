import { criarCamadaPlanta } from "./camada-planta.js";
import { matrizMundoTela, paraTela } from "./geometria-minimapa.js";
import { COR_MAPA as COR, desenharAlfinete, desenharInimiga, desenharMarco, desenharSeta } from "./icones-mapa.js";

/**
 * Desenho do minimapa num canvas 2D. A planta entra inteira com um `setTransform` (girar, escalar
 * e centrar não custam nada). Por cima, no espaço da tela, vão marcos, inimigas, o ponto marcado,
 * a seta da jogadora e o norte.
 * @param {import("../../cenario.js").PlantaMinimapa} planta
 * @param {ReturnType<typeof criarCamadaPlanta>} [camada]
 */
export function criarDesenhoMinimapa(planta, camada = criarCamadaPlanta(planta)) {
  const m = [0, 0, 0, 0, 0, 0];
  const p = { x: 0, y: 0 };

  /** Ponto do mundo na tela (px do canvas); com `naBorda`, quem passa do raio encosta no aro. */
  function noCanvas(q, x, z, naBorda) {
    paraTela(x - q.x, z - q.z, q.fx, q.fz, q.escala * q.dpr, p);
    const d = Math.hypot(p.x, p.y);
    const limite = q.raioPx * q.dpr - 7 * q.dpr;
    if (d > limite) {
      if (!naBorda) return false;
      p.x *= limite / d;
      p.y *= limite / d;
    }
    p.x += q.centro;
    p.y += q.centro;
    return true;
  }

  function desenharNorte(ctx, q) {
    const dpr = q.dpr;
    paraTela(0, -1, q.fx, q.fz, 1, p);
    const r = q.raioPx * dpr - 9 * dpr;
    const x = q.centro + p.x * r;
    const y = q.centro + p.y * r;
    ctx.font = `700 ${10 * dpr}px "Nunito Sans", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 3 * dpr;
    ctx.strokeStyle = COR.contornoIcone;
    ctx.strokeText("N", x, y);
    ctx.fillStyle = COR.norte;
    ctx.fillText("N", x, y);
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x: number, z: number, fx: number, fz: number, rumo: number, escala: number, raioPx: number,
   *   dpr: number, centro: number, tempo: number, salaAtual: string | null,
   *   marcos: { tipo: string, x: number, z: number, ativo: boolean }[],
   *   inimigas: { lista: { x: number, z: number, combate: boolean }[], total: number },
   *   alfinete?: { x: number, z: number } | null }} q
   *   escala: px (CSS) por metro · raioPx: raio do disco (CSS) · centro: centro em px do canvas
   */
  function desenhar(ctx, q) {
    const lado = q.centro * 2;
    const dpr = q.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, lado, lado);
    ctx.save();
    ctx.beginPath();
    ctx.arc(q.centro, q.centro, q.raioPx * dpr, 0, Math.PI * 2);
    ctx.clip();

    matrizMundoTela(q.x, q.z, q.fx, q.fz, q.escala * dpr, q.centro, q.centro, m);
    ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
    const mundoPx = 1 / q.escala;
    camada.desenharSalas(ctx, mundoPx, q.salaAtual);
    camada.desenharPortas(ctx, mundoPx, q.tempo);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const marco of q.marcos) {
      if (noCanvas(q, marco.x, marco.z, marco.tipo === "nave" || marco.ativo)) desenharMarco(ctx, marco, p.x, p.y, dpr);
    }
    for (let i = 0; i < q.inimigas.total; i += 1) {
      const ini = q.inimigas.lista[i];
      if (noCanvas(q, ini.x, ini.z, false)) desenharInimiga(ctx, p.x, p.y, ini.combate, dpr);
    }
    ctx.restore();

    paraTela(Math.sin(q.rumo), Math.cos(q.rumo), q.fx, q.fz, 1, p);
    desenharSeta(ctx, q.centro, q.centro, Math.atan2(p.x, -p.y), 6.5 * dpr, dpr);
    if (q.alfinete && noCanvas(q, q.alfinete.x, q.alfinete.z, true)) desenharAlfinete(ctx, p.x, p.y, 4 * dpr, dpr);
    desenharNorte(ctx, q);
  }

  return { reconstruir: camada.reconstruir, portaAnimada: camada.portaAnimada, desenhar };
}
