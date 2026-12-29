import { criarEnquadramento } from "../../comum/enquadramento.js";

/** Composição do baobá sob o céu estrelado, com a aldeia ao fundo. */
export const QUADRO = criarEnquadramento({ fov: 42, altura: 3.2, horizonte: 0.64 });

export const { ENQUADRAMENTO, INCLINACAO, POSICAO_CAMERA, direcaoTela, pontoTela, noPlano, paraTela, alturaNaTela, escalaTela, fovPara } = QUADRO;
