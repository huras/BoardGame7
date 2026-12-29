import { celulaEm, celulaImpassavelPara } from "../dados/terreno.js";
import { TIPOS_EVENTO } from "../historico/tipos-evento.js";
import { chaveCelula } from "../utilitarios.js";
import { saoAliadosDeEquipe, saoHostis } from "./equipes.js";

/** Máximo de unidades da mesma equipe no mesmo tile. */
export const CAPACIDADE_TILE = 3;

/** DEF extra por cada parceiro vivo no mesmo tile. */
export const BONUS_DEF_POR_PARCEIRO = 2;

const CLASSES_RESTRITAS_GRUPO = new Set(["slime", "lobo"]);
const CLASSES_SLIME_GIRL = new Set([
  "slimeGirl",
  "slimeGirlRosa",
  "slimeGirlVerde",
]);

/**
 * Slimes e lobos só empilham em casos especiais (rivais / herói dono).
 * @param {object} unidade
 */
export function ehCriaturaRestritaGrupo(unidade) {
  return CLASSES_RESTRITAS_GRUPO.has(unidade?.classe);
}

/**
 * @param {object} unidade
 */
export function ehRivalGoblin(unidade) {
  return unidade?.classe === "goblinRival";
}

/**
 * @param {object} unidade
 */
export function ehProtagonista(unidade) {
  return unidade?.id === "j1";
}

/**
 * @param {object} unidade
 */
export function ehSlimeGirl(unidade) {
  return CLASSES_SLIME_GIRL.has(unidade?.classe);
}

/**
 * Slime Girl do jogador conta como do protagonista (só ele captura).
 * @param {object} estado
 * @param {object} slimeGirl
 * @param {object} heroi
 */
export function heroiDonoDaSlimeGirl(estado, slimeGirl, heroi) {
  if (!ehProtagonista(heroi) || !ehSlimeGirl(slimeGirl)) return false;
  if (!slimeGirl.viva) return false;
  if (heroi.equipe !== "jogador") return false;
  return slimeGirl.equipe === "jogador" || Boolean(slimeGirl.capturada);
}

/**
 * Slime invocado pode empilhar no herói se a invocadora for dele.
 * @param {object} estado
 * @param {object} slime
 * @param {object} heroi
 */
export function slimePodeEmpilharNoHeroi(estado, slime, heroi) {
  if (slime?.classe !== "slime" || !ehProtagonista(heroi)) return false;
  if (!slime.invocadoraId) return false;
  const mae = (estado?.unidades || []).find((u) => u.id === slime.invocadoraId);
  return heroiDonoDaSlimeGirl(estado, mae, heroi);
}

/**
 * Duas unidades amigas podem compartilhar o tile?
 * @param {object} a
 * @param {object} b
 * @param {object} [estado]
 */
export function podemEmpilhar(a, b, estado = null) {
  if (!a || !b || a.id === b.id) return false;
  const ra = ehCriaturaRestritaGrupo(a);
  const rb = ehCriaturaRestritaGrupo(b);
  if (!ra && !rb) return true;

  // Slime/lobo ↔ rival goblin
  if (ehRivalGoblin(a) || ehRivalGoblin(b)) return true;

  // Slime invocado ↔ protagonista dono da slime girl
  if (estado) {
    if (a.classe === "slime" && slimePodeEmpilharNoHeroi(estado, a, b)) {
      return true;
    }
    if (b.classe === "slime" && slimePodeEmpilharNoHeroi(estado, b, a)) {
      return true;
    }
  }
  return false;
}

/**
 * @param {object} estado
 * @param {number} x
 * @param {number} y
 * @param {{ equipe?: string, ignorarId?: string, incluirOcultas?: boolean }} [opcoes]
 * @returns {object[]}
 */
export function listarUnidadesNoTile(estado, x, y, opcoes = {}) {
  const lista = [];
  for (const u of estado?.unidades || []) {
    if (!u?.viva) continue;
    if (!opcoes.incluirOcultas && u.ocultaAteCena) continue;
    if (u.estrutura) continue;
    if ((u.x | 0) !== (x | 0) || (u.y | 0) !== (y | 0)) continue;
    if (opcoes.ignorarId && u.id === opcoes.ignorarId) continue;
    if (opcoes.equipe && u.equipe !== opcoes.equipe) continue;
    lista.push(u);
  }
  lista.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  return lista;
}

