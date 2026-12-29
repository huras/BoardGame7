/**
 * Perigos e estações de salvamento da caverna, sem Three.js (testável no Node).
 *
 * - Lava: encostar na superfície de uma sala-lago (pés abaixo de `lava + MARGEM_LAVA`).
 * - Gêiser: ciclo repouso → aviso (borbulha) → erupção (jato até `altura` acima da lava).
 * - Queda: pés abaixo do fundo do mundo (rede de segurança).
 * - Estação: chegar perto ativa e vira o ponto de renascer.
 */

export const CONFIG_PERIGOS = Object.freeze({
  /** Dano da lava e do jato (o escudo absorve primeiro; vida + escudo = 150). */
  danoLava: 60,
  margemLava: 0.1,
  aviso: 1.2,
  erupcao: 1.6,
  /** Subida e descida do jato dentro da erupção (s). */
  subidaJato: 0.25,
  descidaJato: 0.35,
  /** Folga horizontal do jato além do raio (m): a cápsula tem 0,28 de raio. */
  folgaJato: 0.25,
  fundoMundo: -20,
  raioEstacao: 2.2,
  alturaEstacao: 2.5,
});

/**
 * Fase do gêiser no instante `tempo`.
 * @param {{ periodo: number, fase: number, altura: number }} g
 * @returns {{ fase: "repouso" | "aviso" | "erupcao", progresso: number, altura: number }}
 *   progresso: 0..1 dentro da fase; altura: topo atual do jato acima da lava
 */
export function estadoGeiser(g, tempo, config = CONFIG_PERIGOS, saida = { fase: "repouso", progresso: 0, altura: 0 }) {
  const t = (((tempo + g.fase) % g.periodo) + g.periodo) % g.periodo;
  const inicioAviso = g.periodo - config.erupcao - config.aviso;
  const inicioErupcao = g.periodo - config.erupcao;
  if (t < inicioAviso) {
    saida.fase = "repouso";
    saida.progresso = t / inicioAviso;
    saida.altura = 0;
  } else if (t < inicioErupcao) {
    saida.fase = "aviso";
    saida.progresso = (t - inicioAviso) / config.aviso;
    saida.altura = 0;
  } else {
    const dentro = t - inicioErupcao;
    saida.fase = "erupcao";
    saida.progresso = dentro / config.erupcao;
    const subida = Math.min(1, dentro / config.subidaJato);
    const descida = Math.min(1, (config.erupcao - dentro) / config.descidaJato);
    saida.altura = g.altura * Math.min(1 - (1 - subida) * (1 - subida), descida);
  }
  return saida;
}

/**
 * @param {{
 *   salas: { id: string, x: number[], z: number[], lava?: number }[],
 *   geiseres: { id: string, sala: string, x: number, z: number, raio: number, altura: number, periodo: number, fase: number }[],
 *   checkpoints: { id: string, sala: string, estacao: number[], renascer: number[], rumo: number }[],
 *   config?: typeof CONFIG_PERIGOS,
 * }} p
 */
export function criarPerigos({ salas, geiseres, checkpoints, config = CONFIG_PERIGOS }) {
  const lagos = salas.filter((s) => s.lava !== undefined);
  const lavaDe = new Map(lagos.map((s) => [s.id, s.lava]));
  /** @type {Map<string, { fase: string, progresso: number, altura: number }>} */
  const estados = new Map(geiseres.map((g) => [g.id, { fase: "repouso", progresso: 0, altura: 0 }]));
  const resultado = { dano: 0, motivo: "" };
  let tempo = 0;
  let ativo = checkpoints[0] ?? null;
  const ativados = new Set(ativo ? [ativo.id] : []);

  return {
    estados,
    get tempo() {
      return tempo;
    },
    /** Estação de salvamento atual (a primeira já nasce ativa). */
    get checkpoint() {
      return ativo;
    },
    /** Já tocadas (a estação acende para sempre). */
    ativados,
    /** @param {number} dt */
    atualizar(dt) {
      tempo += dt;
      for (const g of geiseres) estadoGeiser(g, tempo, config, estados.get(g.id));
      return estados;
    },
    /**
     * O que machuca quem está com os pés em `pes`. Reaproveita o objeto de saída.
     * @param {{ x: number, y: number, z: number }} pes
     * @returns {{ dano: number, motivo: "lava" | "geiser" | "queda" } | null}
     */
    perigo(pes) {
      if (pes.y < config.fundoMundo) {
        resultado.dano = config.danoLava;
        resultado.motivo = "queda";
        return resultado;
      }
      for (const s of lagos) {
        if (pes.x < s.x[0] || pes.x >= s.x[1] || pes.z < s.z[0] || pes.z >= s.z[1]) continue;
        if (pes.y < s.lava + config.margemLava) {
          resultado.dano = config.danoLava;
          resultado.motivo = "lava";
          return resultado;
        }
      }
      for (const g of geiseres) {
        const e = estados.get(g.id);
        if (e.fase !== "erupcao" || e.altura <= 0.05) continue;
        if (Math.hypot(pes.x - g.x, pes.z - g.z) > g.raio + config.folgaJato) continue;
        const base = lavaDe.get(g.sala) ?? 0;
        if (pes.y < base - 1 || pes.y > base + e.altura) continue;
        resultado.dano = config.danoLava;
        resultado.motivo = "geiser";
        return resultado;
      }
      return null;
    },
    /**
     * Ativa a estação perto de `pes` (se houver e não for a atual).
     * @returns {typeof checkpoints[number] | null} a estação recém-ativada
     */
    tocarEstacao(pes) {
      for (const c of checkpoints) {
        if (c === ativo) continue;
        const dy = pes.y - c.estacao[1];
        if (dy < -0.5 || dy > config.alturaEstacao) continue;
        if (Math.hypot(pes.x - c.estacao[0], pes.z - c.estacao[2]) > config.raioEstacao) continue;
        ativo = c;
        ativados.add(c.id);
        return c;
      }
      return null;
    },
    reiniciar() {
      tempo = 0;
      ativo = checkpoints[0] ?? null;
      ativados.clear();
      if (ativo) ativados.add(ativo.id);
    },
  };
}
