/** Paleta e ícones compartilhados pelo minimapa e pelo mapa aberto. */
export const COR_MAPA = Object.freeze({
  atualFundo: "rgba(110, 210, 255, 0.16)",
  atualBorda: "#9fe6ff",
  visitadaFundo: "rgba(110, 210, 255, 0.06)",
  visitadaBorda: "rgba(159, 230, 255, 0.42)",
  revelada: "rgba(159, 230, 255, 0.2)",
  porta: { livre: "#5cffc0", trancada: "#ff2a3c", liberando: "#ffb020" },
  estacao: "rgba(110, 255, 216, 0.6)",
  estacaoAtiva: "#6dffd8",
  nave: "#ffd27a",
  inimigaCombate: "#ff3b3b",
  inimigaCalma: "rgba(255, 110, 90, 0.6)",
  contornoIcone: "rgba(8, 12, 16, 0.85)",
  seta: "#ffffff",
  norte: "#ffd27a",
  alfinete: "#ffd27a",
  texto: "#e6f4fa",
});

export function losango(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r, y);
  ctx.closePath();
}

export function iconeNave(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y - r * 1.2);
  ctx.lineTo(x + r, y + r * 0.9);
  ctx.lineTo(x, y + r * 0.4);
  ctx.lineTo(x - r, y + r * 0.9);
  ctx.closePath();
}

/** Seta da jogadora centrada em (x, y), girada por `angulo` horário a partir do topo. */
export function desenharSeta(ctx, x, y, angulo, r, escala) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angulo);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.78, r * 0.85);
  ctx.lineTo(0, r * 0.4);
  ctx.lineTo(-r * 0.78, r * 0.85);
  ctx.closePath();
  ctx.fillStyle = COR_MAPA.seta;
  ctx.strokeStyle = COR_MAPA.contornoIcone;
  ctx.lineWidth = 1.6 * escala;
  ctx.lineJoin = "round";
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Alfinete do ponto marcado, com a ponta em (x, y). */
export function desenharAlfinete(ctx, x, y, r, escala) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x - r * 0.5, y - r * 0.9, x - r, y - r * 1.2, x - r, y - r * 1.9);
  ctx.arc(x, y - r * 1.9, r, Math.PI, 0);
  ctx.bezierCurveTo(x + r, y - r * 1.2, x + r * 0.5, y - r * 0.9, x, y);
  ctx.fillStyle = COR_MAPA.alfinete;
  ctx.strokeStyle = COR_MAPA.contornoIcone;
  ctx.lineWidth = 1.6 * escala;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y - r * 1.9, r * 0.38, 0, Math.PI * 2);
  ctx.fillStyle = COR_MAPA.contornoIcone;
  ctx.fill();
}

/**
 * Marco da planta (estação ou nave).
 * @param {{ tipo: string, ativo: boolean }} marco
 */
export function desenharMarco(ctx, marco, x, y, escala) {
  const nave = marco.tipo === "nave";
  if (nave) {
    iconeNave(ctx, x, y, 4.5 * escala);
    ctx.fillStyle = COR_MAPA.nave;
  } else {
    losango(ctx, x, y, (marco.ativo ? 5 : 3.8) * escala);
    ctx.fillStyle = marco.ativo ? COR_MAPA.estacaoAtiva : COR_MAPA.estacao;
  }
  ctx.lineWidth = 1.5 * escala;
  ctx.strokeStyle = COR_MAPA.contornoIcone;
  ctx.fill();
  ctx.stroke();
  if (marco.ativo && !nave) {
    ctx.beginPath();
    ctx.arc(x, y, 8 * escala, 0, Math.PI * 2);
    ctx.strokeStyle = COR_MAPA.estacaoAtiva;
    ctx.lineWidth = 1 * escala;
    ctx.stroke();
  }
}

export function desenharInimiga(ctx, x, y, combate, escala) {
  ctx.beginPath();
  ctx.arc(x, y, (combate ? 3.4 : 2.7) * escala, 0, Math.PI * 2);
  ctx.fillStyle = combate ? COR_MAPA.inimigaCombate : COR_MAPA.inimigaCalma;
  ctx.lineWidth = 1.2 * escala;
  ctx.strokeStyle = COR_MAPA.contornoIcone;
  ctx.fill();
  ctx.stroke();
}