/**
 * @param {object} estado
 * @param {number} x
 * @param {number} y
 * @param {{ equipe?: string, ignorarId?: string }} [opcoes]
 */
export function contarUnidadesNoTile(estado, x, y, opcoes = {}) {
  return listarUnidadesNoTile(estado, x, y, opcoes).length;
}

/**
 * Parceiros no mesmo tile (mesma equipe), incluindo a própria unidade.
 * @param {object} estado
 * @param {object} unidade
 * @returns {object[]}
 */
export function listarGrupoDaUnidade(estado, unidade) {
  if (!unidade?.viva) return [];
  return listarUnidadesNoTile(estado, unidade.x, unidade.y, {
    equipe: unidade.equipe,
  });
}

/**
 * @param {object} estado
 * @param {object} unidade
 * @returns {string[]}
 */
export function idsDoGrupo(estado, unidade) {
  return listarGrupoDaUnidade(estado, unidade).map((u) => u.id);
}

/**
 * Líder persistente do stack (ehLiderGrupo); órfãos → menor id.
 * @param {object} estado
 * @param {object} unidade
 * @returns {object | null}
 */
export function liderDoGrupo(estado, unidade) {
  const grupo = listarGrupoDaUnidade(estado, unidade);
  if (!grupo.length) return unidade?.viva ? unidade : null;
  if (grupo.length === 1) return grupo[0];
  const marcado = grupo.find((u) => u.ehLiderGrupo);
  return marcado || grupo[0];
}

/**
 * Stack “já agiu” visual/lógico: segue o líder.
 * @param {object} estado
 * @param {object} unidade
 */
export function grupoEstaAgido(estado, unidade) {
  const lider = liderDoGrupo(estado, unidade);
  return Boolean(lider?.jaAgida);
}

/**
 * Pode o stack agir nesta fase (líder ainda livre)?
 * @param {object} estado
 * @param {object} unidade
 */
export function podeAgirNoGrupo(estado, unidade) {
  if (estado?.encerrada || estado?.fase !== "jogador") return false;
  if (!unidade?.viva || unidade.equipe !== "jogador") return false;
  const lider = liderDoGrupo(estado, unidade);
  return Boolean(lider?.viva && !lider.jaAgida);
}

/**
 * Evento único que define o líder do tile.
 * @param {number} x
 * @param {number} y
 * @param {string} liderId
 * @param {string[]} membrosIds
 */
export function eventoDefinirLider(x, y, liderId, membrosIds) {
  return {
    tipo: TIPOS_EVENTO.GRUPO_LIDER_DEFINIDO,
    tileX: x | 0,
    tileY: y | 0,
    liderId,
    membrosIds: [...membrosIds],
  };
}

/**
 * Troca o líder do stack do novo líder (mesma célula).
 * @param {object} estado
 * @param {string} novoLiderId
 * @returns {object[]}
 */
export function eventosDefinirLider(estado, novoLiderId) {
  const alvo = (estado?.unidades || []).find(
    (u) => u.id === novoLiderId && u.viva,
  );
  if (!alvo) return [];
  const grupo = listarGrupoDaUnidade(estado, alvo);
  if (!grupo.length) return [];
  if (!grupo.some((u) => u.id === novoLiderId)) return [];
  const liderAtual = liderDoGrupo(estado, alvo);
  if (liderAtual?.id === novoLiderId && grupo.every((u) => u.ehLiderGrupo === (u.id === novoLiderId))) {
    return [];
  }
  return [
    eventoDefinirLider(
      alvo.x,
      alvo.y,
      novoLiderId,
      grupo.map((u) => u.id),
    ),
  ];
}

/**
 * Após mover para (x,y): se empilhar, ocupantes mantêm/ganham liderança;
 * quem chegou perde ehLiderGrupo. Solo → líder de si.
 * @param {object} estado estado **antes** de aplicar o movimento (posições antigas)
 * @param {object[]} membrosMovidos unidades que saíram juntas
 * @param {number} x
 * @param {number} y
 * @returns {object[]}
 */
