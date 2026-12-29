/**
 * Medidas do corte radial de um nível no LOD0, em metros.
 * "u" corre ao longo da fachada (tangente), "o" mede a profundidade para dentro
 * a partir da face externa da fachada (raio do nível) e "y" sobe a partir do piso do nível.
 */

export const LARGURA_BAIA = 8;
export const MEIA_BAIA = LARGURA_BAIA / 2;
export const ALTURA_PAREDE = 14.8;

export const ESPESSURA_FACHADA = 1.6;
export const FIM_GALERIA = 6.6;
export const FIM_PAREDE_INTERNA = 7.6;
export const FIM_SALAS = 15.6;
export const FIM_FUNDO = 16.4;

export const BASE_CINTA = 9.1;
export const TOPO_CINTA = 9.9;
export const PISO_SUPERIOR = 9.6;
export const FUNDO_VIGAS = 9.0;
export const BASE_TABUADO = 9.4;
export const FUNDO_TETO = 14.2;
export const BASE_FORRO = 14.6;

export const ARCADA = { meia: 2.3, nascente: 5.0 };
export const ARCADA_COROA = ARCADA.nascente + ARCADA.meia;

const NASCENTE_ABOBADA = 7.8;
const COROA_ABOBADA = 9.0;
const CENTRO_O_ABOBADA = (ESPESSURA_FACHADA + FIM_GALERIA) / 2;
const MEIO_VAO_ABOBADA = (FIM_GALERIA - ESPESSURA_FACHADA) / 2;
const FLECHA_ABOBADA = COROA_ABOBADA - NASCENTE_ABOBADA;
const RAIO_ABOBADA = (MEIO_VAO_ABOBADA ** 2 + FLECHA_ABOBADA ** 2) / (2 * FLECHA_ABOBADA);
export const ABOBADA = {
  nascente: NASCENTE_ABOBADA,
  coroa: COROA_ABOBADA,
  centroO: CENTRO_O_ABOBADA,
  centroY: COROA_ABOBADA - RAIO_ABOBADA,
  raio: RAIO_ABOBADA,
  anguloInicio: Math.atan2(NASCENTE_ABOBADA - (COROA_ABOBADA - RAIO_ABOBADA), MEIO_VAO_ABOBADA),
};

/** Altura do intradorso da abóbada da galeria inferior na profundidade "o". */
export function alturaAbobada(o) {
  const dx = o - ABOBADA.centroO;
  return ABOBADA.centroY + Math.sqrt(Math.max(0, ABOBADA.raio * ABOBADA.raio - dx * dx));
}

export const JANELA = { centros: [-2, 2], meia: 0.75, peitoril: 10.4, nascente: 11.9 };
export const PORTA_INFERIOR = { meia: 1.1, nascente: 3.0 };
export const PORTA_SUPERIOR = { meia: 0.9, nascente: 11.8 };
export const PORTA_DIVISORIA = {
  inferior: { o0: 10.4, o1: 11.8, topo: 2.6 },
  superior: { o0: 10.5, o1: 11.7, topo: PISO_SUPERIOR + 2.4 },
};
export const MEIA_DIVISORIA = 0.3;

export const PILASTRA = { meia: 0.9, saliencia: 1.15, meiaSuperior: 0.6, salienciaSuperior: 0.6 };
export const RESPONDO = { meia: 0.3, profundidade: 0.4, nascente: 7.45 };

export const ESCADA = {
  baias: 3,
  inicioU: -9.6,
  comprimento: 16.5,
  degraus: 40,
  o0: 12.8,
  o1: 15.4,
  inicioFuroU: -12,
};
export const FIM_ESCADA_U = ESCADA.inicioU + ESCADA.comprimento;
export const ESPELHO_DEGRAU = PISO_SUPERIOR / ESCADA.degraus;
export const PISADA_DEGRAU = ESCADA.comprimento / ESCADA.degraus;
export const FIM_FURO_PARCIAL = FIM_ESCADA_U - LARGURA_BAIA;

/** Altura do degrau na posição "u" local da escada (centro do módulo de 3 baias). */
export function alturaDegrau(uEscada) {
  if (uEscada < ESCADA.inicioU) return 0;
  if (uEscada >= FIM_ESCADA_U) return PISO_SUPERIOR;
  return (Math.floor((uEscada - ESCADA.inicioU) / PISADA_DEGRAU) + 1) * ESPELHO_DEGRAU;
}

/**
 * Segundo lance da sala de escada: do andar superior (9,6 m) ao nível de
 * cima (16 m), subindo no sentido -u. O furo do teto cobre o trecho em que
 * a cabeça de quem sobe passaria do forro.
 */
export const ESCADA_SUPERIOR = {
  inicioU: 9.5,
  comprimento: 9.9,
  degraus: 26,
  meia: 0.9,
  furoU0: -0.7,
  furoU1: 5.9,
  meiaFuro: 1.0,
  topo: 16 - PISO_SUPERIOR,
};
export const FIM_ESCADA_SUPERIOR_U = ESCADA_SUPERIOR.inicioU - ESCADA_SUPERIOR.comprimento;

/** Onde o segundo lance pode correr: no andar superior das salas (duas faixas) ou na galeria superior. */
export const VARIANTE_SUBIDA = {
  B: { nome: "B", anel: "salas", oc: 11.6 },
  A: { nome: "A", anel: "salas", oc: 8.8 },
  G: { nome: "G", anel: "galeria", oc: 3.5 },
};

export const ALTURA_LUMINARIA = {
  galeriaInferior: 4.6,
  galeriaSuperior: PISO_SUPERIOR + 2.7,
  salaInferior: 5.4,
  salaSuperior: PISO_SUPERIOR + 3.1,
};
export const U_ARANDELA = 2.4;
export const O_ARANDELA = FIM_GALERIA - 0.32;
