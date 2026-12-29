import { criarEnquadramento } from "../../comum/enquadramento.js";

/** Câmera nivelada na altura da cintura. Este é o quadro da referência. */
export const QUADRO = criarEnquadramento({ fov: 36, altura: 1.02, horizonte: 0.5 });

export const { ENQUADRAMENTO, POSICAO_CAMERA, direcaoTela, pontoTela, noPlano, paraTela } = QUADRO;

/** Distância da câmera até o plano das personagens. */
export const DISTANCIA_FOCO = 3.4;

/** Caixa ocupada pelas duas personagens no plano de foco, em metros. */
export const CAIXA_ELENCO = Object.freeze({ x0: -0.5, x1: 0.56, y0: 0, y1: 1.86 });

/** Abaixo deste aspecto o menu vai para baixo das personagens. */
export const ASPECTO_LARGO = 1.15;

const TAN = Math.tan((ENQUADRAMENTO.fov * Math.PI) / 360);

/** x no mundo que aparece em `u` à distância `d`. */
export const xNaTela = (u, d = DISTANCIA_FOCO) => (u * 2 - 1) * TAN * ENQUADRAMENTO.aspecto * d;

/**
 * Vista da câmera para um aspecto de tela.
 * `livre` = 0 deixa espaço para o menu; `livre` = 1 reproduz o quadro da referência.
 * Devolve o centro do quadro no plano de foco e a meia altura visível, em metros.
 */
export function vistaPara(aspecto, livre, saida = {}) {
  const meiaRef = TAN * DISTANCIA_FOCO;
  const { x0, x1, y0, y1 } = CAIXA_ELENCO;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const largura = x1 - x0, altura = y1 - y0;

  const meiaLivre = Math.max(meiaRef, (largura * 0.6) / aspecto);
  const folga = Math.max(0, meiaLivre * aspecto - largura / 2 - 0.05);
  const livreX = Math.min(cx + folga, Math.max(cx - folga, 0));
  const livreY = ENQUADRAMENTO.altura + (meiaLivre - meiaRef) * 0.4;

  let meia, x, y;
  if (aspecto >= ASPECTO_LARGO) {
    // Elenco à esquerda do centro, menu sobre o interior escuro à direita.
    meia = Math.max(meiaRef * 1.04, (largura / 0.5 / aspecto) * 0.5);
    const meiaL = meia * aspecto;
    x = cx + (0.5 - 0.4) * 2 * meiaL;
    y = cy + (meia - altura / 2) * 0.1;
  } else {
    // Retrato: elenco entre 10% e 66% da altura, menu embaixo.
    meia = Math.max((altura / 0.56) * 0.5, (largura * 0.68) / aspecto);
    x = cx;
    y = y1 + meia * 0.2 - meia;
  }
  saida.x = x + (livreX - x) * livre;
  saida.y = y + (livreY - y) * livre;
  saida.meia = meia + (meiaLivre - meia) * livre;
  return saida;
}
