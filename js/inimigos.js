import { obterCaminho, obterIdsAlcancaveis } from "./caminho.js";
import { distanciaManhattan } from "./peca-jogador.js";
import { rolarDadoMovimento } from "./turno.js";

/**
 * Enemy phase with fair search:
 * 1. Hunt — player inside vision (updates last-seen)
 * 2. Investigate — move to last-seen tile
 * 3. Search — sweep toward center, then random waypoints (never idle forever)
 * Engages when adjacent after moving.
 */
export async function executarFaseInimigos({
  inimigos,
  obterAlvoId,
  obterPontoCentral,
  sortearPontoBusca,
  podeEntrar,
  aoAtualizarStatus,
  aoEngajar,
  aoEncontrarCarta,
  aoMudarVisao,
  aoAtualizarMapa,
  idsPendentes = null,
  deveAbortar = null,
  aoIniciarTurnoInimigo = null,
}) {
  const centroId = obterPontoCentral?.() || null;
  const pendentes = idsPendentes ? new Set(idsPendentes) : null;

  for (const inimigo of inimigos) {
    if (deveAbortar?.()) return { abortado: true };
    if (inimigo.derrotado) continue;
    if (pendentes && !pendentes.has(inimigo.id)) continue;

    aoIniciarTurnoInimigo?.(inimigo.id);

    garantirMemoria(inimigo, centroId);

    const alvoJogadorId = obterAlvoId();
    const viu = await sincronizarVisaoInimigo(
      inimigo,
      alvoJogadorId,
      aoMudarVisao
    );
    if (deveAbortar?.()) return { abortado: true };
    await aoAtualizarMapa?.();

    const resultadoCartaInicio = await aoEncontrarCarta?.(
      inimigo,
      inimigo.posicaoId
    );
    if (resultadoCartaInicio === false || inimigo.derrotado) continue;

    const passos = rolarDadoMovimento();
    const destinoBusca = resolverDestinoBusca({
      inimigo,
      viu,
      alvoJogadorId,
      centroId,
      sortearPontoBusca,
    });

    aoAtualizarStatus?.({
      inimigoId: inimigo.id,
      direcao: inimigo.direcao,
      dado: passos,
      viu,
      dist: distanciaManhattan(inimigo.posicaoId, alvoJogadorId),
      modo: destinoBusca.modo,
    });

    const alcancaveis = obterIdsAlcancaveis(
      inimigo.posicaoId,
      passos,
      (id) => podeEntrar(id, inimigo.id)
    );

    if (!alcancaveis.length) {
      const cartaInicio = await aoEncontrarCarta?.(inimigo, inimigo.posicaoId);
      if (cartaInicio === false || inimigo.derrotado) continue;
      await sincronizarVisaoInimigo(inimigo, alvoJogadorId, aoMudarVisao);
      await aoAtualizarMapa?.();
      await talvezEngajar(inimigo, alvoJogadorId, aoEngajar);
      continue;
    }

    const melhor = escolherMelhorPasso(
      alcancaveis,
      destinoBusca.id,
      destinoBusca.modo
    );
    if (!melhor) continue;

    const caminho = obterCaminho(
      inimigo.posicaoId,
      melhor,
      passos,
      (id) => podeEntrar(id, inimigo.id)
    );

    let interromperInimigo = false;

    for (const passoId of caminho) {
      if (deveAbortar?.()) return { abortado: true };
      const ok = await inimigo.moverPara(passoId);
      if (!ok) break;

      const resultadoCarta = await aoEncontrarCarta?.(inimigo, passoId);
      if (resultadoCarta === false || inimigo.derrotado) {
        interromperInimigo = true;
        break;
      }

      await sincronizarVisaoInimigo(inimigo, alvoJogadorId, aoMudarVisao);
      await aoAtualizarMapa?.();

      if (distanciaManhattan(inimigo.posicaoId, alvoJogadorId) <= 1) break;
    }

    if (interromperInimigo || inimigo.derrotado) continue;

    atualizarMemoriaAposMovimento({
      inimigo,
      alvoJogadorId,
      centroId,
      sortearPontoBusca,
    });

    await sincronizarVisaoInimigo(inimigo, alvoJogadorId, aoMudarVisao);
    await aoAtualizarMapa?.();

    const seguir = await talvezEngajar(inimigo, alvoJogadorId, aoEngajar);
    if (deveAbortar?.()) return { abortado: true };
    if (seguir === false) return { abortado: false };
  }
  return { abortado: false };
}

/**
 * Updates hunt/alert state and fires aoMudarVisao on see / lose transitions.
 * @returns {Promise<boolean>} whether the enemy currently sees the target
 */
export async function sincronizarVisaoInimigo(
  inimigo,
  alvoId,
  aoMudarVisao = null
) {
  garantirMemoria(inimigo, inimigo.memoria?.alvoBusca || null);

  const visao = inimigo.visao ?? 2;
  const viu = distanciaManhattan(inimigo.posicaoId, alvoId) <= visao;
  const eraVisivel = inimigo.memoria.vendoJogador === true;

  if (viu) {
    inimigo.memoria.ultimaVista = alvoId;
    inimigo.memoria.modo = "hunt";
  }

  inimigo.definirAlerta?.(viu);

  if (viu !== eraVisivel) {
    inimigo.memoria.vendoJogador = viu;
    await aoMudarVisao?.(inimigo, { viu, eraVisivel });
  } else {
    inimigo.memoria.vendoJogador = viu;
  }

  return viu;
}

