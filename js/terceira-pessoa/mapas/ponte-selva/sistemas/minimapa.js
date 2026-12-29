import { CHECKPOINTS, GUARDA, PONTE, SECOES, secaoEm } from "../layout/layout-ponte.js";

/** Planta do minimapa: as duas margens, a ponte, o pedágio e os checkpoints. */
export function criarPlantaPonte({ checkpointAtual, liberada }) {
  const marcos = CHECKPOINTS.map((c) => ({ id: c.id, tipo: "estacao", x: c.posicao[0], z: c.posicao[2], ativo: false }));
  const faixa = [-PONTE.largura / 2, PONTE.largura / 2];
  return {
    captura: { modo: "aberto", altura: 25 },
    salas: SECOES.map((s) => ({ id: s.id, nome: s.nome, x: s.x, z: s.z })),
    portas: [
      { id: "cabeceira", a: "perto", b: "ponte", eixo: "z", plano: PONTE.z0, faixa },
      { id: "pedagio", a: "ponte", b: "longe", eixo: "z", plano: GUARDA.barreira, faixa },
      { id: "saida", a: "ponte", b: "longe", eixo: "z", plano: PONTE.z1, faixa },
    ],
    salaEm: (x, z) => secaoEm(x, z).id,
    estadoPorta: (id) => (id === "pedagio" && !liberada() ? "trancada" : "livre"),
    marcos() {
      const ativo = checkpointAtual().id;
      for (const m of marcos) m.ativo = m.id === ativo;
      return marcos;
    },
  };
}
