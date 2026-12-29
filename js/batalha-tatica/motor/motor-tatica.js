import { criarMapaDemo, criarUnidadesDemo, SEED_DEMO } from "../dados/estagios.js";
import {
  TIPOS_ITEM,
  adicionarItemInventario,
  alcanceAtaqueEfetivo,
  aplicarEfeitoItem,
  criarInstanciaItem,
  garantirInventario,
  itemEhCura,
  itemPodeSerUsado,
  obterDefItem,
  podeColetarItem,
  removerItemInventario,
} from "../dados/itens.js";
import { celulaEm, obterTerreno } from "../dados/terreno.js";
import { TIPOS_EVENTO } from "../historico/tipos-evento.js";
import { criarRng, testarChance } from "../rng.js";
import {
  clonarProfundo,
  distanciaChebyshev,
  distanciaManhattan,
} from "../utilitarios.js";
import {
  chanceCaptura,
  podeTentarCapturaAgora,
} from "./captura.js";
import { calcularMovimento, calcularAlcanceAtaque } from "./caminho.js";
import { resolverAtaqueComApoio } from "./combate.js";
import {
  saoAliadosDeEquipe,
  saoHostis,
  temAliadoNpcVivo,
  temInimigoNpcVivo,
} from "./equipes.js";
import { eventosPorAtaque } from "./experiencia.js";
import {
  eventosAoEmpilhar,
  eventosAposSeparar,
  eventosDefinirLider,
  grupoEstaAgido,
  idsDoGrupo,
  liderDoGrupo,
  listarGrupoDaUnidade,
  podeAgirNoGrupo,
  podePararNoTile,
  podePararSozinhoNoTile,
} from "./grupos.js";
import { planejarFaseAliada, planejarFaseInimiga } from "./ia.js";
import { eventosInvocacaoNoTurno } from "./invocacao.js";
import { eventosTickStatusNaFase } from "./status.js";

export {
  chanceCaptura,
  contarCriaturasAliadas,
  podeTentarCapturaAgora,
  podeUsarCaptura,
  slotsCriaturaLivres,
  slotsCriaturaMax,
} from "./captura.js";
export { saoHostis, temAliadoNpcVivo, temInimigoNpcVivo } from "./equipes.js";
export { defEfetiva, textoStatusUnidade } from "./status.js";
export {
  grupoEstaAgido,
  liderDoGrupo,
  podeAgirNoGrupo,
  tilesSeparacaoValidos,
} from "./grupos.js";

export {
  slotsItemLivres,
  slotsItemUsados,
  podeColetarItem,
  indiceItemPorTipo,
  itemPodeSerUsado,
  obterDefItem,
} from "../dados/itens.js";
export { SLOTS_ITEM_MAX } from "../params.js";

/**
 * @param {{
 *   seed?: number,
 *   mapa?: object,
 *   unidades?: object[],
 *   itensChao?: object[],
 *   timelineDesbloqueada?: boolean,
 *   aguardaRevelacao?: boolean,
 * }} [opcoes]
 */
export function criarPartida(opcoes = {}) {
  const seed = opcoes.seed ?? SEED_DEMO;
  const mapa = opcoes.mapa ?? criarMapaDemo();
  const unidades = opcoes.unidades ?? criarUnidadesDemo();
  const itensChao = opcoes.itensChao ?? [];

  return {
    mapa,
    unidades: unidades.map((u) => ({
      ...u,
      itens: Array.isArray(u.itens) ? u.itens.map((i) => ({ ...i })) : [],
    })),
    itensChao: itensChao.map((i) => ({ ...i })),
    fase: "jogador",
    turno: 1,
    seed,
    rngEstado: seed >>> 0,
    encerrada: false,
    vencedor: null,
    /** Sem inimigos ainda (ex.: slime só após pegar a arma). */
    aguardaRevelacao: Boolean(opcoes.aguardaRevelacao),
    /** Tempo / Ao presente liberados após ativar Legendary Time Clock. */
    timelineDesbloqueada: Boolean(opcoes.timelineDesbloqueada),
  };
}

/**
 * Avança o PRNG embutido no estado e devolve a função rng consumível nesta resolução.
 * @param {object} estado
 */
function obterRng(estado) {
  const rng = criarRng(estado.rngEstado);
  // Consome um valor para misturar; o estado.rngEstado é atualizado via contador de calls
  let calls = 0;
  const wrapped = () => {
    calls += 1;
    return rng();
  };
  wrapped.finalizar = () => {
    // Deriva nova seed a partir do número de draws + seed atual
    let s = estado.rngEstado >>> 0;
    for (let i = 0; i < calls; i++) {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      s = (t ^ (t >>> 14)) >>> 0;
    }
    return s;
  };
  return wrapped;
}

function encontrarUnidade(estado, id) {
  return estado.unidades.find((u) => u.id === id) || null;
}

/**
 * Marca o stack inteiro como agido (fase / cinza do líder).
 * @param {object} estado
 * @param {object} unidade
 */
function eventosMarcarGrupoAgido(estado, unidade) {
  const ids = idsDoGrupo(estado, unidade);
  const lista = ids.length ? ids : unidade?.id ? [unidade.id] : [];
  return lista.map((id) => ({
    tipo: TIPOS_EVENTO.UNIDADE_AGIDA,
    unidadeId: id,
  }));
}

/**
 * Ações do stack exigem líder livre; devolve o líder a usar.
 * @param {object} estado
 * @param {object} unidade
 * @returns {{ ok: true, lider: object } | { ok: false, erro: string }}
 */
function exigirLiderLivre(estado, unidade) {
  if (!unidade?.viva) {
    return { ok: false, erro: "Unidade inválida" };
  }
  const lider = liderDoGrupo(estado, unidade) || unidade;
  if (lider.jaAgida) {
    return { ok: false, erro: "Unidade já agiu" };
  }
  return { ok: true, lider };
}

