/**
 * Aparência procedural de cada pessoa, derivada só da semente: sexo,
 * proporções do corpo, roupa, penteado e cor do cabelo. É determinística,
 * então a mesma pessoa tem o mesmo corpo em todo quadro e ao virar jogador.
 */

export const SEXO = { HOMEM: 0, MULHER: 1 };

/** Roupas: as três primeiras são masculinas, as demais femininas. */
export const ROUPA = {
  TUNICA_SAIOTE: 0,
  TORSO_NU: 1,
  TUNICA_LONGA: 2,
  VESTIDO_JUSTO: 3,
  VESTIDO_FENDA: 4,
  TOP_CALCA: 5,
  TOP_SAIA: 6,
  VESTIDO_ESTAMPADO: 7,
  /** Uniforme da Guarda da Torre: túnica lisa e saiote de couro (nunca sorteado). */
  UNIFORME: 8,
};

export const CABELO = {
  RASPADO: 0,
  CURTO: 1,
  AFRO: 2,
  COQUE: 3,
  BANTU: 4,
  TRANCAS: 5,
  RABO: 6,
  CACHOS: 7,
  TURBANTE: 8,
  TWISTS: 9,
  DREADS: 10,
};

/** Quanto cada penteado sobe acima da cabeça (a carga na cabeça vai por cima). */
export const ALTURA_CABELO = [0, 0, 0.09, 0.11, 0.02, 0.01, 0.02, 0.03, 0.09, 0.03, 0.02];

const PENTEADOS_HOMEM = [
  [CABELO.RASPADO, 0.16],
  [CABELO.CURTO, 0.36],
  [CABELO.TWISTS, 0.16],
  [CABELO.AFRO, 0.11],
  [CABELO.DREADS, 0.15],
  [CABELO.TURBANTE, 0.06],
];

const PENTEADOS_MULHER = [
  [CABELO.AFRO, 0.15],
  [CABELO.COQUE, 0.14],
  [CABELO.BANTU, 0.11],
  [CABELO.TRANCAS, 0.21],
  [CABELO.RABO, 0.11],
  [CABELO.CACHOS, 0.12],
  [CABELO.CURTO, 0.06],
  [CABELO.TURBANTE, 0.1],
];

const ROUPAS_HOMEM = [
  [ROUPA.TUNICA_SAIOTE, 0.55],
  [ROUPA.TORSO_NU, 0.3],
  [ROUPA.TUNICA_LONGA, 0.15],
];

const ROUPAS_MULHER = [
  [ROUPA.VESTIDO_JUSTO, 0.22],
  [ROUPA.VESTIDO_FENDA, 0.18],
  [ROUPA.TOP_CALCA, 0.16],
  [ROUPA.TOP_SAIA, 0.24],
  [ROUPA.VESTIDO_ESTAMPADO, 0.2],
];

/** Comprimento da saia (metros abaixo da cintura) por roupa: [mínimo, máximo]; 0 = sem saia. */
const COMPRIMENTO_SAIA = [
  [0.3, 0.38],
  [0.32, 0.4],
  [0.66, 0.78],
  [0.5, 0.72],
  [0.82, 0.88],
  [0, 0],
  [0.58, 0.86],
  [0.44, 0.6],
  [0.34, 0.38],
];

/** Cores do cabelo: quase preto, castanho escuro, acobreado e mel nas pontas. */
const CORES_CABELO = [
  [0.028, 0.022, 0.018],
  [0.05, 0.034, 0.024],
  [0.09, 0.055, 0.032],
  [0.2, 0.08, 0.035],
  [0.3, 0.19, 0.08],
];
const PESO_CORES_CABELO = [0.42, 0.26, 0.16, 0.1, 0.06];

/** Tecidos dos turbantes (cores lineares): terracota, ocre, índigo, açafrão e vinho. */
const CORES_TURBANTE = [
  [0.4, 0.1, 0.035],
  [0.5, 0.28, 0.05],
  [0.03, 0.045, 0.15],
  [0.65, 0.3, 0.02],
  [0.18, 0.02, 0.03],
];

function aleatorio(semente, k) {
  const s = Math.sin(semente * 9187.13 + k * 71.37 + 0.5) * 43758.5453;
  return s - Math.floor(s);
}

/** Aproximação de normal (soma de três uniformes), em torno de 0 e quase toda em [-1, 1]. */
function sino(semente, k) {
  return (aleatorio(semente, k) + aleatorio(semente, k + 1) + aleatorio(semente, k + 2) - 1.5) / 0.75;
}

function sortear(tabela, u) {
  let acumulado = 0;
  for (const [valor, peso] of tabela) {
    acumulado += peso;
    if (u < acumulado) return valor;
  }
  return tabela[tabela.length - 1][0];
}

