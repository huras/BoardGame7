export const suavizar = Object.freeze({
  linear: (t) => t,
  saidaCubica: (t) => 1 - (1 - t) ** 3,
  entradaSaidaCubica: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
  saidaComVolta: (t) => {
    const c1 = 1.2;
    const c3 = c1 + 1;
    return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
  },
});

/**
 * Gerenciador mínimo de animações por tempo. Não possui laço próprio:
 * o laço de renderização chama `atualizar()` e continua enquanto ele devolver true.
 */
export function criarAnimador(aoNovaAnimacao) {
  const ativas = [];

  function iniciar({
    duracao,
    atraso = 0,
    easing = suavizar.linear,
    aoInicio,
    aoQuadro,
  }) {
    return new Promise((resolver) => {
      ativas.push({
        inicio: performance.now() + atraso,
        duracao,
        easing,
        aoInicio,
        aoQuadro,
        resolver,
        comecou: false,
      });
      aoNovaAnimacao?.();
    });
  }

  /** Avança todas as animações. Retorna true enquanto houver alguma ativa. */
  function atualizar() {
    const agora = performance.now();
    for (let i = ativas.length - 1; i >= 0; i -= 1) {
      const animacao = ativas[i];
      if (agora < animacao.inicio) continue;
      if (!animacao.comecou) {
        animacao.comecou = true;
        animacao.aoInicio?.();
      }
      const t = Math.min(1, (agora - animacao.inicio) / animacao.duracao);
      animacao.aoQuadro(animacao.easing(t), t);
      if (t >= 1) {
        ativas.splice(i, 1);
        animacao.resolver();
      }
    }
    return ativas.length > 0;
  }

  return { iniciar, atualizar, get ocupado() { return ativas.length > 0; } };
}
