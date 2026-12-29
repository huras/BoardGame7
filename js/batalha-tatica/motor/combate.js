import { temArmaEquipada } from "../dados/itens.js";
import {
  CHANCE_CRITICO_BASE,
  DANO_MINIMO,
  MULTIPLICADOR_CRITICO,
} from "../params.js";
import { testarChance } from "../rng.js";
import { TIPOS_EVENTO } from "../historico/tipos-evento.js";
import { chaveCelula } from "../utilitarios.js";
import { eventosPorAtaque } from "./experiencia.js";
import { listarUnidadesNoTile } from "./grupos.js";
import {
  defEfetiva,
  eventoAplicarStatus,
  statusAoHitDaUnidade,
} from "./status.js";

/** Norte / leste / oeste / sul em tiles (Y+ = sul). */
export const DELTAS_ORTOGONAIS = Object.freeze([
  Object.freeze({ dx: 0, dy: -1 }),
  Object.freeze({ dx: 1, dy: 0 }),
  Object.freeze({ dx: -1, dy: 0 }),
  Object.freeze({ dx: 0, dy: 1 }),
]);

/**
 * Índice O(1) por célula — arrays (stacks de até 3).
 * @param {object[]} unidades
 * @returns {Map<string, object[]>}
 */
export function montarIndiceUnidadesPorCelula(unidades) {
  /** @type {Map<string, object[]>} */
  const mapa = new Map();
  if (!unidades?.length) return mapa;
  for (const u of unidades) {
    if (
      !u?.viva ||
      u.estrutura ||
      u.ocultaAteCena ||
      u.pacificado ||
      u.somenteObserva
    ) {
      continue;
    }
    const k = chaveCelula(u.x | 0, u.y | 0);
    const lista = mapa.get(k);
    if (lista) lista.push(u);
    else mapa.set(k, [u]);
  }
  for (const lista of mapa.values()) {
    lista.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  }
  return mapa;
}

/**
 * Aliados da mesma equipe nos 4 ortogonais do atacante (ordem N→L→O→S).
 * Exclui ids do grupo co-tile (não double-hit com ataque em grupo).
 * @param {object} atacante
 * @param {Map<string, object[]>} indicePorCelula
 * @param {string} [alvoIdIgnorar]
 * @param {Set<string>} [idsGrupoIgnorar]
 * @returns {object[]}
 */
export function listarApoiadoresOrtogonais(
  atacante,
  indicePorCelula,
  alvoIdIgnorar = null,
  idsGrupoIgnorar = null,
) {
  if (!atacante || !indicePorCelula?.size) return [];
  const ax = atacante.x | 0;
  const ay = atacante.y | 0;
  const equipe = atacante.equipe;
  /** @type {object[]} */
  const lista = [];
  for (let i = 0; i < DELTAS_ORTOGONAIS.length; i++) {
    const { dx, dy } = DELTAS_ORTOGONAIS[i];
    const vizinhos = indicePorCelula.get(chaveCelula(ax + dx, ay + dy));
    if (!vizinhos?.length) continue;
    for (const viz of vizinhos) {
      if (!viz) continue;
      if (viz.id === atacante.id) continue;
      if (alvoIdIgnorar && viz.id === alvoIdIgnorar) continue;
      if (idsGrupoIgnorar?.has(viz.id)) continue;
      if (viz.equipe !== equipe) continue;
      lista.push(viz);
    }
  }
  return lista;
}

/**
 * Membros que golpeiam juntos a partir de (x,y): lead + parceiros no tile.
 * @param {object} estado
 * @param {object} atacante
 * @param {number} x
 * @param {number} y
 */
export function membrosAtaqueGrupo(estado, atacante, x, y) {
  const parceiros = listarUnidadesNoTile(estado, x, y, {
    equipe: atacante.equipe,
    ignorarId: atacante.id,
  });
  return [atacante, ...parceiros];
}

/**
 * @param {object} estado
 * @param {object} atacante
 * @param {number} x
 * @param {number} y
 * @param {string} [alvoIdIgnorar]
 * @param {Map<string, object[]>} [indice]
 */
