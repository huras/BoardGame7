import {
  ANALISE,
  ARMADURAS,
  ARMAS,
  CORES_PADRAO,
  CRIATURAS,
  PROTAGONISTA,
} from "./dados-balanceamento.js";

/** Dano por golpe: max(1, atk − def). */
export function danoPorGolpe(atk, def) {
  return Math.max(1, atk - def);
}

export function statsArma(arma, protagonista = PROTAGONISTA) {
  const atk = protagonista.atk + arma.bonusAtk;
  const spd = protagonista.spd + arma.bonusSpd;
  return {
    atk,
    spd,
    dps: atk * spd,
  };
}

export function danoAcumuladoEm(atk, spd, segundos) {
  return Math.floor(segundos * spd) * atk;
}

export function ataquesEm(spd, segundos) {
  return Math.floor(segundos * spd);
}

export function serieDanoAcumulado(
  atk,
  spd,
  {
    duracaoSegundos = ANALISE.duracaoSegundos,
    passoSegundos = ANALISE.passoSegundos,
  } = {},
) {
  const pontos = [];
  for (let t = 0; t <= duracaoSegundos + 1e-9; t += passoSegundos) {
    pontos.push({
      t: Number(t.toFixed(2)),
      dano: danoAcumuladoEm(atk, spd, t),
    });
  }
  return pontos;
}

export function turnosParaDerrotar(atk, criatura) {
  const dano = danoPorGolpe(atk, criatura.def);
  return Math.ceil(criatura.hp / dano);
}

export function montarSerieArma(arma, indice, protagonista = PROTAGONISTA) {
  const { atk, spd, dps } = statsArma(arma, protagonista);
  const duracao = ANALISE.duracaoSegundos;
  const cor = arma.cor ?? CORES_PADRAO[indice % CORES_PADRAO.length];

  return {
    ...arma,
    atk,
    spd,
    dps,
    cor,
    ativo: true,
    ataquesDuracao: ataquesEm(spd, duracao),
    danoDuracao: danoAcumuladoEm(atk, spd, duracao),
    pontos: serieDanoAcumulado(atk, spd),
  };
}

export function montarTodasSeries(protagonista = PROTAGONISTA) {
  return ARMAS.map((arma, indice) => montarSerieArma(arma, indice, protagonista));
}

export function construirAnaliseCompleta(protagonista = PROTAGONISTA) {
  const series = montarTodasSeries(protagonista);

  const matchups = series.map((serie) => ({
    arma: serie.nome,
    atk: serie.atk,
    spd: serie.spd,
    criaturas: CRIATURAS.map((criatura) => {
      const danoHit = danoPorGolpe(serie.atk, criatura.def);
      const turnos = turnosParaDerrotar(serie.atk, criatura);

      return {
        criatura: criatura.nome,
        danoPorHit: danoHit,
        turnos,
      };
    }),
  }));

  return {
    protagonista,
    analise: ANALISE,
    criaturas: CRIATURAS,
    armas: ARMAS,
    series,
    matchups,
  };
}

export { ANALISE, ARMADURAS, ARMAS, CRIATURAS, PROTAGONISTA };
