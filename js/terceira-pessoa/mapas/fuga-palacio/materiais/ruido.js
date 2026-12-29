import { criarSorteio } from "../../../../manequim-lowpoly/geometria.js";

/**
 * Ruído de valor periódico: repete sem emenda a cada `periodo` células.
 * @param {number} semente
 * @param {number} periodo
 */
export function criarRuidoPeriodico(semente, periodo) {
  const sorteio = criarSorteio(semente);
  const grade = new Float32Array(periodo * periodo);
  for (let i = 0; i < grade.length; i += 1) grade[i] = sorteio();
  return (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const x0 = ((xi % periodo) + periodo) % periodo;
    const y0 = ((yi % periodo) + periodo) % periodo;
    const x1 = (x0 + 1) % periodo;
    const y1 = (y0 + 1) % periodo;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = grade[y0 * periodo + x0];
    const b = grade[y0 * periodo + x1];
    const c = grade[y1 * periodo + x0];
    const d = grade[y1 * periodo + x1];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

/** fBm periódico em coordenadas 0..1 da textura. */
export function criarFbm(semente, base = 4, oitavas = 4) {
  const camadas = [];
  for (let i = 0; i < oitavas; i += 1) {
    const p = base << i;
    camadas.push({ p, f: criarRuidoPeriodico(semente + i * 101, p), peso: 0.5 ** i });
  }
  const soma = camadas.reduce((s, c) => s + c.peso, 0);
  return (u, v) => {
    let t = 0;
    for (const c of camadas) t += c.f(u * c.p, v * c.p) * c.peso;
    return t / soma;
  };
}
