/**
 * Lembra por qual escotilha a jogadora entrou em cada sala (puro, sem Three.js). Recebe a sala
 * atual todo quadro; quando ela passa para uma sala vizinha, a ligação entre as duas vira a entrada
 * da nova. Fora de qualquer sala (null) nada muda, e saltos entre salas que não se encostam
 * (teleporte, renascer) trocam a sala sem inventar entrada.
 * @param {{ id: string, a: string, b: string }[]} ligacoes
 */
export function criarRastreadorSalas(ligacoes) {
  const chave = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const porPar = new Map(ligacoes.map((l) => [chave(l.a, l.b), l]));
  /** @type {Map<string, any>} */
  const entradas = new Map();
  let atual = null;

  return {
    get salaAtual() {
      return atual;
    },
    /** @param {string | null} salaId */
    observar(salaId) {
      if (!salaId || salaId === atual) return;
      const ligacao = atual ? porPar.get(chave(atual, salaId)) : undefined;
      if (ligacao) entradas.set(salaId, ligacao);
      atual = salaId;
    },
    /** Ligação por onde entrou na sala da última vez, ou null se nunca entrou por uma porta. */
    entradaDe(salaId) {
      return entradas.get(salaId) ?? null;
    },
    /** Reaparecer num ponto já dentro de uma sala: conta como estar nela, sem passar por porta. */
    posicionar(salaId) {
      atual = salaId;
    },
    reiniciar(salaInicial = null) {
      entradas.clear();
      atual = salaInicial;
    },
  };
}
