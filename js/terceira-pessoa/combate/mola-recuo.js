/**
 * Mola amortecida de um grau de liberdade para o coice do tiro: cada disparo soma um impulso
 * na velocidade e a mola devolve a pose (com leve passada do ponto, como arma de verdade).
 * Integração semi-implícita em subpassos fixos, estável em qualquer taxa de quadros.
 * @param {{ rigidez?: number, amortecimento?: number }} [opcoes]
 */
export function criarMolaRecuo({ rigidez = 260, amortecimento = 20 } = {}) {
  const PASSO = 1 / 240;
  let x = 0;
  let v = 0;

  return {
    /** @param {number} impulso rad/s somados de uma vez */
    chutar(impulso) {
      v += impulso;
    },
    atualizar(dt) {
      const passos = Math.max(1, Math.ceil(dt / PASSO));
      const h = dt / passos;
      for (let i = 0; i < passos; i += 1) {
        v += (-rigidez * x - amortecimento * v) * h;
        x += v * h;
      }
      return x;
    },
    get valor() {
      return x;
    },
    zerar() {
      x = 0;
      v = 0;
    },
  };
}
