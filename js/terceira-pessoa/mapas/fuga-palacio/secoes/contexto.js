import { criarSorteio } from "../../../../manequim-lowpoly/geometria.js";
import { criarLote } from "../kit/lote.js";
import { ROTA, formaDe } from "../layout/layout-fuga.js";

/**
 * Contexto de montagem de uma seção: lotes, colisões e as listas que os sistemas consomem
 * depois (estandartes, chamas, feixes de luz).
 */
export function criarContexto({ id, m, col, grupo, semente, chao = 0 }) {
  const c = {
    id,
    m,
    col,
    grupo,
    lote: criarLote(`${id}:estrutura`, { chao }),
    detalhe: criarLote(`${id}:detalhe`, { chao }),
    sorteio: criarSorteio(semente),
    panos: [],
    chamas: [],
    feixes: [],
  };
  /** Kit que desenha no lote de detalhes (sem sombra projetada). */
  c.fino = { ...c, lote: c.detalhe };
  return c;
}

/** Faixas em X por onde a rota entra (sul) e sai (norte) de um apoio. */
export function passagens(id) {
  const f = formaDe(id);
  const faixa = (outro) => {
    const o = formaDe(outro);
    return [Math.max(f.x[0], o.x[0]) - 0.3, Math.min(f.x[1], o.x[1]) + 0.3];
  };
  const entra = ROTA.find((p) => p.para === id);
  const sai = ROTA.find((p) => p.de === id);
  return {
    sul: entra ? { faixa: faixa(entra.de), mecanica: entra.mecanica } : null,
    norte: sai ? { faixa: faixa(sai.para), mecanica: sai.mecanica } : null,
  };
}

export function finalizarContexto(c, disposaveis) {
  disposaveis.push(...c.lote.finalizar(c.grupo, { sombra: true }));
  disposaveis.push(...c.detalhe.finalizar(c.grupo, { sombra: false }));
}