function sortearIndice(pesos, u) {
  let acumulado = 0;
  for (let i = 0; i < pesos.length; i++) {
    acumulado += pesos[i];
    if (u < acumulado) return i;
  }
  return pesos.length - 1;
}

function limitar(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

export function sexoDaSemente(semente) {
  return aleatorio(semente, 1) < 0.5 ? SEXO.MULHER : SEXO.HOMEM;
}

/** Fator de altura (multiplica a escala da pessoa). */
export function fatorAltura(semente) {
  const base = sexoDaSemente(semente) === SEXO.MULHER ? 0.945 : 1.0;
  return base + sino(semente, 3) * 0.035;
}

/**
 * Preenche `corpo` (objeto reaproveitado, sem alocação por quadro) com a
 * aparência da semente. Fatores de largura são relativos ao corpo-base (1 = neutro).
 */
export function corpoDaSemente(semente, corpo) {
  const mulher = sexoDaSemente(semente) === SEXO.MULHER;
  const peso = limitar(sino(semente, 7) * 0.55 + (mulher ? 0.05 : 0.1), -0.6, 1);
  corpo.sexo = mulher ? SEXO.MULHER : SEXO.HOMEM;
  corpo.altura = fatorAltura(semente);
  corpo.peso = peso;
  if (mulher) {
    corpo.ombro = 0.85 + sino(semente, 11) * 0.03;
    corpo.busto = limitar(0.55 + sino(semente, 14) * 0.32 + peso * 0.15, 0.2, 1);
    corpo.cintura = limitar(0.76 + sino(semente, 17) * 0.05 + peso * 0.1, 0.66, 0.95);
    corpo.quadril = limitar(1.14 + sino(semente, 20) * 0.07 + peso * 0.08, 1.02, 1.3);
  } else {
    corpo.ombro = 1.02 + sino(semente, 11) * 0.05 + peso * 0.03;
    corpo.busto = 0;
    corpo.cintura = limitar(0.95 + peso * 0.12 + sino(semente, 17) * 0.03, 0.85, 1.12);
    corpo.quadril = limitar(0.97 + peso * 0.04, 0.92, 1.04);
  }
  corpo.roupa = sortear(mulher ? ROUPAS_MULHER : ROUPAS_HOMEM, aleatorio(semente, 23));
  const [cMin, cMax] = COMPRIMENTO_SAIA[corpo.roupa];
  corpo.saia = cMin + (cMax - cMin) * aleatorio(semente, 24);
  corpo.cabelo = sortear(mulher ? PENTEADOS_MULHER : PENTEADOS_HOMEM, aleatorio(semente, 27));
  corpo.barba = !mulher && corpo.cabelo !== CABELO.TURBANTE && aleatorio(semente, 28) < 0.42;
  corpo.brinco = mulher ? aleatorio(semente, 29) < 0.6 : aleatorio(semente, 29) < 0.08;
  corpo.alturaCabelo = ALTURA_CABELO[corpo.cabelo];
  const cor =
    corpo.cabelo === CABELO.TURBANTE
      ? CORES_TURBANTE[Math.floor(aleatorio(semente, 31) * CORES_TURBANTE.length) % CORES_TURBANTE.length]
      : CORES_CABELO[sortearIndice(PESO_CORES_CABELO, aleatorio(semente, 31))];
  corpo.corCabelo[0] = cor[0];
  corpo.corCabelo[1] = cor[1];
  corpo.corCabelo[2] = cor[2];
  const barba = CORES_CABELO[Math.min(2, sortearIndice(PESO_CORES_CABELO, aleatorio(semente, 33)))];
  corpo.corBarba[0] = barba[0];
  corpo.corBarba[1] = barba[1];
  corpo.corBarba[2] = barba[2];
  return corpo;
}

export function novoCorpo() {
  return {
    sexo: 0,
    altura: 1,
    peso: 0,
    ombro: 1,
    busto: 0,
    cintura: 1,
    quadril: 1,
    roupa: 0,
    saia: 0,
    cabelo: 0,
    barba: false,
    brinco: false,
    alturaCabelo: 0,
    corCabelo: [0, 0, 0],
    corBarba: [0, 0, 0],
  };
}

/** Participação esperada de cada penteado na multidão (para dimensionar os lotes). */
export function participacaoPenteado(cabelo) {
  const h = PENTEADOS_HOMEM.find(([c]) => c === cabelo)?.[1] ?? 0;
  const m = PENTEADOS_MULHER.find(([c]) => c === cabelo)?.[1] ?? 0;
  return (h + m) / 2;
}
