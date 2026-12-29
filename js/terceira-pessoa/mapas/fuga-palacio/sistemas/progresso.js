import { APOIOS, CHECKPOINTS, CHEGADA, ESCADAS, PERSEGUICAO, PLATAFORMAS, ROTA, SECOES, TRILHA, formaDe, secaoEm } from "../layout/layout-fuga.js";

/**
 * Andamento da fuga (sem Three.js): progresso na rota, checkpoints, queda, entrada em seções e
 * chegada. É o que a futura perseguição dos guardas consome.
 */

/** Quanto abaixo do apoio mais próximo conta como queda. */
export const QUEDA = 5;

const FORMAS = [ROTA[0].de, ...ROTA.map((p) => p.para)].map((id) => ({ id, ...formaDe(id) }));

/** Altura do piso da rota na posição Z (o menor apoio vizinho). */
export function pisoDaRota(z) {
  let menor = Infinity;
  for (const f of FORMAS) {
    if (z > f.z[1] + 7 || z < f.z[0] - 7) continue;
    menor = Math.min(menor, f.topo);
  }
  if (menor !== Infinity) return menor;
  return z > FORMAS[0].z[1] ? FORMAS[0].topo : FORMAS[FORMAS.length - 1].topo;
}

/** Mede a trilha para consultar o progresso. */
export function criarMedidorTrilha(trilha = TRILHA) {
  const acumulado = [0];
  for (let i = 1; i < trilha.length; i += 1) {
    const a = trilha[i - 1].posicao;
    const b = trilha[i].posicao;
    acumulado.push(acumulado[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const total = acumulado[acumulado.length - 1];
  return {
    total,
    acumulado,
    /** Projeta um ponto na trilha. */
    medir(p, saida = { indice: 0, distancia: 0, fracao: 0 }) {
      let melhor = Infinity;
      for (let i = 0; i < trilha.length - 1; i += 1) {
        const a = trilha[i].posicao;
        const b = trilha[i + 1].posicao;
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const dz = b[2] - a[2];
        const l2 = dx * dx + dy * dy + dz * dz;
        const t = l2 > 0 ? Math.min(1, Math.max(0, ((p.x - a[0]) * dx + (p.y - a[1]) * dy + (p.z - a[2]) * dz) / l2)) : 0;
        const d = (a[0] + dx * t - p.x) ** 2 + (a[1] + dy * t - p.y) ** 2 + (a[2] + dz * t - p.z) ** 2;
        if (d < melhor) {
          melhor = d;
          saida.indice = i;
          saida.distancia = acumulado[i] + Math.sqrt(l2) * t;
        }
      }
      saida.fracao = total > 0 ? saida.distancia / total : 0;
      return saida;
    },
  };
}

function sobreApoio(p, f) {
  return p.x >= f.x[0] && p.x <= f.x[1] && p.z >= f.z[0] && p.z <= f.z[1] && Math.abs(p.y - f.topo) < 0.3;
}

/**
 * @param {{ aoRetornar?: () => void }} [opcoes]
 */
export function criarProgressoFuga({ aoRetornar } = {}) {
  const medidor = criarMedidorTrilha();
  const progresso = { indice: 0, distancia: 0, fracao: 0 };
  const ouvintes = new Map();
  const checkpoints = CHECKPOINTS.map((c) => ({ ...c, forma: formaDe(c.apoio) }));
  let indiceCheckpoint = 0;
  let secao = null;
  let concluida = false;
  const destino = { posicao: { x: 0, y: 0, z: 0 }, rumo: 0 };
  const apontar = (c) => {
    [destino.posicao.x, destino.posicao.y, destino.posicao.z] = c.posicao;
    destino.rumo = c.rumo;
  };
  apontar(checkpoints[0]);

  function emitir(evento, dados) {
    for (const fn of ouvintes.get(evento) ?? []) fn(dados);
  }

  /** Assina "secao", "checkpoint" ou "chegada"; devolve a função que cancela. */
  function ouvir(evento, fn) {
    if (!ouvintes.has(evento)) ouvintes.set(evento, new Set());
    ouvintes.get(evento).add(fn);
    return () => ouvintes.get(evento).delete(fn);
  }

  const saltos = [];
  for (let i = 0; i < TRILHA.length - 1; i += 1) {
    if (TRILHA[i].tipo === "decolagem") saltos.push({ mecanica: TRILHA[i].mecanica, decolagem: TRILHA[i].posicao, pouso: TRILHA[i + 1].posicao, distancia: medidor.acumulado[i] });
  }

  const pontos = {
    rota: TRILHA,
    saltos,
    comprimento: medidor.total,
    progresso,
    medir: (p, saida) => medidor.medir(p, saida),
    secoes: SECOES,
    secaoEm,
    get secaoAtual() {
      return secao;
    },
    surgimentos: PERSEGUICAO.surgimentos,
    interceptacoes: PERSEGUICAO.interceptacoes,
    chegada: CHEGADA,
    get concluida() {
      return concluida;
    },
    checkpoints: CHECKPOINTS,
    apoios: APOIOS,
    escadas: ESCADAS,
    plataformas: PLATAFORMAS,
    ouvir,
  };

  const queda = { dano: 10, motivo: "queda" };

  return {
    pontos,
    get checkpointAtual() {
      return checkpoints[indiceCheckpoint];
    },
    atualizar(p) {
      medidor.medir(p, progresso);
      const s = secaoEm(p.x, p.z);
      if (s !== secao) {
        const anterior = secao;
        secao = s;
        emitir("secao", { secao: s, anterior });
      }
      for (let i = checkpoints.length - 1; i > indiceCheckpoint; i -= 1) {
        if (!sobreApoio(p, checkpoints[i].forma)) continue;
        indiceCheckpoint = i;
        apontar(checkpoints[i]);
        emitir("checkpoint", checkpoints[i]);
        break;
      }
      if (!concluida) {
        const [x, y, z] = CHEGADA.posicao;
        if (Math.hypot(p.x - x, p.z - z) <= CHEGADA.raio && Math.abs(p.y - y) < 1.5) {
          concluida = true;
          emitir("chegada", { posicao: CHEGADA.posicao });
        }
      }
    },
    perigo(p) {
      return p.y < pisoDaRota(p.z) - QUEDA ? queda : null;
    },
    checkpoint: {
      marcarQueda: () => ({ texto: "Voltando ao último ponto…" }),
      retornar() {
        aoRetornar?.();
        return destino;
      },
    },
    destino,
    reiniciar() {
      indiceCheckpoint = 0;
      concluida = false;
      secao = null;
      apontar(checkpoints[0]);
    },
  };
}