function verificarFim(estado) {
  const jogadores = estado.unidades.filter(
    (u) => u.viva && u.equipe === "jogador" && !u.estrutura,
  );
  const inimigos = estado.unidades.filter(
    (u) => u.viva && u.equipe === "inimigo" && !u.estrutura,
  );
  if (!inimigos.length) {
    // Estágio ainda vai revelar inimigos (não declarar vitória cedo)
    if (estado.aguardaRevelacao) return null;
    return { encerrada: true, vencedor: "jogador" };
  }
  if (!jogadores.length) {
    return { encerrada: true, vencedor: "inimigo" };
  }
  return null;
}

/**
 * Aplica um evento ao estado (mutável, para replay).
 * @param {object} estado
 * @param {object} evento
 */
export function aplicarEvento(estado, evento) {
  switch (evento.tipo) {
    case TIPOS_EVENTO.PARTIDA_INICIADA:
      break;
    case TIPOS_EVENTO.UNIDADE_MOVIDA: {
      const u = encontrarUnidade(estado, evento.unidadeId);
      if (u) {
        u.x = evento.paraX;
        u.y = evento.paraY;
      }
      break;
    }
    case TIPOS_EVENTO.ITEM_REVELADO_CENA: {
      const item = (estado.itensChao || []).find((i) => i.id === evento.itemId);
      if (item) item.ocultoCena = false;
      break;
    }
    case TIPOS_EVENTO.UNIDADE_REVELADA_CENA: {
      const u = encontrarUnidade(estado, evento.unidadeId);
      if (u) {
        u.ocultaAteCena = false;
        if (evento.espiando === false) u.espiando = false;
        if (evento.naoMove === false) u.naoMove = false;
      }
      break;
    }
    case TIPOS_EVENTO.ITEM_COLETADO: {
      const item = (estado.itensChao || []).find((i) => i.id === evento.itemId);
      if (item) item.coletado = true;
      const u = encontrarUnidade(estado, evento.unidadeId);
      if (u) {
        garantirInventario(u);
        const instancia =
          evento.instancia ||
          criarInstanciaItem({
            id: evento.instanciaId,
            tipo: evento.tipoItem,
            nome: evento.nome,
          });
        adicionarItemInventario(u, instancia);
        const meta = obterDefItem(evento.tipoItem);
        if (meta?.categoria === "arma") {
          u.armaEquipada = evento.tipoItem;
          u.armaNome = evento.nome;
        }
      }
      break;
    }
    case TIPOS_EVENTO.ITEM_USADO: {
      const u = encontrarUnidade(estado, evento.unidadeId);
      if (u) {
        garantirInventario(u);
        if (evento.consumir !== false && evento.indiceItem != null) {
          removerItemInventario(u, evento.indiceItem);
        }
      }
      const alvoCura = encontrarUnidade(
        estado,
        evento.alvoId || evento.unidadeId,
      );
      if (alvoCura && evento.hpDepois != null) {
        alvoCura.hp = evento.hpDepois;
      }
      if (evento.desbloqueiaTimeline) {
        estado.timelineDesbloqueada = true;
      }
      break;
    }
    case TIPOS_EVENTO.ITEM_EQUIPADO: {
      const u = encontrarUnidade(estado, evento.unidadeId);
      if (u) {
        u.armaEquipada = evento.tipoItem ?? null;
        u.armaNome = evento.nome ?? null;
      }
      break;
    }
    case TIPOS_EVENTO.DANO_APLICADO: {
      const d = encontrarUnidade(estado, evento.defensorId);
      if (d) d.hp = evento.hpDepois;
      if (evento.rngEstadoDepois != null) estado.rngEstado = evento.rngEstadoDepois;
      break;
    }
    case TIPOS_EVENTO.UNIDADE_DERROTADA: {
      const u = encontrarUnidade(estado, evento.unidadeId);
      if (u) {
        u.viva = false;
        u.hp = 0;
      }
      break;
    }
    case TIPOS_EVENTO.TERRENO_ALTERADO: {
      const cel = celulaEm(estado.mapa, evento.x, evento.y);
      if (cel) {
        const terreno = obterTerreno(evento.terrenoId || "plano");
        cel.terrenoId = terreno.id;
        cel.custo = terreno.custo;
        cel.bloqueia = terreno.bloqueia;
      }
      break;
    }
    case TIPOS_EVENTO.EXPERIENCIA_GANHA: {
      const u = encontrarUnidade(estado, evento.unidadeId);
      if (u) u.xp = evento.xpDepois;
      if (evento.fonteId != null && evento.xpConcedidaFonteDepois != null) {
        const fonte = encontrarUnidade(estado, evento.fonteId);
        if (fonte) fonte.xpConcedida = evento.xpConcedidaFonteDepois;
      }
      break;
    }
    case TIPOS_EVENTO.NIVEL_SUBIU: {
      const u = encontrarUnidade(estado, evento.unidadeId);
      if (u) {
        u.nivel = evento.nivelDepois;
        u.xp = evento.xpRestante;
        const g = evento.ganhos || {};
        if (g.hpMax) {
          u.hpMax += g.hpMax;
          u.hp = Math.min(u.hpMax, u.hp + g.hpMax);
        }
        if (g.atk) u.atk += g.atk;
        if (g.def) u.def += g.def;
        if (g.spd) u.spd += g.spd;
      }
      break;
    }
    case TIPOS_EVENTO.CAPTURA_RESOLVIDA: {
      if (evento.rngEstadoDepois != null) estado.rngEstado = evento.rngEstadoDepois;
      if (evento.sucesso) {
        const alvo = encontrarUnidade(estado, evento.alvoId);
        if (alvo) {
          if (evento.novoId && evento.novoId !== alvo.id) {
            alvo.id = evento.novoId;
          }
          alvo.equipe = "jogador";
          alvo.capturada = true;
          alvo.jaAgida = true;
          // Sob controle do jogador, a Slime Girl (e similares) podem se mover
          if (alvo.naoMove) {
            alvo.naoMove = false;
            if ((alvo.mov ?? 0) <= 0) alvo.mov = 3;
          }
        }
      }
      break;
    }
    case TIPOS_EVENTO.UNIDADES_REVELADAS: {
      const novas = evento.unidades || [];
      for (const u of novas) {
        if (estado.unidades.some((x) => x.id === u.id)) continue;
        estado.unidades.push({ ...u });
      }
      // Onda intermediária pode manter aguardaRevelacao (ex.: 2º slime no estágio 1)
      if (novas.length && !evento.manterAguardaRevelacao) {
        estado.aguardaRevelacao = false;
      }
      break;
    }
    case TIPOS_EVENTO.UNIDADE_AGIDA: {
      const u = encontrarUnidade(estado, evento.unidadeId);
      if (u) u.jaAgida = true;
      break;
    }
    case TIPOS_EVENTO.GRUPO_LIDER_DEFINIDO: {
      const ids = new Set(evento.membrosIds || []);
      for (const u of estado.unidades) {
        if (!ids.has(u.id)) continue;
        u.ehLiderGrupo = u.id === evento.liderId;
      }
      break;
    }
    case TIPOS_EVENTO.UNIDADE_PACIFICADA: {
      const alvo = encontrarUnidade(estado, evento.alvoId);
      if (alvo) {
        alvo.pacificado = true;
      }
      break;
    }
    case TIPOS_EVENTO.STATUS_APLICADO: {
      const u = encontrarUnidade(estado, evento.unidadeId);
      if (!u) break;
      if (!u.status) u.status = {};
      if (evento.status === "veneno") {
        u.status.veneno = {
          turnos: evento.turnos,
          danoPorTurno: evento.danoPorTurno ?? 1,
        };
      } else if (evento.status === "acido") {
        u.status.acido = {
          turnos: evento.turnos,
          penalidade: evento.penalidade ?? 2,
        };
      }
      break;
    }
    case TIPOS_EVENTO.STATUS_TICK: {
      const u = encontrarUnidade(estado, evento.unidadeId);
      if (!u || !u.status) break;
      if (evento.status === "veneno" && u.status.veneno) {
        if (evento.hpDepois != null) u.hp = evento.hpDepois;
        if (evento.turnosDepois > 0) {
          u.status.veneno.turnos = evento.turnosDepois;
        } else {
          delete u.status.veneno;
        }
      } else if (evento.status === "acido" && u.status.acido) {
        if (evento.turnosDepois > 0) {
          u.status.acido.turnos = evento.turnosDepois;
        } else {
          delete u.status.acido;
        }
      }
      break;
    }
    case TIPOS_EVENTO.FASE_MUDOU: {
      estado.fase = evento.fase;
      for (const u of estado.unidades) {
        if (u.equipe === evento.fase) u.jaAgida = false;
      }
      break;
    }
    case TIPOS_EVENTO.TURNO_AVANCOU: {
      estado.turno = evento.turno;
      break;
    }
    case TIPOS_EVENTO.PARTIDA_ENCERRADA: {
      estado.encerrada = true;
      estado.vencedor = evento.vencedor;
      break;
    }
    default:
      break;
  }
}

