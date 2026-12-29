import { CHECKPOINTS, ESCOTILHA, LIGACOES, SALAS } from "./layout-caverna.js";

/**
 * Planta da caverna para o minimapa: salas e escotilhas do layout, estado vivo das escotilhas
 * (lock-in das arenas), estações de salvamento e a Estrela de Fogo.
 * @param {{
 *   salaEm: (x: number, z: number) => { id: string } | null,
 *   escotilhas: ReturnType<typeof import("./escotilha.js").criarEscotilhas>,
 *   posicaoNave: { x: number, z: number },
 *   estacaoAtiva: () => string | null,
 * }} p
 * @returns {import("../../cenario.js").PlantaMinimapa}
 */
export function criarPlantaCaverna({ salaEm, escotilhas, posicaoNave, estacaoAtiva }) {
  const portas = LIGACOES.map((l) => ({ id: l.id, a: l.a, b: l.b, eixo: l.eixo, plano: l.plano, faixa: l.faixa, largura: ESCOTILHA.largura }));
  const estacoes = CHECKPOINTS.map((c) => ({ id: c.id, tipo: "estacao", x: c.estacao[0], z: c.estacao[2], ativo: false }));
  const nave = { tipo: "nave", x: 0, z: 0, ativo: false };
  const marcos = [...estacoes, nave];

  return {
    salas: SALAS.map((s) => ({ id: s.id, nome: s.nome, x: s.x, z: s.z })),
    portas,
    salaEm: (x, z) => salaEm(x, z)?.id ?? null,
    estadoPorta(id) {
      const estado = escotilhas.porLigacao.get(id)?.maquina.estado;
      return estado === "trancada" || estado === "liberando" ? estado : "livre";
    },
    marcos() {
      const ativa = estacaoAtiva();
      for (const e of estacoes) e.ativo = e.id === ativa;
      nave.x = posicaoNave.x;
      nave.z = posicaoNave.z;
      return marcos;
    },
  };
}
