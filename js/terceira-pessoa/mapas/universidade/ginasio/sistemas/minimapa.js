import { plantaNoMundo } from "../../comum/contrato-predio.js";
import { AREAS, GALERIA, PISO, SALAO, areaEm } from "../layout/layout-ginasio.js";

/** Planta do ginásio para o minimapa, com a cobertura escondida na foto. */
export function criarPlantaGinasio({ posicionamento, ocultar, preparar }) {
  const portas = [
    { id: "quadra-oeste", a: "quadra", b: "oeste", eixo: "x", plano: -PISO.x, faixa: [15.8, 17.8] },
    { id: "quadra-oeste-n", a: "quadra", b: "oeste", eixo: "x", plano: -PISO.x, faixa: [-17.8, -15.8] },
    { id: "quadra-leste", a: "quadra", b: "leste", eixo: "x", plano: PISO.x, faixa: [15, 16.6] },
    { id: "quadra-leste-n", a: "quadra", b: "leste", eixo: "x", plano: PISO.x, faixa: [-16.6, -15] },
  ];
  for (const [id, s] of [["norte", -1], ["sul", 1]]) {
    portas.push({ id: `oeste-${id}`, a: "oeste", b: id, eixo: "z", plano: s * PISO.z, faixa: [-SALAO.x, -17.8] });
    portas.push({ id: `leste-${id}`, a: "leste", b: id, eixo: "z", plano: s * PISO.z, faixa: [18.7, SALAO.x] });
  }
  return plantaNoMundo(posicionamento, {
    salas: AREAS,
    portas,
    salaEm: (x, z) => areaEm(x, z)?.id ?? null,
    estadoPorta: () => "livre",
    captura: { modo: "corte", altura: GALERIA + 6, fundo: 20, ocultar, preparar },
  });
}
