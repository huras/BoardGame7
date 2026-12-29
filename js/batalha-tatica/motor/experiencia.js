import { TIPOS_EVENTO } from "../historico/tipos-evento.js";
import {
  FRACAO_AURA_XP_PROTAGONISTA,
  RAIO_AURA_XP_PROTAGONISTA,
  XP_POR_NIVEL,
} from "../params.js";
import { CLASSES } from "../dados/unidades.js";
import { ganhosPiso, rolarGanhosNivel } from "./crescimento.js";
import { escolherFalaNivel } from "../dados/dialogos-nivel.js";
import { distanciaManhattan } from "../utilitarios.js";

/**
 * XP para subir do nível atual → próximo.
 * Nv.1→2: 100 (1 slime), 2→3: 200 (2), 3→4: 300 (3)…
 * @param {number} nivel
 */
export function xpNecessarioParaSubir(nivel) {
  return XP_POR_NIVEL * Math.max(1, nivel || 1);
}

/**
 * Eventos de XP / level-up para uma unidade (qualquer equipe amiga).
 * @param {object} unidade
 * @param {number} xpGanha
 * @param {{
 *   fonteId?: string | null,
 *   xpGolpe?: number,
 *   xpBonusDerrota?: number,
 *   matou?: boolean,
 *   xpConcedidaFonteDepois?: number | null,
 *   auraDe?: string | null,
 * }} [meta]
 * @param {() => number} [rng]
 * @returns {object[]}
 */
export function eventosGanhoXp(unidade, xpGanha, meta = {}, rng, estado = null) {
  if (!unidade || xpGanha <= 0) return [];
  // Sem elegibilidade de lore, não gera XP/nível (equipamento é o outro caminho)
  if (estado && !podeReceberXpNivel(unidade, estado)) return [];

  const xpAntes = unidade.xp ?? 0;
  let xp = xpAntes + xpGanha;
  let nivel = unidade.nivel ?? 1;

  /** @type {object[]} */
  const eventos = [
    {
      tipo: TIPOS_EVENTO.EXPERIENCIA_GANHA,
      unidadeId: unidade.id,
      fonteId: meta.fonteId ?? null,
      xpGanha,
      xpGolpe: meta.xpGolpe ?? xpGanha,
      xpBonusDerrota: meta.xpBonusDerrota ?? 0,
      matou: Boolean(meta.matou),
      xpAntes,
      xpDepois: xp,
      xpConcedidaFonteDepois: meta.xpConcedidaFonteDepois,
      auraDe: meta.auraDe ?? null,
    },
  ];

  while (xp >= xpNecessarioParaSubir(nivel)) {
    xp -= xpNecessarioParaSubir(nivel);
    const nivelAntes = nivel;
    nivel += 1;
    const rolagem = rng
      ? rolarGanhosNivel(unidade, rng)
      : {
          ganhos: ganhosPiso(unidade),
          detalhe: {},
        };
    const fala = escolherFalaNivel(unidade, rng);
    eventos.push({
      tipo: TIPOS_EVENTO.NIVEL_SUBIU,
      unidadeId: unidade.id,
      nivelAntes,
      nivelDepois: nivel,
      xpRestante: xp,
      ganhos: rolagem.ganhos,
      detalhe: rolagem.detalhe,
      falaNivel: fala,
      auraDe: meta.auraDe ?? null,
    });
  }

  return eventos;
}

/**
 * Protagonista / Isekai Yuusha no estado.
 * @param {object} [estado]
 */
export function obterProtagonista(estado) {
  return (estado?.unidades || []).find((u) => u.id === "j1" && u.viva) || null;
}

/**
 * Lore: só sobe de nível com marca da Rainha Demônio, ou perto de um
 * Isekai Yuusha (j1) / ser superior. Sem isso, força vem de equipamento.
 * @param {object} unidade
 * @param {object} [estado]
 */