/**
 * @param {object} estadoBase
 * @param {object[]} eventos
 */
export function reaplicarEventos(estadoBase, eventos) {
  const estado = clonarProfundo(estadoBase);
  for (const ev of eventos) aplicarEvento(estado, ev);
  return estado;
}

function eventosFimSeHouver(estado) {
  const fim = verificarFim(estado);
  if (!fim) return [];
  return [
    {
      tipo: TIPOS_EVENTO.PARTIDA_ENCERRADA,
      vencedor: fim.vencedor,
    },
  ];
}

/**
 * Valida e gera eventos para um comando do jogador / sistema.
 * Não muta o estado — devolve eventos para o registro.
 *
 * @param {object} estado
 * @param {object} comando
 * @returns {{ ok: boolean, erro?: string, eventos: object[] }}
 */
export function resolverComando(estado, comando) {
  if (estado.encerrada) {
    return { ok: false, erro: "Partida encerrada", eventos: [] };
  }

  switch (comando.tipo) {
    case "mover":
      return resolverMover(estado, comando);
    case "atacar":
      return resolverAtacar(estado, comando);
    case "moverAtacar":
      return resolverMoverAtacar(estado, comando);
    case "capturar":
      return resolverCapturar(estado, comando);
    case "moverCapturar":
      return resolverMoverCapturar(estado, comando);
    case "esperar":
      return resolverEsperar(estado, comando);
    case "moverEsperar":
      return resolverMoverEsperar(estado, comando);
    case "usarItem":
      return resolverUsarItem(estado, comando);
    case "equiparItem":
      return resolverEquiparItem(estado, comando);
    case "falar":
      return resolverFalar(estado, comando);
    case "separar":
      return resolverSeparar(estado, comando);
    case "definirLider":
      return resolverDefinirLider(estado, comando);
    case "fimFase":
      return resolverFimFase(estado);
    default:
      return { ok: false, erro: "Comando desconhecido", eventos: [] };
  }
}

/**
 * Slime Girl do jogador pode acalmar slime inimigo adjacente.
 * @param {object} estado
 * @param {object} unidade
 */
export function alvosFala(estado, unidade) {
  if (!unidade?.viva) return [];
  if (unidade.classe !== "slimeGirl") return [];
  if (unidade.equipe !== "jogador") return [];
  return (estado.unidades || []).filter(
    (u) =>
      u.viva &&
      u.equipe === "inimigo" &&
      u.classe === "slime" &&
      !u.pacificado &&
      distanciaManhattan(unidade.x, unidade.y, u.x, u.y) === 1,
  );
}

/**
 * @param {object} estado
 * @param {object} comando
 */
