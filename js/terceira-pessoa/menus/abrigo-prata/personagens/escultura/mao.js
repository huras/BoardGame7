import { criarEscultura } from "../../../comum/escultura/sdf.js";

/**
 * Mão enluvada relaxada. Punho na origem, dedos para -Y, polegar para +Z.
 * `l` = 1 para a mão esquerda, com a palma voltada para -X.
 */
export function criarMao(l) {
  const e = criarEscultura();
  const P = (x, y, z) => [x * l, y, z];
  e.elipsoide(P(0, 0.01, 0), [0.026, 0.03, 0.032], { k: 0.01 });
  e.elipsoide(P(0, -0.05, 0), [0.016, 0.048, 0.041], { k: 0.015, canto: 0.013 });
  e.elipsoide(P(-0.008, -0.04, 0.026), [0.016, 0.03, 0.018], { k: 0.012 });

  const dedos = [[0.029, 0.072], [0.01, 0.08], [-0.01, 0.075], [-0.028, 0.06]];
  dedos.forEach(([z, comp], i) => {
    let p = [0, -0.088 + (i === 3 ? 0.008 : 0), z];
    let ang = 0.15 + i * 0.06;
    const partes = [0.45, 0.32, 0.23];
    let r = i === 3 ? 0.0085 : 0.0098;
    for (const f of partes) {
      const d = comp * f;
      const q = [p[0] - Math.sin(ang) * d, p[1] - Math.cos(ang) * d, p[2] + z * 0.04];
      e.cone(P(...p), P(...q), r, r * 0.92, { k: 0.003 });
      p = q;
      r *= 0.92;
      ang += 0.35;
    }
  });
  e.cone(P(-0.006, -0.03, 0.03), P(-0.016, -0.065, 0.05), 0.014, 0.011, { k: 0.008 });
  e.cone(P(-0.016, -0.065, 0.05), P(-0.026, -0.095, 0.052), 0.011, 0.0095, { k: 0.004 });
  return e.pecas;
}
