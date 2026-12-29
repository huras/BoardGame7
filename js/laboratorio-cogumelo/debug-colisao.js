import { obterAabbCogumelo, obterAabbCoracao } from "./formas.js";
import { obterAnguloEncaixeGraus } from "./encaixe-coracao.js";

/**
 * Overlay: AABB, círculos e cone de leniência em graus.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{
 *   caixa: import('./caixa-arena.js').CaixaArena,
 *   cog: {
 *     x: number, y: number, raio: number,
 *     squashX: number, squashY: number, bob: number,
 *     molhado?: number,
 *   },
 *   coracoes: { itens: Array<object> },
 *   lenienciaGraus: number,
 *   janelaY: number,
 * }} estado
 */
export function desenharDebugColisao(ctx, estado) {
  const { caixa, cog, coracoes, lenienciaGraus, janelaY } = estado;
  const cy = cog.y + cog.bob * 0.35;
  const raioCone = Math.max(janelaY * 1.35, cog.raio * 3.2);
  const meioRad = (lenienciaGraus * Math.PI) / 180;

  ctx.save();
  ctx.beginPath();
  ctx.rect(caixa.x, caixa.y, caixa.largura, caixa.altura);
  ctx.clip();

  // Cone de encaixe (para cima a partir do cogumelo)
  ctx.beginPath();
  ctx.moveTo(cog.x, cy);
  ctx.arc(cog.x, cy, raioCone, -Math.PI / 2 - meioRad, -Math.PI / 2 + meioRad);
  ctx.closePath();
  ctx.fillStyle = "rgba(80, 220, 120, 0.1)";
  ctx.fill();
  ctx.strokeStyle = "rgba(80, 220, 120, 0.9)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 4]);
  ctx.stroke();

  // Arcos auxiliares
  ctx.beginPath();
  ctx.arc(cog.x, cy, raioCone * 0.55, -Math.PI / 2 - meioRad, -Math.PI / 2 + meioRad);
  ctx.strokeStyle = "rgba(120, 255, 160, 0.55)";
  ctx.stroke();
  ctx.setLineDash([]);

  // AABB + círculo do cogumelo
  const aabbCog = obterAabbCogumelo(cog);
  ctx.strokeStyle = "rgba(80, 200, 255, 0.95)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(aabbCog.x, aabbCog.y, aabbCog.w, aabbCog.h);

  ctx.beginPath();
  ctx.arc(cog.x, cy, cog.raio, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(80, 200, 255, 0.75)";
  ctx.stroke();

  ctx.fillStyle = "rgba(80, 200, 255, 1)";
  ctx.beginPath();
  ctx.arc(cog.x, cy, 2.2, 0, Math.PI * 2);
  ctx.fill();

  for (const c of coracoes.itens) {
    if (!c.ativa) continue;
    const aabb = obterAabbCoracao(c);
    const penetrando = c.faseEncaixe === "penetrando";
    const rebatido = c.faseEncaixe === "rebatido";
    ctx.strokeStyle = penetrando
      ? "rgba(255, 220, 80, 0.95)"
      : rebatido
        ? "rgba(255, 160, 80, 0.9)"
        : "rgba(255, 90, 160, 0.9)";
    ctx.lineWidth = 1.25;
    ctx.strokeRect(aabb.x, aabb.y, aabb.w, aabb.h);

    const raioAprox = c.tamanho * 0.72;
    ctx.beginPath();
    ctx.arc(c.x, c.y, raioAprox, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 2, 0, Math.PI * 2);
    ctx.fill();

    if (c.faseEncaixe === "caindo" || c.faseEncaixe === "rebatido") {
      const ang = obterAnguloEncaixeGraus(c, cog);
      const ok = Math.abs(ang) <= lenienciaGraus;
      ctx.strokeStyle = ok
        ? "rgba(120, 255, 160, 0.55)"
        : "rgba(255, 160, 80, 0.45)";
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(cog.x, cy);
      ctx.stroke();

      ctx.fillStyle = "rgba(240, 230, 210, 0.85)";
      ctx.font = "10px Nunito Sans, sans-serif";
      ctx.fillText(`${ang.toFixed(0)}°`, c.x + 6, c.y - 6);
    }
  }

  ctx.font = "11px Nunito Sans, sans-serif";
  ctx.textBaseline = "top";
  const lx = caixa.x + 8;
  let ly = caixa.y + 8;
  const linhas = [
    ["#50c8ff", "AABB / raio cogumelo"],
    ["#50dc78", `Cone encaixe ±${lenienciaGraus.toFixed(0)}°`],
    ["#ff5aa0", "Coração caindo"],
    ["#ffdc50", "Penetrando"],
    ["#ffa050", "Rebatido"],
  ];
  for (const [cor, texto] of linhas) {
    ctx.fillStyle = cor;
    ctx.fillRect(lx, ly + 2, 8, 8);
    ctx.fillStyle = "rgba(240, 230, 210, 0.92)";
    ctx.fillText(texto, lx + 12, ly);
    ly += 14;
  }

  ctx.restore();
}
