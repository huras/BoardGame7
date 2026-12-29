/**
 * Espiral espaçada no grid unitário.
 * Centro → 1 direita → 2 baixo → 3 esquerda → 4 cima → 5 direita → …
 * (comprimento da perna sobe 1 a cada virada; o vão entre braços nasce disso).
 */

const DIR = Object.freeze([
  [1, 0], // direita (+X)
  [0, 1], // baixo (+Z)
  [-1, 0], // esquerda
  [0, -1], // cima
]);

/**
 * @param {number} indice
 * @returns {{ u: number, v: number }}
 */
export function posicaoUlam(indice) {
  if (indice <= 0) return { u: 0, v: 0 };

  let u = 0;
  let v = 0;
  let dir = 0;
  let passoRestante = 1;
  let comprimentoPerna = 1;

  for (let i = 1; i <= indice; i += 1) {
    const [du, dv] = DIR[dir];
    u += du;
    v += dv;
    passoRestante -= 1;
    if (passoRestante === 0) {
      dir = (dir + 1) % 4;
      comprimentoPerna += 1;
      passoRestante = comprimentoPerna;
    }
  }
  return { u, v };
}

/**
 * @param {number} indice
 */
export function anelUlam(indice) {
  if (indice <= 0) return 0;
  const { u, v } = posicaoUlam(indice);
  return Math.max(Math.abs(u), Math.abs(v));
}