function resolverFalar(estado, comando) {
  if (estado.fase !== "jogador" && !comando.ignorarFase) {
    return { ok: false, erro: "Não é a fase do jogador", eventos: [] };
  }
  const raw = encontrarUnidade(estado, comando.unidadeId);
  const gate = exigirLiderLivre(estado, raw);
  if (!gate.ok) return { ok: false, erro: gate.erro, eventos: [] };
  const falante = gate.lider;
  const alvo = encontrarUnidade(estado, comando.alvoId);
  if (!alvo || !alvo.viva) {
    return { ok: false, erro: "Alvo inválido", eventos: [] };
  }
  const okAlvo = alvosFala(estado, falante).some((u) => u.id === alvo.id);
  if (!okAlvo) {
    return { ok: false, erro: "Não pode falar com este alvo", eventos: [] };
  }
  return {
    ok: true,
    eventos: [
      {
        tipo: TIPOS_EVENTO.UNIDADE_PACIFICADA,
        unidadeId: falante.id,
        alvoId: alvo.id,
        nomeAlvo: alvo.nome,
      },
      ...eventosMarcarGrupoAgido(estado, falante),
    ],
  };
}

function resolverMover(estado, comando) {
  if (estado.fase !== "jogador" && !comando.ignorarFase) {
    return { ok: false, erro: "Não é a fase do jogador", eventos: [] };
  }
  const raw = encontrarUnidade(estado, comando.unidadeId);
  const gate = exigirLiderLivre(estado, raw);
  if (!gate.ok) return { ok: false, erro: gate.erro, eventos: [] };
  const unidade = gate.lider;
  if (unidade.naoMove && (unidade.x !== comando.x || unidade.y !== comando.y)) {
    return { ok: false, erro: "Esta unidade não se move", eventos: [] };
  }
  if (unidade.x === comando.x && unidade.y === comando.y) {
    return { ok: true, eventos: [] };
  }
  if (!podePararNoTile(estado, unidade, comando.x, comando.y)) {
    return { ok: false, erro: "Não pode parar neste tile", eventos: [] };
  }
  const { alcances } = calcularMovimento(estado, unidade);
  if (!alcances.has(`${comando.x},${comando.y}`)) {
    return { ok: false, erro: "Destino fora do alcance", eventos: [] };
  }
  const grupo = listarGrupoDaUnidade(estado, unidade);
  const membros = grupo.length ? grupo : [unidade];
  // Líder primeiro; o resto do stack anda junto
  const ordenados = [
    unidade,
    ...membros.filter((u) => u.id !== unidade.id),
  ];
  /** @type {object[]} */
  const eventos = [];
  for (const m of ordenados) {
    eventos.push({
      tipo: TIPOS_EVENTO.UNIDADE_MOVIDA,
      unidadeId: m.id,
      deX: m.x,
      deY: m.y,
      paraX: comando.x,
      paraY: comando.y,
      movimentoGrupo: ordenados.length > 1,
    });
  }
  eventos.push(
    ...eventosAoEmpilhar(estado, ordenados, comando.x, comando.y),
  );
  eventos.push(...eventosColetaNoTile(estado, unidade.id, comando.x, comando.y));
  return { ok: true, eventos };
}

/**
 * Coleta item de chão ao encerrar o movimento no tile (se houver slot).
 * @param {object} estado
 * @param {string} unidadeId
 * @param {number} x
 * @param {number} y
 */
function eventosColetaNoTile(estado, unidadeId, x, y) {
  const item = (estado.itensChao || []).find(
    (i) => !i.coletado && !i.ocultoCena && i.x === x && i.y === y,
  );
  if (!item) return [];
  const unidade = encontrarUnidade(estado, unidadeId);
  if (!unidade || !podeColetarItem(unidade)) return [];

  const instancia = criarInstanciaItem({
    id: `inv-${item.id}`,
    tipo: item.tipo,
    nome: item.nome,
  });
  return [
    {
      tipo: TIPOS_EVENTO.ITEM_COLETADO,
      itemId: item.id,
      unidadeId,
      tipoItem: item.tipo,
      nome: item.nome,
      instanciaId: instancia.id,
      instancia,
      x: item.x,
      y: item.y,
    },
  ];
}

/**
 * Alvos válidos de um item de cura (erva = só si; totem = alcance).
 * @param {object} estado
 * @param {object} curandeira
 * @param {string} tipoItem
 * @returns {object[]}
 */
export function alvosCura(estado, curandeira, tipoItem) {
  if (!curandeira?.viva) return [];
  const meta = obterDefItem(tipoItem);
  if (!itemEhCura(meta)) return [];
  const alcance = Number.isFinite(meta.alcanceCura) ? meta.alcanceCura : 0;
  const distFn =
    meta.metricaCura === "chebyshev"
      ? distanciaChebyshev
      : distanciaManhattan;
  const nivelMinSelf = Number.isFinite(meta.curaPropriaApartirNivel)
    ? meta.curaPropriaApartirNivel
    : 0;
  const nivelCurandeira = curandeira.nivel ?? 1;
  return (estado.unidades || []).filter((u) => {
    if (!u.viva || u.estrutura) return false;
    if (u.hp >= u.hpMax) return false;
    if (!saoAliadosDeEquipe(curandeira.equipe, u.equipe)) return false;
    if (u.id === curandeira.id && nivelCurandeira < nivelMinSelf) {
      return false;
    }
    const d = distFn(curandeira.x, curandeira.y, u.x, u.y);
    return d <= alcance;
  });
}

/**
 * Usa consumível / chave do inventário e encerra a ação da unidade.
 * @param {object} estado
 * @param {object} comando
 */
