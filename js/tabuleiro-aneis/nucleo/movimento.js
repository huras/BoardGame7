import { anelDaCasa, posicaoDaCasa } from "./grade.js";

/** Rola 1d3 (1, 2 ou 3). */
export function rolar1d3() {
  return 1 + Math.floor(Math.random() * 3);
}

/**
 * Casa inicial no anel mais externo: meio da borda superior.
 * @param {number} tamanho
 */
export function casaInicialExterna(tamanho) {
  const coluna = Math.floor((tamanho - 1) / 2);
  return coluna; // linha 0
}

/**
 * Casas de um anel em ordem horária (topo → direita → baixo → esquerda).
 * @param {number} anel
 * @param {number} tamanho
 * @returns {number[]}
 */
export function casasDoAnelEmOrdem(anel, tamanho) {
  const a = anel;
  const b = tamanho - 1 - anel;
  if (a > b) return [];
  if (a === b) return [a * tamanho + a];

  /** @type {number[]} */
  const casas = [];
  for (let c = a; c <= b; c += 1) casas.push(a * tamanho + c);
  for (let r = a + 1; r <= b; r += 1) casas.push(r * tamanho + b);
  for (let c = b - 1; c >= a; c -= 1) casas.push(b * tamanho + c);
  for (let r = b - 1; r > a; r -= 1) casas.push(r * tamanho + a);
  return casas;
}

/**
 * Destinos no mesmo anel: exatamente `passos` casas no sentido horário e anti-horário.
 * Sem cruzar anéis.
 * @param {number} origem
 * @param {number} passos
 * @param {number} tamanho
 * @returns {{ horario: number, antiHorario: number, destinos: number[] }}
 */
export function destinosNoAnel(origem, passos, tamanho) {
  const anel = anelDaCasa(origem, tamanho);
  const ordem = casasDoAnelEmOrdem(anel, tamanho);
  const n = ordem.length;
  if (n <= 1 || passos <= 0) {
    return { horario: origem, antiHorario: origem, destinos: [] };
  }

  const indice = ordem.indexOf(origem);
  if (indice < 0) {
    return { horario: origem, antiHorario: origem, destinos: [] };
  }

  const p = passos % n;
  if (p === 0) {
    return { horario: origem, antiHorario: origem, destinos: [] };
  }

  const horario = ordem[(indice + p) % n];
  const antiHorario = ordem[(indice - p + n) % n];
  const destinos =
    horario === antiHorario ? [horario] : [horario, antiHorario];

  return { horario, antiHorario, destinos };
}

/**
 * @param {number} casa
 * @param {number} tamanho
 */
export function descricaoCasa(casa, tamanho) {
  const { linha, coluna } = posicaoDaCasa(casa, tamanho);
  const anel = anelDaCasa(casa, tamanho);
  return `linha ${linha + 1}, coluna ${coluna + 1}, anel ${anel + 1}`;
}
