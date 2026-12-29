import { criarEnquadramento } from "../../comum/enquadramento.js";

/** Composição do vale ao pôr do sol. */
export const QUADRO = criarEnquadramento({ fov: 38, altura: 60, horizonte: 0.27 });

export const { ENQUADRAMENTO, INCLINACAO, POSICAO_CAMERA, direcaoTela, pontoTela, noPlano, paraTela, alturaNaTela, escalaTela, fovPara } = QUADRO;
