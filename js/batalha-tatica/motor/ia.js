import { alcanceAtaqueEfetivo } from "../dados/itens.js";
import { chaveCelula, distanciaManhattan } from "../utilitarios.js";
import {
  calcularAlcanceAtaque,
  calcularMovimento,
  mapaDistanciasAndaveis,
} from "./caminho.js";
import {
  estimarDanoComApoio,
  montarIndiceUnidadesPorCelula,
} from "./combate.js";
import { equipesAlvoDe, saoHostis, unidadesVivasDasEquipes } from "./equipes.js";

/**
 * @param {object} unidade
 * @param {object[]} alvos
 */
function filtrarAlvosPreferidos(unidade, alvos) {
  if (!unidade.iaSomenteClasses?.length) return alvos;
  const set = new Set(unidade.iaSomenteClasses);
  return alvos.filter((a) => set.has(a.classe));
}

/**
 * Prefere unidades vivas; só sitia estrutura se não houver ninguém andável.
 * @param {object[]} alvos
 */
function priorizarAlvosVivos(alvos) {
  const vivos = alvos.filter((a) => !a.estrutura);
  return vivos.length ? vivos : alvos;
}

/**
 * @param {object} unidade
 * @param {object} alvo
 */
function bonusAlvoPreferido(unidade, alvo) {
  if (unidade.iaAlvoIdPreferido && alvo?.id === unidade.iaAlvoIdPreferido) {
    return 1000;
  }
  return 0;
}

/**
 * Alvo preferido vivo na lista, se houver.
 * @param {object} unidade
 * @param {object[]} alvos
 */
function alvoPreferidoEm(unidade, alvos) {
  if (!unidade.iaAlvoIdPreferido) return null;
  return alvos.find((a) => a.id === unidade.iaAlvoIdPreferido) || null;
}

/**
 * IA genérica: ataca equipes hostis; respeita naoMove, iaReativa e iaSomenteClasses.
 * Perseguição usa distância andável (respeita muro/portão), não Manhattan cru.
 * @param {object} estado
 * @param {object} unidade
 * @returns {{ tipo: string, unidadeId: string, x?: number, y?: number, alvoId?: string } | null}
 */
