import { criarConstrutor } from "../../../menus/comum/construtor.js";
import { criarSorteio } from "../../../menus/comum/ruido.js";

/**
 * Tufo de capim da vila, com lâminas curvas. Usa a faixa central da folha larga: cada lâmina
 * cobre o miolo da textura.
 */
export function geometriaTufo({ semente, laminas = 14, raio = 0.25 }) {
  const s = criarSorteio(semente);
  const c = criarConstrutor({ extra: 2 });
  for (let i = 0; i < laminas; i += 1) {
    const a = s() * Math.PI * 2;
    const o = Math.sqrt(s()) * raio;
    const x = Math.cos(a) * o;
    const z = Math.sin(a) * o;
    const h = 0.12 + s() * 0.18;
    const d = s() * Math.PI * 2;
    const dx = Math.cos(d);
    const dz = Math.sin(d);
    const w = 0.012;
    const fase = s();
    const tom = 0.85 + s() * 0.35;
    const n = [dx * 0.25, 1, dz * 0.25];
    const linha = (t, larg, k) => {
      const incl = h * 0.55 * t * t;
      const p = [x + dx * incl, -0.03 + h * t, z + dz * incl];
      const cor = [k * tom, k * tom, k * tom * 0.9];
      return [-1, 1].map((l) => c.vertice([p[0] - dz * l * larg, p[1], p[2] + dx * l * larg], n, [0.5 + l * 0.04, 0.4 + t * 0.3], cor, [t * 0.35, fase]));
    };
    const b = linha(0, w, 0.55);
    const m = linha(0.55, w * 0.8, 0.9);
    const topo = c.vertice([x + dx * h * 0.55, h - 0.03, z + dz * h * 0.55], n, [0.5, 0.75], [1.2 * tom, 1.15 * tom, 1.0 * tom], [0.35, fase]);
    c.quad(b[0], b[1], m[1], m[0]);
    c.tri(m[0], m[1], topo);
  }
  return c.geometria("aVento");
}
