export function formatarTempo(segundos) {
  const s = Math.max(0, segundos);
  return s.toFixed(2);
}

export function formatarPorcento(valor) {
  if (!Number.isFinite(valor)) return "—";
  return `${Math.round(valor * 100)}%`;
}

export function clampar(valor, min, max) {
  return Math.min(max, Math.max(min, valor));
}

export function lerpar(a, b, t) {
  return a + (b - a) * t;
}

export function distanciaXZ(ax, az, bx, bz) {
  const dx = ax - bx;
  const dz = az - bz;
  return Math.hypot(dx, dz);
}

export function raioPasso(dentes, modulo) {
  return (dentes * modulo) / 2;
}

/**
 * Object pool simples para partículas de feedback.
 * @template T
 * @param {() => T} criar
 * @param {(item: T) => void} resetar
 * @param {number} [capacidade=32]
 */
export function criarPool(criar, resetar, capacidade = 32) {
  /** @type {T[]} */
  const livres = [];
  /** @type {T[]} */
  const ativos = [];

  for (let i = 0; i < capacidade; i += 1) {
    livres.push(criar());
  }

  function obter() {
    const item = livres.pop() ?? criar();
    resetar(item);
    ativos.push(item);
    return item;
  }

  function liberar(item) {
    const idx = ativos.indexOf(item);
    if (idx >= 0) ativos.splice(idx, 1);
    resetar(item);
    livres.push(item);
  }

  function limpar() {
    while (ativos.length) liberar(ativos[ativos.length - 1]);
  }

  return { obter, liberar, limpar, ativos };
}
