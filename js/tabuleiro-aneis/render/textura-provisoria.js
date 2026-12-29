import * as THREE from "three";

const LADO = 256;

function corCss(cor) {
  return `#${new THREE.Color(cor).getHexString()}`;
}

/**
 * Textura para áreas ainda sem imagens: cor da área com listras e o nome,
 * para deixar claro que falta arte naquele anel.
 */
export function criarTexturaProvisoria(area) {
  const tela = document.createElement("canvas");
  tela.width = LADO;
  tela.height = LADO;
  const ctx = tela.getContext("2d");

  ctx.fillStyle = corCss(new THREE.Color(area.cor).multiplyScalar(0.55));
  ctx.fillRect(0, 0, LADO, LADO);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 14;
  for (let i = -LADO; i < LADO * 2; i += 44) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - LADO, LADO);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.font = "700 26px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(area.nome, LADO / 2, LADO / 2 - 10);
  ctx.font = "600 16px sans-serif";
  ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
  ctx.fillText("sem imagens", LADO / 2, LADO / 2 + 20);

  const textura = new THREE.CanvasTexture(tela);
  textura.colorSpace = THREE.SRGBColorSpace;
  return textura;
}
