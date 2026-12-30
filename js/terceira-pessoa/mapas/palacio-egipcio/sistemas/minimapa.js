import { plantaNoMundo } from "../../universidade/comum/contrato-predio.js";
import { PORTAS, SALAS, salaEm } from "../layout/layout-palacio.js";

export function criarPlantaPalacio({ posicionamento, ocultar, preparar, estadoPorta }) {
  return plantaNoMundo(posicionamento, {
    salas: SALAS.map((s) => ({ id: s.id, nome: s.nome, x: s.x, z: s.z })),
    portas: PORTAS.filter((p) => p.b).map((p) => ({ id: p.id, a: p.a, b: p.b, eixo: p.eixo, plano: p.plano, faixa: p.faixa, largura: p.largura })),
    salaEm: (x, z) => salaEm(x, z)?.id ?? null,
    estadoPorta,
    captura: { modo: "corte", altura: 32, fundo: 22, ocultar, preparar },
  });
}
