import { CHECKPOINTS, SECOES, secaoEm } from "../layout/layout-fuga.js";

/** Planta do minimapa: uma sala por seção e os checkpoints. */
export function criarPlantaFuga({ checkpointAtual }) {
  const marcos = CHECKPOINTS.map((c) => ({ id: c.id, tipo: "estacao", x: c.posicao[0], z: c.posicao[2], ativo: false }));
  const portas = SECOES.slice(1).map((s, i) => ({
    id: `${SECOES[i].id}>${s.id}`,
    a: SECOES[i].id,
    b: s.id,
    eixo: "z",
    plano: s.z[1],
    faixa: [-4, 4],
  }));
  return {
    captura: { modo: "aberto", altura: 40 },
    salas: SECOES.map((s) => ({ id: s.id, nome: s.nome, x: s.x, z: s.z })),
    portas,
    salaEm: (x, z) => secaoEm(x, z).id,
    marcos() {
      const ativo = checkpointAtual().id;
      for (const m of marcos) m.ativo = m.id === ativo;
      return marcos;
    },
  };
}
