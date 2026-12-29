import { criarCampoInimigos } from "../../inimigos/campo-inimigos.js";
import { assarNavegacao } from "../../inimigos/navegacao/assar-navegacao.js";
import { DEFENSORAS, LIGACOES, salaPorId } from "./layout-caverna.js";

/** Arenas com Androides Pratas (a navegação só existe nelas: ninguém sai atrás da jogadora). */
const ARENAS = ["arena1", "forja", "cupulaBotas"];
/** Segundos sem combate (ou com a arena vazia de inimigas) antes de destrancar. */
const CALMA_PARA_ABRIR = 2;

/**
 * Pratas das arenas, navegação assada só no piso delas, sem reforços (quem cai fica no chão)
 * e o lock-in: com a jogadora dentro e alguma da arena em combate, as escotilhas da arena trancam;
 * destrancam depois de `CALMA_PARA_ABRIR` s sem isso (todas abatidas ou o combate esfriou).
 * @param {{
 *   fisica: any,
 *   efeitos: any,
 *   jogador: any,
 *   animacao: any,
 *   escotilhas: ReturnType<typeof import("./escotilha.js").criarEscotilhas>,
 *   dificuldade?: string,
 * }} p
 */
export function criarDefensorasCaverna({ fisica, efeitos, jogador, animacao, escotilhas, dificuldade }) {
  const salasArena = ARENAS.map(salaPorId);
  const pisoEm = (x, z) => {
    for (const s of salasArena) if (x >= s.x[0] && x < s.x[1] && z >= s.z[0] && z < s.z[1]) return s.piso;
    return null;
  };
  const limites = {
    x: [Math.min(...salasArena.map((s) => s.x[0])), Math.max(...salasArena.map((s) => s.x[1]))],
    z: [Math.min(...salasArena.map((s) => s.z[0])), Math.max(...salasArena.map((s) => s.z[1]))],
  };
  const navegacao = assarNavegacao(fisica, { limites, pisoEm });
  const { grade } = navegacao;

  const c = { x: 0, z: 0 };
  const encaixar = (p) => {
    const i = grade.celulaLivreMaisProxima(p.x, p.z, 4);
    if (i < 0) return { ...p, y: pisoEm(p.x, p.z) ?? 0 };
    grade.centro(i, c);
    return { ...p, x: c.x, y: grade.pisoDe(i), z: c.z };
  };
  const defensoras = DEFENSORAS.map((d) => ({
    ...(d.armadilha ? { armadilha: true } : null),
    posto: encaixar(d.posto),
    rota: d.rota ? d.rota.map(encaixar) : null,
  }));
  const campo = criarCampoInimigos({
    fisica,
    efeitos,
    jogador,
    animacao,
    navegacao,
    definicoes: { defensoras, renascer: [] },
    impactarCenario() {},
    dificuldade,
  });

  // As inimigas nascem na ordem das definições: o índice diz a arena de cada uma.
  const arenas = salasArena.map((sala) => ({
    sala,
    inimigas: campo.inimigas.filter((_, i) => DEFENSORAS[i].arena === sala.id),
    escotilhas: LIGACOES.filter((l) => l.a === sala.id || l.b === sala.id).map((l) => l.id),
    trancada: false,
    calma: 0,
  }));

  const dentro = (sala, p) =>
    p.x >= sala.x[0] && p.x < sala.x[1] && p.z >= sala.z[0] && p.z < sala.z[1] && p.y > sala.piso - 1 && p.y < sala.teto;

  /**
   * @param {number} dt
   * @param {{ x: number, y: number, z: number }} pes
   * @param {import("three").Vector3} ouvinte
   */
  function atualizarArenas(dt, pes, ouvinte) {
    for (const a of arenas) {
      const combate = dentro(a.sala, pes) && jogador.vivo && a.inimigas.some((i) => i.vivo && i.emCombate);
      if (combate) {
        a.calma = 0;
        if (!a.trancada) {
          a.trancada = true;
          for (const id of a.escotilhas) escotilhas.trancar(id);
        }
        continue;
      }
      if (!a.trancada) continue;
      const limpa = a.inimigas.every((i) => !i.vivo);
      a.calma += dt;
      if (limpa || a.calma >= CALMA_PARA_ABRIR) {
        a.trancada = false;
        for (const id of a.escotilhas) escotilhas.liberar(id, ouvinte);
      }
    }
  }

  // Quem abre escotilha além da jogadora: inimigas de pé e acordadas (lista reaproveitada).
  const corpos = [];
  function corposQueAbrem() {
    corpos.length = 0;
    for (const inimiga of campo.inimigas) if (inimiga.vivo && !inimiga.adormecida) corpos.push(inimiga.capsula.posicao);
    return corpos;
  }

  const emCombate = (a) => a.trancada || a.inimigas.some((i) => i.vivo && i.emCombate);

  /**
   * Arena da batalha em curso: trancada ou com alguma inimiga em combate, preferindo a sala onde a
   * jogadora está; sem nenhuma assim, a arena em que ela caiu. null fora de batalha.
   * @param {string | null} salaAtual
   */
  function arenaEmCombate(salaAtual) {
    let achada = null;
    for (const a of arenas) {
      if (!emCombate(a)) continue;
      if (a.sala.id === salaAtual) return a.sala.id;
      achada ??= a.sala.id;
    }
    return achada ?? (arenas.some((a) => a.sala.id === salaAtual) ? salaAtual : null);
  }

  /**
   * Checkpoint da arena: todas as inimigas dela de volta ao posto (abatidas também; a armadilha
   * deita de novo), lock-in zerado e escotilhas destrancadas.
   * @param {string} id
   * @param {import("three").Vector3} [ouvinte]
   */
  function reiniciarArena(id, ouvinte) {
    const a = arenas.find((x) => x.sala.id === id);
    if (!a) return;
    campo.reiniciar(a.inimigas);
    a.calma = 0;
    if (a.trancada) {
      a.trancada = false;
      for (const e of a.escotilhas) escotilhas.liberar(e, ouvinte);
    }
  }

  return {
    campo,
    atualizarArenas,
    corposQueAbrem,
    arenaEmCombate,
    reiniciarArena,
    /** Alguma arena trancada agora (música/HUD). */
    get emLockIn() {
      return arenas.some((a) => a.trancada);
    },
  };
}