function garantirMemoria(inimigo, centroId) {
  if (!inimigo.memoria) {
    inimigo.memoria = {
      ultimaVista: null,
      alvoBusca: centroId,
      modo: "search",
      vendoJogador: false,
    };
  }
  if (inimigo.memoria.vendoJogador == null) {
    inimigo.memoria.vendoJogador = false;
  }
  if (!inimigo.memoria.alvoBusca && centroId) {
    inimigo.memoria.alvoBusca = centroId;
  }
}

function resolverDestinoBusca({
  inimigo,
  viu,
  alvoJogadorId,
  centroId,
  sortearPontoBusca,
}) {
  if (viu) {
    return { modo: "hunt", id: alvoJogadorId };
  }

  if (inimigo.memoria.ultimaVista) {
    return { modo: "investigate", id: inimigo.memoria.ultimaVista };
  }

  if (!inimigo.memoria.alvoBusca) {
    inimigo.memoria.alvoBusca =
      sortearPontoBusca?.(inimigo) || centroId || alvoJogadorId;
  }

  return { modo: "search", id: inimigo.memoria.alvoBusca };
}

function escolherMelhorPasso(alcancaveis, destinoId, modo) {
  if (!destinoId || !alcancaveis.length) return null;

  let melhor = null;
  let melhorDist = Infinity;
  const empates = [];

  for (const id of alcancaveis) {
    const dist = distanciaManhattan(id, destinoId);
    if (dist < melhorDist) {
      melhorDist = dist;
      melhor = id;
      empates.length = 0;
      empates.push(id);
    } else if (dist === melhorDist) {
      empates.push(id);
    }
  }

  // Fair tie-break: slight randomness so 4 enemies don't stack the same path.
  if (empates.length > 1) {
    return empates[Math.floor(Math.random() * empates.length)];
  }

  // Hunt prefers closing distance; search accepts any progress tile.
  return melhor;
}

function atualizarMemoriaAposMovimento({
  inimigo,
  alvoJogadorId,
  centroId,
  sortearPontoBusca,
}) {
  const visao = inimigo.visao ?? 2;
  const viu = distanciaManhattan(inimigo.posicaoId, alvoJogadorId) <= visao;

  if (viu) {
    inimigo.memoria.ultimaVista = alvoJogadorId;
    inimigo.memoria.modo = "hunt";
    return;
  }

  if (inimigo.memoria.ultimaVista) {
    const chegou =
      distanciaManhattan(inimigo.posicaoId, inimigo.memoria.ultimaVista) <= 1;
    if (chegou) {
      inimigo.memoria.ultimaVista = null;
      inimigo.memoria.alvoBusca =
        sortearPontoBusca?.(inimigo) || centroId || inimigo.memoria.alvoBusca;
      inimigo.memoria.modo = "search";
    } else {
      inimigo.memoria.modo = "investigate";
    }
    return;
  }

  if (
    inimigo.memoria.alvoBusca &&
    distanciaManhattan(inimigo.posicaoId, inimigo.memoria.alvoBusca) <= 1
  ) {
    inimigo.memoria.alvoBusca =
      sortearPontoBusca?.(inimigo) || centroId || inimigo.memoria.alvoBusca;
  }
  inimigo.memoria.modo = "search";
}

async function talvezEngajar(inimigo, alvoJogadorId, aoEngajar) {
  if (distanciaManhattan(inimigo.posicaoId, alvoJogadorId) <= 1) {
    return aoEngajar?.(inimigo);
  }
  return true;
}

/** Picks a distant board waypoint so enemies keep sweeping fairly. */
export function criarSorteadorPontosBusca({ colunas, linhas, existeId }) {
  const pontosFixos = [
    idDe(Math.floor(linhas / 2), Math.floor(colunas / 2)),
    idDe(Math.floor(linhas / 4), Math.floor(colunas / 4)),
    idDe(Math.floor(linhas / 4), Math.floor((colunas * 3) / 4)),
    idDe(Math.floor((linhas * 3) / 4), Math.floor(colunas / 4)),
    idDe(Math.floor((linhas * 3) / 4), Math.floor((colunas * 3) / 4)),
    idDe(Math.floor(linhas / 2), Math.floor(colunas / 4)),
    idDe(Math.floor(linhas / 2), Math.floor((colunas * 3) / 4)),
    idDe(Math.floor(linhas / 4), Math.floor(colunas / 2)),
    idDe(Math.floor((linhas * 3) / 4), Math.floor(colunas / 2)),
  ].filter((id) => existeId(id));

  return function sortearPontoBusca(inimigo) {
    const atual = inimigo.posicaoId;
    const candidatos = pontosFixos.filter(
      (id) => distanciaManhattan(id, atual) >= 4
    );
    const pool = candidatos.length ? candidatos : pontosFixos;
    if (!pool.length) {
      // Fallback: random reachable-ish board coordinate
      for (let i = 0; i < 12; i += 1) {
        const id = idDe(
          Math.floor(Math.random() * linhas),
          Math.floor(Math.random() * colunas)
        );
        if (existeId(id) && id !== atual) return id;
      }
      return atual;
    }

    // Prefer waypoints away from this enemy's spawn edge.
    const ordenados = pool.slice().sort((a, b) => {
      return distanciaManhattan(b, atual) - distanciaManhattan(a, atual);
    });
    const topo = ordenados.slice(0, Math.min(4, ordenados.length));
    return topo[Math.floor(Math.random() * topo.length)];
  };
}

function idDe(linha, coluna) {
  return `L${linha}-C${coluna}`;
}
