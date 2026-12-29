/** Repetição de direção segurada: um disparo imediato e depois um ritmo fixo. */
export function criarRepetidor({ atraso = 0.38, intervalo = 0.11 } = {}) {
  let atual = null;
  let restante = 0;
  return {
    atualizar(direcao, dt) {
      if (direcao !== atual) {
        atual = direcao;
        restante = atraso;
        return direcao;
      }
      if (!direcao) return null;
      restante -= dt;
      if (restante > 0) return null;
      restante = intervalo;
      return direcao;
    },
  };
}
