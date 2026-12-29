/** Gerador pseudoaleatório determinístico (mulberry32). Retorna valores em [0, 1). */
export function criarGerador(semente) {
  let estado = semente >>> 0;
  return function proximo() {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Semente de 32 bits vinda do gerador criptográfico do navegador. */
export function gerarSemente() {
  const valor = new Uint32Array(1);
  crypto.getRandomValues(valor);
  return valor[0];
}

/** Lê a semente da URL (?semente= ou ?seed=). Retorna null se ausente ou inválida. */
export function lerSementeDaUrl(parametros) {
  const bruto = parametros.get("semente") ?? parametros.get("seed");
  if (bruto === null) return null;
  const numero = Number.parseInt(bruto, 10);
  return Number.isFinite(numero) ? numero >>> 0 : null;
}

/** Embaralhamento Fisher-Yates sem alterar a lista original. */
export function embaralhar(lista, semente) {
  const gerador = criarGerador(semente);
  const copia = lista.slice();
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(gerador() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}
