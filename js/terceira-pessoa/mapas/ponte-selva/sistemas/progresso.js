import { ALTURA_QUEDA, CHECKPOINTS, CHEGADA, GUARDA, MOEDAS, ROTA, SECOES, secaoEm } from "../layout/layout-ponte.js";

/** Andamento da travessia (sem Three.js): seções, checkpoints, queda no abismo e chegada. */
export function criarProgressoPonte({ aoRetornar } = {}) {
  const ouvintes = new Map();
  let indice = 0;
  let secao = null;
  let concluida = false;
  const destino = { posicao: { x: 0, y: 0, z: 0 }, rumo: 0 };
  const apontar = (c) => {
    [destino.posicao.x, destino.posicao.y, destino.posicao.z] = c.posicao;
    destino.rumo = c.rumo;
  };
  apontar(CHECKPOINTS[0]);

  const emitir = (evento, dados) => {
    for (const fn of ouvintes.get(evento) ?? []) fn(dados);
  };
  /** Assina "secao", "checkpoint" ou "chegada"; devolve a função que cancela. */
  function ouvir(evento, fn) {
    if (!ouvintes.has(evento)) ouvintes.set(evento, new Set());
    ouvintes.get(evento).add(fn);
    return () => ouvintes.get(evento).delete(fn);
  }

  const perto = (p, [x, y, z], raio) => Math.hypot(p.x - x, p.z - z) <= raio && Math.abs(p.y - y) < 2;
  const queda = { dano: 10, motivo: "queda" };

  return {
    pontos: {
      rota: ROTA,
      secoes: SECOES,
      secaoEm,
      get secaoAtual() {
        return secao;
      },
      guarda: GUARDA,
      moedas: MOEDAS,
      checkpoints: CHECKPOINTS,
      chegada: CHEGADA,
      get concluida() {
        return concluida;
      },
      ouvir,
    },
    get checkpointAtual() {
      return CHECKPOINTS[indice];
    },
    atualizar(p) {
      const s = secaoEm(p.x, p.z);
      if (s !== secao) {
        const anterior = secao;
        secao = s;
        emitir("secao", { secao: s, anterior });
      }
      for (let i = CHECKPOINTS.length - 1; i > indice; i -= 1) {
        const c = CHECKPOINTS[i];
        if (!perto(p, c.posicao, c.raio)) continue;
        indice = i;
        apontar(c);
        emitir("checkpoint", c);
        break;
      }
      if (!concluida && perto(p, CHEGADA.posicao, CHEGADA.raio)) {
        concluida = true;
        emitir("chegada", { posicao: CHEGADA.posicao });
      }
    },
    perigo(p) {
      return p.y < ALTURA_QUEDA ? queda : null;
    },
    checkpoint: {
      marcarQueda: (motivo) => ({ texto: motivo === "batalha" ? "A ponte cobrou o seu preço…" : "Voltando ao último ponto…" }),
      retornar() {
        aoRetornar?.();
        return destino;
      },
    },
  };
}
