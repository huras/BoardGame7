import { criarLutador } from "./dados-golpes.js";

const CHANCE_CRITICA_PADRAO = 8;
const MULTIPLICADOR_CRITICO = 1.6;
const TAXA_RECUPERACAO_MP = 0.1;

export function recuperarMana(lutador) {
  const recuperado = Math.max(1, Math.round(lutador.mpMaximo * TAXA_RECUPERACAO_MP));
  const anterior = lutador.mp;
  lutador.mp = Math.min(lutador.mpMaximo, lutador.mp + recuperado);
  return lutador.mp - anterior;
}

function sortear(minimo, maximo) {
  return Math.floor(Math.random() * (maximo - minimo + 1)) + minimo;
}

function testarChance(porcentagem) {
  return sortear(1, 100) <= porcentagem;
}

export function criarBatalha({
  idJogador,
  idInimigo,
  idsJogadores = [],
  idsInimigos = [],
}) {
  const jogadores = (idsJogadores.length ? idsJogadores : [idJogador]).map((id) =>
    criarLutador(id, "jogador"),
  );
  const inimigos = (idsInimigos.length ? idsInimigos : [idInimigo]).map((id) =>
    criarLutador(id, "inimigo"),
  );

  return {
    jogadores,
    inimigos,
    jogador: jogadores[0],
    inimigo: inimigos[0],
    turno: 1,
    encerrada: false,
    vencedor: null,
  };
}

export function calcularDano(atacante, defensor, golpe) {
  const bruto =
    ((2 * atacante.nivel) / 5 + 2) *
    golpe.poder *
    (atacante.ataque / Math.max(1, defensor.defesa));
  const escalado = bruto / 12 + 2;
  const variacao = sortear(85, 100) / 100;
  return Math.max(1, Math.round(escalado * variacao));
}

export function ordenarTurno(primeiroGolpe, segundoGolpe, primeiro, segundo) {
  const prioridadePrimeiro = primeiroGolpe.prioridade ?? 0;
  const prioridadeSegundo = segundoGolpe.prioridade ?? 0;

  if (prioridadePrimeiro !== prioridadeSegundo) {
    return prioridadePrimeiro > prioridadeSegundo
      ? [primeiro, segundo]
      : [segundo, primeiro];
  }

  if (primeiro.velocidadeAtual === segundo.velocidadeAtual) {
    return testarChance(50) ? [primeiro, segundo] : [segundo, primeiro];
  }

  return primeiro.velocidadeAtual > segundo.velocidadeAtual
    ? [primeiro, segundo]
    : [segundo, primeiro];
}

export function executarGolpe(atacante, defensor, golpe) {
  const eventos = [];
  const custoMp = golpe.custoMp ?? 0;

  if (golpe.usos <= 0) {
    eventos.push({ tipo: "aviso", texto: `${golpe.nome} não tem mais usos!` });
    return eventos;
  }

  if (atacante.mp < custoMp) {
    eventos.push({
      tipo: "aviso",
      texto: `${atacante.nome} não tem MP suficiente para ${golpe.nome}!`,
    });
    return eventos;
  }

  golpe.usos -= 1;
  atacante.mp -= custoMp;
  eventos.push({
    tipo: "mana",
    texto: `${atacante.nome} gastou ${custoMp} de MP.`,
    alvo: atacante.papel,
    alvoId: atacante.id,
  });
  eventos.push({
    tipo: "anuncio",
    texto: `${atacante.nome} usou ${golpe.nome}!`,
    atacante: atacante.papel,
    atacanteId: atacante.id,
    golpe: golpe.nome,
    tipoGolpe: golpe.tipo,
    projetil: golpe.projetil ?? null,
  });

  if (!testarChance(golpe.precisao)) {
    eventos.push({
      tipo: "erro",
      texto: `${atacante.nome} errou o golpe.`,
      alvo: defensor.papel,
      alvoId: defensor.id,
    });
    return eventos;
  }

  const critico = testarChance(golpe.chanceCritica ?? CHANCE_CRITICA_PADRAO);
  let dano = calcularDano(atacante, defensor, golpe);
  if (critico) {
    dano = Math.round(dano * MULTIPLICADOR_CRITICO);
  }

  defensor.hp = Math.max(0, defensor.hp - dano);
  eventos.push({
    tipo: "dano",
    texto: `${defensor.nome} sofreu ${dano} de dano${critico ? " — acerto crítico!" : "."}`,
    alvo: defensor.papel,
    alvoId: defensor.id,
    dano,
    critico,
  });

  if (golpe.efeito && defensor.hp > 0) {
    const alvoEfeito = golpe.efeito.alvo === "oponente" ? defensor : atacante;
    alvoEfeito.velocidadeAtual = Math.max(
      1,
      Math.round(alvoEfeito.velocidadeAtual * golpe.efeito.multiplicador),
    );
    eventos.push({
      tipo: "efeito",
      texto: `A velocidade de ${alvoEfeito.nome} caiu!`,
      alvo: alvoEfeito.papel,
      alvoId: alvoEfeito.id,
    });
  }

  if (golpe.recuo) {
    const recuo = Math.max(1, Math.round(dano * golpe.recuo));
    atacante.hp = Math.max(0, atacante.hp - recuo);
    eventos.push({
      tipo: "dano",
      texto: `${atacante.nome} se feriu com o impacto e perdeu ${recuo} de HP.`,
      alvo: atacante.papel,
      alvoId: atacante.id,
      dano: recuo,
      critico: false,
    });
  }

  return eventos;
}