function resolverUsarItem(estado, comando) {
  if (estado.fase !== "jogador" && !comando.ignorarFase) {
    return { ok: false, erro: "Não é a fase do jogador", eventos: [] };
  }
  const raw = encontrarUnidade(estado, comando.unidadeId);
  const gate = exigirLiderLivre(estado, raw);
  if (!gate.ok) return { ok: false, erro: gate.erro, eventos: [] };
  const unidade = gate.lider;

  const itens = garantirInventario(unidade);
  let indice = comando.indiceItem;
  if (indice == null && comando.tipoItem) {
    indice = itens.findIndex((i) => i.tipo === comando.tipoItem);
  }
  if (indice == null || indice < 0 || indice >= itens.length) {
    return { ok: false, erro: "Item não encontrado no inventário", eventos: [] };
  }

  const instancia = itens[indice];
  const meta = obterDefItem(instancia.tipo);
  if (!meta || !itemPodeSerUsado(meta)) {
    return { ok: false, erro: "Item não pode ser usado", eventos: [] };
  }
  if (
    instancia.tipo === TIPOS_ITEM.RELOGIO_TEMPORAL &&
    estado.timelineDesbloqueada
  ) {
    return { ok: false, erro: "Linha do tempo já ativa", eventos: [] };
  }

  let alvo = unidade;
  if (itemEhCura(meta)) {
    const candidatos = alvosCura(estado, unidade, instancia.tipo);
    if (!candidatos.length) {
      return { ok: false, erro: "Nenhum alvo para curar", eventos: [] };
    }
    const alvoId = comando.alvoId || unidade.id;
    alvo = candidatos.find((u) => u.id === alvoId) || null;
    if (!alvo) {
      return { ok: false, erro: "Alvo de cura inválido", eventos: [] };
    }
  }

  const fantasma = { hp: alvo.hp, hpMax: alvo.hpMax };
  const efeito = aplicarEfeitoItem(fantasma, instancia, {
    timelineDesbloqueada: estado.timelineDesbloqueada,
  });
  if (!efeito) {
    return { ok: false, erro: "Não foi possível usar o item", eventos: [] };
  }

  const consumir = efeito.consumir !== false;
  return {
    ok: true,
    eventos: [
      {
        tipo: TIPOS_EVENTO.ITEM_USADO,
        unidadeId: unidade.id,
        alvoId: alvo.id,
        indiceItem: indice,
        instanciaId: instancia.id,
        tipoItem: instancia.tipo,
        nome: instancia.nome,
        cura: efeito.cura ?? 0,
        hpAntes: efeito.hpAntes,
        hpDepois: efeito.hpDepois,
        consumir,
        desbloqueiaTimeline: Boolean(efeito.desbloqueiaTimeline),
      },
      ...eventosMarcarGrupoAgido(estado, unidade),
    ],
  };
}

/**
 * Equipa arma do inventário (não consome slot nem ação).
 * @param {object} estado
 * @param {object} comando
 */
function resolverEquiparItem(estado, comando) {
  if (estado.fase !== "jogador" && !comando.ignorarFase) {
    return { ok: false, erro: "Não é a fase do jogador", eventos: [] };
  }
  const unidade = encontrarUnidade(estado, comando.unidadeId);
  if (!unidade || !unidade.viva) {
    return { ok: false, erro: "Unidade inválida", eventos: [] };
  }

  const itens = garantirInventario(unidade);
  const indice = comando.indiceItem;
  if (indice == null || indice < 0 || indice >= itens.length) {
    return { ok: false, erro: "Item não encontrado no inventário", eventos: [] };
  }

  const instancia = itens[indice];
  const meta = obterDefItem(instancia.tipo);
  if (!meta || meta.categoria !== "arma") {
    return { ok: false, erro: "Só armas podem ser equipadas", eventos: [] };
  }
  if (unidade.armaEquipada === instancia.tipo) {
    return { ok: false, erro: "Arma já equipada", eventos: [] };
  }

  return {
    ok: true,
    eventos: [
      {
        tipo: TIPOS_EVENTO.ITEM_EQUIPADO,
        unidadeId: unidade.id,
        indiceItem: indice,
        instanciaId: instancia.id,
        tipoItem: instancia.tipo,
        nome: instancia.nome,
        armaAnterior: unidade.armaEquipada ?? null,
        armaNomeAnterior: unidade.armaNome ?? null,
      },
    ],
  };
}

function resolverAtacar(estado, comando) {
  const raw = encontrarUnidade(estado, comando.unidadeId);
  const gate = exigirLiderLivre(estado, raw);
  if (!gate.ok) return { ok: false, erro: gate.erro, eventos: [] };
  const unidade = gate.lider;
  const alvo = encontrarUnidade(estado, comando.alvoId);
  if (!alvo || !alvo.viva) {
    return { ok: false, erro: "Alvo inválido", eventos: [] };
  }
  if (!saoHostis(unidade, alvo)) {
    return { ok: false, erro: "Não pode atacar aliado", eventos: [] };
  }
  const alcance = alcanceAtaqueEfetivo(unidade);
  const dist = distanciaManhattan(unidade.x, unidade.y, alvo.x, alvo.y);
  if (dist < alcance.min || dist > alcance.max) {
    return { ok: false, erro: "Fora do alcance de ataque", eventos: [] };
  }

  const rng = obterRng(estado);
  const opcoesAtaque = {
    estado,
    ...(comando.hpMinimoRestante != null
      ? { hpMinimoRestante: comando.hpMinimoRestante }
      : {}),
  };
  const eventosCombate = resolverAtaqueComApoio(
    estado,
    unidade,
    alvo,
    rng,
    opcoesAtaque,
  );
  const rngDepois = rng.finalizar();
  // Um único carimbo de RNG no último dano do combo (principal + apoios)
  for (let i = eventosCombate.length - 1; i >= 0; i--) {
    const ev = eventosCombate[i];
    if (ev.tipo === TIPOS_EVENTO.DANO_APLICADO) {
      ev.rngEstadoDepois = rngDepois;
      break;
    }
  }

  // Simula hp para verificar fim
  const estadoTmp = clonarProfundo(estado);
  for (const ev of eventosCombate) aplicarEvento(estadoTmp, ev);
  const eventos = [
    ...eventosCombate,
    ...eventosMarcarGrupoAgido(estado, unidade),
    ...eventosFimSeHouver(estadoTmp),
  ];
  return { ok: true, eventos };
}