export function eventosAoEmpilhar(estado, membrosMovidos, x, y) {
  if (!membrosMovidos?.length) return [];
  const idsMov = new Set(membrosMovidos.map((u) => u.id));
  const amostra = membrosMovidos[0];
  const ocupantes = listarUnidadesNoTile(estado, x, y, {
    equipe: amostra.equipe,
  }).filter((u) => !idsMov.has(u.id));

  /** Grupo resultante no destino (ocupantes + quem chega). */
  const resultantes = [...ocupantes, ...membrosMovidos].sort((a, b) =>
    String(a.id).localeCompare(String(b.id)),
  );
  if (!resultantes.length) return [];

  let liderId;
  if (ocupantes.length) {
    const leadOcup = ocupantes.find((u) => u.ehLiderGrupo) || ocupantes[0];
    liderId = leadOcup.id;
  } else if (resultantes.length === 1) {
    liderId = resultantes[0].id;
  } else {
    // Stack inteiro se moveu: mantém líder atual do grupo móvel se possível
    const leadMov =
      membrosMovidos.find((u) => u.ehLiderGrupo) || membrosMovidos[0];
    liderId = leadMov.id;
  }

  return [
    eventoDefinirLider(
      x,
      y,
      liderId,
      resultantes.map((u) => u.id),
    ),
  ];
}

/**
 * Após ejetar um membro: ejetado vira líder solo; resto promove se preciso.
 * @param {object} estado antes da ejeção
 * @param {object} ejetado
 * @param {number} destX
 * @param {number} destY
 * @returns {object[]}
 */
export function eventosAposSeparar(estado, ejetado, destX, destY) {
  if (!ejetado?.viva) return [];
  const ox = ejetado.x | 0;
  const oy = ejetado.y | 0;
  const restantes = listarUnidadesNoTile(estado, ox, oy, {
    equipe: ejetado.equipe,
    ignorarId: ejetado.id,
  });
  /** @type {object[]} */
  const eventos = [
    eventoDefinirLider(destX, destY, ejetado.id, [ejetado.id]),
  ];
  if (restantes.length) {
    const lead =
      restantes.find((u) => u.ehLiderGrupo && u.id !== ejetado.id) ||
      restantes[0];
    eventos.push(
      eventoDefinirLider(
        ox,
        oy,
        lead.id,
        restantes.map((u) => u.id),
      ),
    );
  }
  return eventos;
}

/**
 * Movimento efetivo = mínimo do grupo no tile.
 * @param {object} estado
 * @param {object} unidade
 */
export function movDoGrupo(estado, unidade) {
  const grupo = listarGrupoDaUnidade(estado, unidade);
  if (!grupo.length) return unidade?.mov ?? 0;
  let min = Infinity;
  for (const u of grupo) {
    if (u.naoMove) return 0;
    const m = u.mov ?? 0;
    if (m < min) min = m;
  }
  return Number.isFinite(min) ? min : 0;
}

/**
 * +2 DEF por cada outro parceiro vivo no tile.
 * @param {object} estado
 * @param {object} defensor
 */
export function bonusDefGrupo(estado, defensor) {
  if (!defensor?.viva || defensor.estrutura) return 0;
  const n = contarUnidadesNoTile(estado, defensor.x, defensor.y, {
    equipe: defensor.equipe,
  });
  return Math.max(0, n - 1) * BONUS_DEF_POR_PARCEIRO;
}

const DELTAS_ORTOGONAIS_GRUPO = [
  [0, -1],
  [1, 0],
  [-1, 0],
  [0, 1],
];

/**
 * Pode a unidade (e seu stack atual) parar em (x,y)?
 * Hostis bloqueiam; capacidade conta o grupo inteiro saindo junto;
 * regras slime/lobo via podemEmpilhar.
 * @param {object} estado
 * @param {object} unidade
 * @param {number} x
 * @param {number} y
 */