export function apoiadoresEmPosicao(
  estado,
  atacante,
  x,
  y,
  alvoIdIgnorar = null,
  indice = null,
) {
  const idx = indice || montarIndiceUnidadesPorCelula(estado?.unidades);
  const idsGrupo = new Set(
    membrosAtaqueGrupo(estado, atacante, x, y).map((u) => u.id),
  );
  return listarApoiadoresOrtogonais(
    { ...atacante, x, y },
    idx,
    alvoIdIgnorar,
    idsGrupo,
  );
}

/**
 * @param {object} atacante
 * @param {object} defensor
 * @param {object} [estado]
 */
export function calcularDanoBase(atacante, defensor, estado = null) {
  let dano = Math.max(DANO_MINIMO, atacante.atk - defEfetiva(defensor, estado));
  // Sem arma, golpes em slime saem pela metade; arma equipada libera a força atual
  if (defensor.classe === "slime" && !temArmaEquipada(atacante)) {
    dano = Math.max(DANO_MINIMO, Math.floor(dano / 2));
  }
  return dano;
}

/**
 * Dano esperado do combo (sem crítico) a partir de (x,y) do atacante.
 * Inclui grupo no tile + apoio ortogonal.
 * @param {object} estado
 * @param {object} atacante
 * @param {object} defensor
 * @param {number} [x]
 * @param {number} [y]
 * @param {Map<string, object[]>} [indice]
 */
export function estimarDanoComApoio(
  estado,
  atacante,
  defensor,
  x = atacante.x,
  y = atacante.y,
  indice = null,
) {
  if (!atacante || !defensor) return 0;
  const idx = indice || montarIndiceUnidadesPorCelula(estado?.unidades);
  const grupo = membrosAtaqueGrupo(estado, atacante, x, y);
  const idsGrupo = new Set(grupo.map((u) => u.id));
  const apoios = listarApoiadoresOrtogonais(
    { ...atacante, x, y },
    idx,
    defensor.id,
    idsGrupo,
  );
  let hp = Math.max(0, defensor.hp | 0);
  let total = 0;
  const golpes = [...grupo, ...apoios];
  for (let i = 0; i < golpes.length; i++) {
    if (hp <= 0) break;
    const d = calcularDanoBase(golpes[i], defensor, estado);
    const aplicado = Math.min(hp, d);
    total += aplicado;
    hp -= aplicado;
  }
  return total;
}

/**
 * Resolve um ataque determinístico. Mutates unidade defensora via eventos aplicados depois.
 * @param {object} atacante
 * @param {object} defensor
 * @param {() => number} rng
 * @param {{
 *   hpMinimoRestante?: number,
 *   estado?: object,
 *   ataqueApoio?: boolean,
 *   ataqueGrupo?: boolean,
 *   indiceApoio?: number,
 * }} [opcoes]
 * @returns {object[]} eventos
 */
export function resolverAtaque(atacante, defensor, rng, opcoes = {}) {
  const eventos = [];
  let dano = calcularDanoBase(atacante, defensor, opcoes.estado ?? null);
  const chanceCrit = CHANCE_CRITICO_BASE + Math.max(0, atacante.spd - defensor.spd);
  const critico = testarChance(rng, chanceCrit);
  if (critico) dano = Math.max(DANO_MINIMO, Math.round(dano * MULTIPLICADOR_CRITICO));
  const hpAntes = defensor.hp;
  let hpDepois = Math.max(0, defensor.hp - dano);
  const minRestante = opcoes.hpMinimoRestante;
  if (
    minRestante != null &&
    minRestante > 0 &&
    hpAntes > minRestante &&
    hpDepois < minRestante
  ) {
    hpDepois = minRestante;
    dano = Math.max(0, hpAntes - hpDepois);
  }
  const matou = hpDepois <= 0;

  /** @type {object} */
  const evDano = {
    tipo: TIPOS_EVENTO.DANO_APLICADO,
    atacanteId: atacante.id,
    defensorId: defensor.id,
    dano,
    critico,
    hpAntes,
    hpDepois,
  };
  if (opcoes.ataqueApoio) {
    evDano.ataqueApoio = true;
    evDano.indiceApoio = opcoes.indiceApoio ?? 0;
  }
  if (opcoes.ataqueGrupo) {
    evDano.ataqueGrupo = true;
    evDano.indiceApoio = opcoes.indiceApoio ?? 0;
  }
  eventos.push(evDano);

  if (matou) {
    eventos.push({
      tipo: TIPOS_EVENTO.UNIDADE_DERROTADA,
      unidadeId: defensor.id,
      classe: defensor.classe || null,
    });
    if (defensor.estrutura) {
      eventos.push({
        tipo: TIPOS_EVENTO.TERRENO_ALTERADO,
        x: defensor.x,
        y: defensor.y,
        terrenoId: "plano",
        unidadeId: defensor.id,
      });
    }
  } else if (!defensor.estrutura) {
    const tipoStatus = statusAoHitDaUnidade(atacante);
    const evStatus = tipoStatus
      ? eventoAplicarStatus(defensor, tipoStatus)
      : null;
    if (evStatus) eventos.push(evStatus);
  }

  eventos.push(
    ...eventosPorAtaque(atacante, defensor, { matou }, rng, opcoes.estado),
  );

  return eventos;
}

