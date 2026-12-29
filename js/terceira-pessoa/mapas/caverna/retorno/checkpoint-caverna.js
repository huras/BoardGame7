import { salaVizinha } from "./pontos-retorno.js";

/**
 * Checkpoint contextual da caverna (sem Three.js). O destino é decidido no instante da queda e só
 * aplicado no renascer (atrás da cortina):
 * - perigo (lava, queda, jato): volta à mesma sala, logo depois da porta por onde ela entrou;
 * - batalha: volta ao corredor antes da arena em combate, e a arena inteira recomeça (todas as
 *   inimigas no posto, lock-in zerado), como carregar um checkpoint;
 * - sem porta conhecida (o começo na galeria, por exemplo): a estação de salvamento ativa.
 *
 * @param {{
 *   rastreador: ReturnType<typeof import("./rastreador-salas.js").criarRastreadorSalas>,
 *   pontos: ReturnType<typeof import("./pontos-retorno.js").criarPontosRetorno>,
 *   ligacoes: { id: string, a: string, b: string }[],
 *   salaPorId: (id: string) => { nome: string },
 *   entradaSegura: (ligacao: any, salaId: string) => { posicao: number[], rumo: number, sala: string },
 *   defesa?: { arenaEmCombate(salaAtual: string | null): string | null, reiniciarArena(id: string): void } | null,
 *   estacao: () => { posicao: { x: number, y: number, z: number }, rumo: number | null, sala: string | null },
 * }} p
 *   entradaSegura: ponto da entrada com chão já validado (ou a soleira do lado de fora)
 */
export function criarCheckpointCaverna({ rastreador, pontos, ligacoes, salaPorId, entradaSegura, defesa = null, estacao }) {
  /** @type {{ tipo: "batalha" | "sala" | "estacao", arena?: string, sala: string | null, posicao: number[] | null, rumo: number | null } | null} */
  let destino = null;
  const saida = { posicao: { x: 0, y: 0, z: 0 }, rumo: /** @type {number | null} */ (null) };

  /** Porta da arena: a da última entrada, senão a primeira da rota (a que vem antes dela). */
  function portaDaArena(arenaId) {
    return rastreador.entradaDe(arenaId) ?? ligacoes.find((l) => l.b === arenaId) ?? ligacoes.find((l) => l.a === arenaId);
  }

  function destinoBatalha() {
    const arena = defesa?.arenaEmCombate(rastreador.salaAtual) ?? null;
    if (!arena) return null;
    const porta = portaDaArena(arena);
    if (!porta) return null;
    const p = pontos.corredor(porta, arena);
    return { tipo: "batalha", arena, sala: salaVizinha(porta, arena), posicao: p.posicao, rumo: p.rumo };
  }

  function destinoSala() {
    const sala = rastreador.salaAtual;
    const porta = sala ? rastreador.entradaDe(sala) : null;
    if (!porta) return null;
    const p = entradaSegura(porta, sala);
    return { tipo: "sala", sala: p.sala, posicao: p.posicao, rumo: p.rumo, nomeSala: salaPorId(sala).nome };
  }

  function texto(d) {
    if (d.tipo === "batalha") return `Voltando ao corredor · ${salaPorId(d.arena).nome}…`;
    if (d.tipo === "sala") return `Voltando à entrada · ${d.nomeSala}…`;
    return "Voltando à estação de salvamento…";
  }

  return {
    /** Sala da jogadora neste quadro (null fora de qualquer sala). */
    observar(salaId) {
      rastreador.observar(salaId);
    },
    /** Destino já decidido e ainda não aplicado (depuração e testes). */
    get pendente() {
      return destino;
    },
    /**
     * Congela para onde ela volta, com a sala e a arena deste instante.
     * @param {"perigo" | "batalha"} motivo
     * @returns {{ texto: string }}
     */
    marcarQueda(motivo) {
      destino = (motivo === "batalha" ? destinoBatalha() : null) ?? destinoSala() ?? { tipo: "estacao", sala: null, posicao: null, rumo: null };
      return { texto: texto(destino) };
    },
    /** Aplica o destino marcado (restaura a arena, se foi batalha) e devolve onde reaparecer. */
    retornar() {
      if (!destino) this.marcarQueda("perigo");
      const d = destino;
      destino = null;
      if (d.tipo === "batalha") defesa.reiniciarArena(d.arena);
      if (d.posicao) {
        saida.posicao.x = d.posicao[0];
        saida.posicao.y = d.posicao[1];
        saida.posicao.z = d.posicao[2];
        saida.rumo = d.rumo;
        rastreador.posicionar(d.sala);
      } else {
        const e = estacao();
        saida.posicao.x = e.posicao.x;
        saida.posicao.y = e.posicao.y;
        saida.posicao.z = e.posicao.z;
        saida.rumo = e.rumo;
        if (e.sala) rastreador.posicionar(e.sala);
      }
      return saida;
    },
    reiniciar(salaInicial) {
      destino = null;
      rastreador.reiniciar(salaInicial);
    },
  };
}
