/** Gerações invalidam awaits antigos quando um save é carregado. */
export function criarControladorFluxo() {
  let geracao = 0;
  return {
    get geracao() {
      return geracao;
    },
    marcar() {
      return geracao;
    },
    vivo(marca) {
      return marca === geracao;
    },
    invalidar() {
      geracao += 1;
      return geracao;
    },
  };
}

export function resultadoAbortado(extras = {}) {
  return { abortado: true, ...extras };
}

export function foiAbortado(valor) {
  return Boolean(valor && valor.abortado === true);
}

export function clonarDados(valor) {
  if (valor == null) return valor;
  try {
    return structuredClone(valor);
  } catch {
    return JSON.parse(JSON.stringify(valor));
  }
}