/**
 * Ataque do grupo no tile + golpes extras de aliados ortogonais.
 * Sequencial e determinístico; para no HP 0. Apoio/grupo não consome ação dos parceiros
 * (o motor marca UNIDADE_AGIDA do grupo em resolverAtacar).
 *
 * @param {object} estado
 * @param {object} atacante
 * @param {object} defensor
 * @param {() => number} rng
 * @param {{ hpMinimoRestante?: number, estado?: object }} [opcoes]
 * @returns {object[]}
 */
export function resolverAtaqueComApoio(estado, atacante, defensor, rng, opcoes = {}) {
  const indice = montarIndiceUnidadesPorCelula(estado?.unidades);
  const grupo = membrosAtaqueGrupo(estado, atacante, atacante.x, atacante.y);
  const idsGrupo = new Set(grupo.map((u) => u.id));
  const apoios = listarApoiadoresOrtogonais(
    atacante,
    indice,
    defensor.id,
    idsGrupo,
  );

  const defensorVirt = {
    ...defensor,
    hp: defensor.hp,
    xpConcedida: defensor.xpConcedida ?? 0,
  };

  /** @type {Map<string, object>} */
  const virtAtacantes = new Map();
  /** @type {object[]} */
  const eventos = [];
  /** @type {{ u: object, grupo: boolean, apoio: boolean, indiceExtra: number }[]} */
  const golpeadores = [];
  for (let g = 0; g < grupo.length; g++) {
    golpeadores.push({
      u: grupo[g],
      grupo: g > 0,
      apoio: false,
      indiceExtra: g > 0 ? g - 1 : 0,
    });
  }
  for (let a = 0; a < apoios.length; a++) {
    golpeadores.push({
      u: apoios[a],
      grupo: false,
      apoio: true,
      indiceExtra: a,
    });
  }

  for (let i = 0; i < golpeadores.length; i++) {
    if (defensorVirt.hp <= 0) break;

    const meta = golpeadores[i];
    const base = meta.u;
    const golpeador =
      virtAtacantes.get(base.id) ||
      Object.assign({}, base, {
        xp: base.xp ?? 0,
        nivel: base.nivel ?? 1,
      });

    const evs = resolverAtaque(golpeador, defensorVirt, rng, {
      ...opcoes,
      ataqueApoio: meta.apoio,
      ataqueGrupo: meta.grupo,
      indiceApoio: meta.grupo || meta.apoio ? meta.indiceExtra : undefined,
      estado: opcoes.estado ?? estado,
    });

    for (const ev of evs) {
      if (ev.tipo === TIPOS_EVENTO.DANO_APLICADO) {
        defensorVirt.hp = ev.hpDepois;
      } else if (ev.tipo === TIPOS_EVENTO.EXPERIENCIA_GANHA) {
        if (ev.unidadeId === golpeador.id) golpeador.xp = ev.xpDepois;
        if (ev.xpConcedidaFonteDepois != null) {
          defensorVirt.xpConcedida = ev.xpConcedidaFonteDepois;
        }
      } else if (
        ev.tipo === TIPOS_EVENTO.NIVEL_SUBIU &&
        ev.unidadeId === golpeador.id
      ) {
        golpeador.nivel = ev.nivelDepois;
        golpeador.xp = ev.xpRestante;
      }
    }

    virtAtacantes.set(golpeador.id, golpeador);
    eventos.push(...evs);
  }

  return eventos;
}