export function escolherGolpeInimigo(inimigo) {
  const disponiveis = inimigo.golpes.filter(
    (golpe) => golpe.usos > 0 && inimigo.mp >= (golpe.custoMp ?? 0),
  );
  if (disponiveis.length === 0) {
    return null;
  }

  const agressivos = disponiveis.filter((golpe) => golpe.poder >= 20);
  const conjunto = testarChance(65) && agressivos.length > 0 ? agressivos : disponiveis;
  return conjunto[sortear(0, conjunto.length - 1)];
}

export function verificarFim(batalha) {
  if (batalha.inimigo.hp <= 0) {
    batalha.encerrada = true;
    batalha.vencedor = "jogador";
    return true;
  }

  if (batalha.jogador.hp <= 0) {
    batalha.encerrada = true;
    batalha.vencedor = "inimigo";
    return true;
  }

  return false;
}

export function verificarFimEquipes(batalha) {
  const equipeJogadorDerrotada = batalha.jogadores.every(
    (lutador) => lutador.hp <= 0,
  );
  const equipeInimigaDerrotada = batalha.inimigos.every(
    (lutador) => lutador.hp <= 0,
  );

  if (equipeInimigaDerrotada) {
    batalha.encerrada = true;
    batalha.vencedor = "jogador";
    return true;
  }

  if (equipeJogadorDerrotada) {
    batalha.encerrada = true;
    batalha.vencedor = "inimigo";
    return true;
  }

  return false;
}

export function xpPorDerrotarGuerreira(derrotada) {
  if (!derrotada) {
    return 0;
  }

  const ataque = Math.max(0, Number(derrotada.ataque) || 0);
  const hp = Math.max(0, Number(derrotada.hpMaximo) || 0);
  const nivel = Math.max(1, Number(derrotada.nivel) || 1);
  return Math.max(1, ataque + Math.ceil(hp / 4) + nivel * 2);
}

function xpNecessarioParaSubir(nivel) {
  return 30 * Math.max(1, Math.floor(Number(nivel) || 1));
}

export function aplicarGanhoXpGuerreira(lutador, quantidade) {
  const ganho = Math.max(0, Math.floor(Number(quantidade) || 0));
  const nivelAntes = lutador.nivel;
  const niveisAlcancados = [];

  if (ganho <= 0 || lutador.hp <= 0) {
    return { ganho: 0, nivelAntes, nivel: lutador.nivel, subiu: false, niveisAlcancados };
  }

  lutador.xp = (lutador.xp || 0) + ganho;
  let guard = 0;
  while (lutador.xp >= xpNecessarioParaSubir(lutador.nivel) && guard < 99) {
    lutador.xp -= xpNecessarioParaSubir(lutador.nivel);
    lutador.nivel += 1;
    lutador.hpMaximo += 1;
    lutador.ataque += 1;
    lutador.hp = Math.min(lutador.hpMaximo, lutador.hp + 1);
    niveisAlcancados.push(lutador.nivel);
    guard += 1;
  }

  return {
    ganho,
    nivelAntes,
    nivel: lutador.nivel,
    subiu: niveisAlcancados.length > 0,
    niveisAlcancados,
  };
}

export function concederXpPorDerrota(batalha, derrotada) {
  if (!derrotada || derrotada.derrotado) {
    return { xpTotal: 0, ganhadores: [] };
  }

  derrotada.derrotado = true;
  derrotada.atb = 0;

  const equipeVencedora =
    derrotada.papel === "inimigo" ? batalha.jogadores : batalha.inimigos;
  const ganhadores = equipeVencedora.filter((lutador) => lutador.hp > 0);
  const xpTotal = xpPorDerrotarGuerreira(derrotada);

  if (ganhadores.length === 0 || xpTotal <= 0) {
    return { xpTotal: 0, ganhadores: [] };
  }

  const base = Math.floor(xpTotal / ganhadores.length);
  const resto = xpTotal % ganhadores.length;

  const resultados = ganhadores.map((lutador, indice) => {
    const parcela = base + (indice < resto ? 1 : 0);
    return {
      lutador,
      ...aplicarGanhoXpGuerreira(lutador, parcela),
    };
  });

  return { xpTotal, ganhadores: resultados };
}