function resolverMoverAtacar(estado, comando) {
  const mov = resolverMover(estado, {
    tipo: "mover",
    unidadeId: comando.unidadeId,
    x: comando.x,
    y: comando.y,
    ignorarFase: comando.ignorarFase,
  });
  if (!mov.ok) return mov;

  const estadoApos = clonarProfundo(estado);
  for (const ev of mov.eventos) aplicarEvento(estadoApos, ev);

  const atk = resolverAtacar(estadoApos, {
    tipo: "atacar",
    unidadeId: comando.unidadeId,
    alvoId: comando.alvoId,
    hpMinimoRestante: comando.hpMinimoRestante,
  });
  if (!atk.ok) return atk;
  return { ok: true, eventos: [...mov.eventos, ...atk.eventos] };
}

function resolverCapturar(estado, comando) {
  const raw = encontrarUnidade(estado, comando.unidadeId);
  const gate = exigirLiderLivre(estado, raw);
  if (!gate.ok) return { ok: false, erro: gate.erro, eventos: [] };
  const unidade = gate.lider;
  const alvo = encontrarUnidade(estado, comando.alvoId);
  if (!alvo || !alvo.viva) {
    return { ok: false, erro: "Alvo inválido", eventos: [] };
  }
  if (alvo.equipe !== "inimigo") {
    return { ok: false, erro: "Só dá para capturar inimigos", eventos: [] };
  }
  if (alvo.capturavel === false) {
    return { ok: false, erro: "Este alvo não pode ser capturado", eventos: [] };
  }
  if (!podeTentarCapturaAgora(estado, unidade)) {
    return { ok: false, erro: "Captura indisponível", eventos: [] };
  }
  const dist = distanciaManhattan(unidade.x, unidade.y, alvo.x, alvo.y);
  if (dist < unidade.alcanceMin || dist > unidade.alcanceMax) {
    return { ok: false, erro: "Fora do alcance de captura", eventos: [] };
  }

  const chance = chanceCaptura(alvo, unidade);
  const rng = obterRng(estado);
  const sucesso = testarChance(rng, chance);
  const rngDepois = rng.finalizar();

  let novoId = null;
  if (sucesso) {
    novoId = `cap_${alvo.id}`;
    let n = 2;
    while (estado.unidades.some((u) => u.id === novoId)) {
      novoId = `cap_${alvo.id}_${n++}`;
    }
  }

  const eventoCaptura = {
    tipo: TIPOS_EVENTO.CAPTURA_RESOLVIDA,
    capturadorId: unidade.id,
    alvoId: alvo.id,
    novoId,
    chance,
    sucesso,
    rngEstadoDepois: rngDepois,
  };

  const eventosAgidas = eventosMarcarGrupoAgido(estado, unidade);
  const estadoTmp = clonarProfundo(estado);
  aplicarEvento(estadoTmp, eventoCaptura);
  for (const ev of eventosAgidas) aplicarEvento(estadoTmp, ev);

  return {
    ok: true,
    eventos: [
      eventoCaptura,
      ...eventosAgidas,
      ...eventosFimSeHouver(estadoTmp),
    ],
  };
}

function resolverMoverCapturar(estado, comando) {
  const mov = resolverMover(estado, {
    tipo: "mover",
    unidadeId: comando.unidadeId,
    x: comando.x,
    y: comando.y,
    ignorarFase: comando.ignorarFase,
  });
  if (!mov.ok) return mov;

  const estadoApos = clonarProfundo(estado);
  for (const ev of mov.eventos) aplicarEvento(estadoApos, ev);

  const cap = resolverCapturar(estadoApos, {
    tipo: "capturar",
    unidadeId: comando.unidadeId,
    alvoId: comando.alvoId,
  });
  if (!cap.ok) return cap;
  return { ok: true, eventos: [...mov.eventos, ...cap.eventos] };
}

function resolverEsperar(estado, comando) {
  const unidade = encontrarUnidade(estado, comando.unidadeId);
  if (!unidade?.viva) {
    return { ok: false, erro: "Unidade inválida", eventos: [] };
  }
  const lider = liderDoGrupo(estado, unidade) || unidade;
  // Líder encerra o turno do stack inteiro
  if (lider.id === unidade.id) {
    if (lider.jaAgida) {
      return { ok: false, erro: "Unidade já agiu", eventos: [] };
    }
    return {
      ok: true,
      eventos: eventosMarcarGrupoAgido(estado, lider),
    };
  }
  // Passageiro (ex.: acabou de empilhar): só gasta a própria ação
  if (unidade.jaAgida) {
    return { ok: false, erro: "Unidade já agiu", eventos: [] };
  }
  return {
    ok: true,
    eventos: [{ tipo: TIPOS_EVENTO.UNIDADE_AGIDA, unidadeId: unidade.id }],
  };
}

function resolverMoverEsperar(estado, comando) {
  const mov = resolverMover(estado, {
    tipo: "mover",
    unidadeId: comando.unidadeId,
    x: comando.x,
    y: comando.y,
    ignorarFase: comando.ignorarFase,
  });
  if (!mov.ok) return mov;
  const estadoApos = clonarProfundo(estado);
  for (const ev of mov.eventos) aplicarEvento(estadoApos, ev);
  const esp = resolverEsperar(estadoApos, { tipo: "esperar", unidadeId: comando.unidadeId });
  if (!esp.ok) return esp;
  return { ok: true, eventos: [...mov.eventos, ...esp.eventos] };
}

/**
 * Ejeta um membro do stack para um ortogonal escolhido.
 * Não consome a ação.
 * comando: { unidadeId, alvoId, x, y }
 */
