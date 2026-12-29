import { criarEnquadramento } from "../../comum/enquadramento.js";

/** Composição da savana ao amanhecer, vista de um mirante sobre a planície. */
export const QUADRO = criarEnquadramento({ fov: 40, altura: 18, horizonte: 0.37 });

export const { ENQUADRAMENTO, INCLINACAO, POSICAO_CAMERA, direcaoTela, pontoTela, noPlano, paraTela, alturaNaTela, escalaTela, fovPara } = QUADRO;
