import { criarRuido } from "../../comum/ruido.js";
import { ABRIGO, TELHADO, alturaTelhado, noAbrigo as P } from "../layout/layout-abrigo.js";
import { fiapo, grade } from "./pecas.js";

const ruido = criarRuido(88);
const { s0, s1, t0, t1, cume } = TELHADO;

/** Direção horizontal do referencial do abrigo para o mundo. */
function dir(ds, dy, dt) {
  const c = Math.cos(ABRIGO.giro), s = Math.sin(ABRIGO.giro);
  return [ds * c + dt * s, dy, ds * s - dt * c];
}

/** Cobertura de palha em camadas, com beiral desfiado e fios soltos. */
export function construirTelhado(L) {
  const { s, palha, detalhe } = L;
  const nu = Math.round(40 * detalhe);
  const onda = (a, t) => ruido(a * 1.3, t * 1.3) * 0.03;

  // Forro contínuo.
  grade(palha, nu, 24, (u, v) => {
    const a = s0 + (s1 - s0) * u, t = t0 + (t1 - t0) * v;
    return { p: P(a, alturaTelhado(t) + 0.02 + onda(a, t), t), n: [0, -1, 0], uv: [a, t], k: 0.55 + ruido(a * 0.8, t) * 0.2 };
  });

  // Camadas sobrepostas na face de cima.
  const camadas = 7;
  for (let i = 0; i < camadas; i += 1) {
    const ta = t0 - 0.05 + ((cume - t0) * i) / camadas, tb = ta + ((cume - t0) / camadas) * 1.5;
    grade(palha, nu, 3, (u, v) => {
      const a = s0 - 0.05 + (s1 - s0 + 0.1) * u;
      const t = Math.min(cume + 0.1, ta + (tb - ta) * v + ruido(a * 3, i) * 0.06 * (1 - v));
      const esp = 0.2 - v * 0.08 + onda(a, t);
      return { p: P(a, alturaTelhado(t) + esp, t), n: dir(0, 0.93, -0.36), uv: [a + i * 0.37, t], k: 0.7 + v * 0.3 };
    });
  }
  grade(palha, nu, 6, (u, v) => {
    const a = s0 + (s1 - s0) * u, t = cume + (t1 - cume) * v;
    return { p: P(a, alturaTelhado(t) + 0.16, t), n: dir(0, 0.95, 0.3), uv: [a, t], k: 0.8 };
  });
  // Espessura nas bordas.
  grade(palha, nu, 2, (u, v) => {
    const a = s0 + (s1 - s0) * u;
    return { p: P(a, alturaTelhado(t0) + v * 0.2 + onda(a, t0), t0 + 0.04), n: dir(0, 0, -1), uv: [a, v * 0.2], k: 0.6 };
  });
  for (const a of [s0, s1]) {
    grade(palha, 20, 2, (u, v) => {
      const t = t0 + (t1 - t0) * u;
      return { p: P(a, alturaTelhado(t) + v * 0.18, t), n: dir(a === s0 ? -1 : 1, 0, 0), uv: [t, v * 0.2], k: 0.6 };
    });
  }

  // Franja do beiral frontal.
  const nFrente = Math.round(2600 * detalhe);
  for (let i = 0; i < nFrente; i += 1) {
    const a = s0 + s() * (s1 - s0);
    const camada = s();
    const t = t0 + 0.12 - camada * 0.14;
    const tufo = 0.5 + ruido(a * 2.2, 4) * 0.8;
    fiapo(L, P(a, alturaTelhado(t) + 0.02 + camada * 0.17, t), dir((s() - 0.5) * 0.5, -0.55 - s() * 0.3, -0.5 - s() * 0.4), 0.1 + s() * 0.14 + tufo * 0.08, { largura: 0.008, balanco: 0.25, tom: 0.55 + camada * 0.35 });
  }
  // Franja lateral esquerda.
  const nLado = Math.round(900 * detalhe);
  for (let i = 0; i < nLado; i += 1) {
    const t = t0 + s() * (t1 - t0);
    fiapo(L, P(s0 + 0.05, alturaTelhado(t) + s() * 0.16, t), dir(-0.6, -0.6, (s() - 0.5) * 0.6), 0.15 + s() * 0.2, { largura: 0.007, balanco: 0.25 });
  }
  // Fios soltos sob o forro.
  const nSoltos = Math.round(500 * detalhe);
  for (let i = 0; i < nSoltos; i += 1) {
    const a = s0 + s() * (s1 - s0), t = t0 + s() * 2.2;
    fiapo(L, P(a, alturaTelhado(t) + 0.03, t), dir((s() - 0.5) * 0.6, -0.3, -0.8), 0.15 + s() * 0.25, { largura: 0.005, balanco: 0.2, queda: 0.4, tom: 0.7 });
  }
  // Fios compridos pendurados na frente.
  for (let i = 0; i < 26; i += 1) {
    const a = s() < 0.3 ? -0.6 + s() * 0.6 : 1.4 + s() * 2.2, t = t0 + s() * 0.5;
    fiapo(L, P(a, alturaTelhado(t) + 0.03, t), dir((s() - 0.5) * 0.15, -1, -0.05), 0.25 + s() * 0.4, { largura: 0.004, balanco: 1, queda: 0, tom: 1.1 });
  }
}