function resolverSeparar(estado, comando) {
  if (estado.fase !== "jogador" && !comando.ignorarFase) {
    return { ok: false, erro: "Não é a fase do jogador", eventos: [] };
  }
  const raw = encontrarUnidade(estado, comando.unidadeId);
  const gate = exigirLiderLivre(estado, raw);
  if (!gate.ok) return { ok: false, erro: gate.erro, eventos: [] };
  const lead = gate.lider;
  const alvo = encontrarUnidade(estado, comando.alvoId);
  if (!alvo || !alvo.viva) {
    return { ok: false, erro: "Alvo inválido", eventos: [] };
  }
  const grupo = listarGrupoDaUnidade(estado, lead);
  if (grupo.length < 2) {
    return { ok: false, erro: "Nada para separar", eventos: [] };
  }
  if (!grupo.some((u) => u.id === alvo.id)) {
    return { ok: false, erro: "Alvo fora do grupo", eventos: [] };
  }
  const destX = comando.x | 0;
  const destY = comando.y | 0;
  const dx = Math.abs(destX - (lead.x | 0));
  const dy = Math.abs(destY - (lead.y | 0));
  if (dx + dy !== 1) {
    return { ok: false, erro: "Destino não é ortogonal", eventos: [] };
  }
  if (!podePararSozinhoNoTile(estado, alvo, destX, destY)) {
    return { ok: false, erro: "Não pode separar neste tile", eventos: [] };
  }
  return {
    ok: true,
    eventos: [
      {
        tipo: TIPOS_EVENTO.UNIDADE_MOVIDA,
        unidadeId: alvo.id,
        deX: alvo.x,
        deY: alvo.y,
        paraX: destX,
        paraY: destY,
      },
      ...eventosAposSeparar(estado, alvo, destX, destY),
    ],
  };
}

/**
 * Promove um membro a líder do stack (não consome ação).
 * @param {object} estado
 * @param {object} comando
 */
function resolverDefinirLider(estado, comando) {
  if (estado.fase !== "jogador" && !comando.ignorarFase) {
    return { ok: false, erro: "Não é a fase do jogador", eventos: [] };
  }
  const novo = encontrarUnidade(estado, comando.alvoId || comando.unidadeId);
  if (!novo?.viva) {
    return { ok: false, erro: "Unidade inválida", eventos: [] };
  }
  if (grupoEstaAgido(estado, novo)) {
    return { ok: false, erro: "Grupo já agiu", eventos: [] };
  }
  const grupo = listarGrupoDaUnidade(estado, novo);
  if (grupo.length < 2) {
    return { ok: false, erro: "Precisa de um grupo", eventos: [] };
  }
  const eventos = eventosDefinirLider(estado, novo.id);
  if (!eventos.length) {
    return { ok: true, eventos: [] };
  }
  return { ok: true, eventos };
}

/**
 * @param {object} estado
 * @param {string} fase
 * @param {string} [de]
 * @returns {object[]}
 */
function eventosMudancaFaseComStatus(estado, fase, de) {
  const eventos = [{ tipo: TIPOS_EVENTO.FASE_MUDOU, fase, de }];
  const tmp = clonarProfundo(estado);
  aplicarEvento(tmp, eventos[0]);
  for (const ev of eventosTickStatusNaFase(tmp, fase)) {
    eventos.push(ev);
    aplicarEvento(tmp, ev);
  }
  return eventos;
}

/**
 * Sem inimigos: avança o turno e volta direto à fase do jogador (sem banner inimigo).
 * @param {object} estado
 * @param {string} deFase
 * @returns {object[]}
 */
function eventosPularFaseInimiga(estado, deFase) {
  const eventos = [];
  const cursor = clonarProfundo(estado);
  const novoTurno = cursor.turno + 1;
  const evTurno = { tipo: TIPOS_EVENTO.TURNO_AVANCOU, turno: novoTurno };
  eventos.push(evTurno);
  aplicarEvento(cursor, evTurno);

  for (const ev of eventosInvocacaoNoTurno(cursor, novoTurno)) {
    eventos.push(ev);
    aplicarEvento(cursor, ev);
  }

  for (const ev of eventosMudancaFaseComStatus(cursor, "jogador", deFase)) {
    eventos.push(ev);
  }
  return eventos;
}

function resolverFimFase(estado) {
  if (estado.fase !== "jogador") {
    return { ok: false, erro: "Só o jogador encerra a fase manualmente", eventos: [] };
  }
  if (temAliadoNpcVivo(estado)) {
    return {
      ok: true,
      eventos: eventosMudancaFaseComStatus(estado, "aliado", "jogador"),
    };
  }
  // Sem inimigos em campo → pula fase inimiga (ex.: aguardando revelação)
  if (!temInimigoNpcVivo(estado)) {
    return { ok: true, eventos: eventosPularFaseInimiga(estado, "jogador") };
  }
  return {
    ok: true,
    eventos: eventosMudancaFaseComStatus(estado, "inimigo", "jogador"),
  };
}

/**
 * @param {object} estado
 * @param {object[]} plano
 */
function executarPlanoIa(estado, plano) {
  const eventos = [];
  let cursor = clonarProfundo(estado);

  for (const acao of plano) {
    const resultado = resolverComando(cursor, { ...acao, ignorarFase: true });
    if (!resultado.ok) continue;
    for (const ev of resultado.eventos) {
      eventos.push(ev);
      aplicarEvento(cursor, ev);
    }
    if (cursor.encerrada) {
      return { ok: true, eventos, cursor };
    }
  }
  return { ok: true, eventos, cursor };
}

/**
 * Fase do aliado NPC (após fim da fase do jogador, se houver aliados).
 * @param {object} estado
 */
