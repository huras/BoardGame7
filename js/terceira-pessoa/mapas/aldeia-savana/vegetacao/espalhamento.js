/** Onde cresce cada planta da aldeia, sem Three.js. */
import { criarSorteio, misturar } from "../../../menus/comum/ruido.js";
import {
  AREA, CABANAS, PEDRAS, PONTO_INICIAL, alturaTerreno, distanciaDasCabanas, distanciaDasCercas,
  distanciaDasTrilhas, foraDaArea, noCanteiro,
} from "../layout/layout-aldeia.js";

export const FOLGAS = {
  arvore: { cabana: 6, trilha: 3.2, cerca: 1.4 },
  arbusto: { cabana: 2.4, trilha: 2, cerca: 0.8 },
  capim: { cabana: 0.6, trilha: 1.1, cerca: 0.4 },
};

export function podePlantar(x, z, tipo) {
  const f = FOLGAS[tipo];
  if (foraDaArea(x, z) > 18) return false;
  if (distanciaDasCabanas(x, z) < f.cabana) return false;
  if (distanciaDasTrilhas(x, z) < f.trilha) return false;
  if (distanciaDasCercas(x, z) < f.cerca) return false;
  if (noCanteiro(x, z) && tipo !== "capim") return false;
  for (const r of PEDRAS) if (Math.hypot(x - r.x, z - r.z) < r.raio + 0.4) return false;
  if (Math.hypot(x - PONTO_INICIAL[0], z - PONTO_INICIAL[2]) < (tipo === "capim" ? 2.2 : 5)) return false;
  return true;
}

const item = (s, x, z, escala) => ({
  x, y: alturaTerreno(x, z), z, giro: s() * Math.PI * 2, escala, tom: s(),
});

export function espalharVegetacaoAldeia(semente = 1907) {
  const s = criarSorteio(semente);
  const d = { arvores: [], arbustos: [], capim: [] };
  const tentar = (lista, n, tipo, escala) => {
    for (let i = 0; i < n; i += 1) {
      const x = misturar(AREA.x[0] - 12, AREA.x[1] + 12, s());
      const z = misturar(AREA.z[0] - 12, AREA.z[1] + 12, s());
      if (!podePlantar(x, z, tipo)) continue;
      lista.push(item(s, x, z, misturar(escala[0], escala[1], s())));
    }
  };
  tentar(d.arvores, 160, "arvore", [0.75, 1.15]);
  tentar(d.arbustos, 280, "arbusto", [0.7, 1.3]);
  tentar(d.capim, 3600, "capim", [0.7, 1.3]);
  for (const c of CABANAS) {
    if (!podePlantar(c.x + c.planta.raioTelhado + 2.2, c.z, "arbusto")) continue;
  }
  return d;
}