export function escolherAcaoIa(estado, unidade) {
  if (!unidade.viva || unidade.jaAgida) return null;
  // Slimes acalmados / observadoras (ex.: Chefe no estágio 5) não agem
  if (unidade.pacificado || unidade.somenteObserva) {
    return { tipo: "esperar", unidadeId: unidade.id };
  }

  const alvosEquipes = equipesAlvoDe(unidade.equipe);
  const alvosBrutos = filtrarAlvosPreferidos(
    unidade,
    unidadesVivasDasEquipes(estado, alvosEquipes),
  );
  const alvosVivos = priorizarAlvosVivos(alvosBrutos);
  if (!alvosVivos.length) {
    return { tipo: "esperar", unidadeId: unidade.id };
  }

  // Segura a onda final (rivais + lobos-guarda) enquanto a onda marcada viver
  const segurando = Boolean(
    unidade.segurarEnquantoMarcador &&
      estado.unidades.some(
        (u) =>
          u.viva &&
          !u.estrutura &&
          u.equipe === unidade.equipe &&
          u.marcadorOnda === unidade.segurarEnquantoMarcador,
      ),
  );

  // Estratégia da IA: naoMove = fica no tile (ex.: Slime Girl inimiga / onda em espera)
  const naoMove =
    Boolean(unidade.naoMove) || (unidade.mov ?? 0) <= 0 || segurando;
  const indiceCelulas = montarIndiceUnidadesPorCelula(estado.unidades);
  const soEstrutura = alvosVivos.every((a) => a.estrutura);

  if (naoMove) {
    const alcance = alcanceAtaqueEfetivo(unidade);
    const { alvos } = calcularAlcanceAtaque(
      estado,
      unidade.x,
      unidade.y,
      alcance.min,
      alcance.max,
      unidade.equipe,
    );
    let hostis = filtrarAlvosPreferidos(
      unidade,
      alvos.filter((a) => saoHostis(unidade, a)),
    );
    hostis = priorizarAlvosVivos(hostis);
    if (!hostis.length) {
      return { tipo: "esperar", unidadeId: unidade.id };
    }
    hostis.sort((a, b) => {
      const pref =
        bonusAlvoPreferido(unidade, b) - bonusAlvoPreferido(unidade, a);
      if (pref) return pref;
      const da = estimarDanoComApoio(
        estado,
        unidade,
        a,
        unidade.x,
        unidade.y,
        indiceCelulas,
      );
      const db = estimarDanoComApoio(
        estado,
        unidade,
        b,
        unidade.x,
        unidade.y,
        indiceCelulas,
      );
      return db - da || a.hp - b.hp;
    });
    return {
      tipo: "atacar",
      unidadeId: unidade.id,
      alvoId: hostis[0].id,
    };
  }

  const { alcances } = calcularMovimento(estado, unidade);

  /** @type {{ score: number, x: number, y: number, alvo: object }[]} */
  const candidatas = [];

  const alcanceAtk = alcanceAtaqueEfetivo(unidade);
  for (const [chave] of alcances) {
    const [x, y] = chave.split(",").map(Number);
    const { alvos } = calcularAlcanceAtaque(
      estado,
      x,
      y,
      alcanceAtk.min,
      alcanceAtk.max,
      unidade.equipe,
    );
    for (const alvo of alvos) {
      if (!saoHostis(unidade, alvo)) continue;
      if (alvo.estrutura && !soEstrutura) continue;
      if (
        unidade.iaSomenteClasses?.length &&
        !unidade.iaSomenteClasses.includes(alvo.classe)
      ) {
        continue;
      }
      const danoEst = estimarDanoComApoio(
        estado,
        unidade,
        alvo,
        x,
        y,
        indiceCelulas,
      );
      const distAlvo = distanciaManhattan(x, y, alvo.x, alvo.y);
      const score =
        danoEst * 10 +
        (alvo.hpMax - alvo.hp) -
        distanciaManhattan(x, y, unidade.x, unidade.y) -
        distAlvo * 4 +
        (danoEst >= alvo.hp ? 35 : 0) +
        bonusAlvoPreferido(unidade, alvo);
      candidatas.push({ score, x, y, alvo });
    }
  }

  if (candidatas.length) {
    candidatas.sort((a, b) => b.score - a.score);
    const melhor = candidatas[0];
    return {
      tipo: "moverAtacar",
      unidadeId: unidade.id,
      x: melhor.x,
      y: melhor.y,
      alvoId: melhor.alvo.id,
    };
  }

  // Reativa: sem alvo no alcance de mov+atk → fica parado (não persegue)
  if (unidade.iaReativa) {
    return { tipo: "esperar", unidadeId: unidade.id };
  }

  // Perseguição: alvo preferido (ex.: Chefe) ou o mais perto andável
  const distDeSi = mapaDistanciasAndaveis(
    estado,
    unidade.x,
    unidade.y,
    unidade,
  );
  let alvoProx = null;
  let distMin = Infinity;
  const preferido = alvoPreferidoEm(unidade, alvosVivos);
  if (preferido) {
    const dPref =
      distDeSi.get(chaveCelula(preferido.x, preferido.y)) ??
      distanciaManhattan(unidade.x, unidade.y, preferido.x, preferido.y);
    alvoProx = preferido;
    distMin = dPref;
  } else {
    for (const a of alvosVivos) {
      const d = distDeSi.get(chaveCelula(a.x, a.y));
      if (d == null) continue;
      if (d < distMin) {
        distMin = d;
        alvoProx = a;
      }
    }
  }
  if (!alvoProx) {
    // Fallback Manhattan se o mapa andável não alcança (raro)
    alvoProx = alvosVivos[0];
    distMin = distanciaManhattan(
      unidade.x,
      unidade.y,
      alvoProx.x,
      alvoProx.y,
    );
    for (const a of alvosVivos) {
      const d = distanciaManhattan(unidade.x, unidade.y, a.x, a.y);
      if (d < distMin) {
        distMin = d;
        alvoProx = a;
      }
    }
  }

  const distAoAlvo = mapaDistanciasAndaveis(
    estado,
    alvoProx.x,
    alvoProx.y,
    unidade,
  );
  const distAqui =
    distAoAlvo.get(chaveCelula(unidade.x, unidade.y)) ??
    distanciaManhattan(unidade.x, unidade.y, alvoProx.x, alvoProx.y);
  let melhorPos = { x: unidade.x, y: unidade.y, dist: distAqui };
  for (const chave of alcances.keys()) {
    const [x, y] = chave.split(",").map(Number);
    const d =
      distAoAlvo.get(chave) ??
      distanciaManhattan(x, y, alvoProx.x, alvoProx.y);
    if (d < melhorPos.dist) {
      melhorPos = { x, y, dist: d };
    }
  }

  if (melhorPos.x !== unidade.x || melhorPos.y !== unidade.y) {
    return {
      tipo: "moverEsperar",
      unidadeId: unidade.id,
      x: melhorPos.x,
      y: melhorPos.y,
    };
  }

  return { tipo: "esperar", unidadeId: unidade.id };
}

/** @deprecated use escolherAcaoIa */
export function escolherAcaoInimigo(estado, unidade) {
  return escolherAcaoIa(estado, unidade);
}

/**
 * @param {object} estado
 * @param {"inimigo"|"aliado"} equipe
 */
export function planejarFaseEquipe(estado, equipe) {
  const atores = estado.unidades
    .filter(
      (u) =>
        u.viva &&
        u.equipe === equipe &&
        !u.jaAgida &&
        !u.ocultaAteCena &&
        !u.estrutura &&
        !u.somenteObserva,
    )
    .sort((a, b) => a.id.localeCompare(b.id));

  const plano = [];
  const estadoVirtual = {
    ...estado,
    unidades: estado.unidades.map((u) => ({ ...u })),
  };

  for (const ator of atores) {
    const atual = estadoVirtual.unidades.find((u) => u.id === ator.id);
    if (!atual?.viva || atual.jaAgida) continue;
    const acao = escolherAcaoIa(estadoVirtual, atual);
    if (!acao) continue;
    plano.push(acao);

    if (acao.x != null && acao.y != null) {
      atual.x = acao.x;
      atual.y = acao.y;
    }
    if (acao.alvoId) {
      const alvo = estadoVirtual.unidades.find((u) => u.id === acao.alvoId);
      if (alvo) {
        const dano = estimarDanoComApoio(
          estadoVirtual,
          atual,
          alvo,
          atual.x,
          atual.y,
        );
        alvo.hp = Math.max(0, alvo.hp - dano);
        if (alvo.hp <= 0) alvo.viva = false;
      }
    }
    atual.jaAgida = true;
  }

  return plano;
}

/**
 * @param {object} estado
 */
export function planejarFaseInimiga(estado) {
  return planejarFaseEquipe(estado, "inimigo");
}

/**
 * @param {object} estado
 */
export function planejarFaseAliada(estado) {
  return planejarFaseEquipe(estado, "aliado");
}