export function resolverFaseAliadaCompleta(estado) {
  if (estado.encerrada) return { ok: true, eventos: [] };
  if (estado.fase !== "aliado") {
    return { ok: false, erro: "Não é a fase aliada", eventos: [] };
  }

  const plano = planejarFaseAliada(estado);
  const { eventos, cursor } = executarPlanoIa(estado, plano);
  if (cursor.encerrada) return { ok: true, eventos };

  if (!temInimigoNpcVivo(cursor)) {
    for (const ev of eventosPularFaseInimiga(cursor, "aliado")) {
      eventos.push(ev);
    }
    return { ok: true, eventos };
  }

  for (const ev of eventosMudancaFaseComStatus(cursor, "inimigo", "aliado")) {
    eventos.push(ev);
  }
  return { ok: true, eventos };
}

/**
 * Executa a fase inimiga completa a partir do estado atual (após FASE_MUDOU inimigo).
 * @param {object} estado
 */
export function resolverFaseInimigaCompleta(estado) {
  if (estado.encerrada) return { ok: true, eventos: [] };
  if (estado.fase !== "inimigo") {
    return { ok: false, erro: "Não é a fase inimiga", eventos: [] };
  }

  // Segurança: entrou em fase inimiga sem inimigos → só avança o turno
  if (!temInimigoNpcVivo(estado)) {
    return { ok: true, eventos: eventosPularFaseInimiga(estado, "inimigo") };
  }

  const plano = planejarFaseInimiga(estado);
  const { eventos, cursor } = executarPlanoIa(estado, plano);
  if (cursor.encerrada) return { ok: true, eventos };

  const novoTurno = cursor.turno + 1;
  eventos.push({ tipo: TIPOS_EVENTO.TURNO_AVANCOU, turno: novoTurno });
  aplicarEvento(cursor, eventos[eventos.length - 1]);

  const spawns = eventosInvocacaoNoTurno(cursor, novoTurno);
  for (const ev of spawns) {
    eventos.push(ev);
    aplicarEvento(cursor, ev);
  }

  for (const ev of eventosMudancaFaseComStatus(cursor, "jogador", "inimigo")) {
    eventos.push(ev);
  }
  return { ok: true, eventos };
}

/**
 * Helpers de consulta para a UI.
 */
export function obterUnidadesEm(estado, x, y) {
  return (estado.unidades || [])
    .filter(
      (u) =>
        u.viva &&
        !u.ocultaAteCena &&
        !u.estrutura &&
        (u.x | 0) === (x | 0) &&
        (u.y | 0) === (y | 0),
    )
    .sort((a, b) => String(a.id).localeCompare(String(b.id)));
}

export function obterUnidadeEm(estado, x, y) {
  const pecas = obterUnidadesEm(estado, x, y);
  if (pecas.length) return pecas[0];
  return (
    (estado.unidades || []).find(
      (u) =>
        u.viva &&
        !u.ocultaAteCena &&
        (u.x | 0) === (x | 0) &&
        (u.y | 0) === (y | 0),
    ) || null
  );
}

export function podeAgir(estado, unidade) {
  return podeAgirNoGrupo(estado, unidade);
}

/**
 * Inimigos que o debug pode eliminar sem tocar em emboscada oculta / estruturas.
 * @param {object} estado
 */
export function listarInimigosEliminaveis(estado) {
  return (estado?.unidades || []).filter(
    (u) =>
      u.viva &&
      u.equipe === "inimigo" &&
      !u.estrutura &&
      !u.ocultaAteCena,
  );
}

/**
 * Eventos para derrotar todos os inimigos visíveis (replay-safe + XP).
 * @param {object} estado
 * @returns {{ ok: boolean, erro?: string, eventos: object[] }}
 */
export function eventosEliminarInimigosVisiveis(estado) {
  if (estado?.encerrada) {
    return { ok: false, erro: "Partida encerrada", eventos: [] };
  }
  const alvos = listarInimigosEliminaveis(estado);
  if (!alvos.length) {
    return { ok: true, eventos: [] };
  }

  const heroiId =
    encontrarUnidade(estado, "j1")?.id ||
    (estado.unidades || []).find(
      (u) => u.viva && u.equipe === "jogador" && !u.estrutura,
    )?.id ||
    null;

  const cursor = clonarProfundo(estado);
  const rng = obterRng(cursor);
  /** @type {object[]} */
  const eventos = [];

  for (const amostra of alvos) {
    const alvo = encontrarUnidade(cursor, amostra.id);
    if (!alvo?.viva) continue;
    const atacante = heroiId ? encontrarUnidade(cursor, heroiId) : null;
    const hpAntes = alvo.hp | 0;
    const evDano = {
      tipo: TIPOS_EVENTO.DANO_APLICADO,
      atacanteId: atacante?.id ?? null,
      defensorId: alvo.id,
      dano: hpAntes,
      critico: false,
      hpAntes,
      hpDepois: 0,
    };
    const evDerrota = {
      tipo: TIPOS_EVENTO.UNIDADE_DERROTADA,
      unidadeId: alvo.id,
      classe: alvo.classe || null,
    };
    eventos.push(evDano, evDerrota);
    aplicarEvento(cursor, evDano);
    aplicarEvento(cursor, evDerrota);

    if (atacante) {
      const xpEvs = eventosPorAtaque(
        atacante,
        alvo,
        { matou: true },
        rng,
        cursor,
      );
      for (const ev of xpEvs) {
        eventos.push(ev);
        aplicarEvento(cursor, ev);
      }
    }
  }

  const rngDepois = rng.finalizar();
  for (let i = eventos.length - 1; i >= 0; i--) {
    if (eventos[i].tipo === TIPOS_EVENTO.DANO_APLICADO) {
      eventos[i].rngEstadoDepois = rngDepois;
      break;
    }
  }
  cursor.rngEstado = rngDepois;
  eventos.push(...eventosFimSeHouver(cursor));
  return { ok: true, eventos };
}

export { calcularMovimento, calcularAlcanceAtaque };
