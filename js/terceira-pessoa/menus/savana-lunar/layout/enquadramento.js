import { criarEnquadramento } from "../../comum/enquadramento.js";

/** Composição da savana ao luar, vista de perto do chão. */
export const QUADRO = criarEnquadramento({ fov: 40, altura: 2.4, horizonte: 0.5 });

export const { ENQUADRAMENTO, INCLINACAO, POSICAO_CAMERA, direcaoTela, pontoTela, noPlano, paraTela, alturaNaTela, escalaTela, fovPara } = QUADRO;
