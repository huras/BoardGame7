import {
  MAX_SLIMES_POR_SLIME_GIRL,
  TURNOS_ENTRE_SPAWN_SLIME_GIRL,
} from "../params.js";
import { TIPOS_EVENTO } from "../historico/tipos-evento.js";
import { CLASSES, criarUnidade } from "../dados/unidades.js";
import { celulaEm, celulaImpassavelPara } from "../dados/terreno.js";
import { chaveCelula } from "../utilitarios.js";
import { saoAliadosDeEquipe, saoHostis } from "./equipes.js";
import { CAPACIDADE_TILE, podemEmpilhar } from "./grupos.js";

const SPRITE_SLIME = "assets/fire-emblem/cat-womans/blue-slime-creature.png";

const VIZINHOS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

/**
 * @param {object} unidade
 */
export function unidadeInvocaSlimes(unidade) {
  if (!unidade?.viva) return false;
  if (unidade.invocaSlimes === true) return true;
  const base = CLASSES[unidade.classe];
  return Boolean(base?.invocaSlimes);
}

/**
 * @param {object} estado
 * @param {string} maeId
 */
export function contarSlimesDaInvocadora(estado, maeId) {
  return (estado.unidades || []).filter(
    (u) =>
      u.viva &&
      u.classe === "slime" &&
      u.invocadoraId === maeId,
  ).length;
}

/**
 * Tile livre ou com capacidade da mesma equipe (< CAPACIDADE_TILE).
 * @param {object} estado
 * @param {object} origem
 * @param {Set<string>|Map<string, number>} [ocupadasExtra]
 * @returns {{ x: number, y: number } | null}
 */
export function encontrarTileSpawnLivre(estado, origem, ocupadasExtra = null) {
  /** @type {Map<string, object[]>} */
  const porCelula = new Map();
  for (const u of estado.unidades || []) {
    if (!u?.viva || u.ocultaAteCena) continue;
    const k = chaveCelula(u.x, u.y);
    const lista = porCelula.get(k);
    if (lista) lista.push(u);
    else porCelula.set(k, [u]);
  }
  /** @type {Map<string, number>} */
  const extra = new Map();
  if (ocupadasExtra instanceof Map) {
    for (const [k, n] of ocupadasExtra) extra.set(k, n);
  } else if (ocupadasExtra) {
    for (const ch of ocupadasExtra) extra.set(ch, (extra.get(ch) || 0) + 1);
  }

  const spawnVirt = {
    id: `__spawn_${origem.id}`,
    classe: "slime",
    equipe: origem.equipe,
    invocadoraId: origem.id,
    viva: true,
  };

  /** @type {{ x: number, y: number, prioridade: number }[]} */
  const cands = [];
  for (const [dx, dy] of VIZINHOS) {
    const x = origem.x + dx;
    const y = origem.y + dy;
    const cel = celulaEm(estado.mapa, x, y);
    // Spawn herda atravessaAgua da mãe (slime girls nadam → blobs também)
    if (celulaImpassavelPara(cel, { atravessaAgua: true })) continue;
    const chave = chaveCelula(x, y);
    const noTile = porCelula.get(chave) || [];
    if (noTile.some((u) => saoHostis(origem, u))) continue;
    const aliados = noTile.filter((u) =>
      saoAliadosDeEquipe(origem.equipe, u.equipe),
    );
    const reservados = extra.get(chave) || 0;
    if (aliados.length + reservados >= CAPACIDADE_TILE) continue;
    let okEmpilhar = true;
    for (const aliado of aliados) {
      if (!podemEmpilhar(spawnVirt, aliado, estado)) {
        okEmpilhar = false;
        break;
      }
    }
    if (!okEmpilhar) continue;
    // Prefere pousar no protagonista dono quando possível
    const prioridade = aliados.some((u) => u.id === "j1") ? 0 : 1;
    cands.push({ x, y, prioridade });
  }
  cands.sort((a, b) => a.prioridade - b.prioridade || a.x - b.x || a.y - b.y);
  return cands[0] ? { x: cands[0].x, y: cands[0].y } : null;
}

/**
 * Gera eventos de invocação sem mutar o estado.
 * @param {object} estado
 * @param {number} turno
 * @returns {object[]}
 */
export function eventosInvocacaoNoTurno(estado, turno) {
  if (!turno || turno % TURNOS_ENTRE_SPAWN_SLIME_GIRL !== 0) return [];

  const eventos = [];
  const reservados = new Set();
  const maes = (estado.unidades || []).filter((u) => unidadeInvocaSlimes(u));

  for (const mae of maes) {
    if (contarSlimesDaInvocadora(estado, mae.id) >= MAX_SLIMES_POR_SLIME_GIRL) {
      continue;
    }
    // Conta também spawns já enfileirados neste tick
    const jaNaFila = eventos.reduce((n, ev) => {
      const u = ev.unidades?.[0];
      if (u?.invocadoraId === mae.id) return n + 1;
      return n;
    }, 0);
    if (
      contarSlimesDaInvocadora(estado, mae.id) + jaNaFila >=
      MAX_SLIMES_POR_SLIME_GIRL
    ) {
      continue;
    }

    const pos = encontrarTileSpawnLivre(estado, mae, reservados);
    if (!pos) continue;

    const id = `spawn_${mae.id}_t${turno}_${pos.x}_${pos.y}`;
    if (estado.unidades.some((u) => u.id === id)) continue;

    const slime = criarUnidade({
      id,
      nome: "Slime Azul",
      equipe: mae.equipe,
      classe: "slime",
      x: pos.x,
      y: pos.y,
      sprite: SPRITE_SLIME,
      capturada: mae.equipe === "jogador",
      invocadoraId: mae.id,
      // Herda postura reativa da invocadora (ex.: estágio 4)
      iaReativa: Boolean(mae.iaReativa),
    });

    reservados.add(chaveCelula(pos.x, pos.y));
    eventos.push({
      tipo: TIPOS_EVENTO.UNIDADES_REVELADAS,
      unidades: [slime],
      motivo: "invocacaoSlimeGirl",
      invocadoraId: mae.id,
    });
  }

  return eventos;
}
