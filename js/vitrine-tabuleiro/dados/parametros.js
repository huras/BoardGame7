/** Medidas em unidades de cena: cada casa do tabuleiro mede 1 x 1. */
export const PARAMETROS = Object.freeze({
  alturaPeca: 0.22,
  margemImagem: 0.94,
  espessuraPlaca: 0.12,
  larguraMoldura: 0.12,
  alturaMoldura: 0.26,

  // Câmera
  campoDeVisao: 30,
  raioEnquadramento: 1.95,
  anguloPolarInicial: 0.92,
  anguloPolarMin: 0.3,
  anguloPolarMax: 1.32,
  anguloAzimuteMax: 1.0,

  // Estados visuais das peças
  elevacaoDestaque: 0.12,
  elevacaoSelecionada: 0.32,
  escurecerDemais: 0.5,
  rigidezMola: 13,

  // Animações
  entradaAlturaInicial: 4.5,
  entradaDuracaoMs: 900,
  entradaAtrasoMs: 70,
  embaralharDuracaoMs: 1000,
  embaralharAtrasoMs: 55,
  embaralharArco: 1.25,
  embaralharGiro: 0.45,
});
