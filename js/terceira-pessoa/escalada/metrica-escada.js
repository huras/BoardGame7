/**
 * Métrica da escada de marinheiro: a escada é desenhada no compasso da animação de subir. O ciclo
 * sobe `DEGRAUS_POR_CICLO` degraus com mãos e pés sempre neles; montar põe a mão esquerda num
 * degrau a `maoMontar` do chão (pé esquerdo no chão, direito num degrau) e sair por cima começa
 * com ela num degrau a `maoTopo` abaixo do piso de cima. Entre os dois tem que caber um número
 * inteiro de ciclos.
 *
 * Sem Three.js: pontos são `{ x, y, z }` e direções no plano `{ x, z }`.
 *
 * @typedef {{
 *   id: string,
 *   base: { x: number, y: number, z: number },
 *   normal: { x: number, z: number },
 *   largura: number,
 *   chao: number,
 *   topo: number,
 *   primeiro: number,
 *   passo: number,
 *   quantidade: number,
 *   saidaTopo: boolean,
 * }} DescritorEscada
 *   base: centro do plano dos degraus no chão · normal: do plano para o lado de quem sobe ·
 *   primeiro/passo/quantidade: altura (y do mundo) do eixo dos degraus · saidaTopo: dá para sair
 *   (e entrar) pelo piso de cima
 */

/**
 * Degraus que o ciclo de subir (Mixamo "Climbing Ladder") sobe: cada mão e cada pé avança dois
 * degraus por ciclo (medido nos platôs de mãos e pés parados).
 */
export const DEGRAUS_POR_CICLO = 2;

/**
 * Punho em relação ao eixo do degrau que a mão esquerda pega no quadro 0 (m). Ela ainda está
 * chegando (assenta ~6,5 cm acima); assentados, os punhos ficam um pouco abaixo do eixo com os
 * dedos por cima do degrau, e a ponta dos pés (6,6 cm acima dos punhos na grade) logo acima dele.
 */
export const FOLGA_PUNHO = Object.freeze({ altura: -0.1, frente: 0.07 });

/**
 * Medidas dos clipes de escada na Androide Foguete (escala 0,0089): o mapa nasce antes de saber o
 * corpo, então desenha nesta métrica; os outros corpos acertam a diferença em `pegadasDoCorpo`.
 */
export const METRICA_REFERENCIA = Object.freeze({ passo: 0.222, maoMontar: 1.245, maoTopo: 0.099 });

/**
 * Folga mínima (m) entre o chão e o primeiro degrau, e entre o último e o piso de cima (negativa:
 * o último pode ficar no nível do piso, é nele que a mão pega para sair).
 */
const FOLGA_PONTAS = { chao: 0.12, topo: -0.01 };

/**
 * Degraus de uma escada do chão ao piso de cima: passo ajustado para um número inteiro de ciclos
 * entre a pegada de montar e a de sair.
 * @param {{ chao: number, topo: number, metrica?: typeof METRICA_REFERENCIA }} p
 * @returns {{ primeiro: number, passo: number, quantidade: number }}
 */
export function projetarDegraus({ chao, topo, metrica = METRICA_REFERENCIA }) {
  const montar = chao + metrica.maoMontar - FOLGA_PUNHO.altura;
  const sair = topo - metrica.maoTopo - FOLGA_PUNHO.altura;
  const ciclos = Math.max(1, Math.round((sair - montar) / (DEGRAUS_POR_CICLO * metrica.passo)));
  const passo = Math.max(1e-3, (sair - montar) / (DEGRAUS_POR_CICLO * ciclos));
  const abaixo = Math.max(0, Math.floor((montar - chao - FOLGA_PONTAS.chao) / passo));
  const primeiro = montar - abaixo * passo;
  const quantidade = Math.floor((topo - FOLGA_PONTAS.topo - primeiro) / passo) + 1;
  return { primeiro, passo, quantidade };
}

/** Altura (y do mundo) do eixo do degrau `k` (fracionário entre degraus). */
export function alturaDegrau(escada, k) {
  return escada.primeiro + k * escada.passo;
}

/**
 * Degraus que este corpo segura ao montar e ao começar a sair por cima. A diferença tem que ser
 * múltipla de `DEGRAUS_POR_CICLO`: se não for, monta mais acima.
 * @param {DescritorEscada} escada
 * @param {{ maoMontar: number, maoTopo: number }} metrica do corpo (m)
 * @returns {{ montar: number, topo: number, ciclos: number }}
 */
export function pegadasDoCorpo(escada, { maoMontar, maoTopo }) {
  const indice = (y) => Math.round((y - FOLGA_PUNHO.altura - escada.primeiro) / escada.passo);
  const topo = Math.min(escada.quantidade - 1, indice(escada.topo - maoTopo));
  let montar = Math.max(0, indice(escada.chao + maoMontar));
  montar += (((topo - montar) % DEGRAUS_POR_CICLO) + DEGRAUS_POR_CICLO) % DEGRAUS_POR_CICLO;
  return { montar, topo, ciclos: Math.max(0, (topo - montar) / DEGRAUS_POR_CICLO) };
}

/**
 * Ponto no referencial da escada: `frente` (m) a partir do plano dos degraus, positivo do lado de
 * quem sobe; `lado` (m) a partir do eixo; `altura` acima do chão da escada.
 * @param {DescritorEscada} escada
 * @param {{ x: number, y: number, z: number }} p
 * @param {{ frente: number, lado: number, altura: number }} [saida]
 */
export function paraLocal(escada, p, saida = { frente: 0, lado: 0, altura: 0 }) {
  const dx = p.x - escada.base.x;
  const dz = p.z - escada.base.z;
  const { x: nx, z: nz } = escada.normal;
  saida.frente = dx * nx + dz * nz;
  saida.lado = dx * nz - dz * nx;
  saida.altura = p.y - escada.chao;
  return saida;
}

/** Rumo (rad) de quem olha para os degraus: o contrário da normal. */
export function rumoDaEscada(escada) {
  return Math.atan2(-escada.normal.x, -escada.normal.z);
}
