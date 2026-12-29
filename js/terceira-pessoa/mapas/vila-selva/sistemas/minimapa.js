import { AREA, AREAS, CABANAS, areaEm } from "../layout/layout-vila.js";

/** Planta do minimapa: as três áreas e um marco por cabana, aceso depois da visita. */
export function criarPlantaVila({ ocultar = () => [], preparar = null } = {}) {
  const marcos = CABANAS.map((c) => ({ id: c.id, tipo: "estacao", x: c.x, z: c.z, ativo: false }));
  return {
    captura: { modo: "aberto", altura: 28, ocultar, ...(preparar ? { preparar } : {}) },
    salas: AREAS.map((a) => ({ id: a.id, nome: a.nome, x: a.x, z: a.z })),
    portas: AREAS.slice(1).map((a, i) => ({ id: `${AREAS[i].id}-${a.id}`, a: AREAS[i].id, b: a.id, eixo: "z", plano: a.z[1], faixa: AREA.x })),
    salaEm: (x, z) => areaEm(x, z)?.id ?? (z > 12 ? "entrada" : z < -41 ? "riacho" : "centro"),
    estadoPorta: () => "livre",
    visitar(id) {
      const m = marcos.find((k) => k.id === id);
      if (m) m.ativo = true;
    },
    marcos: () => marcos,
  };
}
