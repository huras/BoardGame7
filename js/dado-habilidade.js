/** Rolagem estilo BG3 — d20 + modificador vs CD. */
export function rolarD20() {
  return Math.floor(Math.random() * 20) + 1;
}

/**
 * @param {number} [modificador]
 * @param {number} [cd]
 * @returns {{ rolagem: number, total: number, cd: number, sucesso: boolean, critico: boolean, falhaCritica: boolean }}
 */
export function testeD20(modificador = 0, cd = 10) {
  const rolagem = rolarD20();
  const total = rolagem + modificador;
  return Object.freeze({
    rolagem,
    total,
    cd,
    sucesso: total >= cd,
    critico: rolagem === 20,
    falhaCritica: rolagem === 1,
  });
}
