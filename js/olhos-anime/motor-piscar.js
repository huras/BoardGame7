import { TIMING_PISCAR } from "./constantes.js";

/**
 * Curva de piscada anime: fecha rápido, abre com overshoot suave.
 * t ∈ [0, 1] → abertura ∈ [0, 1] (1 = aberto).
 */
export function curvaAberturaPiscada(progresso) {
  const p = Math.min(1, Math.max(0, progresso));
  const { fecharMs, fechadoMs, abrirMs } = TIMING_PISCAR;
  const total = fecharMs + fechadoMs + abrirMs;
  const tMs = p * total;

  if (tMs <= fecharMs) {
    const u = tMs / fecharMs;
    // ease-in cúbico — fecha com peso
    return 1 - u * u * u;
  }
  if (tMs <= fecharMs + fechadoMs) {
    return 0;
  }
  const u = (tMs - fecharMs - fechadoMs) / abrirMs;
  // ease-out com leve overshoot amortecido
  const ease = 1 - Math.pow(1 - u, 2.6);
  const overshoot = Math.sin(u * Math.PI) * 0.035 * (1 - u);
  return Math.min(1, ease + overshoot);
}

function aleatorioEntre(a, b) {
  return a + Math.random() * (b - a);
}

/**
 * Máquina de estados de piscada com assimetria L/R e piscadas duplas.
 */
export function criarMotorPiscar(opcoes = {}) {
  const estado = {
    intervaloMedio: opcoes.intervaloMedio ?? 3.2,
    velocidade: opcoes.velocidade ?? 1,
    aguardando: true,
    tempoAteProxima: aleatorioEntre(0.6, 1.4),
    progressoEsq: 1,
    progressoDir: 1,
    ativoEsq: false,
    ativoDir: false,
    atrasoDir: 0,
    filaDupla: false,
    pedindo: null, // 'simples' | 'dupla' | null
  };

  function sortearIntervalo() {
    const medio = Math.max(TIMING_PISCAR.intervaloMin, estado.intervaloMedio);
    // distribuição aproximada log-normal leve
    const fator = 0.55 + Math.pow(Math.random(), 0.85) * 1.1;
    return medio * fator;
  }

  function iniciarPiscada(dupla) {
    const total =
      (TIMING_PISCAR.fecharMs +
        TIMING_PISCAR.fechadoMs +
        TIMING_PISCAR.abrirMs) /
      Math.max(0.35, estado.velocidade);

    estado.aguardando = false;
    estado.ativoEsq = true;
    estado.ativoDir = false;
    estado.progressoEsq = 0;
    estado.progressoDir = 0;
    estado.atrasoDir =
      aleatorioEntre(8, TIMING_PISCAR.atrasoAssimetrMax) /
      Math.max(0.35, estado.velocidade);
    estado._duracaoMs = total;
    estado._atrasoRestante = estado.atrasoDir;
    estado.filaDupla = Boolean(dupla);
  }

  function atualizar(dt) {
    if (estado.aguardando) {
      if (estado.pedindo) {
        const tipo = estado.pedindo;
        estado.pedindo = null;
        iniciarPiscada(tipo === "dupla");
      } else {
        estado.tempoAteProxima -= dt;
        if (estado.tempoAteProxima <= 0) {
          const forcarSimples = estado._forcarSimples;
          estado._forcarSimples = false;
          const dupla =
            !forcarSimples && Math.random() < TIMING_PISCAR.chanceDupla;
          iniciarPiscada(dupla);
        }
      }
      return obterAberturas();
    }

    const dur = estado._duracaoMs / 1000;
    const vel = 1 / Math.max(0.001, dur);

    if (estado.ativoEsq) {
      estado.progressoEsq = Math.min(1, estado.progressoEsq + dt * vel);
    }

    if (!estado.ativoDir) {
      estado._atrasoRestante -= dt * 1000;
      if (estado._atrasoRestante <= 0) {
        estado.ativoDir = true;
      }
    } else {
      estado.progressoDir = Math.min(1, estado.progressoDir + dt * vel);
    }

    if (estado.progressoEsq >= 1 && estado.progressoDir >= 1) {
      estado.aguardando = true;
      if (estado.filaDupla) {
        estado.filaDupla = false;
        estado._forcarSimples = true;
        estado.tempoAteProxima = aleatorioEntre(0.08, 0.16);
      } else {
        estado.tempoAteProxima = sortearIntervalo();
      }
    }

    return obterAberturas();
  }

  function obterAberturas() {
    return {
      esquerda: curvaAberturaPiscada(estado.progressoEsq),
      direita: curvaAberturaPiscada(estado.progressoDir),
    };
  }

  function pedirPiscada(dupla = false) {
    estado.pedindo = dupla ? "dupla" : "simples";
    if (estado.aguardando) {
      estado.tempoAteProxima = 0;
    }
  }

  function definirIntervalo(segundos) {
    estado.intervaloMedio = segundos;
  }

  function definirVelocidade(mult) {
    estado.velocidade = mult;
  }

  return {
    atualizar,
    obterAberturas,
    pedirPiscar: () => pedirPiscada(false),
    pedirDupla: () => pedirPiscada(true),
    definirIntervalo,
    definirVelocidade,
  };
}