export function podePararNoTile(estado, unidade, x, y) {
  if (!unidade || !estado?.mapa) return false;
  const cel = celulaEm(estado.mapa, x, y);
  if (celulaImpassavelPara(cel, unidade)) return false;

  const grupo = listarGrupoDaUnidade(estado, unidade);
  const idsGrupo = new Set(
    (grupo.length ? grupo : [unidade]).map((u) => u.id),
  );
  const tamanhoGrupo = idsGrupo.size;

  const noTile = listarUnidadesNoTile(estado, x, y).filter(
    (u) => !idsGrupo.has(u.id),
  );
  for (const u of noTile) {
    if (saoHostis(unidade, u)) return false;
  }
  const aliados = noTile.filter((u) =>
    saoAliadosDeEquipe(unidade.equipe, u.equipe),
  );
  if (aliados.length + tamanhoGrupo > CAPACIDADE_TILE) return false;

  const membros = grupo.length ? grupo : [unidade];
  for (const membro of membros) {
    for (const aliado of aliados) {
      if (!podemEmpilhar(membro, aliado, estado)) return false;
    }
  }
  return true;
}

/**
 * Ortogonais válidos para ejetar um membro do stack (sozinho).
 * @param {object} estado
 * @param {object} alvo
 * @returns {{ x: number, y: number }[]}
 */
export function tilesSeparacaoValidos(estado, alvo) {
  if (!alvo?.viva || !estado?.mapa) return [];
  /** @type {{ x: number, y: number }[]} */
  const lista = [];
  // Para separar, o alvo sai sozinho: ignora só ele no tile destino
  for (const [dx, dy] of DELTAS_ORTOGONAIS_GRUPO) {
    const x = (alvo.x | 0) + dx;
    const y = (alvo.y | 0) + dy;
    if (!podePararSozinhoNoTile(estado, alvo, x, y)) continue;
    lista.push({ x, y });
  }
  return lista;
}

/**
 * Parada de um único membro (sai do stack) — não leva o grupo.
 * @param {object} estado
 * @param {object} unidade
 * @param {number} x
 * @param {number} y
 */
export function podePararSozinhoNoTile(estado, unidade, x, y) {
  if (!unidade || !estado?.mapa) return false;
  const cel = celulaEm(estado.mapa, x, y);
  if (celulaImpassavelPara(cel, unidade)) return false;

  const noTile = listarUnidadesNoTile(estado, x, y, {
    ignorarId: unidade.id,
  });
  for (const u of noTile) {
    if (saoHostis(unidade, u)) return false;
  }
  const aliados = noTile.filter((u) =>
    saoAliadosDeEquipe(unidade.equipe, u.equipe),
  );
  if (aliados.length + 1 > CAPACIDADE_TILE) return false;
  for (const aliado of aliados) {
    if (!podemEmpilhar(unidade, aliado, estado)) return false;
  }
  return true;
}

/**
 * Contagem por célula (unidades vivas não ocultas, não estrutura).
 * @param {object} estado
 * @returns {Map<string, number>}
 */
export function contagemPorCelula(estado) {
  /** @type {Map<string, number>} */
  const mapa = new Map();
  for (const u of estado?.unidades || []) {
    if (!u?.viva || u.ocultaAteCena || u.estrutura) continue;
    const k = chaveCelula(u.x | 0, u.y | 0);
    mapa.set(k, (mapa.get(k) || 0) + 1);
  }
  return mapa;
}

/**
 * Offsets de slot no tile (espaço de tile, centro = 0,0).
 * @param {number} indice 0..n-1
 * @param {number} total
 * @returns {{ dx: number, dy: number }}
 */
export function offsetSlotGrupo(indice, total) {
  if (total <= 1) return { dx: 0, dy: 0 };
  if (total === 2) {
    return indice === 0 ? { dx: -0.18, dy: 0.06 } : { dx: 0.18, dy: -0.06 };
  }
  // Triângulo para 3
  const slots = [
    { dx: 0, dy: -0.16 },
    { dx: -0.18, dy: 0.12 },
    { dx: 0.18, dy: 0.12 },
  ];
  return slots[indice % 3];
}

/**
 * Índice estável do membro no stack do tile.
 * @param {object} estado
 * @param {object} unidade
 */
export function indiceNoGrupo(estado, unidade) {
  const grupo = listarGrupoDaUnidade(estado, unidade);
  return Math.max(0, grupo.findIndex((u) => u.id === unidade.id));
}
