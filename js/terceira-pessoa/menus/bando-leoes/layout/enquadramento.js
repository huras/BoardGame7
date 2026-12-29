import { criarEnquadramento } from "../../comum/enquadramento.js";

/** Teleobjetiva baixa, na altura dos olhos dos leões. Este é o quadro da referência. */
export const QUADRO = criarEnquadramento({ fov: 14, altura: 1.0, horizonte: 0.5 });

export const { ENQUADRAMENTO, INCLINACAO, POSICAO_CAMERA, direcaoTela, pontoTela, noPlano, paraTela, alturaNaTela, escalaTela, fovPara } = QUADRO;

/** Distância da câmera até os olhos do macho. */
export const DISTANCIA_FOCO = 6.4;

/** Caixa ocupada pelo bando no plano de foco, em metros. */
export const CAIXA_BANDO = Object.freeze({ x0: -0.86, x1: 1.18, y0: 0.22, y1: 1.56 });

const TAN = Math.tan((ENQUADRAMENTO.fov * Math.PI) / 360);

/**
 * Vista da câmera para um aspecto de tela.
 * `livre` = 0 deixa espaço para o menu; `livre` = 1 reproduz o quadro da referência.
 * Devolve o centro do quadro no plano de foco e a meia altura visível, em metros.
 */
export function vistaPara(aspecto, livre, saida = {}) {
  const meiaRef = TAN * DISTANCIA_FOCO;
  const cx = (CAIXA_BANDO.x0 + CAIXA_BANDO.x1) / 2;
  const cy = (CAIXA_BANDO.y0 + CAIXA_BANDO.y1) / 2;
  const largura = CAIXA_BANDO.x1 - CAIXA_BANDO.x0;

  // Quadro livre: igual à referência em 16:9; em telas estreitas preserva o bando.
  const meiaLivre = Math.max(meiaRef, (largura * 0.56) / aspecto);
  const aperto = Math.min(1, (meiaLivre - meiaRef) / 0.4);
  const folgaX = Math.max(0, meiaLivre * aspecto - largura * 0.55);
  const livreX = Math.min(cx + folgaX, Math.max(cx - folgaX, cx * aperto));
  const livreY = ENQUADRAMENTO.altura + (cy - ENQUADRAMENTO.altura) * aperto;

  let meia, x, y;
  if (aspecto >= 1.15) {
    // O bando ocupa os dois terços da direita.
    meia = Math.max(meiaRef * 1.08, (largura / 0.68 / aspecto) * 0.5);
    const meiaL = meia * aspecto;
    x = CAIXA_BANDO.x1 + meiaL * 0.06 - meiaL;
    y = ENQUADRAMENTO.altura + (meia - meiaRef) * 0.35;
  } else {
    // Retrato: bando em cima, menu embaixo.
    meia = Math.max((largura * 0.56) / aspecto, meiaRef);
    x = cx - 0.06;
    y = Math.max(cy - meia * 0.42, CAIXA_BANDO.y1 - meia * 0.85);
  }
  saida.x = x + (livreX - x) * livre;
  saida.y = y + (livreY - y) * livre;
  saida.meia = meia + (meiaLivre - meia) * livre;
  return saida;
}