export function podeReceberXpNivel(unidade, estado = null) {
  if (!unidade?.viva) return false;
  if (unidade.estrutura) return false;
  // Yuusha / protagonista
  if (unidade.id === "j1") return true;
  // Marcados pela Rainha Demônio (rivais etc.)
  if (unidade.marcaRainhaDemonio) return true;
  const hero = obterProtagonista(estado);
  if (!hero) return false;
  if (unidade.espiando) return true;
  const dist = distanciaManhattan(hero.x, hero.y, unidade.x, unidade.y);
  return dist <= RAIO_AURA_XP_PROTAGONISTA;
}

/**
 * Entidade não-hostil no raio da aura do protagonista (ou espiando).
 * @param {object} protagonista
 * @param {object} unidade
 */
function elegivelAuraXp(protagonista, unidade) {
  if (!unidade?.viva || !protagonista) return false;
  if (unidade.id === protagonista.id) return false;
  if (unidade.estrutura) return false;
  if (unidade.equipe === "inimigo") return false;
  if (unidade.espiando) return true;
  const dist = distanciaManhattan(
    protagonista.x,
    protagonista.y,
    unidade.x,
    unidade.y,
  );
  return dist <= RAIO_AURA_XP_PROTAGONISTA;
}

/**
 * XP por golpe; no kill completa a recompensa total do inimigo (xpDerrota),
 * então 1 slime sempre vale 100 XP no total (mesmo one-shot).
 * Aura do protagonista: aliados/não-hostis próximos recebem 25%.
 *
 * @param {object} atacante
 * @param {object} alvo
 * @param {{ matou: boolean }} opcoes
 * @param {() => number} [rng]
 * @param {object} [estado]
 * @returns {object[]}
 */
export function eventosPorAtaque(atacante, alvo, { matou }, rng, estado) {
  if (!atacante || atacante.equipe !== "jogador") return [];

  const classeAlvo = CLASSES[alvo.classe] || {};
  const xpGolpe = alvo.xpGolpe ?? classeAlvo.xpGolpe ?? 15;
  const xpRecompensa =
    alvo.xpDerrota ?? classeAlvo.xpDerrota ?? XP_POR_NIVEL;
  const xpJa = alvo.xpConcedida ?? 0;

  let xpGanha;
  let xpBonusDerrota = 0;
  if (matou) {
    xpGanha = Math.max(0, xpRecompensa - xpJa);
    xpBonusDerrota = Math.max(0, xpGanha - Math.min(xpGolpe, xpGanha));
  } else {
    xpGanha = Math.min(xpGolpe, Math.max(0, xpRecompensa - xpJa));
  }
  if (xpGanha <= 0) return [];

  const xpConcedidaFonteDepois = xpJa + xpGanha;
  /** @type {object[]} */
  const eventos = eventosGanhoXp(
    atacante,
    xpGanha,
    {
      fonteId: alvo.id,
      xpGolpe: matou ? Math.min(xpGolpe, xpGanha) : xpGanha,
      xpBonusDerrota,
      matou: Boolean(matou),
      xpConcedidaFonteDepois,
    },
    rng,
    estado,
  );

  // Aura: só o protagonista (Yuusha) espalha XP para não-hostis próximos
  if (atacante.id === "j1" && estado?.unidades) {
    const xpAura = Math.floor(xpGanha * FRACAO_AURA_XP_PROTAGONISTA);
    if (xpAura > 0) {
      for (const u of estado.unidades) {
        if (!elegivelAuraXp(atacante, u)) continue;
        if (!podeReceberXpNivel(u, estado)) continue;
        eventos.push(
          ...eventosGanhoXp(
            u,
            xpAura,
            {
              fonteId: alvo.id,
              xpGolpe: xpAura,
              xpBonusDerrota: 0,
              matou: false,
              auraDe: atacante.id,
            },
            rng,
            estado,
          ),
        );
      }
    }
  }

  return eventos;
}

/** @deprecated use eventosPorAtaque */
export function eventosPorDerrota(atacante, derrotado, rng, estado) {
  return eventosPorAtaque(atacante, derrotado, { matou: true }, rng, estado);
}
